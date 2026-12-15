// Signs in to Google as a service account (OAuth 2.0 JWT bearer flow) using Web Crypto.
import { z } from 'zod';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const TOKEN_LIFETIME_S = 3600;
const REFRESH_MARGIN_MS = 60_000;

const serviceAccountSchema = z.object({
  client_email: z.string().email(),
  private_key: z.string().includes('PRIVATE KEY'),
});
export type ServiceAccount = z.infer<typeof serviceAccountSchema>;

export class ConfigError extends Error {}
export class UpstreamError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function readServiceAccount(json: string | undefined): ServiceAccount {
  if (!json) throw new ConfigError('GOOGLE_SERVICE_ACCOUNT is not set');
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new ConfigError('GOOGLE_SERVICE_ACCOUNT is not valid JSON');
  }
  const result = serviceAccountSchema.safeParse(parsed);
  if (!result.success) throw new ConfigError('GOOGLE_SERVICE_ACCOUNT is missing client_email or private_key');
  return result.data;
}

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = (text: string): string => b64url(new TextEncoder().encode(text));

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\\n|\s/g, '');
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function signJwt(account: ServiceAccount, nowS: number): Promise<string> {
  const header = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64urlText(JSON.stringify({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: nowS, exp: nowS + TOKEN_LIFETIME_S }));
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(account.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${claims}`));
  return `${header}.${claims}.${b64url(new Uint8Array(signature))}`;
}

interface CachedToken {
  readonly email: string;
  readonly token: string;
  readonly expiresAt: number;
}
let cached: CachedToken | null = null;

/** Returns a cached access token, or fetches a new one shortly before the old one expires. */
export async function getAccessToken(account: ServiceAccount, fetcher: typeof fetch = fetch, now: number = Date.now()): Promise<string> {
  if (cached && cached.email === account.client_email && cached.expiresAt - REFRESH_MARGIN_MS > now) return cached.token;

  const assertion = await signJwt(account, Math.floor(now / 1000));
  const res = await fetcher(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new UpstreamError(`Google sign-in failed (${res.status})`, res.status);
  const body = z.object({ access_token: z.string(), expires_in: z.number() }).parse(await res.json());
  cached = { email: account.client_email, token: body.access_token, expiresAt: now + body.expires_in * 1000 };
  return body.access_token;
}

export function clearTokenCache(): void {
  cached = null;
}
