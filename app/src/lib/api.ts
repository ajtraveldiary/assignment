// Typed calls to the Worker's /api routes. Every response is { success, data, error }.
import type { Entry, EntryType, SheetStatus } from '../../shared/entries';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

interface Envelope<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: init.body ? { 'content-type': 'application/json' } : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    // A non-JSON reply (a proxy error page, say) falls through to the generic message below.
  }
  if (!res.ok || !body?.success || body.data === null) {
    throw new ApiError(res.status, body?.error ?? `The server replied ${res.status}.`);
  }
  return body.data;
}

const post = <T>(path: string, payload: unknown): Promise<T> => request<T>(path, { method: 'POST', body: JSON.stringify(payload) });

export interface EntriesPayload {
  readonly entries: Entry[];
  readonly doneBy: string[];
  readonly today: number;
  readonly sheetUrl: string;
}

export interface NewEntryInput {
  readonly details: string;
  readonly type: EntryType;
  readonly remarks: string;
  readonly deadline: number;
  readonly client: string;
  readonly amount: number;
  readonly doneBy: string;
  readonly status: SheetStatus;
}

export interface RowRef {
  readonly row: number;
  readonly details: string;
  readonly client: string;
}

export const api = {
  session: () => request<{ ok: true }>('/api/session'),
  login: (passcode: string) => post<{ ok: true }>('/api/login', { passcode }),
  logout: () => post<{ ok: true }>('/api/logout', {}),
  entries: () => request<EntriesPayload>('/api/entries'),
  save: (entries: readonly NewEntryInput[]) => post<{ rows: number[]; sheetUrl: string }>('/api/entries', { entries }),
  setStatus: (rows: readonly RowRef[], status: SheetStatus) => post<{ rows: number[]; status: SheetStatus }>('/api/status', { rows, status }),
};

export const toRowRef = (e: Entry): RowRef => ({ row: e.row, details: e.details, client: e.client });
