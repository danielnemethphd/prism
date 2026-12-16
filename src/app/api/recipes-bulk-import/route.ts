import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, requireRole } from '@/lib/auth';
import { logError } from '@/lib/utils/logError';
import { MAX_BULK_RECIPES } from '@/custom/recipes/bulk';
import { insertRecipes } from '@/custom/recipes/server';

/**
 * Saves many recipes at once from the recipe bank file (custom, see
 * src/custom/recipes/README.md). The page parses the file and shows it for
 * review; this saves what it sends, skipping names already in the bank.
 */

const minutes = z.number().int().positive().max(10000).optional();
const BodySchema = z.object({
  recipes: z.array(z.object({
    name: z.string().trim().min(1).max(255),
    ingredients: z.array(z.object({
      text: z.string().max(500).optional(),
      heading: z.string().max(255).optional(),
    })).max(200),
    instructions: z.string().max(20000).optional(),
    prepTime: minutes,
    cookTime: minutes,
    servings: z.number().int().positive().max(1000).optional(),
  })).min(1).max(MAX_BULK_RECIPES),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const forbidden = requireRole(auth, 'canManageRecipes');
  if (forbidden) return forbidden;

  const { rateLimitGuard } = await import('@/lib/cache/rateLimit');
  const limited = await rateLimitGuard(auth.userId, 'recipes-bulk-import', 5, 60);
  if (limited) return limited;

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.issues }, { status: 400 });
  }

  try {
    return NextResponse.json(await insertRecipes(auth.userId, parsed.data.recipes), { status: 201 });
  } catch (error) {
    logError('[recipes-bulk-import] insert failed', error);
    return NextResponse.json({ error: 'Could not save the recipes' }, { status: 500 });
  }
}
