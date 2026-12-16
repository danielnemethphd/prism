import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { getDataRoot } from '@/lib/config/runtime';
import { assertSafePathId } from '@/lib/utils/safePathId';
import { detectAudioType } from './audioType';
import { isVolume } from './volume';
import { cleanShortcutKey } from './shortcutKey';
import {
  AUDIO_TYPES,
  DEFAULT_EMOJI,
  MAX_EMOJI_LENGTH,
  MAX_NAME_LENGTH,
  MAX_SOUND_BYTES,
  type AudioMimeType,
  type Sound,
} from './types';

/**
 * Soundboard storage: audio files on disk plus a sounds.json manifest beside
 * them, under Prism's data folder. No database table, so no migration.
 * getDataRoot() already points at ./data under Docker Compose and /data under
 * the Home Assistant add-on, and both are persisted volumes.
 */

type Manifest = {
  version: 1;
  /** Board order. */
  sounds: Sound[];
}

type StarterEntry = {
  file: string;
  name: string;
  emoji: string;
  credit?: string;
}

export class SoundboardError extends Error {
  constructor(message: string, public readonly status: 400 | 404 | 413) {
    super(message);
    this.name = 'SoundboardError';
  }
}

export function getSoundsRoot(): string {
  return process.env.PRISM_SOUNDS_ROOT || path.join(getDataRoot(), 'sounds');
}

function getStarterDir(): string {
  return process.env.PRISM_SOUNDS_STARTER_DIR || path.join(process.cwd(), 'public', 'soundboard', 'starter');
}

const manifestPath = () => path.join(getSoundsRoot(), 'sounds.json');
const filePath = (sound: Pick<Sound, 'id' | 'mimeType'>) =>
  path.join(getSoundsRoot(), `${sound.id}.${AUDIO_TYPES[sound.mimeType]}`);

// One write at a time, so two quick edits cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function writeManifest(manifest: Manifest): Promise<void> {
  await fs.mkdir(getSoundsRoot(), { recursive: true });
  const tmp = `${manifestPath()}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(manifest, null, 2));
  await fs.rename(tmp, manifestPath());
}

/** First run only: copy the bundled starter sounds onto the board. */
async function seedStarterSounds(): Promise<Manifest> {
  const manifest: Manifest = { version: 1, sounds: [] };
  let entries: StarterEntry[] = [];
  try {
    entries = JSON.parse(await fs.readFile(path.join(getStarterDir(), 'starter.json'), 'utf8'));
  } catch {
    // No starter pack shipped: start with an empty board.
  }
  await fs.mkdir(getSoundsRoot(), { recursive: true });
  for (const entry of entries) {
    try {
      const buffer = await fs.readFile(path.join(getStarterDir(), path.basename(entry.file)));
      const mimeType = detectAudioType(buffer);
      if (!mimeType) continue;
      const sound: Sound = {
        id: randomUUID(),
        name: entry.name.slice(0, MAX_NAME_LENGTH),
        emoji: entry.emoji.slice(0, MAX_EMOJI_LENGTH) || DEFAULT_EMOJI,
        mimeType,
        credit: entry.credit,
        createdAt: new Date().toISOString(),
      };
      await fs.writeFile(filePath(sound), buffer);
      manifest.sounds.push(sound);
    } catch {
      // A missing starter file is skipped, not fatal.
    }
  }
  await writeManifest(manifest);
  return manifest;
}

async function readManifest(): Promise<Manifest> {
  try {
    const parsed = JSON.parse(await fs.readFile(manifestPath(), 'utf8')) as Manifest;
    return { version: 1, sounds: Array.isArray(parsed.sounds) ? parsed.sounds : [] };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return seedStarterSounds();
    throw err;
  }
}

function cleanName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new SoundboardError('Give the sound a name', 400);
  return trimmed.slice(0, MAX_NAME_LENGTH);
}

function cleanEmoji(emoji: unknown): string {
  const trimmed = typeof emoji === 'string' ? emoji.trim() : '';
  return trimmed.slice(0, MAX_EMOJI_LENGTH) || DEFAULT_EMOJI;
}

export function listSounds(): Promise<Sound[]> {
  return serialized(async () => (await readManifest()).sounds);
}

export function addSound(input: { buffer: Buffer; name: unknown; emoji: unknown }): Promise<Sound> {
  return serialized(async () => {
    if (input.buffer.length > MAX_SOUND_BYTES) throw new SoundboardError('That file is over 5 MB', 413);
    const mimeType = detectAudioType(input.buffer);
    if (!mimeType) throw new SoundboardError('Use an MP3, OGG, WAV, M4A or WebM audio file', 400);
    const manifest = await readManifest();
    const sound: Sound = {
      id: randomUUID(),
      name: cleanName(input.name),
      emoji: cleanEmoji(input.emoji),
      mimeType,
      createdAt: new Date().toISOString(),
    };
    await fs.writeFile(filePath(sound), input.buffer);
    manifest.sounds.push(sound);
    await writeManifest(manifest);
    return sound;
  });
}

export function updateSound(
  id: string,
  changes: { name?: unknown; emoji?: unknown; volume?: unknown; key?: unknown },
): Promise<Sound> {
  return serialized(async () => {
    assertSafePathId(id);
    if (changes.volume !== undefined && !isVolume(changes.volume)) {
      throw new SoundboardError('Volume must be a number from 0 to 1', 400);
    }
    const key = changes.key === undefined ? undefined : cleanShortcutKey(changes.key);
    if (changes.key !== undefined && key === undefined) {
      throw new SoundboardError('A shortcut is one letter or digit', 400);
    }
    const manifest = await readManifest();
    const sound = manifest.sounds.find((s) => s.id === id);
    if (!sound) throw new SoundboardError('Sound not found', 404);
    const holder = key ? manifest.sounds.find((s) => s.key === key && s.id !== id) : undefined;
    if (holder) throw new SoundboardError(`${key!.toUpperCase()} already plays ${holder.name}`, 400);
    if (changes.name !== undefined) sound.name = cleanName(changes.name);
    if (changes.emoji !== undefined) sound.emoji = cleanEmoji(changes.emoji);
    if (changes.volume !== undefined) sound.volume = changes.volume as number;
    if (key === null) delete sound.key;
    else if (key !== undefined) sound.key = key;
    await writeManifest(manifest);
    return sound;
  });
}

export function deleteSound(id: string): Promise<void> {
  return serialized(async () => {
    assertSafePathId(id);
    const manifest = await readManifest();
    const sound = manifest.sounds.find((s) => s.id === id);
    if (!sound) throw new SoundboardError('Sound not found', 404);
    manifest.sounds = manifest.sounds.filter((s) => s.id !== id);
    await writeManifest(manifest);
    await fs.unlink(filePath(sound)).catch(() => undefined);
  });
}

/** Put the board in the given order. Must name every sound exactly once. */
export function reorderSounds(ids: unknown): Promise<Sound[]> {
  return serialized(async () => {
    const manifest = await readManifest();
    const byId = new Map(manifest.sounds.map((s) => [s.id, s]));
    if (
      !Array.isArray(ids) ||
      ids.length !== byId.size ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => byId.has(id))
    ) {
      throw new SoundboardError('The new order must list every sound once', 400);
    }
    manifest.sounds = ids.map((id) => byId.get(id)!);
    await writeManifest(manifest);
    return manifest.sounds;
  });
}

/** The file behind one sound, for streaming to the page. */
export async function readSoundFile(id: string): Promise<{ buffer: Buffer; mimeType: AudioMimeType }> {
  assertSafePathId(id);
  const sound = (await listSounds()).find((s) => s.id === id);
  if (!sound) throw new SoundboardError('Sound not found', 404);
  return { buffer: await fs.readFile(filePath(sound)), mimeType: sound.mimeType };
}
