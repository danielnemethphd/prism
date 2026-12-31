'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { Check, Pencil, Plus } from 'lucide-react';
import { Emoji } from '@/components/ui/Emoji';
import { toast } from '@/components/ui/use-toast';
import { useFetchOnMount } from '@/lib/hooks/useFetchOnMount';
import { cn } from '@/lib/utils';
import type { ShoppingItem } from '@/types';
import { StaplesDialog } from './StaplesDialog';
import { describeStaple, readStaples, sameName, type StapleChange } from './staples';

const BUTTON = 'flex min-h-[56px] items-center gap-2 rounded-2xl border px-4 text-body transition-colors';

/**
 * The staples this screen showed last, drawn at once: buttons that arrived
 * after the page would push the list down under a finger.
 */
const REMEMBERED = 'prism-custom-staples';
function rememberedStaples(): string[] {
  try {
    return readStaples(JSON.parse(localStorage.getItem(REMEMBERED) ?? 'null'));
  } catch {
    return readStaples(null);
  }
}

/**
 * One-tap staples above the shopping list (custom, see
 * src/custom/shopping/README.md). A tap adds the staple, or unticks the one
 * from last time; one that's already to buy shows a tick. "Edit staples"
 * adds and removes the buttons themselves.
 */
export function StaplesBar({ items, onAdd, onUntick, requireAuth }: {
  items: readonly ShoppingItem[];
  onAdd: (item: { name: string; category: string }) => Promise<unknown>;
  onUntick: (itemId: string) => Promise<unknown>;
  /** Asks who's there, before the staples are changed. */
  requireAuth: (title: string) => Promise<unknown>;
}) {
  const [staples, setStaples] = useState<string[]>(rememberedStaples);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState(false);

  const show = useCallback((next: string[]) => {
    setStaples(next);
    try { localStorage.setItem(REMEMBERED, JSON.stringify(next)); } catch { /* storage full or off */ }
  }, []);
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/staples');
      if (res.ok) show((await res.json()).staples);
    } catch { /* offline: the page still works with the remembered ones */ }
  }, [show]);
  useFetchOnMount(load);

  const tap = async (name: string, ticked?: ShoppingItem) => {
    setBusy((prev) => new Set(prev).add(name));
    try {
      if (ticked) await onUntick(ticked.id);
      else await onAdd({ name, category: describeStaple(name).category });
    } catch {
      toast({ title: `Could not add ${name}. Try again.`, variant: 'destructive' });
    } finally {
      setBusy((prev) => new Set([...prev].filter((n) => n !== name)));
    }
  };

  const change = async (body: StapleChange): Promise<boolean> => {
    const res = await fetch('/api/staples', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) {
      toast({ title: typeof data?.error === 'string' ? data.error : 'Could not save the staples. Try again.', variant: 'destructive' });
      return false;
    }
    show(data.staples);
    return true;
  };

  return (
    <>
      <div role="group" aria-label="Staples" className="mx-auto mb-4 flex max-w-3xl flex-wrap gap-2 px-3" data-staples>
        {staples.map((name) => {
          const same = items.filter((i) => sameName(i.name, name));
          const onList = same.some((i) => !i.checked);
          return (
            <button
              key={name} type="button" disabled={onList || busy.has(name)}
              aria-label={onList ? `${name} is on the list` : `Add ${name}`}
              onClick={() => void tap(name, same[0])}
              className={cn(
                BUTTON, 'border-border',
                onList ? 'bg-secondary text-secondary-foreground' : 'bg-card hover:bg-accent active:scale-95',
              )}
            >
              <Emoji e={describeStaple(name).emoji} />
              {name}
              {onList ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4 opacity-60" aria-hidden />}
            </button>
          );
        })}
        <button
          type="button" className={cn(BUTTON, 'border-dashed border-border text-muted-foreground hover:bg-accent')}
          onClick={() => void requireAuth('Edit staples').then((user) => { if (user) setEditing(true); })}
        >
          <Pencil className="h-4 w-4" aria-hidden />
          Edit staples
        </button>
      </div>
      {editing && <StaplesDialog staples={staples} onChange={change} onClose={() => setEditing(false)} />}
    </>
  );
}

/**
 * Asks for the lists again when the Shopping page opens. The page reuses a copy
 * up to 5 minutes old, which would miss what the meal plan just added.
 */
export function useFreshLists(refresh: () => Promise<void> | void) {
  const run = useEffectEvent(() => { void refresh(); });
  useEffect(() => { run(); }, []);
}
