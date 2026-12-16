/** Audio formats the soundboard accepts, by MIME type. */
export const AUDIO_TYPES = {
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/webm': 'webm',
} as const;

export type AudioMimeType = keyof typeof AUDIO_TYPES;

/** Largest file one upload may be. Animal sounds are a few seconds long. */
export const MAX_SOUND_BYTES = 5 * 1024 * 1024;

export const MAX_NAME_LENGTH = 40;
export const MAX_EMOJI_LENGTH = 16;
export const DEFAULT_EMOJI = '🔊';

/** One sound on the board, as kept in sounds.json and sent to the page. */
export type Sound = {
  /** UUID; also the file's base name on disk. */
  id: string;
  name: string;
  emoji: string;
  mimeType: AudioMimeType;
  /** This sound's own level, 0 to 1. Missing means full volume. */
  volume?: number;
  /** A letter or digit that plays this sound from a keyboard. */
  key?: string;
  /** Where a bundled starter sound came from, shown in the edit panel. */
  credit?: string;
  createdAt: string;
}
