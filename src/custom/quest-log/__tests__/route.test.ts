import { NextRequest, NextResponse } from 'next/server';

const mockGetDisplayAuth = jest.fn();
const mockRequireAuth = jest.fn();
const mockLoad = jest.fn();
const mockSave = jest.fn();
const mockAssign = jest.fn();
jest.mock('@/lib/auth', () => ({
  getDisplayAuth: () => mockGetDisplayAuth(),
  requireAuth: () => mockRequireAuth(),
  requireRole: jest.requireActual('@/lib/auth/requireAuth').requireRole,
}));
jest.mock('@/lib/auth/apiTokens', () => ({ validateApiToken: jest.fn() }));
jest.mock('@/lib/auth/session', () => ({ validateSession: jest.fn() }));
jest.mock('@/lib/db/client', () => ({ db: {} }));
jest.mock('@/lib/cache/rateLimit', () => ({ rateLimitGuard: async () => null }));
jest.mock('@/custom/quest-log/server', () => ({ loadQuestLog: () => mockLoad(), saveQuestChange: (c: unknown) => mockSave(c), assignQuest: (...a: unknown[]) => mockAssign(...a) }));

import { GET, PATCH } from '@/app/api/quest-log/route';

const EMMA = '4d7181d8-8812-4146-addc-a8d2c11a9131';
const ALEX = 'f92b109a-f353-4b55-bff9-9ab8907cfe4e';
const character = { class: 'mage', level: 12, skin: 'tan', hair: 'red', hairStyle: 'long' };
const patch = (body: unknown) => PATCH(new NextRequest('http://localhost/api/quest-log', { method: 'PATCH', body: JSON.stringify(body) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSave.mockResolvedValue({ untracked: [], difficulty: {}, characters: {}, professions: {}, shares: {} });
});

it('tells a locked wall nothing', async () => {
  mockGetDisplayAuth.mockResolvedValue(null);
  expect(await (await GET()).json()).toEqual({ state: { untracked: [], difficulty: {}, characters: {}, professions: {}, shares: {} }, party: [], skills: {} });
  expect(mockLoad).not.toHaveBeenCalled();
});

it('refuses a change from nobody and from a guest', async () => {
  const change = { op: 'track', ref: 'task:a', tracked: false };
  mockRequireAuth.mockResolvedValue(NextResponse.json({}, { status: 401 }));
  expect((await patch(change)).status).toBe(401);
  mockRequireAuth.mockResolvedValue({ userId: 'x', role: 'guest' });
  expect((await patch(change)).status).toBe(403);
  expect(mockSave).not.toHaveBeenCalled();
});

it('lets a child change quests and their own character, not a parent’s', async () => {
  mockRequireAuth.mockResolvedValue({ userId: EMMA, role: 'child' });
  expect((await patch({ op: 'track', ref: 'task:a', tracked: false })).status).toBe(200);
  expect((await patch({ op: 'character', memberId: EMMA, character })).status).toBe(200);
  expect((await patch({ op: 'character', memberId: ALEX, character })).status).toBe(403);
  expect(mockSave).toHaveBeenCalledTimes(2);
});

it('refuses a change it does not know', async () => {
  mockRequireAuth.mockResolvedValue({ userId: ALEX, role: 'parent' });
  expect((await patch({ op: 'wipe' })).status).toBe(400);
});

it('hands an assignment on with who asked, and passes back why not', async () => {
  const auth = { userId: EMMA, role: 'child' };
  mockRequireAuth.mockResolvedValue(auth);
  const assignment = { op: 'assign', ref: 'chore:a', memberIds: [EMMA] };
  mockAssign.mockResolvedValueOnce(null).mockResolvedValueOnce({ error: 'Somebody already has that quest', status: 409 });
  expect((await patch(assignment)).status).toBe(200);
  expect(mockAssign).toHaveBeenCalledWith(assignment, auth);
  expect((await patch(assignment)).status).toBe(409);
  expect((await patch({ ...assignment, ref: 'event:a' })).status).toBe(400);
});
