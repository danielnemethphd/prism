import { WebSocket as HeaderWebSocket } from 'undici';
import { nanitApiUrl } from './nanitApi';
import { keepaliveMessage, readResponse, streamingMessage } from './nanitProto';

/**
 * Keeps a Nanit camera sending while someone watches, and lets it stop after.
 *
 * The camera sends video to Nanit's servers only when a client asks it to, over
 * a WebSocket that has to stay open, and stops about 20 minutes after the last
 * time it was asked. So: open the socket for the first viewer, ask again every
 * few minutes, and when nobody has watched for a minute tell it to stop, which
 * frees one of the few viewer places the camera has for the family's phones.
 */
export const TICK_MS = 25_000;
export const ASK_AGAIN_MS = 5 * 60_000;
export const UNWATCHED_MS = 60_000;
const ANSWER_MS = 5_000;

/** Where to send the video, and the token that lets Prism ask. */
export type Push = { token: string; url: string };
type Socket = Pick<WebSocket, 'readyState' | 'send' | 'close' | 'addEventListener' | 'binaryType'>;
export type OpenSocket = (cameraUid: string, token: string) => Socket;

const openSocket: OpenSocket = (cameraUid, token) => new HeaderWebSocket(
  `${nanitApiUrl().replace(/^http/, 'ws')}/focus/cameras/${encodeURIComponent(cameraUid)}/user_connect`,
  { headers: { Authorization: `Bearer ${token}` } },
) as unknown as Socket;

const OPEN = 1;

export class NanitControl {
  private socket: Socket | null = null;
  private connecting: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private push: Push | null = null;
  private watchedAt = 0;
  private askedAt = 0;
  private requestId = 0;
  private waiting = new Map<number, (status: number | null) => void>();

  /** `renew` gives a fresh token when the camera has to be asked again. */
  constructor(private cameraUid: string, private renew: () => Promise<Push>, private open: OpenSocket = openSocket) {}

  /** Someone is still watching. */
  touch(): void {
    this.watchedAt = Date.now();
  }

  /**
   * Ask for the video. Resolves with the camera's answer, or null when none
   * came. Not an error either way: a camera already sending answers 403, and
   * the picture is there all the same.
   */
  start(push: Push): Promise<number | null> {
    this.touch();
    return this.begin(push);
  }

  private async begin(push: Push): Promise<number | null> {
    this.push = push;
    if (!this.timer) {
      this.timer = setInterval(() => { void this.tick(); }, TICK_MS);
      this.timer.unref?.();
    }
    if (!(await this.connected(push.token))) return null;
    return this.ask(push.url, true);
  }

  private async tick(): Promise<void> {
    const now = Date.now();
    if (now - this.watchedAt > UNWATCHED_MS) return this.stop();
    if (this.socket?.readyState === OPEN && now - this.askedAt < ASK_AGAIN_MS) {
      this.socket.send(keepaliveMessage());
      return;
    }
    try {
      await this.begin(await this.renew());
    } catch { /* offline: the next tick tries again */ }
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    // The camera has to be told the address it is sending to, or it keeps on.
    if (this.push && this.socket?.readyState === OPEN) await this.ask(this.push.url, false);
    // Someone may have started watching during that wait.
    if (this.timer) return;
    this.socket?.close();
    this.socket = null;
  }

  /** Two screens starting at once share one socket. */
  private connected(token: string): Promise<boolean> {
    if (this.socket?.readyState === OPEN) return Promise.resolve(true);
    this.connecting ??= this.connect(token).finally(() => { this.connecting = null; });
    return this.connecting;
  }

  private connect(token: string): Promise<boolean> {
    return new Promise((resolve) => {
      let socket: Socket;
      try {
        socket = this.open(this.cameraUid, token);
      } catch {
        resolve(false);
        return;
      }
      socket.binaryType = 'arraybuffer';
      const giveUp = setTimeout(() => { socket.close(); resolve(false); }, ANSWER_MS);
      const ended = () => {
        clearTimeout(giveUp);
        if (this.socket === socket) {
          this.socket = null;
          for (const done of [...this.waiting.values()]) done(null);
        }
        resolve(false);
      };
      socket.addEventListener('open', () => {
        clearTimeout(giveUp);
        this.socket = socket;
        resolve(true);
      });
      socket.addEventListener('message', (event) => {
        const { data } = event as MessageEvent;
        const answer = data instanceof ArrayBuffer ? readResponse(new Uint8Array(data)) : null;
        if (answer) this.waiting.get(answer.requestId)?.(answer.status);
      });
      socket.addEventListener('close', ended);
      socket.addEventListener('error', ended);
    });
  }

  private ask(url: string, on: boolean): Promise<number | null> {
    const id = ++this.requestId;
    if (on) this.askedAt = Date.now();
    return new Promise((resolve) => {
      const done = (status: number | null) => {
        clearTimeout(late);
        this.waiting.delete(id);
        resolve(status);
      };
      const late = setTimeout(() => done(null), ANSWER_MS);
      this.waiting.set(id, done);
      try {
        this.socket!.send(streamingMessage(id, url, on));
      } catch {
        done(null);
      }
    });
  }
}
