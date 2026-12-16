import {
  buildCountdowns,
  cleanCountdownTitle,
  daysLabel,
  hasCountdownMarker,
  occurrenceDateKey,
  type CountdownOccurrence,
} from '../countdown';

const TZ = 'America/Chicago';
// 2026-12-16 10:00 in Chicago.
const NOW = new Date('2026-12-16T16:00:00Z');

const allDay = (id: string, title: string, date: string): CountdownOccurrence => ({
  id, title, start: new Date(`${date}T00:00:00Z`), allDay: true, color: null,
});

describe('countdown marker', () => {
  it('finds the marker in any case and leaves other hashtags alone', () => {
    expect(hasCountdownMarker('Disney trip #countdown')).toBe(true);
    expect(hasCountdownMarker('#Countdown Christmas')).toBe(true);
    expect(hasCountdownMarker('Soccer #countdowns-off')).toBe(false);
    expect(hasCountdownMarker('Dentist')).toBe(false);
    expect(hasCountdownMarker(null)).toBe(false);
  });

  it('strips the marker from the title', () => {
    expect(cleanCountdownTitle('Disney trip #countdown')).toBe('Disney trip');
    expect(cleanCountdownTitle('#COUNTDOWN  Christmas  ')).toBe('Christmas');
    expect(cleanCountdownTitle('#countdown')).toBe('Countdown');
  });
});

describe('occurrenceDateKey', () => {
  it('reads all-day events as their floating date', () => {
    expect(occurrenceDateKey(new Date('2026-12-25T00:00:00Z'), true, TZ)).toBe('2026-12-25');
  });

  it('reads timed events in the household zone', () => {
    // 03:00 UTC on the 17th is still the 16th in Chicago.
    expect(occurrenceDateKey(new Date('2026-12-17T03:00:00Z'), false, TZ)).toBe('2026-12-16');
  });
});

describe('buildCountdowns', () => {
  it('counts whole days from today, soonest first', () => {
    const items = buildCountdowns([
      allDay('a', 'Christmas #countdown', '2026-12-25'),
      allDay('b', 'Emma recital #countdown', '2026-12-17'),
      allDay('c', 'Today thing #countdown', '2026-12-16'),
    ], TZ, NOW);
    expect(items.map((i) => [i.title, i.days])).toEqual([
      ['Today thing', 0],
      ['Emma recital', 1],
      ['Christmas', 9],
    ]);
  });

  it('drops past events and those beyond a year', () => {
    const items = buildCountdowns([
      allDay('a', 'Yesterday #countdown', '2026-12-15'),
      allDay('b', 'Far away #countdown', '2028-01-01'),
      allDay('c', 'Next year #countdown', '2027-12-16'),
    ], TZ, NOW);
    expect(items.map((i) => i.title)).toEqual(['Next year']);
  });

  it('keeps only the next occurrence of a repeating title', () => {
    const items = buildCountdowns([
      allDay('w1', 'Swim meet #countdown', '2026-12-20'),
      allDay('w2', 'Swim meet #countdown', '2026-12-27'),
    ], TZ, NOW);
    expect(items).toHaveLength(1);
    expect(items[0]!.id).toBe('w1');
  });

  it('returns at most the requested number', () => {
    const many = Array.from({ length: 8 }, (_, n) => allDay(`e${n}`, `Event ${n} #countdown`, `2026-12-${20 + n}`));
    expect(buildCountdowns(many, TZ, NOW, 3)).toHaveLength(3);
  });
});

describe('daysLabel', () => {
  it('says today, tomorrow or a number of days', () => {
    expect(daysLabel(0)).toBe('Today');
    expect(daysLabel(1)).toBe('Tomorrow');
    expect(daysLabel(12)).toBe('12 days');
  });
});
