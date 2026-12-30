import { applyChange, EMPTY_STATE, inheritRepeats, MAX_REFS, parseState, questChangeSchema, type QuestState } from '../state';

const character = { class: 'mage', level: 12, skin: 'tan', hair: 'red', hairStyle: 'long' } as const;

describe('parseState', () => {
  it('reads a missing or damaged row as nothing chosen', () => {
    for (const bad of [undefined, null, 'x', 4, []]) expect(parseState(bad)).toEqual(EMPTY_STATE);
  });

  it('keeps the good parts of a row with one damaged part', () => {
    expect(parseState({ untracked: ['task:a'], difficulty: { 'task:a': 'impossible' } }))
      .toEqual({ untracked: ['task:a'], difficulty: {}, characters: {}, professions: {}, shares: {} });
  });
});

describe('applyChange', () => {
  it('takes a quest off the home screen once, and puts it back', () => {
    const off = applyChange(applyChange(EMPTY_STATE, { op: 'track', ref: 'task:a', tracked: false }), { op: 'track', ref: 'task:a', tracked: false });
    expect(off.untracked).toEqual(['task:a']);
    expect(applyChange(off, { op: 'track', ref: 'task:a', tracked: true }).untracked).toEqual([]);
  });

  it('sets a difficulty and clears it again', () => {
    const hard = applyChange(EMPTY_STATE, { op: 'difficulty', ref: 'task:a', difficulty: 'deadly' });
    expect(hard.difficulty).toEqual({ 'task:a': 'deadly' });
    expect(applyChange(hard, { op: 'difficulty', ref: 'task:a', difficulty: null }).difficulty).toEqual({});
  });

  it('drops the oldest past the cap instead of growing for ever', () => {
    const full: QuestState = { ...EMPTY_STATE, untracked: Array.from({ length: MAX_REFS }, (_, i) => `task:${i}`) };
    const next = applyChange(full, { op: 'track', ref: 'task:new', tracked: false }).untracked;
    expect(next).toHaveLength(MAX_REFS);
    expect(next).not.toContain('task:0');
    expect(next).toContain('task:new');
  });
});

describe('questChangeSchema', () => {
  it('accepts the three changes', () => {
    expect(questChangeSchema.safeParse({ op: 'track', ref: 'event:abc-1', tracked: true }).success).toBe(true);
    expect(questChangeSchema.safeParse({ op: 'difficulty', ref: 'chore:abc', difficulty: null }).success).toBe(true);
    expect(questChangeSchema.safeParse({ op: 'character', memberId: '4d7181d8-8812-4146-addc-a8d2c11a9131', character }).success).toBe(true);
  });

  it('refuses anything else', () => {
    for (const bad of [
      { op: 'track', ref: 'recipe:1', tracked: true },
      { op: 'difficulty', ref: 'task:1', difficulty: 'epic' },
      { op: 'character', memberId: '__proto__', character },
      { op: 'character', memberId: '4d7181d8-8812-4146-addc-a8d2c11a9131', character: { ...character, level: 61 } },
    ]) expect(questChangeSchema.safeParse(bad).success).toBe(false);
  });
});

describe('inheritRepeats', () => {
  it('hands a repeating task’s choices to the next one', () => {
    const state: QuestState = { ...EMPTY_STATE, untracked: ['task:old'], difficulty: { 'task:old': 'hard' } };
    const next = inheritRepeats(state, [{ id: 'new', repeatOfId: 'old' }]);
    expect(next.untracked).toEqual(['task:new']);
    expect(next.difficulty).toEqual({ 'task:new': 'hard' });
    // The ticked one keeps what it trains, so its skill stays put.
    const trained = inheritRepeats({ ...EMPTY_STATE, professions: { 'task:old': 'cooking' } }, [{ id: 'new', repeatOfId: 'old' }]);
    expect(trained.professions).toEqual({ 'task:old': 'cooking', 'task:new': 'cooking' });
    expect(inheritRepeats(trained, [{ id: 'new', repeatOfId: 'old' }])).toBe(trained);
    // Nothing left to hand on, so the next read writes nothing.
    expect(inheritRepeats(next, [{ id: 'new', repeatOfId: 'old' }])).toBe(next);
  });
});
