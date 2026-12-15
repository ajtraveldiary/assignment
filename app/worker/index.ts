// Ledger Worker: serves the app and its /api routes over the Data sheet.
import { z } from 'zod';
import { todaySerial } from '../shared/dates';
import { DEFAULT_DONE_BY, ENTRY_TYPES, SHEET_STATUSES } from '../shared/entries';
import {
  assertSecret, clearedCookie, createSession, isSameOriginJson, readCookie, safeEqual, SESSION_COOKIE, sessionCookie, verifySession,
} from './auth';
import { ConfigError, getAccessToken, readServiceAccount, UpstreamError } from './google';
import { ConflictError, createSheets, type SheetsClient } from './sheets';

export interface Env {
  readonly ASSETS: Fetcher;
  readonly SHEET_ID: string;
  readonly SHEET_TAB: string;
  readonly GOOGLE_SERVICE_ACCOUNT?: string;
  readonly APP_PASSCODE?: string;
  readonly SESSION_SECRET?: string;
  // Rate limiters from wrangler.jsonc. Tests and some local setups run without them, and then nothing is limited.
  readonly LOGIN_LIMITER?: RateLimit;
  readonly API_LIMITER?: RateLimit;
  readonly WRITE_LIMITER?: RateLimit;
}

interface ApiResponse<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
}

const MAX_ENTRIES_PER_SAVE = 20;
const MAX_ROWS_PER_STATUS = 50;
// Serials for 1 Jan 2020 and 31 Dec 2040: a deadline outside this is a typo.
const MIN_DEADLINE = 43831;
const MAX_DEADLINE = 51501;
// Every limiter in wrangler.jsonc counts over 60 seconds, so that is the longest anyone waits.
const RETRY_AFTER_SECONDS = 60;

const loginSchema = z.object({ passcode: z.string().min(1).max(200) });
const text = (max: number) => z.string().trim().max(max);
const newEntrySchema = z.object({
  details: text(300).min(1, 'Assignment details are empty'),
  type: z.enum(ENTRY_TYPES),
  remarks: text(300),
  deadline: z.number().int().min(MIN_DEADLINE, 'Deadline is out of range').max(MAX_DEADLINE, 'Deadline is out of range'),
  client: text(120).min(1, 'Client is empty'),
  amount: z.number().int().positive('Amount must be more than 0').max(10_000_000),
  doneBy: text(60).min(1, 'Done by is empty'),
  status: z.enum(SHEET_STATUSES),
});
const saveSchema = z.object({ entries: z.array(newEntrySchema).min(1).max(MAX_ENTRIES_PER_SAVE) });
const statusSchema = z.object({
  status: z.enum(SHEET_STATUSES),
  rows: z
    .array(z.object({ row: z.number().int().min(2), details: text(300).min(1), client: text(120) }))
    .min(1)
    .max(MAX_ROWS_PER_STATUS),
});

class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly headers: HeadersInit = {}) {
    super(message);
  }
}

const clientIp = (request: Request): string => request.headers.get('cf-connecting-ip') ?? 'unknown';

/** Counts one request against `limiter` under `key`; throws a 429 once the limit for the period is used up. */
async function enforceLimit(limiter: RateLimit | undefined, key: string, message: string): Promise<void> {
  if (!limiter) return;
  const { success } = await limiter.limit({ key });
  if (!success) throw new HttpError(429, message, { 'retry-after': String(RETRY_AFTER_SECONDS) });
}

function json<T>(status: number, data: T | null, error: string | null = null, headers: HeadersInit = {}): Response {
  const body: ApiResponse<T> = { success: error === null, data, error };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
  });
}

async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON');
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Invalid request');
  return result.data;
}

function sessionSecret(env: Env): string {
  try {
    return assertSecret(env.SESSION_SECRET);
  } catch (error: unknown) {
    throw new ConfigError(error instanceof Error ? error.message : 'SESSION_SECRET is not valid');
  }
}

function sheetsFor(env: Env): SheetsClient {
  if (!env.SHEET_ID) throw new ConfigError('SHEET_ID is not set');
  const account = readServiceAccount(env.GOOGLE_SERVICE_ACCOUNT);
  return createSheets({ spreadsheetId: env.SHEET_ID, tab: env.SHEET_TAB || 'Data', getToken: () => getAccessToken(account) });
}

/** Link to the tab, optionally at a row: .../edit#gid=7&range=A2439 */
const sheetUrl = (env: Env, sheetId: number, row?: number): string =>
  `https://docs.google.com/spreadsheets/d/${encodeURIComponent(env.SHEET_ID)}/edit#gid=${sheetId}${row ? `&range=A${row}` : ''}`;

async function login(request: Request, env: Env): Promise<Response> {
  const secure = new URL(request.url).protocol === 'https:';
  await enforceLimit(env.LOGIN_LIMITER, `login:${clientIp(request)}`, 'Too many tries. Wait a minute and try again.');
  const { passcode } = await readBody(request, loginSchema);
  if (!env.APP_PASSCODE) throw new ConfigError('APP_PASSCODE is not set');
  if (!(await safeEqual(passcode, env.APP_PASSCODE))) throw new HttpError(401, 'That passcode is wrong.');
  const token = await createSession(sessionSecret(env));
  return json(200, { ok: true }, null, { 'set-cookie': sessionCookie(token, secure) });
}

async function handleApi(request: Request, env: Env, path: string): Promise<Response> {
  const { method } = request;
  if (method !== 'GET' && !isSameOriginJson(request)) throw new HttpError(403, 'Requests must come from the app');

  if (path === '/api/login' && method === 'POST') return login(request, env);
  if (path === '/api/logout' && method === 'POST') {
    return json(200, { ok: true }, null, { 'set-cookie': clearedCookie(new URL(request.url).protocol === 'https:') });
  }

  // Counted before the session check, so requests without a valid cookie are capped too.
  const ip = clientIp(request);
  await enforceLimit(env.API_LIMITER, `api:${ip}`, 'Too many requests. Wait a minute and try again.');
  if (method === 'POST') {
    await enforceLimit(env.WRITE_LIMITER, `write:${ip}`, 'Too many changes in a minute. Wait a moment and try again.');
  }

  const signedIn = await verifySession(readCookie(request, SESSION_COOKIE), sessionSecret(env));
  if (!signedIn) throw new HttpError(401, 'Enter the passcode to continue.');

  if (path === '/api/session' && method === 'GET') return json(200, { ok: true });

  if (path === '/api/entries' && method === 'GET') {
    const sheets = sheetsFor(env);
    const [entries, meta] = await Promise.all([sheets.listEntries(), sheets.sheetMeta()]);
    const doneBy = [...new Set([...DEFAULT_DONE_BY, ...entries.map((e) => e.doneBy).filter(Boolean)])];
    return json(200, { entries, doneBy, today: todaySerial(), sheetUrl: sheetUrl(env, meta.sheetId) });
  }

  if (path === '/api/entries' && method === 'POST') {
    const { entries } = await readBody(request, saveSchema);
    const { rows, sheetId } = await sheetsFor(env).appendEntries(entries);
    return json(201, { rows, sheetUrl: sheetUrl(env, sheetId, rows[0]) });
  }

  if (path === '/api/status' && method === 'POST') {
    const { rows, status } = await readBody(request, statusSchema);
    await sheetsFor(env).setStatus(rows, status);
    return json(200, { rows: rows.map((r) => r.row), status });
  }

  throw new HttpError(404, 'Not found');
}

function toErrorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json(error.status, null, error.message, error.headers);
  if (error instanceof ConflictError) return json(409, null, error.message);
  if (error instanceof UpstreamError) {
    console.error('Google API error', error.status, error.message);
    return json(502, null, `${error.message}. Try again in a moment.`);
  }
  if (error instanceof ConfigError) {
    console.error('Configuration error', error.message);
    return json(500, null, `The app isn't set up yet: ${error.message}.`);
  }
  console.error('Unexpected error', error);
  return json(500, null, 'Something went wrong. Try again.');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await handleApi(request, env, path);
    } catch (error: unknown) {
      return toErrorResponse(error);
    }
  },
} satisfies ExportedHandler<Env>;
