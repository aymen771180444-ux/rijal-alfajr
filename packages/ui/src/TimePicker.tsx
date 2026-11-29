import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ListRow } from './List';
import { Sheet, SheetAction } from './Sheet';

const ITEM = 40;
const pad = (n: number) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** One scroll-snapping wheel column (iOS style). Tapping a value also selects it. */
function Wheel({
  values,
  value,
  onChange,
  label,
  testId,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  testId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = useRef(value);
  current.current = value;
  // Only a finger, a mouse wheel or a drag may change the value by scrolling; programmatic
  // scrolls (our own snap after a tap, or the browser scrolling an item into view) never do.
  const gesture = useRef(false);
  const startGesture = () => {
    gesture.current = true;
  };

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = Math.max(0, values.indexOf(current.current)) * ITEM;
  }, [values]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const scrollTo = (i: number) =>
    ref.current?.scrollTo({ top: i * ITEM, behavior: reducedMotion() ? 'auto' : 'smooth' });

  const onScroll = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el || !gesture.current) return;
      const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)));
      if (values[i] !== current.current) onChange(values[i]!);
    }, 90);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    gesture.current = false;
    const i = (values.indexOf(current.current) + step + values.length) % values.length;
    onChange(values[i]!);
    scrollTo(i);
  };

  return (
    <div
      ref={ref}
      className="ui-wheel-col"
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onScroll={onScroll}
      onKeyDown={onKey}
      onPointerDown={startGesture}
      onTouchStart={startGesture}
      onWheel={startGesture}
    >
      {values.map((v, i) => (
        <button
          key={v}
          type="button"
          tabIndex={-1}
          role="option"
          aria-selected={v === value}
          className="ui-wheel-item"
          data-testid={`${testId}-${v}`}
          onClick={() => {
            gesture.current = false;
            onChange(v);
            scrollTo(i);
          }}
        >
          {v}
        </button>
      ))}
    </div>
  );
}

/**
 * Inline hour and minute wheels (24 h). `value` is 'HH:mm'.
 * Test ids: `${testId}-wheel`, `${testId}-h-05`, `${testId}-m-30`.
 */
export function TimeWheel({
  value,
  onChange,
  labels,
  testId = 'time',
}: {
  value: string;
  onChange: (hhmm: string) => void;
  labels: { hours: string; minutes: string };
  testId?: string;
}) {
  const [h, m] = (/^\d\d:\d\d$/.test(value) ? value : '05:00').split(':') as [string, string];
  return (
    <div className="ui-wheel" data-testid={`${testId}-wheel`}>
      <div className="ui-wheel-band" aria-hidden="true" />
      <Wheel
        values={HOURS}
        value={h}
        onChange={(v) => onChange(`${v}:${m}`)}
        label={labels.hours}
        testId={`${testId}-h`}
      />
      <span className="ui-wheel-colon" aria-hidden="true">
        :
      </span>
      <Wheel
        values={MINUTES}
        value={m}
        onChange={(v) => onChange(`${h}:${v}`)}
        label={labels.minutes}
        testId={`${testId}-m`}
      />
    </div>
  );
}

/**
 * Time row (24 h "HH:mm") that opens a sheet with hour and minute wheels.
 * Test ids: row `${testId}`, sheet `${testId}-sheet`, wheels `${testId}-h-05` / `${testId}-m-30`,
 * confirm `${testId}-done`.
 */
export function TimePicker({
  label,
  value,
  onChange,
  placeholder = '--:--',
  labels,
  testId = 'time',
  fallback = '05:00',
  icon,
}: {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  placeholder?: string;
  labels: { done: string; cancel: string; hours: string; minutes: string };
  testId?: string;
  /** What the wheels show when there is no value yet. */
  fallback?: string;
  icon?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || fallback);
  // draft is always "HH:mm" (value is validated by the caller, fallback is a constant)
  const [h, m] = (draft.match(/^\d\d:\d\d$/) ? draft : fallback).split(':') as [string, string];

  return (
    <>
      <ListRow
        title={label}
        icon={icon}
        trailing={
          <span
            className={`ui-time-pill${value ? '' : ' ui-time-pill-empty'}`}
            data-testid={`${testId}-value`}
          >
            {value || placeholder}
          </span>
        }
        onClick={() => {
          setDraft(value || fallback);
          setOpen(true);
        }}
        testId={testId}
      />
      {open && (
        <Sheet
          title={label}
          onClose={() => setOpen(false)}
          testId={`${testId}-sheet`}
          leading={<SheetAction label={labels.cancel} />}
          trailing={
            <SheetAction
              label={labels.done}
              strong
              testId={`${testId}-done`}
              onClick={() => onChange(`${h}:${m}`)}
            />
          }
        >
          <TimeWheel value={`${h}:${m}`} onChange={setDraft} labels={labels} testId={testId} />
        </Sheet>
      )}
    </>
  );
}
