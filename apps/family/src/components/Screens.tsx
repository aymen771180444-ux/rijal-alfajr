import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../lib/useTranslation';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import { CARD_QR_ECC, LANGUAGES, encodeCardQR, setLanguage, type Language } from '@rijal/core';
import type { ChildRow } from '../lib/db';
import type { ChildView } from '../lib/stats';
import { isIOS, isStandalone } from '../lib/platform';
import { Cloud, Flame, Gear, QrIcon } from './icons';
import { Scanner } from './Scanner';

const LANG_LABELS: Record<Language, string> = { ar: 'العربية', en: 'English', fr: 'Français' };

const COUNTRIES = [
  'DZ',
  'MA',
  'TN',
  'LY',
  'EG',
  'MR',
  'SD',
  'SA',
  'AE',
  'QA',
  'KW',
  'BH',
  'OM',
  'YE',
  'JO',
  'LB',
  'SY',
  'IQ',
  'PS',
  'TR',
  'IR',
  'PK',
  'BD',
  'ID',
  'MY',
  'NG',
  'SN',
  'ML',
  'NE',
  'FR',
  'BE',
  'DE',
  'ES',
  'IT',
  'NL',
  'GB',
  'CH',
  'SE',
  'CA',
  'US',
  'AU',
];

export function LangSwitch() {
  const { t, i18n } = useTranslation();
  return (
    <label className="lang">
      <span>{t('language')}</span>
      <select
        data-testid="lang-switch"
        value={i18n.language}
        onChange={(e) => setLanguage(e.target.value as Language)}
      >
        {LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {LANG_LABELS[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

export interface NewChild {
  firstName: string;
  fatherName: string;
  age: number;
  country: string;
}

export function AddChildScreen({
  first,
  onSave,
  onCancel,
}: {
  first: boolean;
  onSave: (c: NewChild) => void;
  onCancel: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [firstName, setFirstName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState(() => {
    const region = navigator.language.split('-')[1]?.toUpperCase();
    return region && COUNTRIES.includes(region) ? region : 'DZ';
  });
  const [error, setError] = useState<'name' | 'age' | null>(null);

  const countries = useMemo(() => {
    const names = new Intl.DisplayNames([i18n.language], { type: 'region' });
    return COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
      a.name.localeCompare(b.name, i18n.language),
    );
  }, [i18n.language]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const f = firstName.trim().replace(/\s+/g, ' ');
    const d = fatherName.trim().replace(/\s+/g, ' ');
    const a = Number(age);
    if (!f || !d || f.length > 50 || d.length > 50) return setError('name');
    if (!Number.isInteger(a) || a < 4 || a > 15) return setError('age');
    onSave({ firstName: f, fatherName: d, age: a, country });
  }

  return (
    <main className="screen">
      <h1 data-testid="app-name">{t('appName.family')}</h1>
      {first ? (
        <>
          <p className="big-emoji" aria-hidden="true">
            🌙
          </p>
          <h2>{t('family.welcome.title')}</h2>
          <p className="muted">{t('family.welcome.subtitle')}</p>
          <LangSwitch />
        </>
      ) : (
        <h2>{t('family.addChild.title')}</h2>
      )}
      <form className="card form" onSubmit={submit} noValidate>
        <label>
          <span>{t('family.form.firstName')}</span>
          <input
            data-testid="first-name"
            value={firstName}
            maxLength={50}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </label>
        <label>
          <span>{t('family.form.fatherName')}</span>
          <input
            data-testid="father-name"
            value={fatherName}
            maxLength={50}
            onChange={(e) => setFatherName(e.target.value)}
          />
        </label>
        <label>
          <span>{t('family.form.age')}</span>
          <select data-testid="age" value={age} onChange={(e) => setAge(e.target.value)}>
            <option value="" disabled>
              {t('family.form.agePlaceholder')}
            </option>
            {Array.from({ length: 12 }, (_, i) => i + 4).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('family.form.country')}</span>
          <select
            data-testid="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="error" role="alert" data-testid="form-error">
            {t(error === 'name' ? 'family.form.errorName' : 'family.form.errorAge')}
          </p>
        )}
        <button type="submit" className="btn primary" data-testid="save-child">
          {t('family.form.save')}
        </button>
        {!first && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            {t('family.form.cancel')}
          </button>
        )}
      </form>
    </main>
  );
}

function IosBanner() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('rijal.iosBannerDismissed') === '1';
    } catch {
      return false;
    }
  });
  if (hidden || !isIOS() || isStandalone()) return null;
  return (
    <aside className="banner" data-testid="ios-banner">
      <div>
        <strong>{t('family.ios.title')}</strong>
        <p>{t('family.ios.body')}</p>
      </div>
      <button
        className="btn small"
        onClick={() => {
          try {
            localStorage.setItem('rijal.iosBannerDismissed', '1');
          } catch {
            // ignore
          }
          setHidden(true);
        }}
      >
        {t('family.ios.dismiss')}
      </button>
    </aside>
  );
}

export function HomeScreen({
  children,
  selected,
  view,
  onSelect,
  onScan,
  onGuardian,
}: {
  children: ChildRow[];
  selected: ChildRow;
  view: ChildView | null;
  onSelect: (id: string) => void;
  onScan: () => void;
  onGuardian: () => void;
}) {
  const { t } = useTranslation();
  const streak = view?.streak;
  const broken = !!streak && streak.current === 0 && streak.longest > 0;
  return (
    <main className="screen home-screen">
      <header className="topbar">
        <h1 data-testid="app-name">{t('appName.family')}</h1>
        <button
          className="icon-btn"
          aria-label={t('family.home.guardian')}
          data-testid="guardian-gear"
          onClick={onGuardian}
        >
          <Gear />
        </button>
      </header>
      <IosBanner />
      {children.length > 1 && (
        <nav className="tabs" aria-label={t('family.home.children')}>
          {children.map((c) => (
            <button
              key={c.id}
              className={c.id === selected.id ? 'tab active' : 'tab'}
              aria-pressed={c.id === selected.id}
              data-testid={`child-tab-${c.firstName}`}
              onClick={() => onSelect(c.id)}
            >
              {c.firstName}
            </button>
          ))}
        </nav>
      )}
      <p className="child-name" data-testid="child-name">
        {selected.firstName}
      </p>
      <div className="streak" data-testid="streak">
        <Flame lit={(streak?.current ?? 0) > 0} />
        <span className="streak-num" data-testid="streak-current">
          {streak?.current ?? 0}
        </span>
      </div>
      <p className="streak-label">
        {t('family.home.streakLabel', { count: streak?.current ?? 0 })}
      </p>
      <div className="stats">
        <div>
          <span aria-hidden="true">🏆</span> {t('family.home.longest')}:{' '}
          <b data-testid="streak-longest">{streak?.longest ?? 0}</b>
        </div>
        <div>
          <span aria-hidden="true">⭐</span> {t('family.home.total')}:{' '}
          <b data-testid="streak-total">{streak?.total ?? 0}</b>
        </div>
      </div>
      {view && (
        <ul className="week" aria-hidden="false">
          {view.week.map((d) => (
            <li
              key={d.date}
              className={`day ${d.state}`}
              data-testid={`day-${d.state}`}
              title={d.date}
              aria-label={`${d.date}: ${t(d.state === 'confirmed' ? 'family.home.dayDone' : d.state === 'pending' ? 'family.home.dayPending' : 'family.home.dayEmpty')}`}
            >
              {d.state === 'pending' ? <Cloud /> : d.state === 'confirmed' ? '✓' : ''}
            </li>
          ))}
        </ul>
      )}
      {!!streak?.pendingCount && (
        <p className="pending-note" data-testid="pending-cloud">
          <Cloud /> {t('family.home.pending', { count: streak.pendingCount })}
        </p>
      )}
      {broken && (
        <p className="comfort" data-testid="comfort">
          {t('family.home.broken', { count: streak.longest })}
        </p>
      )}
      {streak && streak.total === 0 && <p className="muted">{t('family.home.start')}</p>}
      <button className="btn scan" data-testid="scan-button" onClick={onScan}>
        <QrIcon /> {t('family.home.scan')}
      </button>
    </main>
  );
}

export function ScanScreen({
  notice,
  onText,
  onBack,
}: {
  notice: 'invalid' | 'card' | null;
  onText: (text: string) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const noticeEl = notice && (
    <p className="notice" role="status" data-testid="scan-notice" data-kind={notice}>
      {t(notice === 'card' ? 'family.scan.card' : 'family.scan.invalid')}
    </p>
  );

  if (problem) {
    return (
      <main className="screen" data-testid="camera-help">
        {noticeEl}
        <p className="big-emoji" aria-hidden="true">
          📷
        </p>
        <h2>{t('family.camera.title')}</h2>
        <p className="muted">{t('family.camera.body')}</p>
        <section className="card">
          <h3>{t('family.camera.iphoneTitle')}</h3>
          <p>{t('family.camera.iphoneSteps')}</p>
        </section>
        <section className="card">
          <h3>{t('family.camera.androidTitle')}</h3>
          <p>{t('family.camera.androidSteps')}</p>
        </section>
        <button
          className="btn primary"
          onClick={() => {
            setProblem(false);
            setAttempt((n) => n + 1);
          }}
        >
          {t('family.camera.retry')}
        </button>
        <button className="btn ghost" onClick={onBack}>
          {t('family.scan.back')}
        </button>
      </main>
    );
  }

  return (
    <main className="screen scan-screen">
      <h2>{t('family.scan.title')}</h2>
      <div className="viewfinder">
        <Scanner key={attempt} onText={onText} onProblem={() => setProblem(true)} />
      </div>
      {noticeEl}
      <button className="btn ghost" data-testid="scan-back" onClick={onBack}>
        {t('family.scan.back')}
      </button>
    </main>
  );
}

export function OutsideScreen({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="screen" data-testid="outside-window">
      <p className="big-emoji" aria-hidden="true">
        🌙
      </p>
      <h2>{t('family.outside.title')}</h2>
      <p className="muted">{t('family.outside.body')}</p>
      <button className="btn primary" onClick={onBack}>
        {t('family.outside.back')}
      </button>
    </main>
  );
}

export function WhoScreen({
  children,
  onConfirm,
  onBack,
}: {
  children: ChildRow[];
  onConfirm: (chosen: ChildRow[]) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [checked, setChecked] = useState<Set<string>>(new Set());
  return (
    <main className="screen" data-testid="who-came">
      <h2>{t('family.who.title')}</h2>
      <ul className="who-list">
        {children.map((c) => (
          <li key={c.id}>
            <label className="who-item">
              <input
                type="checkbox"
                data-testid={`who-${c.firstName}`}
                checked={checked.has(c.id)}
                onChange={(e) => {
                  const next = new Set(checked);
                  if (e.target.checked) next.add(c.id);
                  else next.delete(c.id);
                  setChecked(next);
                }}
              />
              <span>{c.firstName}</span>
            </label>
          </li>
        ))}
      </ul>
      <button
        className="btn primary"
        data-testid="who-confirm"
        disabled={checked.size === 0}
        onClick={() => onConfirm(children.filter((c) => checked.has(c.id)))}
      >
        {t('family.who.confirm')}
      </button>
      <button className="btn ghost" onClick={onBack}>
        {t('family.scan.back')}
      </button>
    </main>
  );
}

export interface DoneItem {
  child: ChildRow;
  current: number;
}

export function DoneScreen({
  items,
  already,
  onHome,
}: {
  items: DoneItem[];
  already: ChildRow[];
  onHome: () => void;
}) {
  const { t } = useTranslation();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    void confetti({
      particleCount: 160,
      spread: 100,
      origin: { y: 0.6 },
      disableForReducedMotion: true,
    });
    navigator.vibrate?.([120, 60, 120]);
  }, []);
  return (
    <main className="screen done-screen" data-testid="celebration">
      <p className="big-emoji" aria-hidden="true">
        🎉
      </p>
      <h2>{t('family.done.title')}</h2>
      {items.map((i) => (
        <div className="done-item" key={i.child.id}>
          <Flame size={72} />
          <p data-testid="done-streak">
            {t('family.done.streak', { name: i.child.firstName, count: i.current })}
          </p>
        </div>
      ))}
      <p className="pending-note" data-testid="done-pending">
        <Cloud /> {t('family.done.pending')}
      </p>
      {already.length > 0 && (
        <p className="muted">
          {t('family.done.alsoCounted', { names: already.map((c) => c.firstName).join('، ') })}
        </p>
      )}
      <button className="btn primary" data-testid="done-home" onClick={onHome}>
        {t('family.done.home')}
      </button>
    </main>
  );
}

export function AlreadyScreen({ names, onHome }: { names: string[]; onHome: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="screen" data-testid="already-counted">
      <p className="big-emoji" aria-hidden="true">
        ✅
      </p>
      <h2>{t('family.already.title')}</h2>
      <p className="muted">{t('family.already.body', { names: names.join('، ') })}</p>
      <button className="btn primary" onClick={onHome}>
        {t('family.done.home')}
      </button>
    </main>
  );
}

export function GuardianScreen({
  children,
  onAdd,
  onCard,
  onDelete,
  onBack,
}: {
  children: ChildRow[];
  onAdd: () => void;
  onCard: (id: string) => void;
  onDelete: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  return (
    <main className="screen" data-testid="guardian-area">
      <h2>{t('family.guardian.title')}</h2>
      <LangSwitch />
      <button className="btn primary" data-testid="add-child" onClick={onAdd}>
        {t('family.guardian.addChild')}
      </button>
      {children.length > 0 && (
        <section className="card">
          <h3>{t('family.guardian.cards')}</h3>
          {children.map((c) => (
            <button
              key={c.id}
              className="btn"
              data-testid={`card-${c.firstName}`}
              onClick={() => onCard(c.id)}
            >
              {t('family.guardian.card', { name: c.firstName })}
            </button>
          ))}
        </section>
      )}
      {confirming ? (
        <section className="card danger" data-testid="delete-confirm">
          <p>{t('family.guardian.deleteWarning')}</p>
          <button className="btn danger-btn" data-testid="delete-yes" onClick={onDelete}>
            {t('family.guardian.deleteYes')}
          </button>
          <button className="btn ghost" onClick={() => setConfirming(false)}>
            {t('family.guardian.cancel')}
          </button>
        </section>
      ) : (
        <button
          className="btn ghost danger-text"
          data-testid="delete-data"
          onClick={() => setConfirming(true)}
        >
          {t('family.guardian.delete')}
        </button>
      )}
      <button className="btn ghost" data-testid="guardian-back" onClick={onBack}>
        {t('family.scan.back')}
      </button>
    </main>
  );
}

export function CardScreen({ child, onBack }: { child: ChildRow; onBack: () => void }) {
  const { t } = useTranslation();
  const payload = encodeCardQR(child.id);
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(payload, {
      errorCorrectionLevel: CARD_QR_ECC,
      margin: 2,
      width: 640,
    }).then((url) => {
      if (live) setSrc(url);
    });
    return () => {
      live = false;
    };
  }, [payload]);
  return (
    <main className="screen card-screen" data-testid="pocket-card">
      <h2 className="no-print">{t('family.card.title')}</h2>
      <div className="card-sheet">
        {src && (
          <img
            className="card-qr"
            data-testid="card-qr"
            data-payload={payload}
            src={src}
            alt={t('family.card.qrAlt')}
          />
        )}
        <p className="card-name" data-testid="card-name">
          {child.firstName}
        </p>
      </div>
      <p className="muted no-print">{t('family.card.hint')}</p>
      <button
        className="btn primary no-print"
        data-testid="card-print"
        onClick={() => window.print()}
      >
        {t('family.card.print')}
      </button>
      <button className="btn ghost no-print" onClick={onBack}>
        {t('family.card.back')}
      </button>
    </main>
  );
}
