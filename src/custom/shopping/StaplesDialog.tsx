'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Emoji } from '@/components/ui/Emoji';
import { Input } from '@/components/ui/input';
import { describeStaple, sameName, STAPLE_IDEAS, type StapleChange } from './staples';

const CHIP = 'flex min-h-[48px] items-center gap-2 rounded-2xl border border-border px-3 text-sm';

/** Adds and removes the staple buttons: type one, or tap an idea. Each change saves at once. */
export function StaplesDialog({ staples, onChange, onClose }: {
  staples: readonly string[];
  onChange: (change: StapleChange) => Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const ideas = STAPLE_IDEAS.filter((idea) => !staples.some((s) => sameName(s, idea)));

  const save = async (change: StapleChange) => {
    setSaving(true);
    const ok = await onChange(change);
    setSaving(false);
    return ok;
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit staples</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-2">
          <form className="flex gap-2" onSubmit={async (e) => {
            e.preventDefault();
            const name = draft.trim();
            if (name && await save({ op: 'add', name })) setDraft('');
          }}>
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60}
              aria-label="New staple" placeholder="New staple, such as dishwasher detergent" className="h-12 flex-1" />
            <Button type="submit" className="h-12" disabled={!draft.trim() || saving}>Add</Button>
          </form>
          {ideas.length > 0 && (
            <section aria-label="Ideas" className="space-y-2">
              <h3 className="text-sm font-medium">Tap to add</h3>
              <div className="flex flex-wrap gap-2">
                {ideas.map((name) => (
                  <button key={name} type="button" disabled={saving} aria-label={`Add ${name} to the staples`}
                    className={`${CHIP} border-dashed hover:bg-accent`} onClick={() => void save({ op: 'add', name })}>
                    <Emoji e={describeStaple(name).emoji} />{name}<Plus className="h-4 w-4 opacity-60" aria-hidden />
                  </button>
                ))}
              </div>
            </section>
          )}
          <section aria-label="Your staples" className="space-y-2">
            <h3 className="text-sm font-medium">Your staples (tap to remove)</h3>
            <div className="flex flex-wrap gap-2">
              {staples.map((name) => (
                <button key={name} type="button" disabled={saving} aria-label={`Remove ${name} from the staples`}
                  className={`${CHIP} bg-secondary text-secondary-foreground`} onClick={() => void save({ op: 'remove', name })}>
                  <Emoji e={describeStaple(name).emoji} />{name}<X className="h-4 w-4 opacity-60" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        </div>
        <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
