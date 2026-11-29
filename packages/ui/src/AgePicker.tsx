import { useRef, type CSSProperties, type KeyboardEvent } from 'react';

/**
 * Big round number chips (kid friendly). Chip test ids: `${testId}-${n}`.
 * With `clearable`, tapping the chosen chip again clears the choice (optional filters).
 */
export function AgePicker({
  value,
  onChange,
  min = 4,
  max = 15,
  ariaLabel,
  testId,
  clearable,
  columns = 6,
}: {
  value: number | null;
  onChange: (age: number | null) => void;
  min?: number;
  max?: number;
  ariaLabel: string;
  testId?: string;
  clearable?: boolean;
  columns?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const ages = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const focusIndex = value === null ? 0 : Math.max(0, ages.indexOf(value));

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const moves: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    };
    const step = moves[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.min(ages.length - 1, Math.max(0, focusIndex + step));
    onChange(ages[next]!);
    ref.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
  };

  return (
    <div
      ref={ref}
      className="ui-age"
      role="radiogroup"
      aria-label={ariaLabel}
      data-testid={testId}
      style={{ '--cols': columns } as CSSProperties}
      onKeyDown={onKey}
    >
      {ages.map((n, i) => {
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={i === focusIndex ? 0 : -1}
            className="ui-age-chip"
            data-testid={testId ? `${testId}-${n}` : undefined}
            onClick={() => onChange(on && clearable ? null : n)}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}
