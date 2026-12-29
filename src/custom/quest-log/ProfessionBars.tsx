import { cn } from '@/lib/utils';
import { PROFESSION_HINT, PROFESSION_LABEL, PROFESSIONS, rankOf, type Skills } from './professions';

/** Someone's professions, each with its rank and a bar that fills to the next one. */
export function ProfessionBars({ skills }: { skills: Skills[string] }) {
  return (
    <ul className="grid gap-x-4 gap-y-3 sm:grid-cols-2" aria-label="Professions">
      {PROFESSIONS.map((p) => {
        const skill = skills[p] ?? 0;
        const rank = rankOf(skill);
        return (
          <li key={p} className={cn(skill === 0 && 'opacity-70')} data-profession={p}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-bold">{PROFESSION_LABEL[p]}</span>
              <span className="text-xs text-muted-foreground">{skill === 0 ? PROFESSION_HINT[p] : rank.name}</span>
            </div>
            <div
              role="progressbar"
              aria-label={PROFESSION_LABEL[p]}
              aria-valuemin={0}
              aria-valuemax={rank.cap}
              aria-valuenow={skill}
              className="relative h-6 overflow-hidden rounded-sm border border-[#8a6d3b] bg-[#120d09]"
            >
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden>
                <rect width={(skill / rank.cap) * 100} height="1" fill="#2b4fa8" />
              </svg>
              <span className="relative block text-center text-sm font-bold leading-[1.4rem] text-white tabular-nums">{skill} / {rank.cap}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
