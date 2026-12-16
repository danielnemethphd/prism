import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { PLAN_DAYS, PLAN_MEAL_TYPES, type PlannedMeal } from './parse';

/**
 * Reads a photo of a hand-written meal plan with Claude (custom, see
 * src/custom/mealplan/README.md). Only on when ANTHROPIC_API_KEY is set in .env.
 */

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
export type PhotoType = typeof PHOTO_TYPES[number];
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // the Claude API's limit for one image

export function photoImportEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const PlanSchema = z.object({
  meals: z.array(z.object({
    dayOfWeek: z.enum(PLAN_DAYS),
    mealType: z.enum(PLAN_MEAL_TYPES),
    name: z.string(),
  })).max(100),
});

const PROMPT = `This is a photo of a family's weekly meal plan, usually hand-written.
List every meal it shows, with its day of the week and meal type.
- Write each meal's name as written, fixing only obvious spelling slips.
- If a day shows one meal with no label, it is dinner.
- Leave out days with nothing written, and anything that is not a meal (titles, dates, notes).
- If the photo shows no meal plan, return an empty list.`;

export async function readMealPlanPhoto(data: Buffer, mediaType: PhotoType): Promise<PlannedMeal[]> {
  const client = new Anthropic();
  const message = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    output_config: { effort: 'low', format: betaZodOutputFormat(PlanSchema) },
    // If Claude Opus 5.5 declines, the API retries on a model chosen for the case.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: mediaType, data: data.toString('base64') } },
        { type: 'text', text: PROMPT },
      ],
    }],
  });

  if (message.stop_reason === 'refusal' || !message.parsed_output) {
    throw new Error(`Claude could not read the photo (${message.stop_reason})`);
  }
  return message.parsed_output.meals
    .map((m) => ({ ...m, name: m.name.trim().slice(0, 255) }))
    .filter((m) => m.name);
}
