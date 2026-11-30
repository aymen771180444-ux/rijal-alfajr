import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CircleExclamationPoint, MoonStar } from 'lucide-react';
import { sameName } from '@rijal/core';
import {
  AgePicker,
  ArtBlocks,
  ArtLanterns,
  ArtNameTag,
  ArtTrophy,
  ArtWelcome,
  BigField,
  COUNTRIES,
  CountryFlag,
  CountryPicker,
  LanguageControl,
  ListGroup,
  Wizard,
  countryName,
  type WizardDirection,
} from '@rijal/ui';
import { useTranslation } from '../lib/useTranslation';

export interface NewChild {
  firstName: string;
  fatherName: string;
  age: number;
  country: string;
}

/** The questions, one per screen (D37). The language screen and the welcome screen have no dot. */
const QUESTIONS = ['first', 'father', 'age', 'country'] as const;
type Question = (typeof QUESTIONS)[number];
type Step = 'language' | Question | 'done';

const AGE_MIN = 4;
const AGE_MAX = 15;
const NAME_MAX = 50;

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Country from the phone locale ("ar-DZ" -> DZ), Algeria when the locale has no known region. */
function localeCountry(): string {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = tag.split('-').find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p));
    const code = region?.toUpperCase();
    if (code && COUNTRIES.includes(code)) return code;
  }
  return 'DZ';
}

/**
 * Child onboarding wizard (D37): language (first run only), first name, father's name, age, country,
 * then a celebration. "Add a child" from the guardian area reuses it without the language screen.
 */
export function Onboarding({
  withLanguage,
  existing = [],
  onSave,
  onCancel,
  onFinish,
}: {
  withLanguage: boolean;
  /** Children already on this phone: a same-name child gets a warning, never a block (D-8). */
  existing?: ReadonlyArray<{ firstName: string; fatherName: string }>;
  onSave: (child: NewChild) => Promise<void>;
  /** Leaves the wizard from its first question (guardian area). */
  onCancel?: () => void;
  onFinish: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState<Step>(withLanguage ? 'language' : 'first');
  const [dir, setDir] = useState<WizardDirection>('forward');
  const [first, setFirst] = useState('');
  const [father, setFather] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [country, setCountry] = useState(localeCountry);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = (to: Step, d: WizardDirection) => {
    setError(null);
    setDir(d);
    setStep(to);
  };
  const qIndex = QUESTIONS.indexOf(step as Question);
  const name = tidy(first);
  // D-8: same first + father name after normalization (e.g. «عبد الله» = «عبدالله»).
  const duplicate =
    !!name &&
    !!tidy(father) &&
    existing.some((c) => sameName(c.firstName, name) && sameName(c.fatherName, father));

  const back = () => {
    if (qIndex > 0) go(QUESTIONS[qIndex - 1]!, 'back');
    else if (withLanguage) go('language', 'back');
    else onCancel?.();
  };

  const next = async () => {
    if (step === 'language') return go('first', 'forward');
    if (step === 'first') {
      if (!name || name.length > NAME_MAX) return setError(t('family.wiz.first.error'));
      return go('father', 'forward');
    }
    if (step === 'father') {
      const f = tidy(father);
      if (!f || f.length > NAME_MAX) return setError(t('family.wiz.father.error'));
      return go('age', 'forward');
    }
    if (step === 'age') {
      if (age === null || age < AGE_MIN || age > AGE_MAX)
        return setError(t('family.wiz.age.error'));
      return go('country', 'forward');
    }
    if (step === 'country') {
      if (!country) return setError(t('family.wiz.country.error'));
      setBusy(true);
      try {
        await onSave({ firstName: name, fatherName: tidy(father), age: age!, country });
        go('done', 'forward');
      } catch {
        setError(t('family.wiz.saveError'));
      } finally {
        setBusy(false);
      }
    }
  };

  const common = {
    stepKey: step,
    step: Math.max(0, qIndex),
    total: QUESTIONS.length,
    direction: dir,
    backLabel: qIndex === 0 && !withLanguage ? t('family.form.cancel') : t('ui.back'),
    progressLabel: t('ui.stepOf', { step: qIndex + 1, total: QUESTIONS.length }),
    error,
    testId: 'onboarding',
  };
  const nextBtn = { label: t('ui.next'), onClick: () => void next() };

  switch (step) {
    case 'language':
      return (
        <main className="screen wiz-screen">
          <Wizard
            {...common}
            hideDots
            art={<ArtWelcome />}
            eyebrow={
              <p className="brand" data-testid="app-name">
                <MoonStar size={18} strokeWidth={2} aria-hidden="true" />
                {t('appName.family')}
              </p>
            }
            title={t('family.welcome.title')}
            subtitle={t('family.welcome.subtitle')}
            next={{ label: t('family.wiz.start'), onClick: () => void next(), testId: 'wiz-start' }}
          >
            <ListGroup header={t('family.wiz.language')} footer={t('family.wiz.languageHint')}>
              <div className="ui-row ui-row-stack">
                <LanguageControl value={i18n.language} ariaLabel={t('language')} />
              </div>
            </ListGroup>
          </Wizard>
        </main>
      );
    case 'first':
      return (
        <main className="screen wiz-screen">
          <Wizard
            {...common}
            onBack={withLanguage || onCancel ? back : undefined}
            art={<ArtNameTag />}
            title={t('family.wiz.first.title')}
            subtitle={t('family.wiz.first.sub')}
            next={nextBtn}
          >
            <BigField
              label={t('family.form.firstName')}
              testId="first-name"
              value={first}
              maxLength={NAME_MAX}
              placeholder={t('family.form.firstNamePh')}
              onChange={(e) => {
                setFirst(e.target.value);
                setError(null);
              }}
            />
          </Wizard>
        </main>
      );
    case 'father':
      return (
        <main className="screen wiz-screen">
          <Wizard
            {...common}
            onBack={back}
            art={<ArtLanterns />}
            title={t('family.wiz.father.title', { name })}
            subtitle={t('family.wiz.father.sub')}
            next={nextBtn}
          >
            <BigField
              label={t('family.form.fatherName')}
              testId="father-name"
              value={father}
              maxLength={NAME_MAX}
              placeholder={t('family.form.fatherNamePh')}
              onChange={(e) => {
                setFather(e.target.value);
                setError(null);
              }}
            />
            {duplicate && (
              <p className="notice ui-card" role="status" data-testid="dup-warning">
                <CircleExclamationPoint size={20} strokeWidth={2} aria-hidden="true" />
                <span>{t('family.wiz.father.duplicate', { name })}</span>
              </p>
            )}
          </Wizard>
        </main>
      );
    case 'age':
      return (
        <main className="screen wiz-screen">
          <Wizard
            {...common}
            onBack={back}
            art={<ArtBlocks />}
            title={t('family.wiz.age.title', { name })}
            subtitle={t('family.wiz.age.sub')}
            next={nextBtn}
          >
            <div className="age-big">
              <AgePicker
                value={age}
                onChange={(a) => {
                  setAge(a);
                  setError(null);
                }}
                min={AGE_MIN}
                max={AGE_MAX}
                columns={4}
                ariaLabel={t('family.form.age')}
                testId="age"
              />
            </div>
          </Wizard>
        </main>
      );
    case 'country':
      return (
        <main className="screen wiz-screen">
          <Wizard
            {...common}
            onBack={back}
            art={
              <div className="flag-hero" key={country} data-testid="flag-hero">
                <CountryFlag code={country} />
              </div>
            }
            title={t('family.wiz.country.title')}
            subtitle={t('family.wiz.country.sub')}
            next={{
              label: t('family.wiz.finish'),
              onClick: () => void next(),
              busy,
            }}
          >
            <ListGroup>
              <CountryPicker
                value={country}
                onChange={(c) => {
                  setCountry(c);
                  setError(null);
                }}
                lang={i18n.language}
                label={t('family.form.country')}
                placeholder={t('ui.countryPick')}
                labels={{
                  search: t('ui.search'),
                  empty: t('ui.noResults'),
                  clear: t('ui.clear'),
                  close: t('ui.close'),
                }}
                testId="country"
              />
            </ListGroup>
            <p className="ui-sr" aria-live="polite">
              {countryName(country, i18n.language)}
            </p>
          </Wizard>
        </main>
      );
    case 'done':
      return <WelcomeDone name={name} onFinish={onFinish} />;
  }
}

function WelcomeDone({ name, onFinish }: { name: string; onFinish: () => void }) {
  const { t } = useTranslation();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    void confetti({
      particleCount: 140,
      spread: 90,
      origin: { y: 0.45 },
      colors: ['#f2c14e', '#ffd76e', '#ffffff', '#9db8ee', '#f29a2e'],
      disableForReducedMotion: true,
    });
    navigator.vibrate?.([80, 40, 80]);
  }, []);
  return (
    <main className="screen wiz-screen">
      <Wizard
        stepKey="done"
        step={0}
        total={1}
        hideDots
        backLabel=""
        progressLabel=""
        testId="welcome-done"
        art={<ArtTrophy />}
        title={t('family.wiz.done.title', { name })}
        subtitle={t('family.wiz.done.sub')}
        next={{ label: t('family.wiz.done.go'), onClick: onFinish, testId: 'welcome-go' }}
      />
    </main>
  );
}
