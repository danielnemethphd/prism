import { creditedAt, endStaleShares, questPeople, setShare, sharedRefs } from '../shares';
import { EMPTY_STATE, inheritRepeats } from '../state';

const REF = 'chore:dishes';
const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const shared = setShare(EMPTY_STATE, REF, ['emma', 'alex'], day(10));

it('puts the owner first, and drops the others once somebody else owns it', () => {
  expect(questPeople(shared, REF, 'alex')).toEqual(['alex', 'emma']);
  expect(questPeople(shared, REF, 'sophie')).toEqual(['sophie']);
  expect(questPeople(shared, REF, null)).toEqual([]);
});

it('splits only what was ticked while it was shared, by one of the group', () => {
  const alone = setShare(shared, REF, ['emma'], day(20));
  expect(creditedAt(alone, REF, 'emma', day(9))).toEqual(['emma']);
  expect(creditedAt(alone, REF, 'emma', day(15))).toEqual(['emma', 'alex']);
  expect(creditedAt(alone, REF, 'sophie', day(15))).toEqual(['sophie']);
  expect(creditedAt(alone, REF, 'emma', day(21))).toEqual(['emma']);
  expect(sharedRefs(alone)).toEqual([]);
});

it('remembers nothing when nothing changes', () => {
  expect(setShare(EMPTY_STATE, REF, ['emma'], day(1))).toBe(EMPTY_STATE);
  expect(setShare(shared, REF, ['alex', 'emma'], day(12))).toBe(shared);
});

it('ends a share when Prism gives it to somebody else, unless it was shared again since', () => {
  const end = (owner: string | null | undefined, state = shared) =>
    sharedRefs(endStaleShares(state, shared, new Map(owner === undefined ? [] : [[REF, owner]]), day(12)));
  expect(end('alex')).toEqual([REF]);
  expect(end('sophie')).toEqual([]);
  expect(end(null)).toEqual([]);
  expect(end(undefined)).toEqual([REF]);
  expect(end('sophie', setShare(shared, REF, ['sophie', 'emma'], day(11)))).toEqual([REF]);
});

it('passes a share to a repeating task’s next round, once', () => {
  const next = inheritRepeats(setShare(EMPTY_STATE, 'task:old', ['emma', 'alex'], day(1)), [{ id: 'new', repeatOfId: 'old' }]);
  expect(questPeople(next, 'task:new', 'emma')).toEqual(['emma', 'alex']);
  expect(questPeople(next, 'task:old', 'emma')).toEqual(['emma', 'alex']);
  const alone = setShare(next, 'task:new', ['emma'], day(2));
  expect(inheritRepeats(alone, [{ id: 'new', repeatOfId: 'old' }])).toBe(alone);
});
