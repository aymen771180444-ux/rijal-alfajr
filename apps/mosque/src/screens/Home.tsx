import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  encodeDemoQR,
  encodeMosqueQR,
  fajrTimeOn,
  generateCode,
  isInWindow,
  localDateFor,
  nextWindowStart,
  parseQR,
  stepFor,
  type Mosque,
} from '@rijal/core';
import {
  CircleCheck,
  CircleExclamationPoint,
  FlaskConical,
  Flame,
  MapPin,
  MoonStar,
  Printer,
  RefreshCw,
  ScanLine,
  Sunrise,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import { Button, CoachMarks, InstallCard, ListGroup, ListRow, type CoachStep } from '@rijal/ui';
import { ContactProblem } from '../components/Help';
import { HeroIcon, Initial, QrSvg } from '../components/ui';
import { ScanSheet } from '../components/ScanSheet';
import { AddSheet } from '../components/AddSheet';
import { formatCountdown, timeInZone, useNow, useOnline } from '../lib/clock';
import { useWakeLock } from '../lib/wakelock';
import { fetchToday, staffMark, type MarkResult } from '../lib/api';
import { loadTodayCache, storeTodayCache, type TodayRow } from '../lib/db';

// The print sheet (A4 layout, many QR codes) loads only when the imam opens it (C-06 bundle split).
const PrintCards = lazy(() =>
  import('../components/PrintCards').then((m) => ({ default: m.PrintCards })),
);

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
  demo = false,
  onExitDemo,
  tour = null,
  onTourEnd,
}: {
  mosque: Mosque;
  secret: Uint8Array;
  userId: string;
  offsetMs: number;
  /**
   * C-15 demo mode: always "in the window" with a practice code (`RAFD1|step`) that belongs to no
   * mosque, so nothing can be counted. Real mosques never get this flag: their window rule is untouched.
   */
  demo?: boolean;
  onExitDemo?: () => void;
  /** C-15: first-use tour steps, or null. */
  tour?: CoachStep[] | null;
  onTourEnd?: () => void;
}) {
  const { t } = useTranslation();
  const now = useNow(offsetMs);
  const online = useOnline();
  useWakeLock();

  const nowDate = new Date(now);
  const open = demo || isInWindow(nowDate, mosque);
  const step = stepFor(now);
  const date = localDateFor(nowDate, mosque);
  // D35: today's Fajr (computed daily in 'auto' mode), not the stored registration time.
  let fajrToday = mosque.fajrTime;
  try {
    fajrToday = fajrTimeOn(date, mosque);
  } catch {
    fajrToday = mosque.fajrTime;
  }

  // ---- rotating code -------------------------------------------------------------------------
  const [payload, setPayload] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      setPayload(null);
      return;
    }
    if (demo) {
      setPayload(encodeDemoQR(step));
      return;
    }
    let live = true;
    void generateCode(secret, mosque.id, step).then((code) => {
      if (live) setPayload(encodeMosqueQR(mosque.id, step, code));
    });
    return () => {
      live = false;
    };
  }, [open, step, secret, mosque.id, demo]);

  // ---- today list ----------------------------------------------------------------------------
  const [rows, setRows] = useState<TodayRow[]>([]);
  const [stale, setStale] = useState(false);
  const refresh = useCallback(async () => {
    if (demo) return;
    try {
      const list = await fetchToday(mosque.id, date);
      setRows(list);
      setStale(false);
      void storeTodayCache(mosque.id, date, list).catch(() => undefined);
    } catch {
      setStale(true);
    }
  }, [mosque.id, date, demo]);
  useEffect(() => {
    if (demo) return;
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
  }, [mosque.id, date, refresh, demo]);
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
      if (demo) {
        show('ok', t('mosque.demo.scanned'));
        return;
      }
      busy.current = true;
      try {
        report(await staffMark({ mosqueId: mosque.id, source: 'card_scan', qr: text.trim() }));
      } finally {
        busy.current = false;
      }
    },
    [mosque.id, report, show, t, demo],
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
  const [printing, setPrinting] = useState(false);
  // D31 / D42: outside the window there is no card scanner. The add sheet stays (register a child and
  // print his card at any time); inside it, "mark present" is offered only while the window is open.
  useEffect(() => {
    if (!open) setSheet((s) => (s === 'scan' ? null : s));
  }, [open]);

  // ---- render --------------------------------------------------------------------------------
  const remaining = STEP_SECONDS * 1000 - (now % (STEP_SECONDS * 1000));
  const ringOffset = 100 * (1 - remaining / (STEP_SECONDS * 1000));
  const untilOpen = open ? 0 : nextWindowStart(nowDate, mosque).getTime() - now;

  return (
    <div className="screen stack" data-testid={demo ? 'demo-screen' : 'home-screen'}>
      {demo && (
        <div className="demo-banner ui-card" role="status" data-testid="demo-banner">
          <FlaskConical size={20} strokeWidth={2} aria-hidden="true" />
          <span className="t-subhead">{t('demo.badge')}</span>
          <Button variant="plain" size="small" testId="demo-exit" onClick={onExitDemo}>
            {t('mosque.demo.exit')}
          </Button>
        </div>
      )}
      <section className="mosque-head">
        <h2 className="t-title1 mosque-title" data-testid="mosque-name">
          {mosque.name}
          <span className="mosque-city"> – {mosque.city}</span>
        </h2>
        <p className="mosque-meta t-subhead">
          <span>
            <MapPin size={15} strokeWidth={2} aria-hidden="true" />
            {mosque.region}
          </span>
          <span className="fajr-chip" data-testid="fajr-today">
            <Sunrise size={15} strokeWidth={2} aria-hidden="true" />
            {t('mosque.code.fajr', { time: fajrToday })}
          </span>
          {!online && (
            <span className="ui-badge ui-badge-orange" data-testid="offline-chip">
              <WifiOff size={13} strokeWidth={2.25} aria-hidden="true" />
              {t('mosque.offline')}
            </span>
          )}
        </p>
      </section>

      <section className="code-card ui-card" aria-live="off" data-testid="code-card">
        {open ? (
          <>
            <h3 className="t-title3">{t('mosque.code.title')}</h3>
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
                  rx="7"
                  pathLength="100"
                  fill="none"
                  stroke="#f2c14e"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeDasharray="100"
                  strokeDashoffset={ringOffset}
                  data-testid="code-ring"
                />
              </svg>
            </div>
            <p className="t-footnote t-secondary code-note">
              <RefreshCw size={13} strokeWidth={2.25} aria-hidden="true" />
              {t('mosque.code.rotates')}
            </p>
          </>
        ) : (
          <>
            <HeroIcon tone="sky">
              <MoonStar size={44} strokeWidth={1.75} />
            </HeroIcon>
            <h3 className="t-title3">{t('mosque.countdown.title')}</h3>
            <div className="countdown" data-testid="countdown" dir="ltr">
              {formatCountdown(untilOpen)}
            </div>
            <p className="t-subhead t-secondary">{t('mosque.countdown.note')}</p>
          </>
        )}
      </section>

      {(open || !demo) && (
        <div className="actions">
          {open && (
            <Button
              testId="scan-btn"
              icon={<ScanLine size={22} strokeWidth={2} aria-hidden="true" />}
              onClick={() => setSheet('scan')}
            >
              {t('mosque.scan.btn')}
            </Button>
          )}
          {!demo && (
            <Button
              variant="tinted"
              testId="add-btn"
              icon={<UserPlus size={22} strokeWidth={2} aria-hidden="true" />}
              onClick={() => setSheet('add')}
            >
              {t('mosque.add.btn')}
            </Button>
          )}
        </div>
      )}

      <ListGroup
        header={
          <span className="today-head">
            <span>{t('mosque.today.title')}</span>
            <span className="ui-badge ui-badge-gold" data-testid="today-count">
              {t('mosque.today.count', { count: rows.length })}
            </span>
          </span>
        }
        footer={
          <span data-testid="today-note">
            {stale && <>{t('mosque.today.offline')} </>}
            {t('mosque.today.offlineScans')}
          </span>
        }
        testId="today"
      >
        {rows.length === 0 ? (
          <ListRow
            icon={<Users size={18} strokeWidth={2} />}
            title={<span className="t-secondary">{t('mosque.today.empty')}</span>}
          />
        ) : (
          rows.map((r) => (
            <ListRow
              key={r.id}
              testId="today-row"
              leading={<Initial name={r.firstName} />}
              title={`${r.firstName} ${r.fatherName}`}
              subtitle={`${t('mosque.today.age', { age: r.age })} · ${timeInZone(Date.parse(r.scannedAt), mosque.timeZone)}`}
              trailing={
                <span className="streak" title={t('mosque.today.streak')}>
                  <Flame size={16} strokeWidth={2} aria-hidden="true" />—
                </span>
              }
            />
          ))
        )}
      </ListGroup>

      {!demo && (
        <ListGroup>
          <ListRow
            icon={<Printer size={18} strokeWidth={2} />}
            title={t('mosque.cards.open')}
            subtitle={t('mosque.cards.openSub')}
            chevron
            onClick={() => setPrinting(true)}
            testId="print-cards-btn"
          />
        </ListGroup>
      )}

      {!demo && (
        <InstallCard
          storageKey="rijal.installDismissed"
          labels={{
            title: t('install.title'),
            androidBody: t('install.androidBody'),
            iosBody: t('install.iosBody'),
            install: t('install.button'),
            dismiss: t('install.dismiss'),
          }}
        />
      )}
      <ContactProblem />

      {toast && (
        <div
          className={`toast toast-${toast.kind}`}
          role="status"
          data-testid="toast"
          key={toast.n}
        >
          {toast.kind === 'ok' ? (
            <CircleCheck size={22} strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <CircleExclamationPoint size={22} strokeWidth={2.25} aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {printing && (
        <Suspense fallback={null}>
          <PrintCards userId={userId} today={rows} onClose={() => setPrinting(false)} />
        </Suspense>
      )}
      {open && sheet === 'scan' && (
        <ScanSheet onScan={(text) => void handleScan(text)} onClose={() => setSheet(null)} />
      )}
      {tour && !demo && (
        <CoachMarks
          steps={tour}
          onClose={() => onTourEnd?.()}
          labels={{
            next: t('tour.next'),
            done: t('tour.done'),
            skip: t('tour.skip'),
            progress: (n, total) => t('tour.progress', { step: n, total }),
          }}
        />
      )}
      {!demo && sheet === 'add' && (
        <AddSheet
          userId={userId}
          mosqueId={mosque.id}
          defaultCountry={mosque.country}
          onMark={markManual}
          canMark={open}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
