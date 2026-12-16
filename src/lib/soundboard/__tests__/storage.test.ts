import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

const WAV = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEfmt ', 'latin1'), Buffer.alloc(64)]);
const OGG = Buffer.concat([Buffer.from('OggS', 'latin1'), Buffer.alloc(64)]);

let root: string;
let starter: string;
let storage: typeof import('../storage');

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'sounds-'));
  starter = await fs.mkdtemp(path.join(os.tmpdir(), 'starter-'));
  process.env.PRISM_SOUNDS_ROOT = root;
  process.env.PRISM_SOUNDS_STARTER_DIR = starter;
  jest.resetModules();
  storage = await import('../storage');
});

afterEach(async () => {
  delete process.env.PRISM_SOUNDS_ROOT;
  delete process.env.PRISM_SOUNDS_STARTER_DIR;
  await fs.rm(root, { recursive: true, force: true });
  await fs.rm(starter, { recursive: true, force: true });
});

describe('soundboard storage', () => {
  it('starts empty when no starter pack ships, and writes the manifest', async () => {
    expect(await storage.listSounds()).toEqual([]);
    const manifest = JSON.parse(await fs.readFile(path.join(root, 'sounds.json'), 'utf8'));
    expect(manifest).toEqual({ version: 1, sounds: [] });
  });

  it('seeds the starter sounds once, skipping missing files', async () => {
    await fs.writeFile(path.join(starter, 'dog.wav'), WAV);
    await fs.writeFile(
      path.join(starter, 'starter.json'),
      JSON.stringify([
        { file: 'dog.wav', name: 'Dog', emoji: '🐶', credit: 'CC0' },
        { file: 'missing.ogg', name: 'Ghost', emoji: '👻' },
      ]),
    );
    const sounds = await storage.listSounds();
    expect(sounds.map((s) => [s.name, s.emoji, s.mimeType, s.credit])).toEqual([['Dog', '🐶', 'audio/wav', 'CC0']]);

    // Deleting everything must not bring the starter pack back.
    await storage.deleteSound(sounds[0]!.id);
    expect(await storage.listSounds()).toEqual([]);
  });

  it('adds a sound, stores its file, and serves it back', async () => {
    const sound = await storage.addSound({ buffer: OGG, name: '  Cow  ', emoji: '' });
    expect(sound).toMatchObject({ name: 'Cow', emoji: '🔊', mimeType: 'audio/ogg' });
    expect(await fs.readFile(path.join(root, `${sound.id}.ogg`))).toEqual(OGG);
    const file = await storage.readSoundFile(sound.id);
    expect(file.mimeType).toBe('audio/ogg');
    expect(file.buffer).toEqual(OGG);
  });

  it('rejects files that are not audio, too large, or unnamed', async () => {
    await expect(storage.addSound({ buffer: Buffer.from('<html></html>      '), name: 'X', emoji: '' }))
      .rejects.toMatchObject({ status: 400 });
    await expect(storage.addSound({ buffer: Buffer.concat([WAV, Buffer.alloc(5 * 1024 * 1024)]), name: 'X', emoji: '' }))
      .rejects.toMatchObject({ status: 413 });
    await expect(storage.addSound({ buffer: WAV, name: '   ', emoji: '' })).rejects.toMatchObject({ status: 400 });
    expect(await storage.listSounds()).toEqual([]);
  });

  it('renames, reorders and deletes', async () => {
    const a = await storage.addSound({ buffer: WAV, name: 'A', emoji: '' });
    const b = await storage.addSound({ buffer: WAV, name: 'B', emoji: '' });
    const c = await storage.addSound({ buffer: WAV, name: 'C', emoji: '' });

    await storage.updateSound(b.id, { name: 'Bee', emoji: '🐝' });
    await storage.reorderSounds([c.id, a.id, b.id]);
    expect((await storage.listSounds()).map((s) => s.name)).toEqual(['C', 'A', 'Bee']);

    await storage.deleteSound(a.id);
    expect((await storage.listSounds()).map((s) => s.name)).toEqual(['C', 'Bee']);
    await expect(fs.access(path.join(root, `${a.id}.wav`))).rejects.toThrow();
  });

  it('keeps a volume from 0 to 1 per sound, and refuses anything else', async () => {
    const a = await storage.addSound({ buffer: WAV, name: 'A', emoji: '' });
    expect(a.volume).toBeUndefined();
    await storage.updateSound(a.id, { volume: 0.4 });
    expect((await storage.listSounds())[0]!.volume).toBe(0.4);
    for (const bad of [1.5, -0.1, '0.5', null]) {
      await expect(storage.updateSound(a.id, { volume: bad })).rejects.toMatchObject({ status: 400 });
    }
    await storage.updateSound(a.id, { volume: 0 });
    expect((await storage.listSounds())[0]!.volume).toBe(0);
  });

  it('gives a sound a shortcut key, one per key, and clears it', async () => {
    const a = await storage.addSound({ buffer: WAV, name: 'Dog', emoji: '' });
    const b = await storage.addSound({ buffer: WAV, name: 'Cat', emoji: '' });
    await storage.updateSound(a.id, { key: 'D' });
    expect((await storage.listSounds())[0]!.key).toBe('d');

    await expect(storage.updateSound(b.id, { key: 'd', name: 'Kitty' }))
      .rejects.toMatchObject({ status: 400, message: 'D already plays Dog' });
    expect((await storage.listSounds())[1]).toMatchObject({ name: 'Cat' });
    expect((await storage.listSounds())[1]!.key).toBeUndefined();

    await expect(storage.updateSound(b.id, { key: 'ab' })).rejects.toMatchObject({ status: 400 });
    await storage.updateSound(a.id, { key: '' });
    await storage.updateSound(b.id, { key: 'd' });
    expect((await storage.listSounds()).map((s) => s.key)).toEqual([undefined, 'd']);
  });

  it('refuses an order that drops or repeats a sound', async () => {
    const a = await storage.addSound({ buffer: WAV, name: 'A', emoji: '' });
    const b = await storage.addSound({ buffer: WAV, name: 'B', emoji: '' });
    await expect(storage.reorderSounds([a.id])).rejects.toMatchObject({ status: 400 });
    await expect(storage.reorderSounds([a.id, a.id])).rejects.toMatchObject({ status: 400 });
    await expect(storage.reorderSounds('nope')).rejects.toMatchObject({ status: 400 });
    expect((await storage.listSounds()).map((s) => s.id)).toEqual([a.id, b.id]);
  });

  it('never touches paths outside the sounds folder', async () => {
    await expect(storage.readSoundFile('../../etc/passwd')).rejects.toThrow('Invalid id');
    await expect(storage.deleteSound('../sounds.json')).rejects.toThrow('Invalid id');
  });

  it('keeps every sound when uploads arrive at the same time', async () => {
    await Promise.all(['1', '2', '3', '4', '5'].map((n) => storage.addSound({ buffer: WAV, name: n, emoji: '' })));
    expect((await storage.listSounds()).map((s) => s.name).sort()).toEqual(['1', '2', '3', '4', '5']);
  });
});

describe('the bundled starter pack', () => {
  it('is valid: every listed file exists, is audio, and is credited as CC0', async () => {
    const dir = path.join(process.cwd(), 'public', 'soundboard', 'starter');
    const { detectAudioType } = await import('../audioType');
    const entries = JSON.parse(await fs.readFile(path.join(dir, 'starter.json'), 'utf8'));
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const buffer = await fs.readFile(path.join(dir, entry.file));
      expect(detectAudioType(buffer)).not.toBeNull();
      expect(entry.credit).toMatch(/CC0/);
    }
  });
});
