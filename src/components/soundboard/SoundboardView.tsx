'use client';

import { useEffect, useState } from 'react';
import { Music, Pencil, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from '@/components/ui/use-toast';
import { useAuth } from '@/components/providers';
import { useConfirmDialog } from '@/lib/hooks/useConfirmDialog';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { isVolume } from '@/lib/soundboard/volume';
import { shortcutForEvent, soundForShortcut } from '@/lib/soundboard/shortcutKey';
import { SoundTile } from './SoundTile';
import { SoundEditor } from './SoundEditor';
import { MasterVolume } from './MasterVolume';
import { useSounds } from './useSounds';
import { usePlayer } from './usePlayer';
import type { Sound } from '@/lib/soundboard/types';

/** The Soundboard page: a grid of sounds to tap, and "Play all". */
export function SoundboardView() {
  const { requireAuth } = useAuth();
  const { sounds, loading, error, addSound, updateSound, deleteSound, reorder } = useSounds();
  // Per screen, since each screen has its own speaker.
  const [master, setMaster] = usePersistedState('prism-soundboard-volume', 1, isVolume);
  const { playingId, playingAll, playOne, playAll, stop } = usePlayer(master);
  const { confirm, dialogProps } = useConfirmDialog();
  const [editing, setEditing] = useState(false);

  // A sound's shortcut key plays it, unless someone is typing or a dialog
  // (the edit panel, a PIN prompt) is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = shortcutForEvent(e);
      if (!key || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const sound = soundForShortcut(sounds, key);
      if (!sound) return;
      e.preventDefault();
      playOne(sound);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sounds, playOne]);

  const fail = (err: unknown) =>
    toast({ title: (err as Error).message || 'Something went wrong', variant: 'destructive' });

  const openEditor = async () => {
    const user = await requireAuth('Edit sounds', 'A parent can add and change sounds');
    if (!user) return;
    if (user.role !== 'parent') {
      toast({ title: 'Ask a parent to change the sounds', variant: 'destructive' });
      return;
    }
    stop();
    setEditing(true);
  };

  const handleAdd = async (file: File, name: string, emoji: string) => {
    try {
      const sound = await addSound(file, name, emoji);
      toast({ title: `“${sound.name}” added` });
    } catch (err) {
      fail(err);
      throw err;
    }
  };

  const handleDelete = async (sound: Sound) => {
    const ok = await confirm(`Delete “${sound.name}”?`, 'The sound file is removed from this Prism.');
    if (ok) await deleteSound(sound.id).catch(fail);
  };

  return (
    <PageWrapper>
      <div className="h-page flex flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 pb-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)]">
          <h1 className="mr-auto text-xl font-semibold">Soundboard</h1>
          <MasterVolume value={master} onChange={setMaster} />
          {playingAll ? (
            <Button size="touch" onClick={stop}>
              <Square className="mr-2" />
              Stop
            </Button>
          ) : (
            <Button size="touch" onClick={() => playAll(sounds)} disabled={sounds.length === 0}>
              <Play className="mr-2" />
              Play all
            </Button>
          )}
          <Button size="touch" variant="outline" onClick={openEditor}>
            <Pencil className="mr-2" />
            Edit sounds
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {error && <p className="mb-4 text-destructive">{error}</p>}
          {!loading && sounds.length === 0 ? (
            <EmptyState
              icon={<Music />}
              title="No sounds yet"
              description="Add a sound file and it shows up here as a big button."
              action={<Button variant="outline" onClick={openEditor}>Add your first sound</Button>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {sounds.map((sound) => (
                <SoundTile key={sound.id} sound={sound} playing={playingId === sound.id} onPlay={playOne} />
              ))}
            </div>
          )}
        </div>
      </div>

      <SoundEditor
        open={editing}
        onOpenChange={setEditing}
        sounds={sounds}
        onAdd={handleAdd}
        onUpdate={(id, changes) => updateSound(id, changes).then(() => true, (err) => { fail(err); return false; })}
        onReorder={(ids) => reorder(ids).catch(fail)}
        onDelete={handleDelete}
      />
      <ConfirmDialog {...dialogProps} />
    </PageWrapper>
  );
}
