import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { LANGUAGES, setLanguage, type Language } from '@rijal/core';

export interface Segment<T extends string> {
  value: T;
  label: string;
  testId?: string;
}

/**
 * iOS segmented control with a sliding thumb. `kind="radio"` for a choice (default),
 * `kind="tab"` when it switches views. Arrow keys move the choice (mirrored in RTL).
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  ariaLabel,
  testId,
  kind = 'radio',
  large,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  testId?: string;
  kind?: 'radio' | 'tab';
  large?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    segments.findIndex((s) => s.value === value),
  );
  const style = { '--n': segments.length, '--i': index } as CSSProperties;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    let step = 0;
    if (e.key === 'ArrowRight') step = rtl ? -1 : 1;
    else if (e.key === 'ArrowLeft') step = rtl ? 1 : -1;
    if (!step) return;
    e.preventDefault();
    const next = segments[(index + step + segments.length) % segments.length]!;
    onChange(next.value);
    ref.current?.querySelectorAll<HTMLButtonElement>('button')[segments.indexOf(next)]?.focus();
  };

  return (
    <div
      ref={ref}
      className={`ui-seg${large ? ' ui-seg-large' : ''}`}
      role={kind === 'tab' ? 'tablist' : 'radiogroup'}
      aria-label={ariaLabel}
      data-testid={testId}
      style={style}
      onKeyDown={onKey}
    >
      <span className="ui-seg-thumb" aria-hidden="true" />
      {segments.map((s) => {
        const on = s.value === value;
        return (
          <button
            key={s.value}
            type="button"
            className="ui-seg-btn"
            role={kind === 'tab' ? 'tab' : 'radio'}
            aria-checked={kind === 'radio' ? on : undefined}
            aria-selected={kind === 'tab' ? on : undefined}
            tabIndex={on ? 0 : -1}
            data-testid={s.testId ?? (testId ? `${testId}-${s.value}` : undefined)}
            onClick={() => onChange(s.value)}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

/** Language names are written in their own language, so they never go through i18n. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
};

/** Language switch shared by both apps: العربية · English · Français. */
export function LanguageControl({
  value,
  ariaLabel,
  testId = 'lang-switch',
}: {
  value: string;
  ariaLabel: string;
  testId?: string;
}) {
  return (
    <SegmentedControl
      segments={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
      value={value as Language}
      onChange={(l) => setLanguage(l)}
      ariaLabel={ariaLabel}
      testId={testId}
      large
    />
  );
}
