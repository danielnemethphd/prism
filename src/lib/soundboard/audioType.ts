import type { AudioMimeType } from './types';

/**
 * Work out an upload's audio format from its first bytes, so a file is
 * accepted for what it is rather than for the type the browser claims.
 * Returns null for anything that is not one of the accepted formats.
 */
export function detectAudioType(buf: Uint8Array): AudioMimeType | null {
  if (buf.length < 12) return null;
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...Array.from(buf.subarray(start, end)));

  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(0, 4) === 'OggS') return 'audio/ogg';
  if (ascii(0, 3) === 'ID3') return 'audio/mpeg';
  // An MP3 without tags starts straight at a frame: 11 sync bits set.
  if (buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0) return 'audio/mpeg';
  if (ascii(4, 8) === 'ftyp') return 'audio/mp4';
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'audio/webm';
  return null;
}
