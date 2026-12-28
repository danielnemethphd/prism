import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { logError } from '@/lib/utils/logError';
import {
  MAX_PHOTO_BYTES,
  PHOTO_TYPES,
  photoImportEnabled,
  readMealPlanPhoto,
  type PhotoType,
} from '@/custom/mealplan/server';

/**
 * Reads a photo of a hand-written meal plan into meals for the Meals page to
 * show for review (custom, see src/custom/mealplan/README.md). Saves nothing:
 * the page adds the meals the user keeps through POST /api/meals.
 */

/** Whether photo import is set up, so the page can offer it. */
export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ photoEnabled: photoImportEnabled() });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;

  if (!photoImportEnabled()) {
    return NextResponse.json(
      { error: 'Photo import is off. Set ANTHROPIC_API_KEY in .env to turn it on.' },
      { status: 503 },
    );
  }

  const { rateLimitGuard } = await import('@/lib/cache/rateLimit');
  const limited = await rateLimitGuard(auth.userId, 'meal-plan-photo', 5, 60);
  if (limited) return limited;

  let photo: FormDataEntryValue | null;
  try {
    photo = (await request.formData()).get('photo');
  } catch {
    return NextResponse.json({ error: 'Send the photo as form data named "photo"' }, { status: 400 });
  }
  if (!(photo instanceof Blob)) {
    return NextResponse.json({ error: 'No photo sent' }, { status: 400 });
  }
  if (!(PHOTO_TYPES as readonly string[]).includes(photo.type)) {
    return NextResponse.json({ error: 'Use a JPEG, PNG, WebP or GIF photo' }, { status: 415 });
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: 'Photo is larger than 5 MB' }, { status: 413 });
  }

  try {
    const meals = await readMealPlanPhoto(Buffer.from(await photo.arrayBuffer()), photo.type as PhotoType);
    return NextResponse.json({ meals });
  } catch (error) {
    logError('[meal-plan-import] reading photo failed', error);
    return NextResponse.json({ error: 'Could not read the photo. Try again, or paste the text instead.' }, { status: 502 });
  }
}
