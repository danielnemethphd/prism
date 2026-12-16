/**
 * Volume for the soundboard, as a 0 to 1 gain like HTMLMediaElement.volume.
 * Each sound keeps its own level in sounds.json, so a loud rooster can sit
 * beside a quiet cat. The master level belongs to the screen, since each one
 * has its own speaker, and multiplies every sound's level.
 */

export const DEFAULT_VOLUME = 1;

/** The level to use: a valid stored level, or full volume when there is none. */
export function soundVolume(volume: unknown): number {
  return typeof volume === 'number' && Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : DEFAULT_VOLUME;
}

/** True for a level a request may store: a number from 0 to 1. */
export function isVolume(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

/** What the speaker plays: the sound's own level times the screen's master level. */
export function effectiveVolume(sound: { volume?: number }, master: number): number {
  return soundVolume(sound.volume) * soundVolume(master);
}

/** A 0 to 1 level as the whole percent a slider shows. */
export const toPercent = (volume: number) => Math.round(soundVolume(volume) * 100);

/** A slider's percent back to a 0 to 1 level. */
export const fromPercent = (percent: number) => soundVolume(percent / 100);
