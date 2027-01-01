import { CameraError, SignInNeededError } from './errors';
import type { Feed, NanitSecret } from './store';

/**
 * The parts of Nanit's own app API this needs: signing in with the emailed or
 * texted code, renewing the sign-in, and listing the babies. Nanit publishes no
 * API; this follows what the Home Assistant integration (wealthystudent/ha-nanit)
 * does. The variable is for tests, which point it at a stand-in.
 */
export const nanitApiUrl = () => process.env.NANIT_API_URL || 'https://api.nanit.com';

/** Nanit refuses other user agents. */
const HEADERS = {
  'Content-Type': 'application/json',
  'nanit-api-version': '1',
  'User-Agent': 'Nanit/767 CFNetwork/1498.700.2 Darwin/23.6.0',
};

type Json = Record<string, unknown>;

async function call(path: string, init: RequestInit): Promise<{ status: number; body: Json }> {
  let res: Response;
  try {
    res = await fetch(`${nanitApiUrl()}${path}`, {
      ...init, headers: { ...HEADERS, ...init.headers }, cache: 'no-store', signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new CameraError('Could not reach Nanit. Check the internet connection.');
  }
  const body = await res.json().catch(() => null);
  return { status: res.status, body: body && typeof body === 'object' ? body as Json : {} };
}

function tokensIn(body: Json): NanitSecret | null {
  const { access_token: accessToken, refresh_token: refreshToken } = body;
  return typeof accessToken === 'string' && typeof refreshToken === 'string' ? { accessToken, refreshToken } : null;
}

export type NanitSignIn = { secret: NanitSecret } | { mfaToken: string };

export async function nanitSignIn(input: {
  email: string; password: string; code?: string; mfaToken?: string;
}): Promise<NanitSignIn> {
  const { email, password, code, mfaToken } = input;
  const { status, body } = await call('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, ...(code && mfaToken ? { mfa_token: mfaToken, mfa_code: code } : {}) }),
  });
  const secret = tokensIn(body);
  if (secret) return { secret };
  // Status 482, Nanit's own: a code is on its way to the phone or inbox.
  if (typeof body.mfa_token === 'string') return { mfaToken: body.mfa_token };
  if (status === 429) throw new CameraError('Nanit says too many tries. Wait a few minutes.');
  if (status >= 500) throw new CameraError('Nanit is having trouble. Try again later.');
  throw new SignInNeededError(code ? 'Nanit did not accept that code.' : 'Nanit did not accept that email and password.');
}

export async function nanitRefresh(secret: NanitSecret): Promise<NanitSecret> {
  const { status, body } = await call('/tokens/refresh', {
    method: 'POST',
    headers: { Authorization: secret.accessToken },
    body: JSON.stringify({ refresh_token: secret.refreshToken }),
  });
  const next = tokensIn(body);
  if (next) return next;
  // Only a plain refusal means the sign-in is gone. An outage must not ask for it again.
  if (status === 401 || status === 404) throw new SignInNeededError();
  throw new CameraError('Nanit did not renew the sign-in. Trying again.');
}

export async function nanitFeeds(accessToken: string): Promise<Feed[]> {
  const { status, body } = await call('/babies', { headers: { Authorization: accessToken } });
  if (status === 401) throw new SignInNeededError();
  if (!Array.isArray(body.babies)) throw new CameraError('Nanit did not list its cameras. Try again.');
  return (body.babies as Json[]).flatMap((baby) =>
    typeof baby?.uid === 'string' && typeof baby.camera_uid === 'string' && baby.camera_uid
      ? [{ id: baby.uid, deviceId: baby.camera_uid, name: typeof baby.name === 'string' && baby.name ? baby.name : 'Nanit' }]
      : []);
}

/** When an access token runs out, in ms. Unreadable counts as already out, so it is renewed. */
export function tokenExpiry(accessToken: string): number {
  try {
    const { exp } = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString());
    return typeof exp === 'number' ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}
