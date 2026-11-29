import {
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Check, CircleExclamationPoint } from 'lucide-react';
import { Button } from './Button';
import { BackButton } from './NavBar';

export type WizardDirection = 'forward' | 'back';

export interface WizardNext {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  testId?: string;
  icon?: ReactNode;
}

/**
 * One wizard screen (D37): one question, progress dots, back on the top leading side, a big Next in
 * the thumb zone. The step body slides in from the reading direction (forward) or the opposite side
 * (back); reduced motion turns the slide off (tokens.css). The whole step is a form, so Enter = Next.
 * The first `[data-autofocus]` element of the step is focused when it appears, else the title.
 *
 * Test ids: `${testId}` (form, `data-step` = stepKey), `wiz-dots` (`data-step` = 1-based), `wiz-back`,
 * `wiz-next` (unless `next.testId`), `wiz-error`.
 */
export function Wizard({
  stepKey,
  step,
  total,
  direction = 'forward',
  art,
  eyebrow,
  title,
  subtitle,
  children,
  onBack,
  backLabel,
  next,
  secondary,
  error,
  progressLabel,
  trailing,
  testId = 'wizard',
  hideDots,
}: {
  stepKey: string;
  /** 0-based index of this step among `total` dotted steps. */
  step: number;
  total: number;
  direction?: WizardDirection;
  art?: ReactNode;
  /** Small line above the title (e.g. the app name on the welcome screen). */
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  onBack?: () => void;
  backLabel: string;
  next?: WizardNext;
  /** Extra actions under Next (secondary buttons). */
  secondary?: ReactNode;
  /** Gentle inline validation message. */
  error?: ReactNode;
  /** Accessible name of the dots, e.g. "Step 2 of 5". */
  progressLabel: string;
  /** Top bar trailing slot (e.g. a language button). */
  trailing?: ReactNode;
  testId?: string;
  hideDots?: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const target =
      el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('h1');
    target?.focus({ preventScroll: true });
  }, [stepKey]);

  return (
    <form
      className="ui-wiz"
      data-testid={testId}
      data-step={stepKey}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (next && !next.disabled && !next.busy) next.onClick();
      }}
    >
      <div className="ui-wiz-top">
        <div className="ui-wiz-side">
          {onBack && <BackButton label={backLabel} onClick={onBack} testId="wiz-back" />}
        </div>
        {!hideDots && (
          <div
            className="ui-dots"
            role="progressbar"
            aria-label={progressLabel}
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step + 1}
            data-testid="wiz-dots"
            data-step={step + 1}
          >
            {Array.from({ length: total }, (_, i) => (
              <span
                key={i}
                className="ui-dot"
                data-state={i < step ? 'done' : i === step ? 'current' : 'todo'}
              />
            ))}
          </div>
        )}
        <div className="ui-wiz-side ui-wiz-side-end">{trailing}</div>
      </div>

      <div className="ui-wiz-stage">
        <div key={stepKey} ref={stage} className="ui-wiz-step" data-dir={direction}>
          {art && <div className="ui-wiz-art">{art}</div>}
          <div className="ui-wiz-head">
            {eyebrow}
            <h1 className="ui-wiz-title" tabIndex={-1}>
              {title}
            </h1>
            {subtitle && <p className="ui-wiz-sub">{subtitle}</p>}
          </div>
          {children && <div className="ui-wiz-body">{children}</div>}
          {error && (
            <p className="ui-wiz-error" role="alert" data-testid="wiz-error">
              <CircleExclamationPoint size={20} strokeWidth={2} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>

      {(next || secondary) && (
        <div className="ui-wiz-dock">
          {next && (
            <Button
              type="submit"
              testId={next.testId ?? 'wiz-next'}
              disabled={next.disabled || next.busy}
              aria-busy={next.busy || undefined}
              className="ui-wiz-next"
              icon={next.icon}
            >
              {next.label}
            </Button>
          )}
          {secondary}
        </div>
      )}
    </form>
  );
}

/** Big centred text field for a one-question step (first name, father's name ...). */
export function BigField({
  label,
  testId,
  ...input
}: {
  label: string;
  testId?: string;
  ref?: Ref<HTMLInputElement>;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="ui-big-field">
      <span className="ui-sr">{label}</span>
      <input
        className="ui-big-input"
        data-testid={testId}
        data-autofocus=""
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
        {...input}
      />
    </label>
  );
}

export interface Choice<T extends string> {
  value: T;
  title: ReactNode;
  subtitle?: ReactNode;
  art?: ReactNode;
  testId?: string;
}

/**
 * Big tappable cards (one choice). Radio semantics; arrow keys move the choice (mirrored in RTL).
 */
export function ChoiceCards<T extends string>({
  choices,
  value,
  onChange,
  ariaLabel,
  testId,
}: {
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
  ariaLabel: string;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = value === null ? -1 : choices.findIndex((c) => c.value === value);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const moves: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
    };
    const step = moves[e.key];
    if (!step) return;
    e.preventDefault();
    const nextIndex = (Math.max(0, index) + step + choices.length) % choices.length;
    onChange(choices[nextIndex]!.value);
    ref.current?.querySelectorAll<HTMLButtonElement>('button')[nextIndex]?.focus();
  };
  return (
    <div
      ref={ref}
      className="ui-choices"
      role="radiogroup"
      aria-label={ariaLabel}
      data-testid={testId}
      onKeyDown={onKey}
    >
      {choices.map((c, i) => {
        const on = c.value === value;
        return (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index === -1 && i === 0) ? 0 : -1}
            className="ui-choice"
            data-testid={c.testId}
            data-autofocus={(index === -1 ? i === 0 : on) ? '' : undefined}
            onClick={() => onChange(c.value)}
          >
            {c.art && (
              <span className="ui-choice-art" aria-hidden="true">
                {c.art}
              </span>
            )}
            <span className="ui-choice-text">
              <span className="ui-choice-title">{c.title}</span>
              {c.subtitle && <span className="ui-choice-sub">{c.subtitle}</span>}
            </span>
            <span className="ui-choice-check" aria-hidden="true">
              {on && <Check size={18} strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
