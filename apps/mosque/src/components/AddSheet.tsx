import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CircleCheckBig,
  CircleExclamationPoint,
  Clock,
  Printer,
  Search,
  UserPlus,
} from 'lucide-react';
import { normalizeName, sameName } from '@rijal/core';
import {
  AgePicker,
  BlockRow,
  Button,
  CountryPicker,
  FieldRow,
  ListGroup,
  ListRow,
  SegmentedControl,
  Sheet,
} from '@rijal/ui';
import { HeroIcon, Initial, pickerLabels } from './ui';
import { countryName } from '../lib/geo';
import { fetchVisibleChildren, registerChildWithoutPhone, type ChildLite } from '../lib/api';

const PrintCard = lazy(() => import('./PrintCard').then((m) => ({ default: m.PrintCard })));

/** Ages staff can register or filter by (the server accepts 3-18). */
const AGE_MIN = 3;
const AGE_MAX = 18;

interface Props {
  userId: string;
  mosqueId: string;
  defaultCountry: string;
  /** Marks a child present (manual). Resolves true when counted (also when already counted). */
  onMark: (childId: string) => Promise<boolean>;
  /**
   * D42 (amends D31): the sheet opens at any time so a child without a phone can be registered and
   * his card printed; marking him present is offered only inside the Fajr window (the server checks too).
   */
  canMark: boolean;
  onClose: () => void;
}

/** Outside the window: why there is no "mark present" button. */
function OutsideNote() {
  const { t } = useTranslation();
  return (
    <p className="hint-line t-subhead t-secondary" data-testid="add-outside-note">
      <Clock size={18} strokeWidth={2} aria-hidden="true" />
      {t('mosque.add.outsideNote')}
    </p>
  );
}

export function AddSheet({ userId, mosqueId, defaultCountry, onMark, canMark, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<'find' | 'new'>('find');
  const [children, setChildren] = useState<ChildLite[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [first, setFirst] = useState('');
  const [father, setFather] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [country, setCountry] = useState('');
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [printing, setPrinting] = useState<ChildLite | null>(null);

  const load = () => {
    setLoadError(false);
    setChildren(null);
    fetchVisibleChildren().then(setChildren, () => setLoadError(true));
  };
  useEffect(load, []);

  const matches = useMemo(() => {
    if (!children || normalizeName(first) === '') return [];
    return children.filter(
      (c) =>
        sameName(c.firstName, first) &&
        (normalizeName(father) === '' || sameName(c.fatherName, father)) &&
        (age === null || c.age === age) &&
        (country === '' || c.country === country),
    );
  }, [children, first, father, age, country]);

  const mark = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    const ok = await onMark(id);
    setBusyId(null);
    if (ok) setMarked((s) => new Set(s).add(id));
  };

  return (
    <Sheet
      title={t('mosque.add.title')}
      onClose={onClose}
      size="large"
      closeLabel={t('mosque.close')}
      testId="add-sheet"
    >
      <div className="sheet-stack">
        <SegmentedControl
          kind="tab"
          large
          ariaLabel={t('mosque.add.title')}
          value={tab}
          onChange={setTab}
          segments={[
            { value: 'find', label: t('mosque.add.tabFind'), testId: 'tab-find' },
            { value: 'new', label: t('mosque.add.tabNew'), testId: 'tab-new' },
          ]}
        />
        {!canMark && <OutsideNote />}

        {tab === 'find' ? (
          <>
            <ListGroup>
              <FieldRow label={t('mosque.add.first')}>
                <input
                  className="ui-input"
                  data-testid="find-first"
                  value={first}
                  autoComplete="off"
                  onChange={(e) => setFirst(e.target.value)}
                />
              </FieldRow>
              <FieldRow label={t('mosque.add.father')}>
                <input
                  className="ui-input"
                  data-testid="find-father"
                  value={father}
                  autoComplete="off"
                  onChange={(e) => setFather(e.target.value)}
                />
              </FieldRow>
            </ListGroup>
            <ListGroup header={t('mosque.add.age')} footer={t('mosque.add.optional')}>
              <BlockRow>
                <AgePicker
                  value={age}
                  onChange={setAge}
                  min={AGE_MIN}
                  max={AGE_MAX}
                  clearable
                  ariaLabel={t('mosque.add.age')}
                  testId="find-age"
                />
              </BlockRow>
            </ListGroup>
            <ListGroup>
              <CountryPicker
                value={country}
                onChange={setCountry}
                lang={i18n.language}
                label={t('mosque.add.country')}
                placeholder={t('ui.countryPick')}
                any={t('mosque.add.anyCountry')}
                labels={pickerLabels(t)}
                testId="find-country"
              />
            </ListGroup>

            {loadError ? (
              <div className="form-error" role="alert">
                <CircleExclamationPoint size={18} strokeWidth={2} aria-hidden="true" />
                <span>{t('mosque.add.loadFail')}</span>
                <Button variant="plain" size="small" onClick={load}>
                  {t('mosque.retry')}
                </Button>
              </div>
            ) : children === null ? (
              <p className="t-callout t-secondary t-center">{t('mosque.add.loading')}</p>
            ) : normalizeName(first) === '' ? (
              <p className="hint-line t-callout t-secondary">
                <Search size={18} strokeWidth={2} aria-hidden="true" />
                {t('mosque.add.typeFirst')}
              </p>
            ) : matches.length === 0 ? (
              <div className="stack">
                <p className="t-callout t-secondary t-center" data-testid="find-none">
                  {t('mosque.add.none')}
                </p>
                <Button
                  variant="tinted"
                  icon={<UserPlus size={20} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => setTab('new')}
                >
                  {t('mosque.add.tabNew')}
                </Button>
              </div>
            ) : (
              <ListGroup header={t('mosque.add.results')} testId="find-results">
                {matches.map((c) => (
                  <ListRow
                    key={c.id}
                    testId="find-row"
                    leading={<Initial name={c.firstName} />}
                    title={`${c.firstName} ${c.fatherName}`}
                    subtitle={`${t('mosque.today.age', { age: c.age })} · ${countryName(c.country, i18n.language)}`}
                    trailing={
                      !canMark ? (
                        <Button
                          size="small"
                          variant="tinted"
                          testId="find-print"
                          icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
                          onClick={() => setPrinting(c)}
                        >
                          {t('mosque.add.printShort')}
                        </Button>
                      ) : marked.has(c.id) ? (
                        <span className="ui-badge ui-badge-green">
                          <CircleCheckBig size={14} strokeWidth={2.25} aria-hidden="true" />
                          {t('mosque.add.marked')}
                        </span>
                      ) : (
                        <Button
                          size="small"
                          disabled={busyId !== null}
                          testId="find-mark"
                          onClick={() => void mark(c.id)}
                        >
                          {t('mosque.add.mark')}
                        </Button>
                      )
                    }
                  />
                ))}
              </ListGroup>
            )}
            {printing && (
              <Suspense fallback={null}>
                <PrintCard
                  childId={printing.id}
                  firstName={printing.firstName}
                  onClose={() => setPrinting(null)}
                />
              </Suspense>
            )}
          </>
        ) : (
          <NewChild
            userId={userId}
            mosqueId={mosqueId}
            defaultCountry={defaultCountry}
            onMark={onMark}
            canMark={canMark}
            onDone={onClose}
            prefillFirst={first}
          />
        )}
      </div>
    </Sheet>
  );
}

function NewChild({
  userId,
  mosqueId,
  defaultCountry,
  onMark,
  canMark,
  onDone,
  prefillFirst,
}: {
  userId: string;
  mosqueId: string;
  defaultCountry: string;
  onMark: (childId: string) => Promise<boolean>;
  canMark: boolean;
  onDone: () => void;
  prefillFirst: string;
}) {
  const { t, i18n } = useTranslation();
  const [first, setFirst] = useState(prefillFirst);
  const [father, setFather] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [country, setCountry] = useState(defaultCountry);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{
    id: string;
    firstName: string;
    fatherName: string;
  } | null>(null);
  const [marked, setMarked] = useState(false);
  const [printing, setPrinting] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (!first.trim() || !father.trim() || !country || age === null)
      return setError('mosque.add.needAll');
    if (!Number.isInteger(age) || age < AGE_MIN || age > AGE_MAX)
      return setError('mosque.add.ageRange');
    setError('');
    setBusy(true);
    try {
      const id = await registerChildWithoutPhone(userId, mosqueId, {
        firstName: first,
        fatherName: father,
        age,
        country,
      });
      setCreated({ id, firstName: first.trim(), fatherName: father.trim() });
    } catch {
      setError('mosque.err.network');
    }
    setBusy(false);
  };

  if (created) {
    return (
      <div className="stack center-text created" data-testid="child-created">
        <HeroIcon tone="green">
          <CircleCheckBig size={44} strokeWidth={1.75} />
        </HeroIcon>
        <h3 className="t-title2">
          {t('mosque.add.registered', { name: `${created.firstName} ${created.fatherName}` })}
        </h3>
        {!canMark ? null : marked ? (
          <span className="ui-badge ui-badge-green created-badge">
            <CircleCheckBig size={14} strokeWidth={2.25} aria-hidden="true" />
            {t('mosque.add.marked')}
          </span>
        ) : (
          <Button
            testId="mark-now"
            onClick={() => void onMark(created.id).then((ok) => ok && setMarked(true))}
          >
            {t('mosque.add.markNow')}
          </Button>
        )}
        <Button
          variant="tinted"
          testId="print-card-btn"
          icon={<Printer size={20} strokeWidth={2} aria-hidden="true" />}
          onClick={() => setPrinting(true)}
        >
          {t('mosque.add.printCard')}
        </Button>
        <Button variant="plain" onClick={onDone}>
          {t('mosque.done')}
        </Button>
        {printing && (
          <Suspense fallback={null}>
            <PrintCard
              childId={created.id}
              firstName={created.firstName}
              onClose={() => setPrinting(false)}
            />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <form
      className="sheet-stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="t-subhead t-secondary">{t('mosque.add.newIntro')}</p>
      <ListGroup>
        <FieldRow label={t('mosque.add.first')}>
          <input
            className="ui-input"
            data-testid="new-first"
            value={first}
            maxLength={50}
            autoComplete="off"
            onChange={(e) => setFirst(e.target.value)}
          />
        </FieldRow>
        <FieldRow label={t('mosque.add.father')}>
          <input
            className="ui-input"
            data-testid="new-father"
            value={father}
            maxLength={50}
            autoComplete="off"
            onChange={(e) => setFather(e.target.value)}
          />
        </FieldRow>
      </ListGroup>
      <ListGroup header={t('mosque.add.age')}>
        <BlockRow>
          <AgePicker
            value={age}
            onChange={setAge}
            min={AGE_MIN}
            max={AGE_MAX}
            ariaLabel={t('mosque.add.age')}
            testId="new-age"
          />
        </BlockRow>
      </ListGroup>
      <ListGroup>
        <CountryPicker
          value={country}
          onChange={setCountry}
          lang={i18n.language}
          label={t('mosque.add.country')}
          placeholder={t('ui.countryPick')}
          labels={pickerLabels(t)}
          testId="new-country"
        />
      </ListGroup>
      {error && (
        <p className="form-error" role="alert">
          <CircleExclamationPoint size={18} strokeWidth={2} aria-hidden="true" />
          <span>{t(error)}</span>
        </p>
      )}
      <Button type="submit" disabled={busy} testId="new-submit">
        {busy ? t('mosque.add.registering') : t('mosque.add.register')}
      </Button>
    </form>
  );
}
