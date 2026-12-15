// Passcode lock: one shared passcode, remembered on the phone in a signed, HttpOnly cookie.

export const SESSION_COOKIE = 'ledger_session';
export const SESSION_DAYS = 90;
const SESSION_VERSION = 'v1';
const MIN_SECRET_LENGTH = 32;

const enc = new TextEncoder();

const b64url = (buf: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** Compares two strings in time that doesn't depend on where they differ. Hashing first evens out the lengths. */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function assertSecret(secret: string | undefined): string {
  if (!secret || secret.length < MIN_SECRET_LENGTH) throw new Error(`SESSION_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  return secret;
}

export async function createSession(secret: string, now: number = Date.now()): Promise<string> {
  const expires = now + SESSION_DAYS * 86_400_000;
  const payload = `${SESSION_VERSION}.${expires}`;
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifySession(token: string | null, secret: string, now: number = Date.now()): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== SESSION_VERSION) return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires <= now) return false;
  return safeEqual(parts[2], await hmac(secret, `${parts[0]}.${parts[1]}`));
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86_400}${secure ? '; Secure' : ''}`;
}

export function clearedCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

/**
 * Writes must come from this app's own pages: same Origin, JSON body.
 * Together with the SameSite=Strict cookie this blocks cross-site requests.
 */
export function isSameOriginJson(request: Request): boolean {
  const origin = request.headers.get('origin');
  const type = request.headers.get('content-type') ?? '';
  return origin === new URL(request.url).origin && type.toLowerCase().startsWith('application/json');
}
