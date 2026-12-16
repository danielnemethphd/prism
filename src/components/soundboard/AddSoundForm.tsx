'use client';

import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Emoji } from '@/components/ui/Emoji';
import { DEFAULT_EMOJI, MAX_EMOJI_LENGTH, MAX_NAME_LENGTH, MAX_SOUND_BYTES } from '@/lib/soundboard/types';

type AddSoundFormProps = {
  onAdd: (file: File, name: string, emoji: string) => Promise<void>;
}

/** Pick an audio file, name it, give it an emoji. */
export function AddSoundForm({ onAdd }: AddSoundFormProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = (picked: File | null) => {
    setProblem(picked && picked.size > MAX_SOUND_BYTES ? 'That file is over 5 MB' : null);
    setFile(picked);
    // Suggest a name from the file name, e.g. "big-dog.mp3" → "big dog".
    if (picked && !name) setName(picked.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, MAX_NAME_LENGTH));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name.trim() || problem) return;
    setBusy(true);
    try {
      await onAdd(file, name.trim(), emoji.trim() || DEFAULT_EMOJI);
      setFile(null);
      setName('');
      setEmoji('');
      if (fileRef.current) fileRef.current.value = '';
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border p-3" aria-label="Add a sound">
      <div className="space-y-1">
        <Label htmlFor="sound-file">Audio file (MP3, OGG, WAV, M4A, up to 5 MB)</Label>
        <Input
          id="sound-file"
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.ogg,.wav,.m4a,.webm"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
        {problem && <p className="text-sm text-destructive">{problem}</p>}
      </div>
      <div className="flex gap-2">
        <div className="w-28 space-y-1">
          <Label htmlFor="sound-emoji">Emoji</Label>
          <div className="flex items-center gap-1.5">
            <Emoji e={emoji || DEFAULT_EMOJI} label="" className="h-8 w-8 shrink-0" />
            <Input
            id="sound-emoji"
            value={emoji}
            maxLength={MAX_EMOJI_LENGTH}
            placeholder={DEFAULT_EMOJI}
            onChange={(e) => setEmoji(e.target.value)}
            />
          </div>
        </div>
        <div className="flex-1 space-y-1">
          <Label htmlFor="sound-name">Name</Label>
          <Input
            id="sound-name"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Dog"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      </div>
      <Button type="submit" disabled={!file || !name.trim() || !!problem || busy} className="w-full">
        <Upload className="mr-2" />
        {busy ? 'Adding…' : 'Add sound'}
      </Button>
    </form>
  );
}
