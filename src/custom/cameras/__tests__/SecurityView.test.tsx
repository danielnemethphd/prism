/**
 * @jest-environment jsdom
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { navCacheInvalidate } from '@/lib/utils/navCache';
import { RING_LIMIT_MS } from '../CameraPanel';
import { FIRST_PICTURE_MS, FROZEN_MS, needsPlaylist } from '../LiveVideo';
import { SecurityView } from '../SecurityView';
import { NOT_CONNECTED, type CamerasResponse } from '../types';

jest.mock('@/components/ui/use-toast', () => ({ toast: jest.fn() }));
jest.mock('@/components/layout/PageWrapper', () => ({ PageWrapper: ({ children }: { children: unknown }) => children }));
jest.mock('@/components/providers', () => ({
  useAuth: () => ({ activeUser: null, requireAuth: async () => ({ id: 'u1', role: 'parent' }) }),
}));

const ON = { connected: true, needsSignIn: false, choices: [{ id: '1', name: 'Nursery' }], chosenId: '1' };
let state: CamerasResponse;
let fetchMock: jest.Mock;
beforeEach(() => {
  navCacheInvalidate(/.*/);
  state = { mayWatch: true, videoService: true, cameras: { nanit: ON, ring: ON } };
  fetchMock = jest.fn(async () => ({ ok: true, json: async () => state }));
  global.fetch = fetchMock as unknown as typeof fetch;
  HTMLMediaElement.prototype.play = jest.fn(async () => undefined);
  HTMLMediaElement.prototype.load = jest.fn();
});
afterEach(() => { jest.useRealTimers(); });

const watch = async (name: RegExp) => {
  jest.useFakeTimers();
  const button = await screen.findByRole('button', { name });
  fireEvent.click(button);
  return screen.getByLabelText('Live video') as HTMLVideoElement;
};
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

it('plays nothing until it is tapped, and lets go of the camera on Stop', async () => {
  render(<SecurityView />);
  await screen.findByRole('button', { name: /Watch Nanit/ });
  expect(screen.queryByLabelText('Live video')).toBeNull();
  const video = await watch(/Watch Nanit/);
  expect(video.src).toContain('/api/cameras/nanit/stream.mp4');
  expect(video.muted).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  expect(video.hasAttribute('src')).toBe(false);
  expect(screen.getByRole('button', { name: /Watch Nanit/ })).toBeTruthy();
});

it('covers a picture that has frozen and asks the camera again', async () => {
  render(<SecurityView />);
  const video = await watch(/Watch Nanit/);
  const first = video.src;
  expect(screen.getByRole('status').textContent).toContain('Connecting');
  video.currentTime = 1;
  await wait(1_000);
  expect(screen.queryByRole('status')).toBeNull();
  await wait(FROZEN_MS + 1_000);
  expect(screen.getByRole('status').textContent).toContain('No live picture');
  await wait(1_000);
  expect(video.src).not.toBe(first);
});

it('gives the first picture longer', async () => {
  render(<SecurityView />);
  await watch(/Watch Nanit/);
  await wait(FIRST_PICTURE_MS - 1_000);
  expect(screen.getByRole('status').textContent).toContain('Connecting');
});

it('stops the doorbell after five minutes, but not the baby monitor', async () => {
  render(<SecurityView />);
  await watch(/Watch Ring/);
  fireEvent.click(screen.getByRole('button', { name: /Watch Nanit/ }));
  expect(screen.getAllByLabelText('Live video')).toHaveLength(2);
  await wait(RING_LIMIT_MS);
  expect((screen.getByLabelText('Live video') as HTMLVideoElement).src).toContain('/nanit/');
  expect(screen.getByText(/Stopped after 5 minutes/)).toBeTruthy();
});

it('lets go of both cameras when the page is left', async () => {
  const page = render(<SecurityView />);
  await watch(/Watch Ring/);
  fireEvent.click(screen.getByRole('button', { name: /Watch Nanit/ }));
  const videos = screen.getAllByLabelText('Live video');
  page.unmount();
  expect(videos.map((v) => v.hasAttribute('src'))).toEqual([false, false]);
});

it('holds the screensaver off while it plays, without counting as someone at the screen', async () => {
  const moved = jest.fn(() => localStorage.setItem('prism-last-activity', 'now'));
  window.addEventListener('mousemove', moved);
  localStorage.setItem('prism-last-activity', '5');
  render(<SecurityView />);
  await watch(/Watch Nanit/);
  await wait(16_000);
  expect(moved).toHaveBeenCalled();
  expect(localStorage.getItem('prism-last-activity')).toBe('5');
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  moved.mockClear();
  await wait(60_000);
  expect(moved).not.toHaveBeenCalled();
  window.removeEventListener('mousemove', moved);
});

it('offers a parent to allow the screen when it may not watch', async () => {
  state = { mayWatch: false, videoService: true, cameras: { nanit: NOT_CONNECTED, ring: NOT_CONNECTED } };
  render(<SecurityView />);
  const allow = await screen.findByRole('button', { name: 'Always show here' });
  expect(screen.queryByText('Nanit')).toBeNull();
  fireEvent.click(allow);
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/cameras/screen', { method: 'POST' }));
});

it('says what is missing: the service, the account, or a new sign-in', async () => {
  state = { ...state, videoService: false };
  const first = render(<SecurityView />);
  expect(await screen.findAllByText(/video service is not running/)).toHaveLength(2);
  first.unmount();
  navCacheInvalidate(/.*/);
  state = { mayWatch: true, videoService: true, cameras: { nanit: { ...ON, needsSignIn: true }, ring: NOT_CONNECTED } };
  render(<SecurityView />);
  expect(await screen.findByRole('button', { name: 'Sign in again' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Set up' }));
  expect(await screen.findByLabelText('Ring password')).toBeTruthy();
});

it('uses the playlist on Safari and iPhones only', () => {
  const chrome = 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
  expect([needsPlaylist(chrome), needsPlaylist(iphone)]).toEqual([false, true]);
});
