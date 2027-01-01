import type { Account } from '../store';
import type { CameraId } from '../types';

const rows: Partial<Record<CameraId, Account<CameraId>>> = {};
jest.mock('../store', () => ({
  chosenFeed: (a: Account<CameraId>) => a.feeds.find((f) => f.id === a.chosenId) ?? a.feeds[0] ?? null,
  loadAccount: async (c: CameraId) => structuredClone(rows[c] ?? null),
  saveAccount: async (c: CameraId, a: Account<CameraId>) => { rows[c] = structuredClone(a); },
  deleteAccount: async (c: CameraId) => { delete rows[c]; },
}));
const mockStart = jest.fn(async () => 200);
jest.mock('../nanitControl', () => ({
  NanitControl: class { start = mockStart; touch() {} async stop() {} },
}));

import { SignInNeededError } from '../errors';
import { cameraStatuses, chooseFeed, disconnect, prepareVideo, RING_REST_MS, signIn } from '../server';

const jwt = (seconds: number, mark = '') =>
  `h${mark}.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + seconds })).toString('base64url')}.s`;
const reply = (body: unknown, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

let calls: { url: URL; init?: RequestInit }[];
let answer: (url: URL, init?: RequestInit) => Response;
beforeEach(() => {
  calls = [];
  for (const k of Object.keys(rows)) delete rows[k as CameraId];
  mockStart.mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  global.fetch = jest.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, init });
    return answer(url, init);
  }) as unknown as typeof fetch;
});
const sources = () => calls.filter((c) => c.url.pathname === '/api/streams').map((c) => [c.url.searchParams.get('name'), c.url.searchParams.get('src')]);

describe('Nanit', () => {
  const account = (accessToken: string): Account<'nanit'> => ({
    secret: { accessToken, refreshToken: 'r0' }, feeds: [{ id: 'baby', deviceId: 'CAM', name: 'Nursery' }], chosenId: 'baby', needsSignIn: false,
  });

  it('asks for the code, then keeps the sign-in but not the password', async () => {
    const token = jwt(3600);
    answer = (url, init) => {
      if (url.pathname === '/babies') return reply({ babies: [{ uid: 'baby', camera_uid: 'CAM', name: 'Nursery' }, { uid: 'no-camera' }] });
      const body = JSON.parse(String(init?.body));
      return body.mfa_code ? reply({ access_token: token, refresh_token: 'r0' }) : reply({ mfa_token: 'm' }, 482);
    };
    const login = { email: 'alex@example.com', password: 'secret-pw' };
    expect(await signIn('nanit', login)).toMatchObject({ mfaToken: 'm' });
    expect(rows.nanit).toBeUndefined();
    expect(await signIn('nanit', { ...login, code: '1234', mfaToken: 'm' })).toEqual({ connected: true });
    expect(rows.nanit).toEqual(account(token));
    expect(JSON.stringify(rows)).not.toContain('secret-pw');
    expect((await cameraStatuses()).nanit).toEqual({ connected: true, needsSignIn: false, choices: [{ id: 'baby', name: 'Nursery' }], chosenId: 'baby' });
  });

  it('renews a token about to run out once, however many screens ask, and saves the new one', async () => {
    rows.nanit = account(jwt(30));
    const fresh = jwt(3600, '2');
    answer = (url) => url.pathname === '/tokens/refresh' ? reply({ access_token: fresh, refresh_token: 'r1' }) : reply('');
    await Promise.all([prepareVideo('nanit'), prepareVideo('nanit')]);
    expect(calls.filter((c) => c.url.pathname === '/tokens/refresh')).toHaveLength(1);
    expect(rows.nanit!.secret).toEqual({ accessToken: fresh, refreshToken: 'r1' });
    expect(sources()[0]).toEqual(['nanit', `ffmpeg:rtmps://media-secured.nanit.com/nanit/baby.${fresh}#video=copy#audio=copy`]);
  });

  it('asks for a new sign-in only when Nanit refuses the old one', async () => {
    rows.nanit = account(jwt(30));
    answer = () => reply({}, 503);
    await expect(prepareVideo('nanit')).rejects.toThrow('did not renew');
    expect(rows.nanit!.needsSignIn).toBe(false);
    answer = () => reply({}, 404);
    await expect(prepareVideo('nanit')).rejects.toBeInstanceOf(SignInNeededError);
    expect(rows.nanit!.needsSignIn).toBe(true);
  });

  it('never passes on an address that could add to the command line', async () => {
    rows.nanit = { ...account(jwt(3600)), feeds: [{ id: 'baby -i /etc/passwd', deviceId: 'CAM', name: 'x' }], chosenId: null };
    answer = () => reply('');
    await expect(prepareVideo('nanit')).rejects.toThrow('cannot use');
    expect(sources()).toEqual([]);
  });
});

describe('Ring', () => {
  const ringUrl = (id: string, token: string) => `ring:?${new URLSearchParams({ camera_id: id, device_id: `d${id}`, refresh_token: token })}`;
  const devices = (token: string) => reply({ sources: [
    { name: 'Front Door', url: ringUrl('1', token) }, { name: 'Front Door Snapshot', url: `${ringUrl('1', token)}&snapshot` },
    { name: 'Garden', url: ringUrl('2', token) },
  ] });

  it('signs in with a code and lists each camera once', async () => {
    answer = (url, init) => {
      if (url.pathname === '/api/ring') return devices('t1');
      const code = new Headers(init?.headers).get('2fa-code');
      if (!code) return reply({ tsv_state: 'sms', phone: 'xxx-01' }, 412);
      return code === '1' ? reply({ refresh_token: 'rt0' })
        : new Response('{}', { status: 400, headers: { 'WWW-Authenticate': 'Verification Code' } });
    };
    const login = { email: 'alex@example.com', password: 'pw' };
    expect(await signIn('ring', login)).toEqual({ needsCode: 'Enter the code Ring sent to xxx-01.' });
    expect(await signIn('ring', { ...login, code: '9' })).toEqual({ needsCode: 'That code did not work. Enter the newest one.' });
    expect(await signIn('ring', { ...login, code: '1' })).toEqual({ connected: true });
    // Every step gives Ring the same id, and the service is handed it with the token.
    const ids = calls.slice(0, 3).map((c) => new Headers(c.init?.headers).get('hardware_id'));
    expect(new Set(ids).size).toBe(1);
    expect(JSON.parse(atob(calls[3]!.url.searchParams.get('refresh_token')!))).toEqual({ rt: 'rt0', hid: ids[0] });
    expect(rows.ring!.secret).toEqual({ refreshToken: 't1' });
    expect((await cameraStatuses()).ring.choices.map((c) => c.name)).toEqual(['Front Door', 'Garden']);
    expect(await chooseFeed('ring', '2')).toBe(true);
    expect(await chooseFeed('ring', '9')).toBe(false);
    expect(rows.ring!.chosenId).toBe('2');
    await disconnect('ring');
    expect(rows.ring).toBeUndefined();
  });

  it('saves the token Ring hands back each time, and streams on the session just opened', async () => {
    rows.ring = { secret: { refreshToken: 'a+b=' }, feeds: [], chosenId: '2', needsSignIn: false };
    answer = (url) => url.pathname === '/api/ring' ? devices('c+d=') : reply('');
    await prepareVideo('ring');
    expect(calls[0]!.url.searchParams.get('refresh_token')).toBe('a+b=');
    expect(rows.ring!.secret).toEqual({ refreshToken: 'c+d=' });
    const [name, src] = sources()[0]!;
    expect(name).toBe('ring');
    const query = new URLSearchParams(src!.replace('ring:?', ''));
    expect(query.get('camera_id')).toBe('2');
    expect(decodeURIComponent(query.get('refresh_token')!)).toBe('a+b='); // the service decodes it twice
  });

  it('tells a refused sign-in from a service that is not running', async () => {
    rows.ring = { secret: { refreshToken: 't' }, feeds: [], chosenId: null, needsSignIn: false };
    answer = () => { throw new TypeError('fetch failed'); };
    await expect(prepareVideo('ring')).rejects.toThrow('not running');
    expect(rows.ring!.needsSignIn).toBe(false);
    answer = () => reply('auth request failed with status 401: {}', 500);
    await expect(prepareVideo('ring')).rejects.toBeInstanceOf(SignInNeededError);
    expect(rows.ring!.needsSignIn).toBe(true);
  });

  it.each([
    ['signing in', () => signIn('ring', { email: 'alex@example.com', password: 'pw' }), () => reply('406 Not Acceptable', 406)],
    ['playing', () => prepareVideo('ring'), () => reply('auth request failed with status 406: 406 Not Acceptable', 500)],
  ])('leaves Ring alone for a while once it is turned away when %s', async (_, ask, refusal) => {
    rows.ring = { secret: { refreshToken: 't' }, feeds: [], chosenId: null, needsSignIn: false };
    answer = refusal;
    const now = jest.spyOn(Date, 'now');
    await expect(ask()).rejects.toThrow('Wait a day');
    await expect(ask()).rejects.toThrow('Wait a day');
    await expect(prepareVideo('ring')).rejects.toThrow('Wait a day');
    expect(calls).toHaveLength(1);
    expect(rows.ring!.needsSignIn).toBe(false);
    now.mockReturnValue(Date.now() + RING_REST_MS + 1);
    await expect(ask()).rejects.toThrow('Wait a day');
    expect(calls).toHaveLength(2);
    (globalThis as unknown as { prismCameras: { ringRestUntil: number } }).prismCameras.ringRestUntil = 0;
    now.mockRestore();
  });
});
