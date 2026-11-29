import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  encodeMosqueQR,
  generateCode,
  isInWindow,
  localDateFor,
  nextWindowStart,
  parseQR,
  stepFor,
  type Mosque,
} from '@rijal/core';
import { QrSvg } from '../components/ui';
import { ScanSheet } from '../components/ScanSheet';
import { AddSheet } from '../components/AddSheet';
import { formatCountdown, timeInZone, useNow, useOnline } from '../lib/clock';
import { useWakeLock } from '../lib/wakelock';
import { fetchToday, staffMark, type MarkResult } from '../lib/api';
import { loadTodayCache, storeTodayCache, type TodayRow } from '../lib/db';

declare global {
  interface Window {
    /** Test hook: feeds the same handler as the camera. Safe, the server verifies every scan. */
    __rijalScan?: (text: string) => void;
  }
}

const STEP_SECONDS = 30;

interface Toast {
  kind: 'ok' | 'warn';
  text: string;
  n: number;
}

const REASON_KEYS: Record<string, string> = {
  outside_window: 'mosque.err.outside',
  not_staff: 'mosque.err.notStaff',
  unknown_child: 'mosque.err.unknownChild',
  mosque_not_approved: 'mosque.err.notApproved',
  malformed: 'mosque.err.notCard',
  network: 'mosque.err.network',
  server_error: 'mosque.err.network',
};

export function Home({
  mosque,
  secret,
  userId,
  offsetMs,
}: {
  mosque: Mosque;
  secret: Uint8Array;
  userId: string;
  offsetMs: number;
}) {
  const { t } = useTranslation();
  const now = useNow(offsetMs);
  const online = useOnline();
  useWakeLock();

  const nowDate = new Date(now);
  const open = isInWindow(nowDate, mosque);
  const step = stepFor(now);
  const date = localDateFor(nowDate, mosque);

  // ---- rotating code -------------------------------------------------------------------------
  const [payload, setPayload] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      setPayload(null);
      return;
    }
    let live = true;
    void generateCode(secret, mosque.id, step).then((code) => {
      if (live) setPayload(encodeMosqueQR(mosque.id, step, code));
    });
    return () => {
      live = false;
    };
  }, [open, step, secret, mosque.id]);

  // ---- today list ----------------------------------------------------------------------------
  const [rows, setRows] = useState<TodayRow[]>([]);
  const [stale, setStale] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const list = await fetchToday(mosque.id, date);
      setRows(list);
      setStale(false);
      void storeTodayCache(mosque.id, date, list).catch(() => undefined);
    } catch {
      setStale(true);
    }
  }, [mosque.id, date]);
  useEffect(() => {
    let live = true;
    void loadTodayCache(mosque.id, date).then((cached) => {
      if (live && cached) setRows(cached);
    });
    void refresh();
    const id = setInterval(() => void refresh(), 30_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [mosque.id, date, refresh]);
  useEffect(() => {
    if (online) void refresh();
  }, [online, refresh]);

  // ---- toast + marking -----------------------------------------------------------------------
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((kind: Toast['kind'], text: string) => {
    clearTimeout(toastTimer.current);
    setToast({ kind, text, n: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const report = useCallback(
    (r: MarkResult): boolean => {
      if (r.ok) {
        show('ok', t(r.duplicate ? 'mosque.res.dup' : 'mosque.res.ok', { name: r.name }));
        if (!r.duplicate) navigator.vibrate?.(60);
        void refresh();
        return true;
      }
      show('warn', t(REASON_KEYS[r.reason] ?? 'mosque.err.generic'));
      return false;
    },
    [show, t, refresh],
  );

  const busy = useRef(false);
  const handleScan = useCallback(
    async (text: string) => {
      if (busy.current) return;
      const parsed = parseQR(text);
      if (!parsed.ok || parsed.payload.kind !== 'card') {
        show('warn', t('mosque.err.notCard'));
        return;
      }
      busy.current = true;
      try {
        report(await staffMark({ mosqueId: mosque.id, source: 'card_scan', qr: text.trim() }));
      } finally {
        busy.current = false;
      }
    },
    [mosque.id, report, show, t],
  );
  useEffect(() => {
    window.__rijalScan = (text: string) => void handleScan(text);
    return () => {
      delete window.__rijalScan;
    };
  }, [handleScan]);

  const markManual = useCallback(
    async (childId: string) =>
      report(await staffMark({ mosqueId: mosque.id, source: 'manual', childId })),
    [mosque.id, report],
  );

  const [sheet, setSheet] = useState<'scan' | 'add' | null>(null);
  // D31: outside the window there is no scanner and no manual add.
  useEffect(() => {
    if (!open) setSheet(null);
  }, [open]);

  // ---- render --------------------------------------------------------------------------------
  const remaining = STEP_SECONDS * 1000 - (now % (STEP_SECONDS * 1000));
  const ringOffset = 100 * (1 - remaining / (STEP_SECONDS * 1000));
  const untilOpen = open ? 0 : nextWindowStart(nowDate, mosque).getTime() - now;

  return (
    <div className="screen stack" data-testid="home-screen">
      <div className="mosque-line">
        <strong data-testid="mosque-name">{mosque.name}</strong>
        <span className="muted">
          {mosque.city} · {t('mosque.code.fajr', { time: mosque.fajrTime })}
        </span>
        {!online && (
          <span className="chip-warn" data-testid="offline-chip">
            {t('mosque.offline')}
          </span>
        )}
      </div>

      <section className="code-card" aria-live="off">
        {open ? (
          <>
            <h2>{t('mosque.code.title')}</h2>
            <div className="qr-wrap">
              {payload && <QrSvg text={payload} ecc="M" testId="code-qr" className="qr" />}
              <svg
                className="ring"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect
                  x="1.5"
                  y="1.5"
                  width="97"
                  height="97"
                  rx="9"
                  pathLength="100"
                  fill="none"
                  stroke="#f2c14e"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset={ringOffset}
                  data-testid="code-ring"
                />
              </svg>
            </div>
          </>
        ) : (
          <>
            <div className="big-icon" aria-hidden="true">
              🌙
            </div>
            <h2>{t('mosque.countdown.title')}</h2>
            <div className="countdown" data-testid="countdown" dir="ltr">
              {formatCountdown(untilOpen)}
            </div>
            <p className="muted">{t('mosque.countdown.note')}</p>
          </>
        )}
      </section>

      {open && (
        <div className="actions">
          <button
            type="button"
            className="btn-primary"
            data-testid="scan-btn"
            onClick={() => setSheet('scan')}
          >
            📷 {t('mosque.scan.btn')}
          </button>
          <button
            type="button"
            className="btn-secondary"
            data-testid="add-btn"
            onClick={() => setSheet('add')}
          >
            ➕ {t('mosque.add.btn')}
          </button>
        </div>
      )}

      <section className="today" data-testid="today">
        <div className="row-between">
          <h3>{t('mosque.today.title')}</h3>
          <span className="chip" data-testid="today-count">
            {t('mosque.today.count', { count: rows.length })}
          </span>
        </div>
        {stale && <small className="muted">{t('mosque.today.offline')}</small>}
        {rows.length === 0 ? (
          <p className="muted">{t('mosque.today.empty')}</p>
        ) : (
          <ul className="list">
            {rows.map((r) => (
              <li key={r.id} className="list-row" data-testid="today-row">
                <div>
                  <strong>
                    {r.firstName} {r.fatherName}
                  </strong>
                  <div className="muted">
                    {t('mosque.today.age', { age: r.age })} ·{' '}
                    {timeInZone(Date.parse(r.scannedAt), mosque.timeZone)}
                  </div>
                </div>
                <div className="streak" title={t('mosque.today.streak')}>
                  🔥 —
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {toast && (
        <div
          className={`toast toast-${toast.kind}`}
          role="status"
          data-testid="toast"
          key={toast.n}
        >
          {toast.text}
        </div>
      )}

      {open && sheet === 'scan' && (
        <ScanSheet onScan={(text) => void handleScan(text)} onClose={() => setSheet(null)} />
      )}
      {open && sheet === 'add' && (
        <AddSheet
          userId={userId}
          mosqueId={mosque.id}
          defaultCountry={mosque.country}
          onMark={markManual}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
