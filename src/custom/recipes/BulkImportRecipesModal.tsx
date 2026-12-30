'use client';

import { useRef, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import type { ParsedRecipeText } from '@/lib/utils/recipeTextParser';
import { MAX_BULK_RECIPES, recipeKey, splitRecipeFile } from './bulk';

/**
 * "Import recipe bank" on the Recipes page (custom, see src/custom/recipes/README.md).
 * Load a text file (or paste it) with recipes separated by "---", check the
 * list, then save them all at once.
 */

export type BulkImportRecipesModalProps = {
  existingNames: readonly string[];
  onClose: () => void;
  onImported: () => void;
};

export function BulkImportRecipesModal({ existingNames, onClose, onImported }: BulkImportRecipesModalProps) {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedRecipeText[] | null>(null);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const existing = new Set(existingNames.map(recipeKey));

  const read = (source: string) => {
    const recipes = splitRecipeFile(source);
    if (recipes.length === 0) {
      toast({ title: 'No recipes found. Start each with its name, and put --- between recipes.', variant: 'destructive' });
      return;
    }
    if (recipes.length > MAX_BULK_RECIPES) {
      toast({ title: `That's ${recipes.length} recipes; import at most ${MAX_BULK_RECIPES} at a time.`, variant: 'destructive' });
      return;
    }
    setSkip(new Set(recipes.flatMap((r, i) => (existing.has(recipeKey(r.name)) ? [i] : []))));
    setParsed(recipes);
  };

  const loadFile = async (file: File) => {
    const content = await file.text();
    setText(content);
    read(content);
    if (fileInput.current) fileInput.current.value = '';
  };

  const chosen = parsed?.filter((r, i) => !skip.has(i) && !existing.has(recipeKey(r.name))) ?? [];

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/recipes-bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipes: chosen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save the recipes');
      const skippedNote = data.skipped?.length ? ` (${data.skipped.length} already saved)` : '';
      toast({ title: `Added ${data.added} recipe${data.added === 1 ? '' : 's'}${skippedNote}`, variant: 'success' });
      onImported();
      onClose();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : 'Could not save the recipes', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggle = (i: number) => setSkip((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import recipe bank</DialogTitle>
        </DialogHeader>

        {parsed === null ? (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              One text file with all your recipes. Start each with its name, then optional Serves / Prep / Cook lines,
              an Ingredients list and Instructions. Put a line of <code>---</code> between recipes.
            </p>
            <div className="flex flex-wrap gap-2">
              <input ref={fileInput} type="file" accept=".txt,.md,text/plain" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadFile(f); }} />
              <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                <FileText className="h-4 w-4 mr-2" />Choose file
              </Button>
              <Button type="button" variant="ghost" asChild>
                <a href="/custom/recipe-bank-template.txt" download>
                  <Download className="h-4 w-4 mr-2" />Template
                </a>
              </Button>
            </div>
            <Label htmlFor="recipe-bank-text" className="sr-only">Recipes</Label>
            <Textarea id="recipe-bank-text" value={text} onChange={(e) => setText(e.target.value)} rows={12}
              className="font-mono text-sm max-h-[45vh]" placeholder="…or paste the file here" />
          </div>
        ) : (
          <div className="space-y-1 py-2">
            <p className="text-sm text-muted-foreground mb-2">Untick any you don&apos;t want. Recipes already saved are skipped.</p>
            {parsed.map((r, i) => {
              const saved = existing.has(recipeKey(r.name));
              const ingredients = r.ingredients.filter((x) => x.text).length;
              return (
                <label key={i} className={`flex items-start gap-3 py-1.5 ${saved ? 'opacity-50' : ''}`}>
                  <input type="checkbox" className="h-5 w-5 mt-0.5 shrink-0" disabled={saved}
                    checked={!saved && !skip.has(i)} onChange={() => toggle(i)} />
                  <span className="text-sm">
                    {r.name}
                    <span className="block text-xs text-muted-foreground">
                      {saved ? 'Already saved' : `${ingredients} ingredient${ingredients === 1 ? '' : 's'}${r.instructions ? ', with steps' : ''}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <DialogFooter>
          {parsed === null ? (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={() => read(text)} disabled={!text.trim()}>Read recipes</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setParsed(null)} disabled={saving}>Back</Button>
              <Button onClick={() => void save()} disabled={chosen.length === 0 || saving}>
                {saving ? 'Adding…' : `Add ${chosen.length} recipe${chosen.length === 1 ? '' : 's'}`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
