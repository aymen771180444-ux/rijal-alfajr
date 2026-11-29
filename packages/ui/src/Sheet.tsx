import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Open sheets, bottom to top: only the top one reacts to Esc and traps focus. */
const stack: string[] = [];
let scrollLocks = 0;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

const CloseContext = createContext<() => void>(() => undefined);

/** Inside a Sheet: closes it with the slide-down animation (then calls the sheet's onClose). */
export function useSheetClose(): () => void {
  return useContext(CloseContext);
}

/** Plain text header button (Cancel / Done) that runs `onClick` and then closes the sheet. */
export function SheetAction({
  label,
  onClick,
  testId,
  strong,
  disabled,
}: {
  label: string;
  onClick?: () => void;
  testId?: string;
  strong?: boolean;
  disabled?: boolean;
}) {
  const close = useSheetClose();
  return (
    <button
      type="button"
      className="ui-btn ui-btn-plain ui-btn-medium"
      style={strong ? { fontWeight: 600 } : { fontWeight: 400 }}
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        onClick?.();
        close();
      }}
    >
      {label}
    </button>
  );
}

export interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testId?: string;
  /** 'large' fills the screen (lists, camera); 'auto' fits the content. */
  size?: 'auto' | 'large';
  /** Header slots. When `trailing` is not given, a round close button labelled `closeLabel` is shown. */
  leading?: ReactNode;
  trailing?: ReactNode;
  closeLabel?: string;
}

/**
 * iOS bottom sheet: grabber, dimmed blurred backdrop, slide-up, swipe down / tap outside / Esc to
 * close, focus trap, safe-area padding. Rendered in a portal so blurred ancestors cannot clip it.
 */
export function Sheet({
  title,
  onClose,
  children,
  testId,
  size = 'auto',
  leading,
  trailing,
  closeLabel,
}: SheetProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const panel = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (prefersReducedMotion()) {
      onCloseRef.current();
      return;
    }
    setClosing(true);
    timer.current = setTimeout(() => onCloseRef.current(), 230);
  }, []);

  // Stack, scroll lock, initial focus and focus restore. Layout effects, so the stack is right
  // before the sheet is painted and again as soon as it is removed (keys never go to a stale top).
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    stack.push(id);
    scrollLocks++;
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer.current);
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
      scrollLocks = Math.max(0, scrollLocks - 1);
      if (scrollLocks === 0) document.body.style.overflow = '';
      if (before && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [id]);

  // Esc closes; Tab stays inside the top sheet.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return;
      // Another modal layer (e.g. a print preview) is in front: leave the keys to it.
      if ((document.activeElement as Element | null)?.closest('[data-modal-layer]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) {
        e.preventDefault();
        panel.current.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [id, requestClose]);

  // Swipe down on the grabber / header to close.
  const drag = useRef<{ y: number; t: number; dy: number; pointer: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button, a, input')) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0, pointer: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (panel.current) panel.current.style.transition = 'none';
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !panel.current) return;
    d.dy = Math.max(0, e.clientY - d.y);
    panel.current.style.transform = `translateY(${d.dy}px)`;
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    const el = panel.current;
    if (!d || !el || d.pointer !== e.pointerId) return;
    const velocity = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > 110 || (d.dy > 24 && velocity > 0.6)) {
      el.style.setProperty('--drag', `${d.dy}px`);
      el.style.transform = '';
      el.style.transition = '';
      requestClose();
    } else {
      el.style.transition = 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)';
      el.style.transform = '';
    }
  };

  return createPortal(
    <CloseContext.Provider value={requestClose}>
      <div className="ui-sheet-layer" data-closing={closing ? 'true' : undefined}>
        <div className="ui-sheet-backdrop" aria-hidden="true" onClick={requestClose} />
        <div
          ref={panel}
          className={`ui-sheet${size === 'large' ? ' ui-sheet-large' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          data-testid={testId}
        >
          <div
            className="ui-sheet-grab"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div className="ui-sheet-grabber" />
            <div className="ui-sheet-head">
              <div>{leading}</div>
              <h2 className="ui-sheet-title" id={titleId}>
                {title}
              </h2>
              <div>
                {trailing ?? (
                  <button
                    type="button"
                    className="ui-icon-btn ui-sheet-x"
                    aria-label={closeLabel}
                    data-testid="sheet-close"
                    onClick={requestClose}
                    style={{ inlineSize: 32, blockSize: 32 }}
                  >
                    <X size={18} strokeWidth={2.25} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="ui-sheet-body">{children}</div>
        </div>
      </div>
    </CloseContext.Provider>,
    document.body,
  );
}
