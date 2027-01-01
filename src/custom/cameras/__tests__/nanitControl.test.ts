import { ASK_AGAIN_MS, NanitControl, TICK_MS, UNWATCHED_MS } from '../nanitControl';
import { keepaliveMessage, readResponse, streamingMessage } from '../nanitProto';

const text = (data: Uint8Array) => Buffer.from(data).toString('latin1');

describe('nanitProto', () => {
  it('writes a start request the way protobuf would', () => {
    // Message{type: REQUEST, request: {id: 1, type: PUT_STREAMING,
    //   streaming: {id: MOBILE, status: STARTED, rtmp_url: "u"}}}
    expect([...streamingMessage(1, 'u', true)]).toEqual([8, 1, 18, 13, 8, 1, 16, 2, 34, 7, 8, 2, 16, 0, 26, 1, 117]);
    expect([...streamingMessage(1, 'u', false)][13]).toBe(1);
    expect([...keepaliveMessage()]).toEqual([8, 0]);
  });

  it('writes lengths over 127 in two bytes', () => {
    const long = streamingMessage(300, 'x'.repeat(400), true);
    expect(text(long).endsWith('x'.repeat(400))).toBe(true);
    expect(long[2]! * 1).toBe(18);
    expect((long[3]! & 0x7f) + long[4]! * 128).toBe(long.length - 5);
  });

  it('reads the status of an answer, and nothing from other messages', () => {
    expect(readResponse(Uint8Array.from([8, 2, 26, 7, 8, 1, 16, 2, 24, 200, 1]))).toEqual({ requestId: 1, status: 200 });
    expect(readResponse(keepaliveMessage())).toBeNull();
    expect(readResponse(streamingMessage(1, 'u', true))).toBeNull();
    expect(readResponse(Uint8Array.from([8, 2, 26, 90, 8]))).toBeNull();
  });
});

class FakeSocket extends EventTarget {
  readyState = 0;
  binaryType: BinaryType = 'blob';
  sent: Uint8Array[] = [];
  closed = false;
  constructor(readonly answer: boolean) {
    super();
    void Promise.resolve().then(() => { this.readyState = 1; this.dispatchEvent(new Event('open')); });
  }
  send(data: Uint8Array) {
    this.sent.push(data);
    if (this.answer && data[1] === 1) {
      const reply = Uint8Array.from([8, 2, 26, 7, 8, data[5]!, 16, 2, 24, 200, 1]).buffer;
      void Promise.resolve().then(() => this.dispatchEvent(new MessageEvent('message', { data: reply })));
    }
  }
  close() { this.closed = true; this.readyState = 3; this.dispatchEvent(new Event('close')); }
}

describe('NanitControl', () => {
  const push = { token: 't', url: 'rtmps://example.com/a.t' };
  const asks = (s: FakeSocket) => s.sent.filter((m) => m[1] === 1).map((m) => (m[13] === 0 ? 'start' : 'stop'));
  let sockets: FakeSocket[];
  let answer: boolean;
  const renew = jest.fn(async () => push);
  const make = () => new NanitControl('CAM', renew, () => {
    const socket = new FakeSocket(answer);
    sockets.push(socket);
    return socket as unknown as WebSocket;
  });

  beforeEach(() => { jest.useFakeTimers(); sockets = []; answer = true; renew.mockClear(); });
  afterEach(() => { jest.useRealTimers(); });

  it('opens one socket for two screens that start together', async () => {
    const control = make();
    expect(await Promise.all([control.start(push), control.start(push)])).toEqual([200, 200]);
    expect(sockets).toHaveLength(1);
    await control.stop();
  });

  it('keeps asking while someone watches, then tells the camera to stop', async () => {
    const control = make();
    await control.start(push);
    for (let t = 0; t <= ASK_AGAIN_MS; t += TICK_MS) {
      control.touch();
      await jest.advanceTimersByTimeAsync(TICK_MS);
    }
    expect(asks(sockets[0]!)).toEqual(['start', 'start']);
    expect(renew).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(UNWATCHED_MS + 2 * TICK_MS);
    expect(asks(sockets[0]!)).toEqual(['start', 'start', 'stop']);
    expect(sockets[0]!.closed).toBe(true);
    await jest.advanceTimersByTimeAsync(ASK_AGAIN_MS);
    expect(sockets).toHaveLength(1);
  });

  it('reconnects when the socket drops under a viewer', async () => {
    const control = make();
    await control.start(push);
    sockets[0]!.close();
    control.touch();
    await jest.advanceTimersByTimeAsync(TICK_MS);
    expect(sockets).toHaveLength(2);
    expect(asks(sockets[1]!)).toEqual(['start']);
    await control.stop();
  });

  it('does not hold the picture up for a camera that never answers', async () => {
    answer = false;
    const control = make();
    const started = control.start(push);
    await jest.advanceTimersByTimeAsync(5_000);
    expect(await started).toBeNull();
  });
});
