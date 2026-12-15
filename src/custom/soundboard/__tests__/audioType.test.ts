import { detectAudioType } from '../audioType';

const bytes = (head: string | number[], pad = 16) => {
  const start = typeof head === 'string' ? Array.from(Buffer.from(head, 'latin1')) : head;
  return Uint8Array.from([...start, ...new Array(pad).fill(0)]);
};

describe('detectAudioType', () => {
  it.each([
    ['WAV', bytes('RIFF\0\0\0\0WAVEfmt '), 'audio/wav'],
    ['OGG', bytes('OggS'), 'audio/ogg'],
    ['MP3 with ID3 tag', bytes('ID3'), 'audio/mpeg'],
    ['MP3 frame', bytes([0xff, 0xfb, 0x90, 0x00]), 'audio/mpeg'],
    ['M4A', bytes('\0\0\0\x20ftypM4A '), 'audio/mp4'],
    ['WebM', bytes([0x1a, 0x45, 0xdf, 0xa3]), 'audio/webm'],
  ])('recognises %s', (_label, buf, type) => {
    expect(detectAudioType(buf)).toBe(type);
  });

  it.each([
    ['a PNG', bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ['a RIFF that is not WAVE', bytes('RIFF\0\0\0\0AVI ')],
    ['text', bytes('<script>alert(1)</script>')],
    ['a too-short file', Uint8Array.from([0x49, 0x44, 0x33])],
  ])('rejects %s', (_label, buf) => {
    expect(detectAudioType(buf)).toBeNull();
  });
});
