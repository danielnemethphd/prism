import { effectiveVolume, fromPercent, isVolume, soundVolume, toPercent } from '../volume';

describe('soundboard volume', () => {
  it('plays a sound with no stored level at full volume', () => {
    expect(soundVolume(undefined)).toBe(1);
    expect(effectiveVolume({}, 1)).toBe(1);
  });

  it('multiplies the sound by the master level', () => {
    expect(effectiveVolume({ volume: 0.5 }, 0.5)).toBe(0.25);
    expect(effectiveVolume({ volume: 0.8 }, 0)).toBe(0);
  });

  it('keeps a bad stored value inside 0 to 1, never passing it to the audio element', () => {
    expect(soundVolume(1.7)).toBe(1);
    expect(soundVolume(-2)).toBe(0);
    expect(soundVolume(Number.NaN)).toBe(1);
    expect(soundVolume('loud')).toBe(1);
  });

  it('accepts only a number from 0 to 1 for storage', () => {
    expect([0, 0.35, 1].every(isVolume)).toBe(true);
    expect([1.01, -0.1, '0.5', null, Number.POSITIVE_INFINITY].some(isVolume)).toBe(false);
  });

  it('round-trips the slider percent', () => {
    expect(toPercent(0.35)).toBe(35);
    expect(fromPercent(35)).toBe(0.35);
    expect(fromPercent(140)).toBe(1);
  });
});
