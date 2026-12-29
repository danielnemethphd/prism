import { choreProfession, rankOf, skillGain, skillUps, totalSkills, updateLedger, type Completion } from '../professions';
import { applyChange, EMPTY_STATE, questChangeSchema } from '../state';

const dishes = { id: 'dishes', category: 'other', title: 'Cook dinner' };
const lawn = { id: 'lawn', category: 'yard', title: 'Mow the lawn' };
const did = (choreId: string, times: number, points = 0): Completion[] => Array.from({ length: times }, () => ({ memberId: 'emma', choreId, points }));
const base = { memberIds: ['emma'], chores: [dishes, lawn], picked: {} };

it('trains by category until someone picks', () => {
  expect(choreProfession({ category: 'laundry', title: 'Whites' }, undefined)).toBe('tailoring');
  expect(choreProfession({ category: 'laundry', title: 'Whites' }, 'cooking')).toBe('cooking');
  expect(choreProfession({ category: 'new upstream category', title: 'Mystery' }, undefined)).toBe('engineering');
});

it.each([
  ['Plan meals for the week', 'cooking'], ['Prep lunches', 'cooking'], ['Fix dinner', 'cooking'],
  ['Put away clothes', 'tailoring'], ['Pick up dry cleaning', 'tailoring'],
  ['Fix the kitchen sink', 'engineering'], ['Change the oil in the car', 'engineering'], ['Replace air filter', 'engineering'],
  ['Clean up after dinner', 'alchemy'], ['Wash the car', 'alchemy'],
  ['Buy dog food', 'trading'], ['Grocery run', 'trading'], ['Walk the dog', 'taming'], ['Water the plants', 'herbalism'],
  ['Yard work', 'herbalism'], ['Pay the car insurance', 'scribing'], ['Homework', 'scribing'],
])('reads "%s" as %s when the category does not say', (title, profession) => {
  expect(choreProfession({ category: 'other', title }, undefined)).toBe(profession);
  expect(choreProfession({ category: 'cleaning', title }, undefined)).toBe(profession);
});

it('leaves a chore with a clear category to that category', () => {
  expect(choreProfession({ category: 'pets', title: 'Give Rex dinner' }, undefined)).toBe('taming');
});

it('gives more skill for a chore that pays more, up to 5', () => {
  expect([0, 4, 5, 10, 500].map(skillGain)).toEqual([1, 1, 2, 3, 5]);
});

it('moves up a rank past each cap', () => {
  expect([0, 75, 76, 225, 300].map((s) => rankOf(s).name)).toEqual(['Apprentice', 'Apprentice', 'Journeyman', 'Expert', 'Artisan']);
});

it('adds up each profession and stops at 300', () => {
  const ledger = updateLedger({}, { ...base, completions: [...did('dishes', 3, 5), ...did('lawn', 400)] });
  expect(totalSkills(ledger)).toEqual({ emma: { cooking: 6, herbalism: 300 } });
});

it('takes skill back for an undone tick, and keeps it when the chore is deleted', () => {
  const two = updateLedger({}, { ...base, completions: did('dishes', 2) });
  const one = updateLedger(two, { ...base, completions: did('dishes', 1) });
  expect(totalSkills(one).emma).toEqual({ cooking: 1 });
  const gone = updateLedger(two, { ...base, chores: [lawn], completions: [] });
  expect(totalSkills(gone).emma).toEqual({ cooking: 2 });
});

it('moves a chore’s skill with it when its profession changes', () => {
  const state = applyChange(EMPTY_STATE, { op: 'profession', ref: 'chore:dishes', profession: 'alchemy' });
  const ledger = updateLedger({}, { ...base, picked: state.professions, completions: did('dishes', 2) });
  expect(totalSkills(ledger).emma).toEqual({ alchemy: 2 });
  expect(questChangeSchema.safeParse({ op: 'profession', ref: 'task:a', profession: 'alchemy' }).success).toBe(false);
});

it('reports only what went up', () => {
  expect(skillUps({ emma: { cooking: 2, trading: 5 } }, { emma: { cooking: 3, trading: 4 } })).toEqual([{ memberId: 'emma', profession: 'cooking', skill: 3 }]);
});
