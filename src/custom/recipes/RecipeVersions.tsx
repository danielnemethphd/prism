'use client';

import { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { versionsOf } from './versions';

/**
 * In a recipe's detail view: its other versions, and "Save as our version"
 * (custom, see src/custom/recipes/README.md).
 */

type RecipeRef = { id: string; name: string };

export type RecipeVersionsProps<R extends RecipeRef> = {
  recipe: R;
  recipes: readonly R[];
  onOpen: (recipe: R) => void;
  onSaveVersion: () => Promise<void>;
};

export function RecipeVersions<R extends RecipeRef>({ recipe, recipes, onOpen, onSaveVersion }: RecipeVersionsProps<R>) {
  const [saving, setSaving] = useState(false);
  const others = versionsOf(recipe, recipes);

  const save = async () => {
    setSaving(true);
    try {
      await onSaveVersion();
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : 'Could not save the version', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t border-border pt-3 space-y-2">
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Other versions:</span>
          {others.map((r) => (
            <Button key={r.id} variant="outline" size="sm" onClick={() => onOpen(r)}>{r.name}</Button>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" onClick={() => void save()} disabled={saving}>
        <GitBranch className="h-4 w-4 mr-1" />
        {saving ? 'Saving…' : 'Save as our version'}
      </Button>
      <p className="text-xs text-muted-foreground">
        Makes a copy to change, and keeps this one as it is.
      </p>
    </div>
  );
}
