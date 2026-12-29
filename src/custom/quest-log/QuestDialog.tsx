'use client';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { DIFFICULTY_LABEL, dueText, questLevel, type Quest } from './quests';
import { DIFFICULTIES, type Difficulty } from './state';
import { DIFFICULTY_FILL } from './look';
import { PROFESSION_LABEL, PROFESSIONS, skillGain, type Profession } from './professions';

/** One quest: what it asks, how hard it is, whether it is on the home screen, and handing it in. */
export function QuestDialog({ quest, characterLevel, today, onClose, onComplete, onCompleteObjective, onDifficulty, onProfession, onTrack }: {
  quest: Quest;
  characterLevel: number;
  today: string;
  onClose: () => void;
  onComplete: () => void;
  onCompleteObjective: (taskId: string) => void;
  onDifficulty: (difficulty: Difficulty | null) => void;
  onProfession: (profession: Profession) => void;
  onTrack: (tracked: boolean) => void;
}) {
  const facts = [
    quest.assignedTo ? `For ${quest.assignedTo.name}` : 'For anyone in the party',
    dueText(quest.dueDate, today)?.text,
    quest.points > 0 ? `Reward: ${quest.points} points` : null,
    quest.profession ? `+${skillGain(quest.points)} ${PROFESSION_LABEL[quest.profession]}` : null,
  ].filter(Boolean);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-lg" data-quest-dialog>
        <DialogTitle>{quest.title}</DialogTitle>
        <DialogDescription className="text-body text-foreground">{facts.join(' · ')}</DialogDescription>
        {quest.description && <p className="whitespace-pre-wrap text-body">{quest.description}</p>}

        {quest.objectives.length > 0 && (
          <div>
            <h4 className="mb-1 font-bold">Objectives</h4>
            <ul className="space-y-1">
              {quest.objectives.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2">
                  <span>{o.title}</span>
                  <Button variant="outline" className="min-h-[44px]" onClick={() => onCompleteObjective(o.id)} aria-label={`Complete ${o.title}`}>Done</Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div role="group" aria-label="Difficulty">
          <h4 className="mb-1 font-bold">Difficulty</h4>
          <div className="grid grid-cols-5 gap-1">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={quest.difficulty === d}
                onClick={() => onDifficulty(d)}
                className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-sm border border-border px-1 text-xs aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <span className={cn('rounded-sm px-2 text-sm font-bold text-black ring-1 ring-black/50', DIFFICULTY_FILL[d])}>{questLevel(characterLevel, d)}</span>
                {DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
          {quest.picked && (
            <button type="button" onClick={() => onDifficulty(null)} className="min-h-[44px] text-sm underline">
              Go by its {quest.kind === 'task' ? 'priority' : 'points'} instead
            </button>
          )}
        </div>

        {quest.profession && (
          <div role="group" aria-label="Profession">
            <h4 className="mb-1 font-bold">Trains</h4>
            <div className="flex flex-wrap gap-1">
              {PROFESSIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={quest.profession === p}
                  onClick={() => onProfession(p)}
                  className="min-h-[44px] rounded-sm border border-border px-3 text-sm aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
                >
                  {PROFESSION_LABEL[p]}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="flex min-h-[44px] items-center justify-between gap-3 font-bold">
          On the home screen
          <Switch checked={quest.tracked} onCheckedChange={onTrack} />
        </label>

        <Button size="lg" className="min-h-[56px] w-full text-lg" onClick={onComplete}>
          {quest.waiting ? 'Approve' : 'Complete quest'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
