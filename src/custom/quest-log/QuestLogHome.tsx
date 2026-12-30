'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, PanelLeft, Settings } from 'lucide-react';
import { useDisplayToday, useTimeFormat } from '@/components/providers/TimeFormatProvider';
import { useCalmIdle } from '@/components/screensaver/calmMode';
import { setCellDrift } from '@/components/layout/grid/CssGridDisplay';
import { useNow } from '@/lib/hooks/useNow';
import { usePersistedState } from '@/lib/hooks/usePersistedState';
import { formatDisplayTime } from '@/lib/utils/timeFormat';
import { cn } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import type { ThemedHomeProps } from '@/custom/themes/types';
import { CharacterDialog } from './CharacterDialog';
import { HomePanel } from './HomePanel';
import { FRAME, HEADER_BAR, LEATHER, PARCHMENT, STONE_BUTTON } from './look';
import { MapMarkers } from './MapMarkers';
import { questMarkers } from './markers';
import { isPanelChoice, PANEL_ALL, PANEL_KEY } from './panel';
import { PanelDialog } from './PanelDialog';
import { ParchmentMap } from './ParchmentMap';
import { PartyRow } from './PartyRow';
import { QuestDialog } from './QuestDialog';
import { QuestList } from './QuestList';
import { TimedQuests } from './TimedQuests';
import { buildQuests, partyLevel, upcomingQuests } from './quests';
import { useQuestLog } from './useQuestLog';

const RANGES = [{ label: 'Today', days: 1 }, { label: '3 days', days: 3 }, { label: 'Week', days: 7 }, { label: 'Month', days: 30 }];

/** "All quests" goes back to the home screen's own on its own: a wall is walked away from. */
const CHOOSING_MS = 3 * 60 * 1000;

/** The home screen of the Quest Log theme. */
export function QuestLogHome({ events, eventsLoading, chores, onCompleteChore, onChoresChanged, onOpenEvent, pinFree, bottomOffset = 0 }: ThemedHomeProps) {
  const log = useQuestLog(pinFree, chores, onChoresChanged);
  const { state, party, tasks, change } = log;
  const now = useNow(30_000);
  const { today, timeZone } = useDisplayToday();
  const { timeFormat } = useTimeFormat();
  const [days, setDays] = useState(7);
  const [choosing, setChoosing] = useState(false);
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [panel, setPanel] = usePersistedState(PANEL_KEY, PANEL_ALL, isPanelChoice);
  const [arranging, setArranging] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);

  // `state` restarts the wait: someone is still ticking quests.
  useEffect(() => {
    if (!choosing) return;
    const timer = setTimeout(() => setChoosing(false), CHOOSING_MS);
    return () => clearTimeout(timer);
  }, [choosing, state]);

  // Idle with the dashboard as the look: move a few pixels, to spare the panel.
  const windowRef = useRef<HTMLDivElement>(null);
  const idle = useCalmIdle();
  useEffect(() => { if (windowRef.current) setCellDrift(windowRef.current, idle); }, [idle]);

  const quests = useMemo(() => buildQuests(tasks, chores, state), [tasks, chores, state]);
  const timed = useMemo(() => upcomingQuests(events, state, { now, today, days, timeZone }), [events, state, now, today, days, timeZone]);
  const markers = questMarkers(quests, chores, log.finished, state, { now, today });
  const sharedLevel = partyLevel(party.map((p) => p.character));

  const track = (ref: string, tracked: boolean) => { void change({ op: 'track', ref, tracked }); };
  const open = quests.find((q) => q.ref === openRef);
  const picked = party.find((p) => p.id === pickedId);

  return (
    <div className="relative z-10 flex min-h-[var(--app-vh,100dvh)] p-2 font-sans lg:h-[var(--app-vh,100dvh)] lg:p-3" style={{ paddingBottom: bottomOffset || undefined }} data-quest-log>
      <div ref={windowRef} className={cn('flex min-h-0 w-full flex-col rounded-md duration-1000', FRAME, LEATHER)}>
        <header className="flex min-h-[52px] items-center gap-3 border-b-2 border-[#8a6d3b] px-3">
          <BookOpen className="h-7 w-7 shrink-0 text-[#ffe01f]" aria-hidden />
          <h1 className="flex-1 truncate text-xl font-bold text-[#ffe01f] lg:text-center">Map &amp; Quest Log</h1>
          {!panel.clock && <span className="text-xl font-bold tabular-nums">{formatDisplayTime(now, timeFormat, {}, timeZone)}</span>}
          <button type="button" onClick={() => setArranging(true)} aria-label="Time, weather and photos" className="flex h-[44px] w-[44px] items-center justify-center hover:text-[#ffe01f]">
            <PanelLeft className="h-6 w-6" aria-hidden />
          </button>
          <Link href="/settings?section=display" aria-label="Change theme" className="flex h-[44px] w-[44px] items-center justify-center hover:text-[#ffe01f]">
            <Settings className="h-6 w-6" aria-hidden />
          </Link>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 xl:flex-row">
          <HomePanel choice={panel} now={now} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 lg:flex-row">
            <section aria-label="Timed quests" className={cn('relative flex min-h-0 flex-col overflow-hidden rounded-sm lg:flex-[1.7]', FRAME, PARCHMENT)}>
              <ParchmentMap />
              <div className={cn('relative flex flex-wrap items-center gap-1 p-1', HEADER_BAR)} role="group" aria-label="How far ahead">
                {RANGES.map((r) => (
                  <button key={r.days} type="button" aria-pressed={days === r.days} onClick={() => setDays(r.days)} className={STONE_BUTTON}>{r.label}</button>
                ))}
              </div>
              <div className="relative min-h-0 flex-1 overflow-y-auto p-4 max-lg:pb-44">
                <MapMarkers
                  markers={markers}
                  onPick={(m) => { if (quests.some((q) => q.ref === m.ref)) setOpenRef(m.ref); else toast({ title: `Quest complete: ${m.title}` }); }}
                />
                {!(eventsLoading && events.length === 0) && (
                  <TimedQuests quests={timed} party={party} today={today} now={now} choosing={choosing} onOpen={onOpenEvent} onTrack={track} />
                )}
              </div>
              <div className="relative px-3 pb-3">
                <PartyRow party={party} quests={quests} today={today} onPick={(p) => setPickedId(p.id)} />
              </div>
            </section>

            <section aria-label="Quests" className="flex min-h-0 flex-col gap-2 lg:flex-1">
              <div className="flex items-center gap-1" role="group" aria-label="Which quests">
                <button type="button" aria-pressed={!choosing} onClick={() => setChoosing(false)} className={STONE_BUTTON}>Home screen</button>
                <button type="button" aria-pressed={choosing} onClick={() => setChoosing(true)} className={STONE_BUTTON}>All quests</button>
                <span className="ml-auto pr-2 text-sm text-[#ffe01f] tabular-nums">Quests: {quests.filter((q) => q.tracked).length}/{quests.length}</span>
              </div>
              {choosing && <p className="px-2 text-sm text-[#d8cbb0]">Ticked quests show on the home screen.</p>}
              {log.error && <p role="alert" className="px-2 text-sm text-[#ff8a80]">The quest log could not be updated. It will try again.</p>}
              <div className={cn('min-h-0 flex-1 overflow-y-auto rounded-sm p-2', FRAME, 'bg-[#17110c]')}>
                {!(log.loading && quests.length === 0) && (
                  <QuestList quests={quests} party={party} sharedLevel={sharedLevel} today={today} choosing={choosing} onOpen={(q) => setOpenRef(q.ref)} onTrack={track} />
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {arranging && <PanelDialog choice={panel} onChange={setPanel} onClose={() => setArranging(false)} />}
      {open && (
        <QuestDialog
          quest={open}
          party={party}
          characterLevel={party.find((p) => p.id === open.assignedTo?.id)?.character.level ?? sharedLevel}
          today={today}
          onClose={() => setOpenRef(null)}
          onAssign={(people) => log.assign(open.ref, people)}
          onComplete={() => {
            setOpenRef(null);
            if (open.kind === 'task') void log.completeTask(open.id);
            else void onCompleteChore?.(open.id);
          }}
          onCompleteObjective={(id) => { void log.completeTask(id); }}
          onDifficulty={(difficulty) => { void change({ op: 'difficulty', ref: open.ref, difficulty }); }}
          onTrains={(profession) => { void change({ op: 'profession', ref: open.ref, profession }); }}
          onTrack={(tracked) => track(open.ref, tracked)}
        />
      )}
      {picked && (
        <CharacterDialog
          key={picked.id}
          member={picked}
          skills={log.skills[picked.id] ?? {}}
          onClose={() => setPickedId(null)}
          onSave={(character) => { setPickedId(null); void change({ op: 'character', memberId: picked.id, character }); }}
        />
      )}
    </div>
  );
}
