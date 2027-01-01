import { randomUUID } from 'node:crypto';
import { CameraError, SignInNeededError } from './errors';
import { nanitFeeds, nanitRefresh, nanitSignIn, tokenExpiry } from './nanitApi';
import { NanitControl, type Push } from './nanitControl';
import { RingBlockedError, ringSignIn } from './ringAuth';
import { chosenFeed, deleteAccount, loadAccount, saveAccount, type Account, type Feed } from './store';
import { CAMERA_IDS, NOT_CONNECTED, type CameraId, type CameraStatus } from './types';
import { nanitSource, ringDevices, ringSource, setSource, videoServiceRunning } from './videoService';

/** A Nanit token lasts about an hour; one this close to its end is renewed first. */
const RENEW_BEFORE_MS = 10 * 60_000;
/** How long Prism asks Ring nothing after Ring turned it away. */
export const RING_REST_MS = 60 * 60_000;
const nanitMediaUrl = () => process.env.NANIT_MEDIA_URL || 'rtmps://media-secured.nanit.com/nanit';

/** Kept on globalThis: each route gets its own copy of this module. */
type Shared = { queue: Partial<Record<CameraId, Promise<unknown>>>; controls: Map<string, NanitControl>; ringRestUntil: number; ringHardwareId: string };
const shared = globalThis as unknown as { prismCameras?: Shared };
const state: Shared = (shared.prismCameras ??= { queue: {}, controls: new Map(), ringRestUntil: 0, ringHardwareId: randomUUID() });

/**
 * One at a time for each account. Both hand out a new token with every renewal
 * and drop the old one, so two screens renewing at once would sign Prism out.
 */
function inTurn<T>(camera: CameraId, work: () => Promise<T>): Promise<T> {
  const run = (state.queue[camera] ?? Promise.resolve()).then(work, work);
  state.queue[camera] = run.catch(() => undefined);
  return run;
}

/**
 * A screen that is playing retries every 20 seconds, which would keep a block
 * by Ring going, so after one nothing is sent for a while.
 */
async function askRing<T>(ask: () => Promise<T>): Promise<T> {
  if (Date.now() < state.ringRestUntil) throw new RingBlockedError();
  try {
    return await ask();
  } catch (error) {
    if (error instanceof RingBlockedError) state.ringRestUntil = Date.now() + RING_REST_MS;
    throw error;
  }
}

export async function cameraStatuses(): Promise<Record<CameraId, CameraStatus>> {
  const entries = await Promise.all(CAMERA_IDS.map(async (camera) => {
    const account = await loadAccount(camera);
    return [camera, account ? {
      connected: true,
      needsSignIn: account.needsSignIn,
      choices: account.feeds.map(({ id, name }) => ({ id, name })),
      chosenId: chosenFeed(account)?.id ?? null,
    } : NOT_CONNECTED] as const;
  }));
  return Object.fromEntries(entries) as Record<CameraId, CameraStatus>;
}

export { videoServiceRunning };

export type SignInInput = { email: string; password: string; code?: string; mfaToken?: string };
export type SignInResult = { connected: true } | { needsCode: string; mfaToken?: string };

export function signIn(camera: CameraId, input: SignInInput): Promise<SignInResult> {
  return inTurn(camera, async () => {
    const keep = (feeds: Feed[], previous: { chosenId: string | null } | null) => ({
      feeds, needsSignIn: false,
      chosenId: feeds.find((f) => f.id === previous?.chosenId)?.id ?? feeds[0]!.id,
    });
    // A row that can no longer be read (a changed encryption key) is replaced.
    if (camera === 'nanit') {
      const answer = await nanitSignIn(input);
      if ('mfaToken' in answer) {
        return { needsCode: input.code ? 'That code did not work. Enter the newest one.' : 'Enter the code Nanit sent you.', mfaToken: answer.mfaToken };
      }
      const feeds = await nanitFeeds(answer.secret.accessToken);
      if (feeds.length === 0) throw new CameraError('There is no camera on that Nanit account.');
      await saveAccount('nanit', { secret: answer.secret, ...keep(feeds, await loadAccount('nanit').catch(() => null)) });
      return { connected: true };
    }
    const signedIn = await askRing(() => ringSignIn(input, state.ringHardwareId));
    if ('needsCode' in signedIn) return signedIn;
    const answer = await askRing(() => ringDevices(signedIn.refreshToken));
    await saveAccount('ring', { secret: { refreshToken: answer.refreshToken }, ...keep(answer.feeds, await loadAccount('ring').catch(() => null)) });
    return { connected: true };
  });
}

export function chooseFeed(camera: CameraId, id: string): Promise<boolean> {
  return inTurn(camera, async () => {
    const account = await loadAccount(camera);
    if (!account?.feeds.some((f) => f.id === id)) return false;
    await saveAccount(camera, { ...account, chosenId: id });
    return true;
  });
}

export function disconnect(camera: CameraId): Promise<void> {
  return inTurn(camera, async () => {
    if (camera === 'nanit') {
      await Promise.all([...state.controls.values()].map((c) => c.stop()));
      state.controls.clear();
    }
    await deleteAccount(camera);
  });
}

/** Runs `work` on the account, and records it when the account turns Prism away. */
async function withAccount<C extends CameraId, T>(camera: C, work: (account: Account<C>) => Promise<T>): Promise<T> {
  const account = await loadAccount(camera);
  if (!account || account.needsSignIn) throw new SignInNeededError();
  try {
    return await work(account);
  } catch (error) {
    if (error instanceof SignInNeededError) await saveAccount(camera, { ...account, needsSignIn: true });
    throw error;
  }
}

function nanitPush(): Promise<Push & { feed: Feed }> {
  return inTurn('nanit', () => withAccount('nanit', async (account) => {
    const feed = chosenFeed(account);
    if (!feed) throw new CameraError('No Nanit camera is chosen.');
    let { secret } = account;
    if (tokenExpiry(secret.accessToken) - Date.now() < RENEW_BEFORE_MS) {
      secret = await nanitRefresh(secret);
      await saveAccount('nanit', { ...account, secret });
    }
    const url = `${nanitMediaUrl()}/${feed.id}.${secret.accessToken}`;
    await setSource('nanit', nanitSource(url));
    return { feed, token: secret.accessToken, url };
  }));
}

/** Gets a camera sending. `touch` is called for as long as someone watches. */
export async function prepareVideo(camera: CameraId): Promise<{ touch: () => void }> {
  if (camera === 'nanit') {
    const push = await nanitPush();
    const uid = push.feed.deviceId;
    let control = state.controls.get(uid);
    if (!control) {
      control = new NanitControl(uid, nanitPush);
      state.controls.set(uid, control);
    }
    await control.start(push);
    return { touch: () => control.touch() };
  }
  await inTurn('ring', () => withAccount('ring', async (account) => {
    // Renewing first gives a token nobody has used, to keep for next time. The
    // stream still names the old one: the service finds the session it has just
    // opened under it, and so does not renew a second time behind our back.
    const answer = await askRing(() => ringDevices(account.secret.refreshToken));
    const fresh = { ...account, feeds: answer.feeds, secret: { refreshToken: answer.refreshToken } };
    await saveAccount('ring', fresh);
    await setSource('ring', ringSource(chosenFeed(fresh)!, account.secret.refreshToken));
    await setSource('ring-aac', 'ffmpeg:ring#video=copy#audio=aac');
  }));
  return { touch: () => undefined };
}

/** An iPhone asks for the picture piece by piece; each piece says it is still there. */
export function watchingNanit(): void {
  for (const control of state.controls.values()) control.touch();
}
