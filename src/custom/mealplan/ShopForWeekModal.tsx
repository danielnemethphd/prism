'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { useShoppingLists } from '@/lib/hooks/useShoppingLists';
import { guessCategory } from './categories';
import { collectWeekIngredients, isOnList, type MealLike, type RecipeLike } from './shopping';

/**
 * "Shop for this week" on the Meals page (custom, see src/custom/mealplan/README.md).
 * Gathers the ingredients of the week's meals, skips what's already on the
 * chosen list, and adds the ones left ticked.
 */

export type ShopForWeekModalProps = {
  weekLabel: string;
  meals: readonly MealLike[];
  recipes: readonly RecipeLike[];
  onClose: () => void;
};

export function ShopForWeekModal({ weekLabel, meals, recipes, onClose }: ShopForWeekModalProps) {
  const { lists, loading, addItem } = useShoppingLists();
  const [listId, setListId] = useState<string>('');
  const [extraRecipes, setExtraRecipes] = useState<RecipeLike[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // The page loads only the first recipes; fetch any planned recipe it missed.
  useEffect(() => {
    const known = new Set(recipes.map((r) => r.id));
    const missing = [...new Set(meals.map((m) => m.recipeId).filter((id): id is string => !!id && !known.has(id)))];
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(missing.map((id) => fetch(`/api/recipes/${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
      .then((found) => { if (!cancelled) setExtraRecipes(found.filter(Boolean)); });
    return () => { cancelled = true; };
  }, [meals, recipes]);

  // Until one is picked, the first grocery list.
  const list = lists.find((l) => l.id === listId) ?? lists.find((l) => l.listType === 'grocery') ?? lists[0];
  const ingredients = useMemo(
    () => collectWeekIngredients(meals, [...recipes, ...extraRecipes]),
    [meals, recipes, extraRecipes],
  );
  const rows = ingredients.map((ing) => ({ ...ing, onList: isOnList(ing.text, list?.items ?? []) }));
  const toAdd = rows.filter((r) => !r.onList && !skipped.has(r.text));

  const toggle = (text: string) => setSkipped((prev) => {
    const next = new Set(prev);
    if (next.has(text)) next.delete(text); else next.add(text);
    return next;
  });

  const save = async () => {
    if (!list) return;
    setSaving(true);
    let added = 0;
    try {
      for (const row of toAdd) {
        await addItem(list.id, {
          name: row.text.slice(0, 255), category: guessCategory(row.text), notes: `For ${row.meals.join(', ')}`.slice(0, 500),
        });
        added++;
      }
      toast({ title: `Added ${added} item${added === 1 ? '' : 's'} to ${list.name}`, variant: 'success' });
      onClose();
    } catch (err) {
      toast({
        title: `Added ${added} of ${toAdd.length}: ${err instanceof Error ? err.message : 'failed'}`,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Shop for {weekLabel}</DialogTitle>
        </DialogHeader>

        {!loading && lists.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">Make a shopping list first, on the Shopping page.</p>
        ) : ingredients.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">
            None of this week&apos;s meals have ingredients yet. Link a meal to a saved recipe (edit the meal and
            pick From Recipe), or add ingredients to the recipe on the Recipes page.
          </p>
        ) : (
          <div className="space-y-3 py-2">
            <label className="flex items-center gap-2 text-sm">
              Add to
              <select className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={list?.id ?? ''} onChange={(e) => setListId(e.target.value)}>
                {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
            <p className="text-sm text-muted-foreground">Untick anything you already have.</p>
            <ul className="space-y-1">
              {rows.map((row) => (
                <li key={row.text}>
                  <label className={`flex items-start gap-3 py-1.5 ${row.onList ? 'opacity-50' : ''}`}>
                    <input type="checkbox" className="h-5 w-5 mt-0.5 shrink-0" disabled={row.onList}
                      checked={!row.onList && !skipped.has(row.text)} onChange={() => toggle(row.text)} />
                    <span className="text-sm">
                      {row.text}
                      <span className="block text-xs text-muted-foreground">
                        {row.onList ? 'Already on the list' : row.meals.join(', ')}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void save()} disabled={!list || toAdd.length === 0 || saving}>
            {saving ? 'Adding…' : `Add ${toAdd.length} item${toAdd.length === 1 ? '' : 's'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
