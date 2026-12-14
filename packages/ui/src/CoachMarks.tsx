import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** One coach mark: the element with `data-testid={target}` and one short sentence about it. */
export interface CoachStep {
  target: string;
  text: string;
}

export interface CoachLabels {
  next: string;
  done: string;
  skip: string;
  /** e.g. "2 / 4" */
  progress: (step: number, total: number) => string;
}

/** True once the tour with this key was finished or skipped on this device. Never throws. */
export function tourSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    // storage blocked: do not nag on every launch, behave as if seen
    return true;
  }
}

export function markTourSeen(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // ignore: the tour may show again next time
  }
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

function findTarget(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${CSS.escape(id)}"]`);
}

/**
 * First-use tour (C-15): dims the screen, lights up one button at a time and explains it in one
 * sentence. Steps whose button is not on screen are skipped. Skippable at any time (button or Esc).
 */
export function CoachMarks({
  steps,
  labels,
  onClose,
  testId = 'tour',
}: {
  steps: CoachStep[];
  labels: CoachLabels;
  /** Called once, when the tour is finished or skipped. */
  onClose: () => void;
  testId?: string;
}) {
  // Only the steps whose element exists once the screen under the tour is painted (a layout effect,
  // not render time: elements rendered in the same pass are not in the DOM yet).
  const [list, setList] = useState<CoachStep[] | null>(null);
  const stepsRef = useRef(steps);
  useLayoutEffect(() => {
    setList(stepsRef.current.filter((s) => findTarget(s.target)));
  }, []);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const closed = useRef(false);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }, [onClose]);

  const step = list?.[i];

  const measure = useCallback(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    setBox({
      top: r.top - PAD,
      left: r.left - PAD,
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
    });
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    findTarget(step.target)?.scrollIntoView({ block: 'center', inline: 'nearest' });
    measure();
    nextRef.current?.focus({ preventScroll: true });
  }, [step, measure]);

  useEffect(() => {
    if (list && list.length === 0) close();
  }, [list, close]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [measure, close]);

  if (!step || !list) return null;
  const last = i === list.length - 1;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  // Bubble below the lit element when it is in the top half of the screen, else above it.
  const below = !box || box.top + box.height / 2 < vh / 2;
  const bubbleStyle = box
    ? below
      ? { top: Math.min(box.top + box.height + 12, vh - 180) }
      : { bottom: Math.max(vh - box.top + 12, 12) }
    : { top: vh / 3 };

  return createPortal(
    <div
      className="ui-coach"
      data-testid={testId}
      data-step={i}
      role="dialog"
      aria-modal="true"
      aria-label={step.text}
    >
      {box ? (
        <div
          className="ui-coach-spot"
          data-testid={`${testId}-spot`}
          data-target={step.target}
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      ) : (
        <div className="ui-coach-dim" />
      )}
      <div className="ui-coach-bubble ui-card" style={bubbleStyle}>
        <p className="t-callout" data-testid={`${testId}-text`}>
          {step.text}
        </p>
        <div className="ui-coach-actions">
          <span className="t-footnote t-secondary" aria-hidden="true">
            {labels.progress(i + 1, list.length)}
          </span>
          {!last && (
            <button
              type="button"
              className="ui-btn ui-btn-plain ui-btn-small"
              data-testid={`${testId}-skip`}
              onClick={close}
            >
              {labels.skip}
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            className="ui-btn ui-btn-filled ui-btn-small"
            data-testid={`${testId}-next`}
            onClick={() => (last ? close() : setI(i + 1))}
          >
            {last ? labels.done : labels.next}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
