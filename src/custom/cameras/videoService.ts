import { CameraError, SignInNeededError } from './errors';
import type { Feed } from './store';

/**
 * go2rtc, in the `cameras` container (docker-compose.yml): it takes a camera's
 * stream and hands it on as MP4 a browser can play. No port of it is published,
 * so only Prism can reach it, and Prism checks who is asking first.
 */
const serviceUrl = () => process.env.CAMERAS_SERVICE_URL || 'http://cameras:1984';

const NO_SERVICE = 'The video service is not running.';

async function call(path: string, query: Record<string, string>, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${serviceUrl()}${path}?${new URLSearchParams(query)}`, { cache: 'no-store', ...init });
  } catch (error) {
    if (init.signal?.aborted && (init.signal.reason as Error)?.name !== 'TimeoutError') throw error;
    throw new CameraError(NO_SERVICE);
  }
}

/** Its error text can hold a stream's address, and that holds a token. */
export function withoutTokens(text: string): string {
  return text.replace(/[\w.~+/=%-]{32,}/g, '[hidden]').slice(0, 300);
}

export async function videoServiceRunning(): Promise<boolean> {
  return call('/api', {}, { signal: AbortSignal.timeout(2_000) }).then((r) => r.ok, () => false);
}

/** Points a named stream at `source`. Whoever is already watching is not cut off. */
export async function setSource(name: string, source: string): Promise<void> {
  const res = await call('/api/streams', { name, src: source }, { method: 'PATCH', signal: AbortSignal.timeout(5_000) });
  if (!res.ok) throw new CameraError('The video service did not take the camera.');
}

/** Opens one of the service's video or playlist addresses. */
export function openVideo(path: string, query: Record<string, string>, signal: AbortSignal): Promise<Response> {
  return call(path, query, { signal });
}

type RingAnswer = { needsCode: string } | { feeds: Feed[]; refreshToken: string };

/**
 * Ring's sign-in, done by the service: with email and password (and then the
 * code Ring sends), or with the saved token. Ring hands out a new token each
 * time one is used and retires the old one, so the one returned must be saved.
 */
export async function ringDevices(
  auth: { email: string; password: string; code?: string } | { refresh_token: string },
): Promise<RingAnswer> {
  const query = Object.fromEntries(Object.entries(auth).filter(([, v]) => v)) as Record<string, string>;
  const res = await call('/api/ring', query, { signal: AbortSignal.timeout(40_000) });
  if (!res.ok) {
    const text = await res.text();
    if (/status 40[013]\b|2FA required/.test(text)) {
      throw new SignInNeededError('email' in auth ? 'Ring did not accept that email and password.' : undefined);
    }
    if (/status 429\b/.test(text)) throw new CameraError('Ring says too many tries. Wait a few minutes.');
    console.error('[cameras] Ring refused: %s', withoutTokens(text));
    throw new CameraError('Ring did not answer. Try again.');
  }
  const body = await res.json() as { needs_2fa?: boolean; prompt?: string; sources?: { name: string; url: string }[] };
  if (body.needs_2fa) return { needsCode: body.prompt || 'Enter the code Ring sent you.' };

  const sources = (body.sources ?? []).map(({ name, url }) => ({ name, query: new URLSearchParams(url.replace(/^ring:\?/, '')) }));
  const feeds = sources.filter((s) => !s.query.has('snapshot')).map(({ name, query: q }) => ({
    id: q.get('camera_id') ?? '', deviceId: q.get('device_id') ?? '', name: name || 'Ring',
  })).filter((f) => f.id && f.deviceId);
  const refreshToken = sources[0]?.query.get('refresh_token');
  if (!refreshToken || feeds.length === 0) throw new CameraError('There is no camera on that Ring account.');
  return { feeds, refreshToken };
}

/** The service decodes the token twice, so a `+` in it has to be encoded twice. */
export function ringSource(feed: Feed, refreshToken: string): string {
  const enc = encodeURIComponent;
  return `ring:?camera_id=${enc(feed.id)}&device_id=${enc(feed.deviceId)}&refresh_token=${enc(enc(refreshToken))}`;
}

/**
 * Nanit's stream, read by ffmpeg inside the service: go2rtc's own reader of
 * this kind of stream crashes on Nanit's (AlexxIT/go2rtc#2061). The address
 * becomes part of a command line there, so nothing but plain characters passes.
 */
export function nanitSource(pushUrl: string): string {
  if (!/^rtmps?:\/\/[\w.:~/-]+$/.test(pushUrl)) throw new CameraError('Nanit gave an address Prism cannot use.');
  return `ffmpeg:${pushUrl}#video=copy#audio=copy`;
}
