'use client';

import { useState, type FormEvent } from 'react';
import { useFamily } from '@/components/providers/FamilyProvider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PersonExercise } from './types';

const KEY_PAGE = 'https://connect.garmin.com/app/settings/personalApiToken';

/** Saves a person's Garmin key, or takes the account off. `userId` is '' for someone new. */
export function GarminDialog({ userId, connected, onChanged, onClose }: {
  userId: string;
  connected: PersonExercise[];
  onChanged: () => void;
  onClose: () => void;
}) {
  const { members } = useFamily();
  const existing = connected.find((p) => p.userId === userId);
  const choices = members.filter((m) => m.id && m.role !== 'guest' && !connected.some((p) => p.userId === m.id));
  const [picked, setPicked] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const who = existing?.userId ?? picked;

  const send = async (url: string, init: RequestInit) => {
    setBusy(true);
    setProblem(null);
    const res = await fetch(url, init).catch(() => null);
    const answer = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setProblem(typeof answer?.error === 'string' ? answer.error : 'Something went wrong. Try again.');
      return;
    }
    onChanged();
    onClose();
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    void send('/api/exercise', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: who, key }),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existing ? `${existing.name}'s Garmin` : 'Connect Garmin'}</DialogTitle>
          <DialogDescription>
            Prism reads workouts with a key from Garmin, not your password. It is easiest to do this on the phone or computer where you use Garmin Connect.
          </DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            Sign in to Garmin Connect as the person whose workouts these are, and open{' '}
            <a href={KEY_PAGE} target="_blank" rel="noreferrer" className="font-medium underline">Personal API Key</a>.
          </li>
          <li>Press Create Key and choose how long it lasts, up to a year.</li>
          <li>Copy the key, which Garmin shows only once, and paste it here.</li>
        </ol>
        <form className="space-y-4" onSubmit={save}>
          {!existing && (
            <div role="radiogroup" aria-label="Whose workouts" className="grid grid-cols-2 gap-2">
              {choices.map((m) => (
                <Button key={m.id} type="button" role="radio" aria-checked={picked === m.id} className="h-12"
                  variant={picked === m.id ? 'default' : 'outline'} onClick={() => setPicked(m.id)}>
                  {m.name}
                </Button>
              ))}
              {choices.length === 0 && <p className="col-span-2 text-sm text-muted-foreground">Everyone is connected already.</p>}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="garmin-key">{existing && !existing.needsKey ? 'New key' : 'Key'}</Label>
            <Input id="garmin-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" className="h-12" />
          </div>
          <Button type="submit" className="h-12 w-full" disabled={busy || !who || !key.trim()}>{busy ? 'Checking with Garmin' : 'Save'}</Button>
        </form>
        {existing && (
          <Button variant="outline" className="h-12 w-full" disabled={busy}
            onClick={() => void send(`/api/exercise?userId=${existing.userId}`, { method: 'DELETE' })}>
            Disconnect {existing.name}&apos;s Garmin
          </Button>
        )}
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      </DialogContent>
    </Dialog>
  );
}
