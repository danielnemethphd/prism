/**
 * Tests for /api/meal-plan-import (custom): photo import is off without a key,
 * checks the upload, and returns what Claude read without saving anything.
 */
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAuth = jest.fn();
jest.mock('@/lib/auth', () => ({ requireAuth: () => mockRequireAuth() }));
jest.mock('@/lib/cache/rateLimit', () => ({ rateLimitGuard: jest.fn().mockResolvedValue(null) }));
jest.mock('@/lib/utils/logError', () => ({ logError: jest.fn() }));

const mockRead = jest.fn();
jest.mock('@/custom/mealplan/server', () => ({
  ...jest.requireActual('@/custom/mealplan/server'),
  readMealPlanPhoto: (...a: unknown[]) => mockRead(...a),
}));

import { GET, POST } from '../route';

function upload(type: string, bytes = 10): NextRequest {
  const body = new FormData();
  body.append('photo', new Blob([new Uint8Array(bytes)], { type }), 'plan');
  return new NextRequest('http://localhost/api/meal-plan-import', { method: 'POST', body });
}

describe('/api/meal-plan-import', () => {
  const key = process.env.ANTHROPIC_API_KEY;
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ userId: 'u1' });
    process.env.ANTHROPIC_API_KEY = 'test-key';
  });
  afterAll(() => {
    if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = key;
  });

  it('says whether photo import is on', async () => {
    expect(await (await GET()).json()).toEqual({ photoEnabled: true });
    delete process.env.ANTHROPIC_API_KEY;
    expect(await (await GET()).json()).toEqual({ photoEnabled: false });
  });

  it('needs sign-in', async () => {
    mockRequireAuth.mockResolvedValue(NextResponse.json({ error: 'no' }, { status: 401 }));
    expect((await POST(upload('image/jpeg'))).status).toBe(401);
  });

  it('refuses photos when no key is set', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    expect((await POST(upload('image/jpeg'))).status).toBe(503);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('refuses files that are not images', async () => {
    expect((await POST(upload('application/pdf'))).status).toBe(415);
    expect(mockRead).not.toHaveBeenCalled();
  });

  it('returns the meals read from the photo', async () => {
    const meals = [{ dayOfWeek: 'monday', mealType: 'dinner', name: 'Tacos' }];
    mockRead.mockResolvedValue(meals);
    const res = await POST(upload('image/jpeg'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ meals });
    expect(mockRead).toHaveBeenCalledWith(expect.any(Buffer), 'image/jpeg');
  });

  it('reports a failed read without crashing', async () => {
    mockRead.mockRejectedValue(new Error('refusal'));
    expect((await POST(upload('image/png'))).status).toBe(502);
  });
});
