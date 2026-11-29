import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeName, sameName } from '@rijal/core';
import { Sheet } from './ui';
import { PrintCard } from './PrintCard';
import { COUNTRIES, countryName } from '../lib/geo';
import { fetchVisibleChildren, registerChildWithoutPhone, type ChildLite } from '../lib/api';

interface Props {
  userId: string;
  mosqueId: string;
  defaultCountry: string;
  /** Marks a child present (manual). Resolves true when counted (also when already counted). */
  onMark: (childId: string) => Promise<boolean>;
  onClose: () => void;
}

export function AddSheet({ userId, mosqueId, defaultCountry, onMark, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<'find' | 'new'>('find');
  const [children, setChildren] = useState<ChildLite[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [first, setFirst] = useState('');
  const [father, setFather] = useState('');
  const [age, setAge] = useState('');
  const [country, setCountry] = useState('');
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    setLoadError(false);
    setChildren(null);
    fetchVisibleChildren().then(setChildren, () => setLoadError(true));
  };
  useEffect(load, []);

  const countries = useMemo(
    () =>
      [...COUNTRIES].sort((a, b) =>
        countryName(a, i18n.language).localeCompare(countryName(b, i18n.language)),
      ),
    [i18n.language],
  );

  const matches = useMemo(() => {
    if (!children || normalizeName(first) === '') return [];
    const ageN = age.trim() === '' ? null : Number(age);
    return children.filter(
      (c) =>
        sameName(c.firstName, first) &&
        (normalizeName(father) === '' || sameName(c.fatherName, father)) &&
        (ageN === null || c.age === ageN) &&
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
    <Sheet title={t('mosque.add.title')} onClose={onClose} testId="add-sheet">
      <div className="seg" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'find'}
          className={tab === 'find' ? 'seg-on' : ''}
          data-testid="tab-find"
          onClick={() => setTab('find')}
        >
          {t('mosque.add.tabFind')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'new'}
          className={tab === 'new' ? 'seg-on' : ''}
          data-testid="tab-new"
          onClick={() => setTab('new')}
        >
          {t('mosque.add.tabNew')}
        </button>
      </div>

      {tab === 'find' ? (
        <div className="stack">
          <label className="field">
            <span>{t('mosque.add.first')}</span>
            <input
              data-testid="find-first"
              value={first}
              onChange={(e) => setFirst(e.target.value)}
            />
          </label>
          <label className="field">
            <span>{t('mosque.add.father')}</span>
            <input
              data-testid="find-father"
              value={father}
              onChange={(e) => setFather(e.target.value)}
            />
          </label>
          <div className="two-col">
            <label className="field">
              <span>{t('mosque.add.age')}</span>
              <input
                data-testid="find-age"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))}
              />
            </label>
            <label className="field">
              <span>{t('mosque.add.country')}</span>
              <select
                data-testid="find-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              >
                <option value="">{t('mosque.add.anyCountry')}</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {countryName(c, i18n.language)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loadError ? (
            <p className="error" role="alert">
              {t('mosque.add.loadFail')}{' '}
              <button type="button" className="btn-ghost" onClick={load}>
                {t('mosque.retry')}
              </button>
            </p>
          ) : children === null ? (
            <p className="muted">{t('mosque.add.loading')}</p>
          ) : normalizeName(first) === '' ? (
            <p className="muted">{t('mosque.add.typeFirst')}</p>
          ) : matches.length === 0 ? (
            <div className="stack">
              <p className="muted" data-testid="find-none">
                {t('mosque.add.none')}
              </p>
              <button type="button" className="btn-secondary" onClick={() => setTab('new')}>
                {t('mosque.add.tabNew')}
              </button>
            </div>
          ) : (
            <ul className="list" data-testid="find-results">
              {matches.map((c) => (
                <li key={c.id} className="list-row" data-testid="find-row">
                  <div>
                    <strong>
                      {c.firstName} {c.fatherName}
                    </strong>
                    <div className="muted">
                      {t('mosque.today.age', { age: c.age })} ·{' '}
                      {countryName(c.country, i18n.language)}
                    </div>
                  </div>
                  {marked.has(c.id) ? (
                    <span className="chip-ok">✓ {t('mosque.add.marked')}</span>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary small"
                      disabled={busyId !== null}
                      data-testid="find-mark"
                      onClick={() => void mark(c.id)}
                    >
                      {t('mosque.add.mark')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <NewChild
          userId={userId}
          mosqueId={mosqueId}
          defaultCountry={defaultCountry}
          countries={countries}
          onMark={onMark}
          onDone={onClose}
          prefillFirst={first}
        />
      )}
    </Sheet>
  );
}

function NewChild({
  userId,
  mosqueId,
  defaultCountry,
  countries,
  onMark,
  onDone,
  prefillFirst,
}: {
  userId: string;
  mosqueId: string;
  defaultCountry: string;
  countries: string[];
  onMark: (childId: string) => Promise<boolean>;
  onDone: () => void;
  prefillFirst: string;
}) {
  const { t, i18n } = useTranslation();
  const [first, setFirst] = useState(prefillFirst);
  const [father, setFather] = useState('');
  const [age, setAge] = useState('');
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
    const ageN = Number(age);
    if (!first.trim() || !father.trim() || !country || age === '')
      return setError('mosque.add.needAll');
    if (!Number.isInteger(ageN) || ageN < 3 || ageN > 18) return setError('mosque.add.ageRange');
    setError('');
    setBusy(true);
    try {
      const id = await registerChildWithoutPhone(userId, mosqueId, {
        firstName: first,
        fatherName: father,
        age: ageN,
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
      <div className="stack center-text" data-testid="child-created">
        <div className="big-icon" aria-hidden="true">
          ✅
        </div>
        <h3>
          {t('mosque.add.registered', { name: `${created.firstName} ${created.fatherName}` })}
        </h3>
        {marked ? (
          <span className="chip-ok">✓ {t('mosque.add.marked')}</span>
        ) : (
          <button
            type="button"
            className="btn-primary"
            data-testid="mark-now"
            onClick={() => void onMark(created.id).then((ok) => ok && setMarked(true))}
          >
            {t('mosque.add.markNow')}
          </button>
        )}
        <button
          type="button"
          className="btn-secondary"
          data-testid="print-card-btn"
          onClick={() => setPrinting(true)}
        >
          🖨️ {t('mosque.add.printCard')}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          {t('mosque.done')}
        </button>
        {printing && (
          <PrintCard
            childId={created.id}
            firstName={created.firstName}
            onClose={() => setPrinting(false)}
          />
        )}
      </div>
    );
  }

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="muted">{t('mosque.add.newIntro')}</p>
      <label className="field">
        <span>{t('mosque.add.first')}</span>
        <input
          data-testid="new-first"
          value={first}
          maxLength={50}
          onChange={(e) => setFirst(e.target.value)}
        />
      </label>
      <label className="field">
        <span>{t('mosque.add.father')}</span>
        <input
          data-testid="new-father"
          value={father}
          maxLength={50}
          onChange={(e) => setFather(e.target.value)}
        />
      </label>
      <div className="two-col">
        <label className="field">
          <span>{t('mosque.add.age')}</span>
          <input
            data-testid="new-age"
            inputMode="numeric"
            value={age}
            onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))}
          />
        </label>
        <label className="field">
          <span>{t('mosque.add.country')}</span>
          <select
            data-testid="new-country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c, i18n.language)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p className="error" role="alert">
          {t(error)}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={busy} data-testid="new-submit">
        {busy ? t('mosque.add.registering') : t('mosque.add.register')}
      </button>
    </form>
  );
}
