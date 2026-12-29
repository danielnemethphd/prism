import { PROFESSION_LABEL, TRAININGS, type Training } from './professions';

/** The professions as buttons, and None. */
export function TrainingPicker({ value, onPick }: { value: Training; onPick: (training: Training) => void }) {
  return (
    <div role="group" aria-label="Profession" className="flex flex-wrap gap-1">
      {TRAININGS.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={value === t}
          onClick={() => onPick(t)}
          className="min-h-[44px] rounded-sm border border-border px-3 text-sm aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground"
        >
          {t === 'none' ? 'None' : PROFESSION_LABEL[t]}
        </button>
      ))}
    </div>
  );
}
