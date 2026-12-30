'use client';

import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PartyCharacter } from './party';
import { dueText, groupQuests, questLevel, type Quest, type QuestSection } from './quests';
import { DIFFICULTY_TEXT, HEADER_BAR } from './look';
import { PROFESSION_LABEL } from './professions';
import { Sprite } from './Sprite';

/** The tick that puts a quest on the home screen, as the game's does for its map. */
export function TrackBox({ title, tracked, onChange }: { title: string; tracked: boolean; onChange: (tracked: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={tracked}
      aria-label={`Show ${title} on the home screen`}
      onClick={() => onChange(!tracked)}
      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-sm border-2 border-[#8a6d3b] bg-[#120d09]">
        {tracked && <Check className="h-6 w-6 text-[#ffe01f]" strokeWidth={4} aria-hidden />}
      </span>
    </button>
  );
}

function QuestRow({ quest, partners, level, today, choosing, onOpen, onTrack }: {
  quest: Quest;
  /** Names of the others doing it too. */
  partners: string[];
  level: number;
  today: string;
  choosing: boolean;
  onOpen: () => void;
  onTrack: (tracked: boolean) => void;
}) {
  const due = dueText(quest.dueDate, today);
  return (
    <li className={cn('flex items-start gap-1', choosing && !quest.tracked && 'opacity-60')} data-quest={quest.ref}>
      <button type="button" onClick={onOpen} className="flex min-h-[44px] min-w-0 flex-1 items-start gap-3 rounded-sm px-2 py-1.5 text-left hover:bg-white/5">
        <span
          aria-hidden
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#c9a24a] bg-[#4a1f14] text-sm font-bold leading-none text-[#ffe01f]"
        >
          {quest.waiting ? '?' : '…'}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-base font-semibold leading-snug break-words', DIFFICULTY_TEXT[quest.difficulty])} data-difficulty={quest.difficulty}>
            [{level}] {quest.title}
          </span>
          {quest.objectives.map((o) => <span key={o.id} className="block text-sm">- {o.title}</span>)}
          {partners.length > 0 && <span className="block text-sm">- With {partners.join(' and ')}</span>}
          {quest.trains && quest.trains !== 'none' && <span className="block text-sm text-[#d8cbb0]">- Trains {PROFESSION_LABEL[quest.trains]}</span>}
          {quest.waiting && <span className="block text-sm">- Ready to turn in to a parent</span>}
          {due && <span className={cn('block text-sm', due.overdue ? 'text-[#ff8a80]' : 'text-[#d8cbb0]')}>- {due.text}</span>}
        </span>
      </button>
      {choosing && <TrackBox title={quest.title} tracked={quest.tracked} onChange={onTrack} />}
    </li>
  );
}

function Section({ section, character, children }: { section: QuestSection; character?: PartyCharacter; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const Icon = open ? Minus : Plus;
  return (
    <section>
      <h3>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={cn('flex min-h-[44px] w-full items-center gap-2 rounded-sm px-2 text-left text-lg', HEADER_BAR)}>
          {character && <Sprite character={character.character} face className="h-8 w-9 shrink-0" />}
          <span className="flex-1 truncate">{section.assignee ? section.assignee.name : 'Party quests'}</span>
          <span className="text-sm text-[#d8cbb0]">{section.quests.length}</span>
          <Icon className="h-6 w-6 text-[#ffe01f]" strokeWidth={4} aria-hidden />
        </button>
      </h3>
      {open && <ul className="py-1">{children}</ul>}
    </section>
  );
}

/** The right-hand pages: everyone's quests, coloured by how hard they are for that character. */
export function QuestList({ quests, party, sharedLevel, today, choosing, onOpen, onTrack }: {
  quests: Quest[];
  party: PartyCharacter[];
  /** The level a quest nobody holds is measured against. */
  sharedLevel: number;
  today: string;
  /** Picking which quests go on the home screen: every quest, each with a tick. */
  choosing: boolean;
  onOpen: (quest: Quest) => void;
  onTrack: (ref: string, tracked: boolean) => void;
}) {
  const shown = choosing ? quests : quests.filter((q) => q.tracked);
  if (shown.length === 0) {
    return (
      <p className="p-6 text-center text-base text-[#d8cbb0]">
        {quests.length === 0 ? 'No quests. Rest at the inn.' : 'No quests on the home screen. Tap All quests to pick some.'}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {groupQuests(shown, party).map((section) => {
        const character = party.find((p) => p.id === section.key);
        return (
          <Section key={section.key || 'party'} section={section} character={character}>
            {section.quests.map((q) => (
              <QuestRow
                key={q.ref}
                quest={q}
                partners={party.filter((p) => p.id !== section.key && q.people.includes(p.id)).map((p) => p.name)}
                level={questLevel(character?.character.level ?? sharedLevel, q.difficulty)}
                today={today}
                choosing={choosing}
                onOpen={() => onOpen(q)}
                onTrack={(tracked) => onTrack(q.ref, tracked)}
              />
            ))}
          </Section>
        );
      })}
    </div>
  );
}
