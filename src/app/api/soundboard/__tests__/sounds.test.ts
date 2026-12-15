/**
 * The soundboard API's guard rails: who may read, who may change the board,
 * and what an upload must be. Storage itself is covered in custom/soundboard.
 */
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAuth = jest.fn();
const mockRequireRole = jest.fn();
const mockGetDisplayAuth = jest.fn();
jest.mock('@/lib/auth', () => ({
  requireAuth: () => mockRequireAuth(),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
  getDisplayAuth: () => mockGetDisplayAuth(),
}));
jest.mock('@/lib/cache/rateLimit', () => ({ rateLimitGuard: jest.fn().mockResolvedValue(null) }));

const mockAdd = jest.fn();
const mockList = jest.fn();
jest.mock('@/custom/soundboard/storage', () => {
  const actual = jest.requireActual('@/custom/soundboard/storage');
  return {
    SoundboardError: actual.SoundboardError,
    addSound: (...args: unknown[]) => mockAdd(...args),
    listSounds: () => mockList(),
  };
});

import { GET, POST } from '../sounds/route';

const parent = { userId: 'p1', role: 'parent' };

function upload(file?: Blob, name = 'Dog') {
  const form = new FormData();
  if (file) form.append('file', file, 'dog.wav');
  form.append('name', name);
  form.append('emoji', '🐶');
  return new NextRequest('http://prism.local/api/soundboard/sounds', { method: 'POST', body: form });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRequireAuth.mockResolvedValue(parent);
  mockRequireRole.mockReturnValue(null);
});

describe('GET /api/soundboard/sounds', () => {
  it('needs the display or a session', async () => {
    mockGetDisplayAuth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
  });

  it('lists the board', async () => {
    mockGetDisplayAuth.mockResolvedValue({ userId: 'd', role: 'guest' });
    mockList.mockResolvedValue([{ id: 'x', name: 'Dog' }]);
    const res = await GET();
    expect(await res.json()).toEqual({ sounds: [{ id: 'x', name: 'Dog' }] });
  });
});

describe('POST /api/soundboard/sounds', () => {
  it('lets only someone who can change settings add sounds', async () => {
    mockRequireRole.mockReturnValue(NextResponse.json({ error: 'Forbidden' }, { status: 403 }));
    const res = await POST(upload(new Blob([new Uint8Array(32)])));
    expect(res.status).toBe(403);
    expect(mockRequireRole).toHaveBeenCalledWith(parent, 'canModifySettings');
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('asks for a file', async () => {
    expect((await POST(upload())).status).toBe(400);
  });

  it('turns away a file over 5 MB before reading it', async () => {
    const res = await POST(upload(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)])));
    expect(res.status).toBe(413);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('passes storage rejections through with their message', async () => {
    const { SoundboardError } = jest.requireActual('@/custom/soundboard/storage');
    mockAdd.mockRejectedValue(new SoundboardError('Use an MP3, OGG, WAV, M4A or WebM audio file', 400));
    const res = await POST(upload(new Blob([new Uint8Array(32)])));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/MP3/);
  });

  it('stores an upload and returns the new sound', async () => {
    mockAdd.mockResolvedValue({ id: 'new', name: 'Dog' });
    const res = await POST(upload(new Blob([new Uint8Array(32)])));
    expect(res.status).toBe(201);
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'Dog', emoji: '🐶' }));
  });
});
