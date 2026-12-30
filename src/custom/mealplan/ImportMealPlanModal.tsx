'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Camera, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/components/providers';
import { toast } from '@/components/ui/use-toast';
import { PLAN_MEAL_TYPES, parseMealPlanText, type PlanDay, type PlannedMeal } from './parse';
import { matchRecipe, type RecipeLike } from './shopping';

/**
 * "Import meal plan" on the Meals page (custom, see src/custom/mealplan/README.md).
 * Paste the plan's text, or (with ANTHROPIC_API_KEY set) send a photo of it;
 * check what was read, then add the meals to the week on screen. Meals named
 * like a saved recipe are linked to it, so "Shop for this week" finds its ingredients.
 */

type Row = PlannedMeal & { keep: boolean };

const SELECT_CLASS = 'h-9 rounded-md border border-input bg-background px-2 text-sm capitalize';
const PHOTO_MAX_SIDE = 1568; // larger images are scaled down by the API anyway

/** Scales a phone photo down and re-encodes it as JPEG, so uploads stay small. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not open that photo'));
      el.src = url;
    });
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type ImportMealPlanModalProps = {
  weekOf: string;
  weekLabel: string;
  dayOptions: readonly PlanDay[];
  recipes: readonly RecipeLike[];
  onClose: () => void;
  onImported: () => void;
}

export function ImportMealPlanModal({ weekOf, weekLabel, dayOptions, recipes, onClose, onImported }: ImportMealPlanModalProps) {
  const { requireAuth } = useAuth();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [photoEnabled, setPhotoEnabled] = useState(false);
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/meal-plan-import')
      .then((r) => (r.ok ? r.json() : { photoEnabled: false }))
      .then((d) => setPhotoEnabled(Boolean(d.photoEnabled)))
      .catch(() => setPhotoEnabled(false));
  }, []);

  const showRows = (meals: PlannedMeal[]) => {
    if (meals.length === 0) {
      toast({ title: 'No meals found. Start each day on its own line, like "Monday: Tacos".', variant: 'destructive' });
      return;
    }
    setRows(meals.map((m) => ({ ...m, keep: true })));
  };

  const readPhoto = async (file: File) => {
    setBusy('photo');
    try {
      const body = new FormData();
      body.append('photo', await shrinkPhoto(file), 'meal-plan.jpg');
      const res = await fetch('/api/meal-plan-import', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not read the photo');
      showRows(data.meals ?? []);
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : 'Could not read the photo', variant: 'destructive' });
    } finally {
      setBusy(null);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const update = (i: number, patch: Partial<Row>) =>
    setRows((prev) => prev && prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const kept = rows?.filter((r) => r.keep && r.name.trim()) ?? [];

  const save = async () => {
    const user = await requireAuth("Who's planning these meals?");
    if (!user) return;
    setBusy('save');
    let added = 0;
    try {
      for (const meal of kept) {
        const recipe = matchRecipe(meal.name, recipes);
        const res = await fetch('/api/meals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meal.name.trim(), weekOf, dayOfWeek: meal.dayOfWeek, mealType: meal.mealType, createdBy: user.id,
            ...(recipe ? { recipeId: recipe.id } : {}),
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to add meal');
        }
        added++;
      }
      toast({ title: `Added ${added} meal${added === 1 ? '' : 's'}` });
      onImported();
      onClose();
    } catch (err) {
      toast({
        title: `Added ${added} of ${kept.length} meals: ${err instanceof Error ? err.message : 'failed'}`,
        variant: 'destructive',
      });
      if (added > 0) onImported();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import meal plan for {weekLabel}</DialogTitle>
        </DialogHeader>

        {rows === null ? (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              {photoEnabled ? 'Take a photo of the plan, or paste its text. ' : ''}
              To copy the text from a photo on an iPhone, open it in Photos, tap the Live Text button, then Copy All.
              Start each day on its own line. A day with no label is dinner.
            </p>
            {photoEnabled && (
              <>
                <input
                  ref={fileInput} type="file" accept="image/*" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void readPhoto(f); }}
                />
                <Button type="button" variant="outline" className="w-full" disabled={busy !== null}
                  onClick={() => fileInput.current?.click()}>
                  {busy === 'photo'
                    ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Reading photo…</>
                    : <><Camera className="h-4 w-4 mr-2" />Photo of the plan</>}
                </Button>
              </>
            )}
            <Label htmlFor="meal-plan-text" className="sr-only">Meal plan text</Label>
            <Textarea
              id="meal-plan-text" value={text} onChange={(e) => setText(e.target.value)} rows={10}
              className="text-sm max-h-[45vh]"
              placeholder={'Monday: Tacos\nTuesday B: Oats, L: Soup, D: Lasagne\nWednesday\nLunch - Sandwiches\nDinner - Fish & chips'}
            />
          </div>
        ) : (
          <div className="space-y-2 py-2">
            <p className="text-sm text-muted-foreground">
              Check what was read. Untick anything you don&apos;t want. A book means the meal will be linked to that
              saved recipe.
            </p>
            {rows.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={row.keep}
                  aria-label={`Keep ${row.name}`} onChange={(e) => update(i, { keep: e.target.checked })} />
                <select className={SELECT_CLASS} value={row.dayOfWeek} aria-label="Day"
                  onChange={(e) => update(i, { dayOfWeek: e.target.value as PlanDay })}>
                  {dayOptions.map((d) => <option key={d} value={d}>{d.slice(0, 3)}</option>)}
                </select>
                <select className={SELECT_CLASS} value={row.mealType} aria-label="Meal"
                  onChange={(e) => update(i, { mealType: e.target.value as Row['mealType'] })}>
                  {PLAN_MEAL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <Input value={row.name} aria-label="Meal name" className="flex-1"
                  onChange={(e) => update(i, { name: e.target.value })} />
                {matchRecipe(row.name, recipes) && (
                  <BookOpen className="h-4 w-4 shrink-0 text-primary" aria-label="Linked to a saved recipe" />
                )}
              </div>
            ))}
          </div>
        )}

        <DialogFooter>
          {rows === null ? (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={() => showRows(parseMealPlanText(text))} disabled={!text.trim() || busy !== null}>
                Read text
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setRows(null)} disabled={busy !== null}>Back</Button>
              <Button onClick={() => void save()} disabled={kept.length === 0 || busy !== null}>
                {busy === 'save' ? 'Adding…' : `Add ${kept.length} meal${kept.length === 1 ? '' : 's'}`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
