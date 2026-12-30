import { choreProfession, rankOf, skillGain, skillUps, taskProfession, taskSkillGain, totalSkills, updateLedger, type Completion, type Trainer } from '../professions';
import { applyChange, EMPTY_STATE, questChangeSchema } from '../state';

const dishes: Trainer = { id: 'dishes', trains: 'cooking' };
const lawn: Trainer = { id: 'lawn', trains: 'herbalism' };
const did = (id: string, times: number, skill = 1): Completion[] => Array.from({ length: times }, () => ({ memberId: 'emma', id, skill }));
const base = { memberIds: ['emma'], trainers: [dishes, lawn] };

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
  const ledger = updateLedger({}, { ...base, completions: [...did('dishes', 3, 2), ...did('lawn', 400)] });
  expect(totalSkills(ledger)).toEqual({ emma: { cooking: 6, herbalism: 300 } });
});

it('takes skill back for an undone tick, and keeps it when the chore is deleted', () => {
  const two = updateLedger({}, { ...base, completions: did('dishes', 2) });
  const one = updateLedger(two, { ...base, completions: did('dishes', 1) });
  expect(totalSkills(one).emma).toEqual({ cooking: 1 });
  const gone = updateLedger(two, { ...base, trainers: [lawn], completions: [] });
  expect(totalSkills(gone).emma).toEqual({ cooking: 2 });
});

it('moves a chore’s skill with it when its profession changes, and drops it for none', () => {
  const now = (trains: Trainer['trains']) => totalSkills(updateLedger({}, { ...base, trainers: [{ id: 'dishes', trains }], completions: did('dishes', 2) })).emma;
  expect(now('alchemy')).toEqual({ alchemy: 2 });
  expect(now('none')).toEqual({});
});

describe('tasks', () => {
  it('reads the title, then the category, and trains nothing when neither says', () => {
    expect(taskProfession({ title: 'Fix leaky faucet', category: 'Errands' }, undefined)).toBe('engineering');
    expect(taskProfession({ title: 'Library', category: 'Errands' }, undefined)).toBe('trading');
    expect(taskProfession({ title: 'Call Grandma' }, undefined)).toBe('none');
    expect(taskProfession({ title: 'Fix leaky faucet' }, 'none')).toBe('none');
  });

  it('gives more skill for a higher priority', () => {
    expect([taskSkillGain('low'), taskSkillGain(null), taskSkillGain('medium'), taskSkillGain('high')]).toEqual([1, 2, 2, 3]);
  });
});

it('takes a pick for a task or a chore, not for an event', () => {
  const change = (ref: string) => questChangeSchema.safeParse({ op: 'profession', ref, profession: 'none' }).success;
  expect([change('task:a'), change('chore:a'), change('event:a')]).toEqual([true, true, false]);
  expect(applyChange(EMPTY_STATE, { op: 'profession', ref: 'task:a', profession: 'cooking' }).professions).toEqual({ 'task:a': 'cooking' });
});

it('adds up halves and thirds before rounding down', () => {
  const total = (times: number, skill: number) => totalSkills(updateLedger({}, { ...base, completions: did('dishes', times, skill) })).emma;
  expect([total(1, 0.5), total(2, 0.5), total(3, 1 / 3), total(3, 1.5)]).toEqual([{ cooking: 0 }, { cooking: 1 }, { cooking: 1 }, { cooking: 4 }]);
});

it('reports only what went up', () => {
  expect(skillUps({ emma: { cooking: 2, trading: 5 } }, { emma: { cooking: 3, trading: 4 } })).toEqual([{ memberId: 'emma', profession: 'cooking', skill: 3 }]);
});
