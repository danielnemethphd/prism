import { z } from 'zod';
import { guessCategory } from '@/custom/mealplan/categories';
import { normalize } from '@/custom/mealplan/shopping';

/** The household's staples (custom, see src/custom/shopping/README.md): only their names are saved. */
export const DEFAULT_STAPLES = ['Bread', 'Milk', 'Fruit', 'Veggies', 'Rice'];
/** Offered as one-tap additions, so nobody has to type on the wall. */
export const STAPLE_IDEAS = [
  'Cleaning supplies', 'Dishwasher detergent', 'Laundry detergent', 'Dish soap', 'Hand soap',
  'Paper towels', 'Toilet paper', 'Trash bags', 'Eggs', 'Butter', 'Cheese', 'Coffee',
];
export const MAX_STAPLES = 40;

export const stapleChangeSchema = z.object({
  op: z.enum(['add', 'remove']),
  name: z.string().trim().min(1).max(60),
});
export type StapleChange = z.infer<typeof stapleChangeSchema>;

/** The saved names; the defaults when nothing usable is saved. An empty list stays empty. */
export function readStaples(saved: unknown): string[] {
  const parsed = z.array(z.string()).max(MAX_STAPLES).safeParse(saved);
  return parsed.success ? parsed.data : DEFAULT_STAPLES;
}

export const sameName = (a: string, b: string) => normalize(a) === normalize(b);

export function changeStaples(staples: readonly string[], { op, name }: StapleChange): string[] {
  const others = staples.filter((s) => !sameName(s, name));
  if (op === 'remove') return others;
  return others.length < staples.length ? [...staples] : [...staples, name];
}

const EMOJI: Record<string, string> = {
  bread: '🍞', milk: '🥛', fruit: '🍎', veggies: '🥦', rice: '🍚', eggs: '🥚', butter: '🧈', cheese: '🧀', coffee: '☕',
  'toilet paper': '🧻', 'paper towels': '🧻', 'laundry detergent': '🧺', 'cleaning supplies': '🧹', 'trash bags': '🗑️',
};
const CATEGORY_EMOJI: Record<string, string> = {
  produce: '🥬', bakery: '🥖', meat: '🥩', dairy: '🥛', frozen: '🧊', pantry: '🥫', housewares: '🧽',
};

export function describeStaple(name: string): { category: string; emoji: string } {
  const category = guessCategory(name);
  return { category, emoji: EMOJI[normalize(name)] ?? CATEGORY_EMOJI[category] ?? '🛒' };
}
