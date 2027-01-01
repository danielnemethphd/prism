import { CameraError, SignInNeededError } from './errors';

const authUrl = () => process.env.RING_AUTH_URL || 'https://oauth.ring.com/oauth/token';

/** Ring answers 406 or 429 when it has had enough of someone, and asking again can make that last longer. */
export class RingBlockedError extends CameraError {
  constructor() {
    super('Ring is turning Prism away for now. Wait a day, then try once.');
  }
}

/**
 * Ring's sign-in: email and password, and then the code Ring sends. Done here
 * and not by go2rtc because go2rtc gives Ring the same hardware id from every
 * home that runs it. Returns the token in go2rtc's own format, which holds the
 * id too, so go2rtc goes on using this home's.
 */
export async function ringSignIn(
  { email, password, code }: { email: string; password: string; code?: string },
  hardwareId: string,
): Promise<{ needsCode: string } | { refreshToken: string }> {
  const res = await fetch(authUrl(), {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'android:com.ringapp',
      hardware_id: hardwareId,
      '2fa-support': 'true',
      ...(code ? { '2fa-code': code } : {}),
    },
    body: JSON.stringify({ client_id: 'ring_official_android', scope: 'client', grant_type: 'password', username: email, password }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => { throw new CameraError('Prism could not reach Ring. Try again.'); });

  const body = await res.json().catch(() => null) as { refresh_token?: string; tsv_state?: string; phone?: string } | null;
  if (res.ok && body?.refresh_token) {
    return { refreshToken: Buffer.from(JSON.stringify({ rt: body.refresh_token, hid: hardwareId })).toString('base64') };
  }
  if (res.status === 412) {
    if (body?.tsv_state === 'totp') return { needsCode: 'Enter the code from your authenticator app.' };
    return { needsCode: body?.phone ? `Enter the code Ring sent to ${body.phone}.` : 'Enter the code Ring sent you.' };
  }
  if (res.status === 400 && res.headers.get('www-authenticate')?.includes('Verification Code')) {
    return { needsCode: 'That code did not work. Enter the newest one.' };
  }
  console.error('[cameras] Ring refused the sign-in with status %d', res.status);
  if (res.status === 406 || res.status === 429) throw new RingBlockedError();
  if ([400, 401, 403].includes(res.status)) throw new SignInNeededError('Ring did not accept that email and password.');
  throw new CameraError(`Ring did not answer (status ${res.status}). Try again later.`);
}
