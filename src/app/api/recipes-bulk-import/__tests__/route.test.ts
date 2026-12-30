/**
 * Tests for POST /api/recipes-bulk-import (custom): needs the recipes role,
 * checks the body, and passes the recipes to insertRecipes.
 */
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAuth = jest.fn();
const mockRequireRole = jest.fn();
jest.mock('@/lib/auth', () => ({
  requireAuth: () => mockRequireAuth(),
  requireRole: (...a: unknown[]) => mockRequireRole(...a),
}));
jest.mock('@/lib/cache/rateLimit', () => ({ rateLimitGuard: jest.fn().mockResolvedValue(null) }));
jest.mock('@/lib/utils/logError', () => ({ logError: jest.fn() }));
const mockInsert = jest.fn();
jest.mock('@/custom/recipes/server', () => ({ insertRecipes: (...a: unknown[]) => mockInsert(...a) }));

import { POST } from '../route';

const post = (body: unknown) => new NextRequest('http://localhost/api/recipes-bulk-import', {
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
});
const tacos = { name: 'Tacos', ingredients: [{ text: '8 tortillas' }], servings: 4 };

describe('POST /api/recipes-bulk-import', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ userId: 'u1' });
    mockRequireRole.mockReturnValue(null);
  });

  it('needs permission to manage recipes', async () => {
    mockRequireRole.mockReturnValue(NextResponse.json({ error: 'no' }, { status: 403 }));
    expect((await POST(post({ recipes: [tacos] }))).status).toBe(403);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('rejects an empty or malformed body', async () => {
    expect((await POST(post({ recipes: [] }))).status).toBe(400);
    expect((await POST(post({ recipes: [{ name: ' ', ingredients: [] }] }))).status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('saves the recipes and reports what was skipped', async () => {
    mockInsert.mockResolvedValue({ added: 1, skipped: ['Lasagne'] });
    const res = await POST(post({ recipes: [tacos, { name: 'Lasagne', ingredients: [] }] }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ added: 1, skipped: ['Lasagne'] });
    expect(mockInsert).toHaveBeenCalledWith('u1', [tacos, { name: 'Lasagne', ingredients: [] }]);
  });
});
