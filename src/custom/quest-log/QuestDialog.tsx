'use client';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { DIFFICULTY_LABEL, dueText, questLevel, type Quest } from './quests';
import { DIFFICULTIES, type Difficulty } from './state';
import { DIFFICULTY_FILL } from './look';
import { OwnerPicker } from './OwnerPicker';
import type { PartyCharacter } from './party';
import { PROFESSION_LABEL, type Training } from './professions';
import { TrainingPicker } from './TrainingPicker';

/** One quest: what it asks, how hard it is, whether it is on the home screen, and handing it in. */
export function QuestDialog({ quest, party, characterLevel, today, onClose, onAssign, onComplete, onCompleteObjective, onDifficulty, onTrains, onTrack }: {
  quest: Quest;
  party: PartyCharacter[];
  characterLevel: number;
  today: string;
  onClose: () => void;
  /** Give it to these people, or to nobody. */
  onAssign: (people: string[]) => Promise<void>;
  onComplete: () => void;
  onCompleteObjective: (taskId: string) => void;
  onDifficulty: (difficulty: Difficulty | null) => void;
  onTrains: (trains: Training) => void;
  onTrack: (tracked: boolean) => void;
}) {
  const names = quest.people.map((id) => party.find((p) => p.id === id)?.name).filter(Boolean);
  // One decimal at most: 1.5, or 1.7 for a third of five.
  const each = Math.round((quest.skill / Math.max(1, quest.people.length)) * 10) / 10;
  const facts = [
    quest.assignedTo ? `For ${names.join(' and ') || quest.assignedTo.name}` : 'For anyone in the party',
    dueText(quest.dueDate, today)?.text,
    quest.points > 0 ? `Reward: ${quest.points} points` : null,
    quest.trains && quest.trains !== 'none' ? `+${each} ${PROFESSION_LABEL[quest.trains]}${quest.people.length > 1 ? ' each' : ''}` : null,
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

        <OwnerPicker party={party} people={quest.people} onPick={onAssign} />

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

        {quest.trains && (
          <div>
            <h4 className="mb-1 font-bold">Trains</h4>
            <TrainingPicker value={quest.trains} onPick={onTrains} />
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
