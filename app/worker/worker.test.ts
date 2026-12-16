import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSession, isSameOriginJson, readCookie, safeEqual, sessionCookie, verifySession } from './auth';
import { clearTokenCache, ConfigError, getAccessToken, readServiceAccount, type ServiceAccount } from './google';
import worker, { type Env } from './index';
import { buildRowCells, type NewEntry } from './rows';
import { ConflictError, createSheets } from './sheets';

const SECRET = 'x'.repeat(40);
const ORIGIN = 'https://ledger.example.dev';

let account: ServiceAccount;
let publicKey: CryptoKey;

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----\n`;
  account = { client_email: 'ledger@test-project.iam.gserviceaccount.com', private_key: pem };
  publicKey = pair.publicKey;
});

beforeEach(() => clearTokenCache());
afterEach(() => vi.unstubAllGlobals());

const NEW_ENTRY: NewEntry = {
  details: 'Research Proposal', type: 'Written Assignment', remarks: '3000 words', deadline: 46381,
  client: 'Leena T.', amount: 4000, doneBy: 'Subin', status: 'Yet to Submit',
};

type Handler = (url: URL, init: RequestInit) => unknown;

/** A fake Google: token endpoint plus whatever Sheets routes the test supplies. */
function fakeGoogle(handler: Handler) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    if (url.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'tok-1', expires_in: 3600 });
    const body = handler(url, init);
    return body instanceof Response ? body : Response.json(body ?? {});
  });
  return { fetcher: fetcher as unknown as typeof fetch, calls };
}

const b64urlDecode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

describe('google', () => {
  it('rejects a missing or malformed service account', () => {
    expect(() => readServiceAccount(undefined)).toThrow(ConfigError);
    expect(() => readServiceAccount('{')).toThrow('not valid JSON');
    expect(() => readServiceAccount('{"client_email":"a@b.co"}')).toThrow('missing');
  });

  it('signs a verifiable JWT, exchanges it for a token and caches the token', async () => {
    const { fetcher, calls } = fakeGoogle(() => ({}));
    const now = Date.UTC(2026, 11, 15);
    expect(await getAccessToken(account, fetcher, now)).toBe('tok-1');
    expect(await getAccessToken(account, fetcher, now + 10 * 60_000)).toBe('tok-1');
    expect(calls).toHaveLength(1);

    const assertion = new URLSearchParams(String(calls[0].init.body)).get('assertion')!;
    const [h, c, sig] = assertion.split('.');
    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(c)));
    expect(claims).toMatchObject({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: 'https://oauth2.googleapis.com/token' });
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, b64urlDecode(sig), new TextEncoder().encode(`${h}.${c}`));
    expect(valid).toBe(true);
  });

  it('fetches a new token once the old one is about to expire', async () => {
    const { fetcher, calls } = fakeGoogle(() => ({}));
    const now = Date.UTC(2026, 11, 15);
    await getAccessToken(account, fetcher, now);
    await getAccessToken(account, fetcher, now + 3590_000);
    expect(calls).toHaveLength(2);
  });
});

describe('buildRowCells', () => {
  it('fills A to L the way existing rows are filled', () => {
    const cells = buildRowCells(NEW_ENTRY, 2439);
    expect(cells).toHaveLength(12);
    expect(cells[0].userEnteredValue).toEqual({ formulaValue: '=A2438+1' });
    expect(cells[4]).toEqual({ userEnteredValue: { numberValue: 46381 }, userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'D-MMM-YY' } } });
    expect(cells[5].userEnteredValue).toEqual({ formulaValue: '=TEXT(E2439,"mmm yy")' });
    expect(cells[6].userEnteredValue).toEqual({ numberValue: 46381 });
    expect(cells[7].userEnteredValue).toEqual({ formulaValue: '=IF(L2439="Yet to Submit", G2439-TODAY(), "")' });
    expect(cells.slice(8).map((c) => c.userEnteredValue)).toEqual([
      { stringValue: 'Leena T.' }, { numberValue: 4000 }, { stringValue: 'Subin' }, { stringValue: 'Yet to Submit' },
    ]);
  });

  it('writes text that looks like a formula as plain text', () => {
    const cells = buildRowCells({ ...NEW_ENTRY, details: '=IMPORTXML("http://x")' }, 10);
    expect(cells[1].userEnteredValue).toEqual({ stringValue: '=IMPORTXML("http://x")' });
  });
});

const ROW = (no: number, details: string, client: string, status: string) => [String(no), details, 'Written Assignment', '1000 words', 46357, 'Dec 26', 46357, '', client, 2000, 'Subin', status];

describe('sheets client', () => {
  const sheetsWith = (handler: Handler) => {
    const google = fakeGoogle(handler);
    const client = createSheets({ spreadsheetId: 'sheet-1', tab: 'Data', getToken: async () => 'tok', fetcher: google.fetcher });
    return { client, calls: google.calls };
  };

  it('lists entries with their sheet row numbers, skipping blank and header rows', async () => {
    const { client, calls } = sheetsWith(() => ({
      values: [ROW(1, 'A', 'Ann', 'Recd'), [], ['', 'Assignment Details'], ROW(2, 'B', 'Ben', 'Yet to Submit')],
    }));
    const entries = await client.listEntries();
    expect(entries.map((e) => [e.row, e.details])).toEqual([[2, 'A'], [5, 'B']]);
    expect(decodeURIComponent(calls[0].url.pathname)).toContain("/values/'Data'!A2:L");
    expect(calls[0].url.searchParams.get('valueRenderOption')).toBe('UNFORMATTED_VALUE');
  });

  it('appends after the last row with details, growing the grid when it is full', async () => {
    let batch: { requests: Record<string, any>[] } | undefined;
    const { client } = sheetsWith((url, init) => {
      if (url.pathname.endsWith(':batchUpdate')) {
        batch = JSON.parse(String(init.body));
        return {};
      }
      if (url.pathname.includes('/values/')) return { values: [ROW(1, 'A', 'Ann', 'Recd'), ROW(2, 'B', 'Ben', 'Recd'), ['', '', '', '', '', '', '', '', '', '', 'Subin']] };
      return { sheets: [{ properties: { sheetId: 7, title: 'Data', gridProperties: { rowCount: 4 } } }] };
    });
    const result = await client.appendEntries([NEW_ENTRY, { ...NEW_ENTRY, client: 'Sonia' }]);
    // Rows 2 and 3 hold data, so the new rows are 4 and 5; the grid has 4 rows, so it grows by 1.
    expect(result).toEqual({ rows: [4, 5], sheetId: 7 });
    expect(batch!.requests[0]).toEqual({ appendDimension: { sheetId: 7, dimension: 'ROWS', length: 1 } });
    expect(batch!.requests[1].updateCells.start).toEqual({ sheetId: 7, rowIndex: 3, columnIndex: 0 });
    expect(batch!.requests[1].updateCells.rows[1].values[0].userEnteredValue).toEqual({ formulaValue: '=A4+1' });
    // The new rows get the same thin black border as the rows above, on every cell from A to L.
    const borders = batch!.requests[2].updateBorders;
    expect(borders.range).toEqual({ sheetId: 7, startRowIndex: 3, endRowIndex: 5, startColumnIndex: 0, endColumnIndex: 12 });
    for (const side of ['top', 'bottom', 'left', 'right', 'innerHorizontal', 'innerVertical']) {
      expect(borders[side]).toEqual({ style: 'SOLID', width: 1, colorStyle: { rgbColor: {} } });
    }
  });

  it('refuses to change a status when the row no longer holds the same entry', async () => {
    const { client, calls } = sheetsWith(() => ({ valueRanges: [{ values: [ROW(5, 'Other work', 'Ann', 'Yet to Submit')] }] }));
    await expect(client.setStatus([{ row: 6, details: 'A', client: 'Ann' }], 'Recd')).rejects.toBeInstanceOf(ConflictError);
    expect(calls.some((c) => c.url.pathname.endsWith('values:batchUpdate'))).toBe(false);
  });

  it('writes the status as raw text once every row matches', async () => {
    let update: any;
    const { client } = sheetsWith((url, init) => {
      if (url.pathname.endsWith('values:batchUpdate')) {
        update = JSON.parse(String(init.body));
        return {};
      }
      return { valueRanges: [{ values: [ROW(5, 'A', 'Ann  ', 'Done, Payment pending')] }] };
    });
    await client.setStatus([{ row: 6, details: 'a', client: 'Ann' }], 'Recd');
    expect(update).toEqual({ valueInputOption: 'RAW', data: [{ range: "'Data'!L6", values: [['Recd']] }] });
  });
});

describe('auth', () => {
  it('accepts its own session and rejects tampered or expired ones', async () => {
    const now = Date.UTC(2026, 11, 15);
    const token = await createSession(SECRET, now);
    expect(await verifySession(token, SECRET, now + 1000)).toBe(true);
    expect(await verifySession(token, 'y'.repeat(40), now)).toBe(false);
    expect(await verifySession(token.replace(/\.(\d+)\./, (_, n) => `.${Number(n) + 1}.`), SECRET, now)).toBe(false);
    expect(await verifySession(token, SECRET, now + 91 * 86_400_000)).toBe(false);
    expect(await verifySession(null, SECRET, now)).toBe(false);
  });

  it('compares passcodes exactly', async () => {
    expect(await safeEqual('1234', '1234')).toBe(true);
    expect(await safeEqual('1234', '12345')).toBe(false);
  });

  it('reads cookies and builds a locked-down cookie', () => {
    const req = new Request(ORIGIN, { headers: { cookie: 'a=1; ledger_session=v1.2.abc=' } });
    expect(readCookie(req, 'ledger_session')).toBe('v1.2.abc=');
    expect(sessionCookie('t', true)).toMatch(/HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/);
  });

  it('only treats same-origin JSON requests as coming from the app', () => {
    const make = (origin: string | null, type = 'application/json') =>
      new Request(`${ORIGIN}/api/x`, { method: 'POST', headers: { ...(origin ? { origin } : {}), 'content-type': type } });
    expect(isSameOriginJson(make(ORIGIN))).toBe(true);
    expect(isSameOriginJson(make('https://evil.example'))).toBe(false);
    expect(isSameOriginJson(make(null))).toBe(false);
    expect(isSameOriginJson(make(ORIGIN, 'text/plain'))).toBe(false);
  });
});

describe('worker routes', () => {
  const env = (): Env => ({
    ASSETS: { fetch: async () => new Response('app shell') } as unknown as Fetcher,
    SHEET_ID: 'sheet-1',
    SHEET_TAB: 'Data',
    GOOGLE_SERVICE_ACCOUNT: JSON.stringify(account),
    APP_PASSCODE: 'open-sesame',
    SESSION_SECRET: SECRET,
  });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    new Request(`${ORIGIN}${path}`, { method: 'POST', body: JSON.stringify(body), headers: { origin: ORIGIN, 'content-type': 'application/json', ...headers } });
  const signedIn = async () => ({ cookie: `ledger_session=${await createSession(SECRET)}` });

  it('serves the app shell for non-API paths', async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/money`), env());
    expect(await res.text()).toBe('app shell');
  });

  it('locks the API until the passcode is entered', async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`), env());
    expect(res.status).toBe(401);
    expect(await res.json() as any).toEqual({ success: false, data: null, error: 'Enter the passcode to continue.' });
  });

  it('rejects a wrong passcode and sets a session cookie for the right one', async () => {
    expect((await worker.fetch(post('/api/login', { passcode: 'nope' }), env())).status).toBe(401);
    const ok = await worker.fetch(post('/api/login', { passcode: 'open-sesame' }), env());
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get('set-cookie')!;
    expect(cookie).toMatch(/^ledger_session=v1\.\d+\.[\w-]+; Path=\/; HttpOnly; SameSite=Strict/);
    expect(cookie).toContain('Secure');
  });

  /** A limiter that records the keys it is asked about and allows only those `allow` says yes to. */
  const limiter = (allow: (key: string) => boolean = () => true) => {
    const keys: string[] = [];
    const binding = { limit: async ({ key }: { key: string }) => (keys.push(key), { success: allow(key) }) } as unknown as RateLimit;
    return { binding, keys };
  };
  const IP = { 'cf-connecting-ip': '203.0.113.9' };

  it('blocks logins once the rate limiter says no', async () => {
    const limited = { ...env(), LOGIN_LIMITER: limiter(() => false).binding };
    const res = await worker.fetch(post('/api/login', { passcode: 'open-sesame' }), limited);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
  });

  it('limits API reads per IP before checking the session or calling Google', async () => {
    const google = fakeGoogle(() => ({}));
    vi.stubGlobal('fetch', google.fetcher);
    const api = limiter(() => false);
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`, { headers: IP }), { ...env(), API_LIMITER: api.binding });
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('60');
    expect((await res.json() as any).error).toBe('Too many requests. Wait a minute and try again.');
    expect(api.keys).toEqual(['api:203.0.113.9']);
    expect(google.calls).toHaveLength(0);
  });

  it('limits writes separately, even while reads are still allowed', async () => {
    const google = fakeGoogle(() => ({}));
    vi.stubGlobal('fetch', google.fetcher);
    const api = limiter();
    const write = limiter(() => false);
    const limited = { ...env(), API_LIMITER: api.binding, WRITE_LIMITER: write.binding };
    const save = await worker.fetch(post('/api/entries', { entries: [NEW_ENTRY] }, { ...(await signedIn()), ...IP }), limited);
    const status = await worker.fetch(post('/api/status', { status: 'Recd', rows: [{ row: 2, details: 'A', client: 'Ann' }] }, { ...(await signedIn()), ...IP }), limited);
    expect(save.status).toBe(429);
    expect(status.status).toBe(429);
    expect((await save.json() as any).error).toBe('Too many changes in a minute. Wait a moment and try again.');
    expect(write.keys).toEqual(['write:203.0.113.9', 'write:203.0.113.9']);
    expect(api.keys).toEqual(['api:203.0.113.9', 'api:203.0.113.9']);
    expect(google.calls).toHaveLength(0);
  });

  it('does not spend the general or write budget on reads, login or logout', async () => {
    const api = limiter();
    const write = limiter();
    const limited = { ...env(), API_LIMITER: api.binding, WRITE_LIMITER: write.binding };
    await worker.fetch(new Request(`${ORIGIN}/api/session`, { headers: { ...(await signedIn()), ...IP } }), limited);
    await worker.fetch(post('/api/login', { passcode: 'open-sesame' }, IP), limited);
    await worker.fetch(post('/api/logout', {}, IP), limited);
    expect(api.keys).toEqual(['api:203.0.113.9']);
    expect(write.keys).toEqual([]);
  });

  it('refuses writes from another site even with a valid cookie', async () => {
    const res = await worker.fetch(post('/api/entries', { entries: [NEW_ENTRY] }, { ...(await signedIn()), origin: 'https://evil.example' }), env());
    expect(res.status).toBe(403);
  });

  it('validates new entries before touching the sheet', async () => {
    const google = fakeGoogle(() => ({}));
    vi.stubGlobal('fetch', google.fetcher);
    const res = await worker.fetch(post('/api/entries', { entries: [{ ...NEW_ENTRY, amount: -5 }] }, await signedIn()), env());
    expect(res.status).toBe(400);
    expect((await res.json() as any).error).toBe('Amount must be more than 0');
    expect(google.calls).toHaveLength(0);
  });

  it('returns entries and the people who do the work', async () => {
    vi.stubGlobal('fetch', fakeGoogle((url) =>
      url.pathname.includes('/values/')
        ? { values: [ROW(1, 'A', 'Ann', 'Recd'), [...ROW(2, 'B', 'Ben', 'Recd').slice(0, 10), 'Meera', 'Recd']] }
        : { sheets: [{ properties: { sheetId: 7, title: 'Data', gridProperties: { rowCount: 9 } } }] },
    ).fetcher);
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`, { headers: await signedIn() }), env());
    const body = (await res.json()) as any;
    expect(res.status).toBe(200);
    expect(body.data.entries).toHaveLength(2);
    expect(body.data.doneBy).toEqual(['Subin', 'Anu', 'Kattu', 'Luke', 'Meera']);
    expect(body.data.sheetUrl).toBe('https://docs.google.com/spreadsheets/d/sheet-1/edit#gid=7');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('explains a missing setup instead of crashing', async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`, { headers: await signedIn() }), { ...env(), GOOGLE_SERVICE_ACCOUNT: undefined });
    expect(res.status).toBe(500);
    expect((await res.json() as any).error).toContain('GOOGLE_SERVICE_ACCOUNT is not set');
  });

  it('turns a sheet the service account cannot open into a clear 502', async () => {
    vi.stubGlobal('fetch', fakeGoogle(() => new Response('{}', { status: 403 })).fetcher);
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`, { headers: await signedIn() }), env());
    expect(res.status).toBe(502);
    expect((await res.json() as any).error).toContain('is the sheet shared with the service account?');
  });

  it('distinguishes a disabled Sheets API from an unshared sheet on 403', async () => {
    vi.stubGlobal(
      'fetch',
      fakeGoogle(() => new Response(JSON.stringify({ error: { details: [{ reason: 'SERVICE_DISABLED' }] } }), { status: 403 })).fetcher,
    );
    const res = await worker.fetch(new Request(`${ORIGIN}/api/entries`, { headers: await signedIn() }), env());
    expect(res.status).toBe(502);
    expect((await res.json() as any).error).toContain('enable the Google Sheets API');
  });
});
