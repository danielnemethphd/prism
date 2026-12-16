/**
 * PATCH /api/soundboard/sounds/[id]: a parent changes a sound's name, emoji,
 * volume or shortcut key; storage's refusals come back as 400s.
 */
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAuth = jest.fn();
const mockRequireRole = jest.fn();
jest.mock('@/lib/auth', () => ({
  requireAuth: () => mockRequireAuth(),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));
jest.mock('@/lib/cache/rateLimit', () => ({ rateLimitGuard: jest.fn().mockResolvedValue(null) }));

const mockUpdate = jest.fn();
jest.mock('@/lib/soundboard/storage', () => {
  const actual = jest.requireActual('@/lib/soundboard/storage');
  return {
    SoundboardError: actual.SoundboardError,
    updateSound: (...args: unknown[]) => mockUpdate(...args),
    deleteSound: jest.fn(),
  };
});

import { PATCH } from '../sounds/[id]/route';

const params = { params: Promise.resolve({ id: 'abc' }) };
const patch = (body: unknown) =>
  PATCH(
    new NextRequest('http://prism.local/api/soundboard/sounds/abc', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    params,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockRequireAuth.mockResolvedValue({ userId: 'p1', role: 'parent' });
  mockRequireRole.mockReturnValue(null);
});

describe('PATCH /api/soundboard/sounds/[id]', () => {
  it('passes volume and shortcut key through to storage', async () => {
    mockUpdate.mockResolvedValue({ id: 'abc', name: 'Dog', volume: 0.5, key: 'd' });
    const res = await patch({ volume: 0.5, key: 'D' });
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith('abc', { name: undefined, emoji: undefined, volume: 0.5, key: 'D' });
    expect(await res.json()).toMatchObject({ volume: 0.5, key: 'd' });
  });

  it('is for someone who can change settings', async () => {
    mockRequireRole.mockReturnValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    expect((await patch({ volume: 0.2 })).status).toBe(403);
    expect(mockRequireRole).toHaveBeenCalledWith(expect.anything(), 'canModifySettings');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('returns a refused key with its message', async () => {
    const { SoundboardError } = jest.requireActual('@/lib/soundboard/storage');
    mockUpdate.mockRejectedValue(new SoundboardError('D already plays Dog', 400));
    const res = await patch({ key: 'd' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('D already plays Dog');
  });
});
