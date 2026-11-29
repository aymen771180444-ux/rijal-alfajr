import { useEffect, useRef, useState, type ReactNode } from 'react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import {
  Check,
  CircleCheckBig,
  CircleExclamationPoint,
  CameraOff,
  IdCard,
  MoonStar,
  Printer,
  ScanQrCode,
  Settings,
  Share,
  Star,
  Trash,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { CARD_QR_ECC, encodeCardQR } from '@rijal/core';
import {
  AgePicker,
  BackButton,
  BlockRow,
  Button,
  COUNTRIES,
  CountryPicker,
  FieldRow,
  IconButton,
  LanguageControl,
  ListGroup,
  ListRow,
  NavBar,
  Sheet,
  useSheetClose,
  type PickerLabels,
} from '@rijal/ui';
import { useTranslation } from '../lib/useTranslation';
import type { ChildRow } from '../lib/db';
import type { ChildView } from '../lib/stats';
import { isIOS, isStandalone } from '../lib/platform';
import { Avatar, Cloud, Flame } from './icons';
import { Scanner } from './Scanner';

type T = ReturnType<typeof useTranslation>['t'];

function pickerLabels(t: T): PickerLabels {
  return {
    search: t('ui.search'),
    empty: t('ui.noResults'),
    clear: t('ui.clear'),
    close: t('ui.close'),
  };
}

/** Big round icon tile used as the picture of a screen (instead of emoji). */
function HeroIcon({
  children,
  tone = 'gold',
}: {
  children: ReactNode;
  tone?: 'gold' | 'green' | 'sky';
}) {
  return (
    <div className={`hero-icon hero-${tone}`} aria-hidden="true">
      {children}
    </div>
  );
}

export function LangSwitch() {
  const { t, i18n } = useTranslation();
  return <LanguageControl value={i18n.language} ariaLabel={t('language')} />;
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
  const [age, setAge] = useState<number | null>(null);
  const [country, setCountry] = useState(() => {
    const region = navigator.language.split('-')[1]?.toUpperCase();
    return region && COUNTRIES.includes(region) ? region : 'DZ';
  });
  const [error, setError] = useState<'name' | 'age' | null>(null);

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
    <main className="screen form-screen">
      {first ? (
        <>
          <p className="brand" data-testid="app-name">
            <MoonStar size={18} strokeWidth={2} aria-hidden="true" />
            {t('appName.family')}
          </p>
          <div className="hero">
            <HeroIcon>
              <MoonStar size={46} strokeWidth={1.75} />
            </HeroIcon>
            <h1 className="t-title1 t-center">{t('family.welcome.title')}</h1>
            <p className="t-callout t-secondary t-center">{t('family.welcome.subtitle')}</p>
          </div>
          <ListGroup header={t('language')}>
            <BlockRow>
              <LangSwitch />
            </BlockRow>
          </ListGroup>
        </>
      ) : (
        <NavBar
          className="bleed"
          leading={
            <BackButton label={t('family.form.cancel')} onClick={onCancel} testId="add-cancel" />
          }
          title={t('family.addChild.title')}
        />
      )}
      <form className="form" onSubmit={submit} noValidate>
        <ListGroup>
          <FieldRow label={t('family.form.firstName')}>
            <input
              className="ui-input"
              data-testid="first-name"
              value={firstName}
              maxLength={50}
              autoComplete="off"
              placeholder={t('family.form.firstNamePh')}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </FieldRow>
          <FieldRow label={t('family.form.fatherName')}>
            <input
              className="ui-input"
              data-testid="father-name"
              value={fatherName}
              maxLength={50}
              autoComplete="off"
              placeholder={t('family.form.fatherNamePh')}
              onChange={(e) => setFatherName(e.target.value)}
            />
          </FieldRow>
        </ListGroup>
        <ListGroup header={t('family.form.age')}>
          <BlockRow>
            <AgePicker
              value={age}
              onChange={setAge}
              min={4}
              max={15}
              ariaLabel={t('family.form.age')}
              testId="age"
            />
          </BlockRow>
        </ListGroup>
        <ListGroup>
          <CountryPicker
            value={country}
            onChange={setCountry}
            lang={i18n.language}
            label={t('family.form.country')}
            placeholder={t('ui.countryPick')}
            labels={pickerLabels(t)}
            testId="country"
          />
        </ListGroup>
        {error && (
          <p className="form-error" role="alert" data-testid="form-error">
            <CircleExclamationPoint size={18} strokeWidth={2} aria-hidden="true" />
            <span>{t(error === 'name' ? 'family.form.errorName' : 'family.form.errorAge')}</span>
          </p>
        )}
        <Button type="submit" testId="save-child">
          {t('family.form.save')}
        </Button>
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
    <aside className="banner ui-card" data-testid="ios-banner">
      <span className="banner-icon" aria-hidden="true">
        <Share size={20} strokeWidth={2} />
      </span>
      <div className="banner-text">
        <strong className="t-headline">{t('family.ios.title')}</strong>
        <p className="t-subhead t-secondary">{t('family.ios.body')}</p>
      </div>
      <button
        type="button"
        className="banner-close"
        aria-label={t('family.ios.dismiss')}
        onClick={() => {
          try {
            localStorage.setItem('rijal.iosBannerDismissed', '1');
          } catch {
            // ignore
          }
          setHidden(true);
        }}
      >
        <X size={18} strokeWidth={2.25} aria-hidden="true" />
      </button>
    </aside>
  );
}

function weekdayLetter(date: string, lang: string): string {
  try {
    return new Intl.DateTimeFormat(lang, { weekday: 'narrow', timeZone: 'UTC' }).format(
      new Date(`${date}T12:00:00Z`),
    );
  } catch {
    return '';
  }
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
  const { t, i18n } = useTranslation();
  const streak = view?.streak;
  const current = streak?.current ?? 0;
  const broken = !!streak && streak.current === 0 && streak.longest > 0;
  return (
    <main className="screen home-screen">
      <header className="home-top">
        <p className="brand" data-testid="app-name">
          <MoonStar size={18} strokeWidth={2} aria-hidden="true" />
          {t('appName.family')}
        </p>
        <IconButton label={t('family.home.guardian')} testId="guardian-gear" onClick={onGuardian}>
          <Settings size={22} strokeWidth={1.9} aria-hidden="true" />
        </IconButton>
      </header>
      <IosBanner />
      {children.length > 1 && (
        <nav className="kids" aria-label={t('family.home.children')}>
          {children.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c.id === selected.id ? 'kid active' : 'kid'}
              aria-pressed={c.id === selected.id}
              data-testid={`child-tab-${c.firstName}`}
              onClick={() => onSelect(c.id)}
            >
              <Avatar id={c.id} name={c.firstName} size={30} />
              <span>{c.firstName}</span>
            </button>
          ))}
        </nav>
      )}

      <section className="hero-card ui-card">
        <p className="child-name t-title1" data-testid="child-name">
          {selected.firstName}
        </p>
        <div className={current > 0 ? 'streak lit' : 'streak'} data-testid="streak">
          <Flame lit={current > 0} size={150} />
          <span className="streak-num" data-testid="streak-current">
            {current}
          </span>
        </div>
        <p className="streak-label t-title3">{t('family.home.streakLabel', { count: current })}</p>
      </section>

      <div className="stat-row">
        <div className="stat ui-card">
          <span className="stat-icon gold" aria-hidden="true">
            <Trophy size={22} strokeWidth={1.9} />
          </span>
          <b className="stat-num" data-testid="streak-longest">
            {streak?.longest ?? 0}
          </b>
          <span className="stat-label">{t('family.home.longest')}</span>
        </div>
        <div className="stat ui-card">
          <span className="stat-icon sky" aria-hidden="true">
            <Star size={22} strokeWidth={1.9} />
          </span>
          <b className="stat-num" data-testid="streak-total">
            {streak?.total ?? 0}
          </b>
          <span className="stat-label">{t('family.home.total')}</span>
        </div>
      </div>

      {view && (
        <ul className="week ui-card">
          {view.week.map((d, i) => (
            <li
              key={d.date}
              className={`day ${d.state}${i === view.week.length - 1 ? ' today' : ''}`}
              data-testid={`day-${d.state}`}
              title={d.date}
              aria-label={`${d.date}: ${t(d.state === 'confirmed' ? 'family.home.dayDone' : d.state === 'pending' ? 'family.home.dayPending' : 'family.home.dayEmpty')}`}
            >
              <span className="day-dot">
                {d.state === 'pending' ? (
                  <Cloud size={20} />
                ) : d.state === 'confirmed' ? (
                  <Check size={20} strokeWidth={3} aria-hidden="true" />
                ) : null}
              </span>
              <span className="day-name" aria-hidden="true">
                {weekdayLetter(d.date, i18n.language)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!!streak?.pendingCount && (
        <p className="pill-note" data-testid="pending-cloud">
          <Cloud /> {t('family.home.pending', { count: streak.pendingCount })}
        </p>
      )}
      {broken && (
        <p className="comfort ui-card" data-testid="comfort">
          {t('family.home.broken', { count: streak.longest })}
        </p>
      )}
      {streak && streak.total === 0 && (
        <p className="t-callout t-secondary t-center">{t('family.home.start')}</p>
      )}
      <div className="dock">
        <button type="button" className="scan-btn" data-testid="scan-button" onClick={onScan}>
          <ScanQrCode size={34} strokeWidth={2} aria-hidden="true" />
          <span>{t('family.home.scan')}</span>
        </button>
      </div>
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
    <p className="notice ui-card" role="status" data-testid="scan-notice" data-kind={notice}>
      <CircleExclamationPoint size={20} strokeWidth={2} aria-hidden="true" />
      <span>{t(notice === 'card' ? 'family.scan.card' : 'family.scan.invalid')}</span>
    </p>
  );

  if (problem) {
    return (
      <main className="screen center-screen" data-testid="camera-help">
        {noticeEl}
        <HeroIcon tone="sky">
          <CameraOff size={44} strokeWidth={1.75} />
        </HeroIcon>
        <h1 className="t-title2 t-center">{t('family.camera.title')}</h1>
        <p className="t-callout t-secondary t-center">{t('family.camera.body')}</p>
        <div className="wide">
          <ListGroup header={t('family.camera.iphoneTitle')}>
            <BlockRow>
              <p className="t-subhead">{t('family.camera.iphoneSteps')}</p>
            </BlockRow>
          </ListGroup>
          <ListGroup header={t('family.camera.androidTitle')}>
            <BlockRow>
              <p className="t-subhead">{t('family.camera.androidSteps')}</p>
            </BlockRow>
          </ListGroup>
        </div>
        <div className="actions">
          <Button
            onClick={() => {
              setProblem(false);
              setAttempt((n) => n + 1);
            }}
          >
            {t('family.camera.retry')}
          </Button>
          <Button variant="gray" onClick={onBack}>
            {t('family.scan.back')}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="screen scan-screen">
      <h1 className="t-title2 t-center scan-title">{t('family.scan.title')}</h1>
      <div className="viewfinder">
        <Scanner key={attempt} onText={onText} onProblem={() => setProblem(true)} />
        <span className="vf-corners" aria-hidden="true" />
      </div>
      {noticeEl}
      <div className="dock">
        <Button variant="gray" testId="scan-back" onClick={onBack}>
          {t('family.scan.back')}
        </Button>
      </div>
    </main>
  );
}

export function OutsideScreen({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="screen center-screen" data-testid="outside-window">
      <div className="center-body">
        <HeroIcon tone="sky">
          <MoonStar size={50} strokeWidth={1.75} />
        </HeroIcon>
        <h1 className="t-title1 t-center">{t('family.outside.title')}</h1>
        <p className="t-body t-secondary t-center">{t('family.outside.body')}</p>
      </div>
      <div className="dock">
        <Button testId="outside-back" onClick={onBack}>
          {t('family.outside.back')}
        </Button>
      </div>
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
      <h1 className="t-title1 t-center who-title">{t('family.who.title')}</h1>
      <ul className="who-list">
        {children.map((c) => {
          const on = checked.has(c.id);
          return (
            <li key={c.id}>
              <label className={on ? 'who-item ui-card on' : 'who-item ui-card'}>
                <input
                  type="checkbox"
                  className="who-input"
                  data-testid={`who-${c.firstName}`}
                  checked={on}
                  onChange={(e) => {
                    const next = new Set(checked);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    setChecked(next);
                  }}
                />
                <Avatar id={c.id} name={c.firstName} size={44} />
                <span className="who-name">{c.firstName}</span>
                <span className="who-check" aria-hidden="true">
                  {on && <Check size={22} strokeWidth={3} />}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="dock">
        <Button
          testId="who-confirm"
          disabled={checked.size === 0}
          onClick={() => onConfirm(children.filter((c) => checked.has(c.id)))}
        >
          {t('family.who.confirm')}
        </Button>
        <Button variant="plain" onClick={onBack}>
          {t('family.scan.back')}
        </Button>
      </div>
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
      colors: ['#f2c14e', '#ffd76e', '#ffffff', '#9db8ee', '#f29a2e'],
      disableForReducedMotion: true,
    });
    navigator.vibrate?.([120, 60, 120]);
  }, []);
  return (
    <main className="screen done-screen" data-testid="celebration">
      <div className="center-body">
        <p className="party" aria-hidden="true">
          🎉
        </p>
        <h1 className="t-large-title t-center t-gold">{t('family.done.title')}</h1>
        <div className="done-list">
          {items.map((i) => (
            <div className="done-item ui-card" key={i.child.id}>
              <div className="streak medium lit">
                <Flame size={108} />
                <span className="streak-num">{i.current}</span>
              </div>
              <p className="t-title3" data-testid="done-streak">
                {t('family.done.streak', { name: i.child.firstName, count: i.current })}
              </p>
            </div>
          ))}
        </div>
        <p className="pill-note" data-testid="done-pending">
          <Cloud /> {t('family.done.pending')}
        </p>
        {already.length > 0 && (
          <p className="t-subhead t-secondary t-center">
            {t('family.done.alsoCounted', { names: already.map((c) => c.firstName).join('، ') })}
          </p>
        )}
      </div>
      <div className="dock">
        <Button testId="done-home" onClick={onHome}>
          {t('family.done.home')}
        </Button>
      </div>
    </main>
  );
}

export function AlreadyScreen({ names, onHome }: { names: string[]; onHome: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="screen center-screen" data-testid="already-counted">
      <div className="center-body">
        <HeroIcon tone="green">
          <CircleCheckBig size={50} strokeWidth={1.75} />
        </HeroIcon>
        <h1 className="t-title1 t-center">{t('family.already.title')}</h1>
        <p className="t-body t-secondary t-center">
          {t('family.already.body', { names: names.join('، ') })}
        </p>
      </div>
      <div className="dock">
        <Button testId="already-home" onClick={onHome}>
          {t('family.done.home')}
        </Button>
      </div>
    </main>
  );
}

function DeleteConfirm({ onDelete }: { onDelete: () => void }) {
  const { t } = useTranslation();
  const close = useSheetClose();
  return (
    <div className="confirm">
      <HeroIcon tone="gold">
        <Trash size={36} strokeWidth={1.75} />
      </HeroIcon>
      <p className="t-callout t-center">{t('family.guardian.deleteWarning')}</p>
      <Button variant="danger" testId="delete-yes" onClick={onDelete}>
        {t('family.guardian.deleteYes')}
      </Button>
      <Button variant="gray" onClick={close}>
        {t('family.guardian.cancel')}
      </Button>
    </div>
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
    <main className="screen list-screen" data-testid="guardian-area">
      <NavBar
        className="bleed"
        leading={
          <BackButton label={t('family.scan.back')} onClick={onBack} testId="guardian-back" />
        }
        title={t('family.guardian.title')}
      />
      <ListGroup header={t('family.guardian.language')}>
        <BlockRow>
          <LangSwitch />
        </BlockRow>
      </ListGroup>
      <ListGroup header={t('family.home.children')}>
        <ListRow
          icon={<UserPlus size={18} strokeWidth={2} />}
          title={t('family.guardian.addChild')}
          tone="tint"
          onClick={onAdd}
          testId="add-child"
        />
      </ListGroup>
      {children.length > 0 && (
        <ListGroup header={t('family.guardian.cards')}>
          {children.map((c) => (
            <ListRow
              key={c.id}
              leading={<Avatar id={c.id} name={c.firstName} size={30} />}
              title={t('family.guardian.card', { name: c.firstName })}
              detail={<IdCard size={20} strokeWidth={1.9} aria-hidden="true" />}
              chevron
              onClick={() => onCard(c.id)}
              testId={`card-${c.firstName}`}
            />
          ))}
        </ListGroup>
      )}
      <ListGroup>
        <ListRow
          icon={<Trash size={18} strokeWidth={2} />}
          title={t('family.guardian.delete')}
          tone="danger"
          onClick={() => setConfirming(true)}
          testId="delete-data"
        />
      </ListGroup>
      {confirming && (
        <Sheet
          title={t('family.guardian.deleteTitle')}
          onClose={() => setConfirming(false)}
          closeLabel={t('ui.close')}
          testId="delete-confirm"
        >
          <DeleteConfirm onDelete={onDelete} />
        </Sheet>
      )}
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
      color: { dark: '#0b1d3a', light: '#ffffff' },
    }).then((url) => {
      if (live) setSrc(url);
    });
    return () => {
      live = false;
    };
  }, [payload]);
  return (
    <main className="screen card-screen" data-testid="pocket-card">
      <NavBar
        className="bleed no-print"
        leading={<BackButton label={t('family.card.back')} onClick={onBack} testId="card-back" />}
        title={t('family.card.title')}
      />
      <div className="card-stage">
        <div className="card-sheet">
          <p className="card-brand no-print" aria-hidden="true">
            <MoonStar size={16} strokeWidth={2} />
            {t('appName.family')}
          </p>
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
      </div>
      <p className="t-footnote t-secondary t-center no-print">{t('family.card.hint')}</p>
      <div className="dock no-print">
        <Button
          testId="card-print"
          icon={<Printer size={20} strokeWidth={2} aria-hidden="true" />}
          onClick={() => window.print()}
        >
          {t('family.card.print')}
        </Button>
      </div>
    </main>
  );
}
