import { lazy, Suspense, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Earth, LocateFixed, MapPin, Send, Settings2, Sunrise } from 'lucide-react';
import {
  defaultMethodFor,
  fajrOffsetFor,
  fajrTimeOn,
  type FajrConfig,
  type Mosque,
} from '@rijal/core';
import {
  ArtChecklist,
  ArtGlobe,
  ArtMap,
  ArtMosqueCity,
  ArtMosqueType,
  ArtPin,
  ArtSunrise,
  BigField,
  Button,
  ChoiceCards,
  CountryFlag,
  CountryPicker,
  ListGroup,
  ListRow,
  PickerList,
  TimeWheel,
  TimeZonePicker,
  Wizard,
  type WizardDirection,
} from '@rijal/ui';
import { pickerLabels } from '../components/ui';
import {
  COUNTRIES,
  countryName,
  deviceTimeZone,
  mapCenterFor,
  mosqueTitle,
  regionLabel,
  timeZoneList,
  useRegions,
} from '../lib/geo';
import { dateInZone, insertMosque } from '../lib/api';

/** The steps, one question per screen (D37); name and city share a screen. */
const STEPS = ['country', 'region', 'name', 'type', 'map', 'fajr', 'review'] as const;
type Step = (typeof STEPS)[number];
const TYPES: Mosque['type'][] = ['jami', 'masjid', 'musalla'];

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

// Leaflet (map + its CSS) loads only when the map step opens (C-06 bundle split).
const MapPicker = lazy(() =>
  import('../components/MapPicker').then((m) => ({ default: m.MapPicker })),
);

/** Country from the phone locale when we offer it, else none (the imam picks it). */
function localeCountry(): string {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = tag.split('-').find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p));
    const code = region?.toUpperCase();
    if (code && COUNTRIES.includes(code)) return code;
  }
  return '';
}

/** «name – city», the way a mosque is shown everywhere (D37). */

interface Pin {
  lat: number;
  lng: number;
}
/** A confirmed Fajr belongs to one place: moving the pin or the country asks again. */
interface ConfirmedFajr {
  time: string;
  place: string;
}
const placeKey = (country: string, pin: Pin | null) =>
  pin ? `${country}|${pin.lat.toFixed(5)}|${pin.lng.toFixed(5)}` : '';

export function Register({ onSent }: { onSent: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [step, setStep] = useState<Step>('country');
  const [dir, setDir] = useState<WizardDirection>('forward');
  const [editing, setEditing] = useState(false);
  const [country, setCountry] = useState(localeCountry);
  const [region, setRegion] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState<Mosque['type'] | null>(null);
  const [pin, setPin] = useState<Pin | null>(null);
  const [fajr, setFajr] = useState<ConfirmedFajr | null>(null);
  const [fajrEdit, setFajrEdit] = useState<string | null>(null);
  const [tz, setTz] = useState(deviceTimeZone);
  const [advanced, setAdvanced] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const cityRef = useRef<HTMLInputElement>(null);

  const regions = useRegions(country);
  const labels = pickerLabels(t);
  const regionItems = useMemo(
    () =>
      (regions ?? []).map((r) => ({
        value: r.en,
        label: regionLabel(r, lang),
        keywords: [r.en, r.ar ?? '', r.fr ?? ''],
      })),
    [regions, lang],
  );
  const zones = useMemo(() => timeZoneList(deviceTimeZone()), []);

  // ---- daily Fajr proposal (D35, D36): device zone, the country's method, no offset -------------
  const place = placeKey(country, pin);
  const zone = deviceTimeZone();
  const today = dateInZone(Date.now(), zone);
  const fajrCfg: FajrConfig | null = pin
    ? {
        timeZone: zone,
        fajrMode: 'auto',
        lat: pin.lat,
        lng: pin.lng,
        fajrMethod: defaultMethodFor(country),
        fajrOffsetMin: 0,
        fajrTime: '05:00',
      }
    : null;
  let proposed = '05:00';
  try {
    if (fajrCfg) proposed = fajrTimeOn(today, fajrCfg);
  } catch {
    proposed = '05:00';
  }
  const fajrOk = !!fajr && fajr.place === place;
  const offsetOf = (time: string) => (fajrCfg ? fajrOffsetFor(today, fajrCfg, time) : null);

  // ---- navigation -----------------------------------------------------------------------------
  const index = STEPS.indexOf(step);
  const done: Record<Step, boolean> = {
    country: !!country,
    region: !!tidy(region),
    name: !!tidy(name) && !!tidy(city),
    type: type !== null,
    map: !!pin,
    fajr: fajrOk,
    review: false,
  };
  const go = (to: Step, d: WizardDirection) => {
    setError('');
    setDir(d);
    setStep(to);
    if (to !== 'fajr') setFajrEdit(null);
  };
  /** After a step: the next step, or (when editing from the review) the first unfinished one. */
  const advance = () => {
    if (editing) {
      const missing = STEPS.slice(index + 1).find((s) => s !== 'review' && !done[s]);
      go(missing ?? 'review', 'forward');
      if (!missing) setEditing(false);
      return;
    }
    go(STEPS[index + 1]!, 'forward');
  };
  const back = () => {
    if (index > 0) go(STEPS[index - 1]!, 'back');
  };
  const edit = (s: Step) => {
    setEditing(true);
    go(s, 'back');
  };

  const next = () => {
    switch (step) {
      case 'country':
        return country ? advance() : setError(t('mosque.wiz.country.error'));
      case 'region':
        return tidy(region) ? advance() : setError(t('mosque.wiz.region.error'));
      case 'name':
        if (!tidy(name)) return setError(t('mosque.wiz.name.errorName'));
        if (!tidy(city)) {
          cityRef.current?.focus();
          return setError(t('mosque.wiz.name.errorCity'));
        }
        return advance();
      case 'type':
        return type ? advance() : setError(t('mosque.wiz.type.error'));
      case 'map':
        return pin ? advance() : setError(t('mosque.wiz.map.error'));
      case 'fajr':
        if (!pin) return go('map', 'back');
        setFajr({ time: fajrEdit ?? proposed, place });
        return advance();
      case 'review':
        return void submit();
    }
  };

  const submit = async () => {
    const missing = STEPS.find((s) => s !== 'review' && !done[s]);
    if (missing) {
      setEditing(true);
      return go(missing, 'back');
    }
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await insertMosque({
        id: crypto.randomUUID(),
        name: tidy(name),
        city: tidy(city),
        country,
        region: tidy(region),
        type: type!,
        lat: pin!.lat,
        lng: pin!.lng,
        time_zone: tz,
        fajr_time: fajr!.time,
      });
      onSent();
    } catch {
      setError(t('mosque.reg.err.failed'));
      setBusy(false);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return setError(t('mosque.wiz.map.noGps'));
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setError('');
        setPin({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        setLocating(false);
        setError(t('mosque.wiz.map.noGps'));
      },
      { timeout: 10000 },
    );
  };

  const common = {
    stepKey: fajrEdit !== null ? 'fajr-edit' : step,
    step: index,
    total: STEPS.length,
    direction: dir,
    backLabel: t('ui.back'),
    progressLabel: t('ui.stepOf', { step: index + 1, total: STEPS.length }),
    onBack: index > 0 ? back : undefined,
    error: error || undefined,
    testId: 'register',
  };
  const nextBtn = { label: t('ui.next'), onClick: next };

  // ---- steps ----------------------------------------------------------------------------------
  switch (step) {
    case 'country':
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={
              country ? (
                <div className="flag-hero" key={country} data-testid="flag-hero">
                  <CountryFlag code={country} />
                </div>
              ) : (
                <ArtGlobe />
              )
            }
            title={t('mosque.wiz.country.title')}
            subtitle={t('mosque.wiz.country.sub')}
            next={nextBtn}
          >
            <ListGroup>
              <CountryPicker
                value={country}
                onChange={(c) => {
                  if (c !== country) setRegion('');
                  setCountry(c);
                  setError('');
                }}
                lang={lang}
                label={t('mosque.reg.country')}
                placeholder={t('mosque.reg.countryPick')}
                labels={labels}
                testId="reg-country"
              />
            </ListGroup>
          </Wizard>
        </div>
      );

    case 'region':
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={<ArtMap />}
            title={t('mosque.wiz.region.title', { country: countryName(country, lang) })}
            subtitle={regions ? t('mosque.wiz.region.sub') : t('mosque.wiz.region.subFree')}
            next={nextBtn}
          >
            {regions === undefined ? (
              <p className="t-callout t-secondary t-center" data-testid="reg-region-loading">
                {t('mosque.loading')}
              </p>
            ) : regions === null ? (
              <BigField
                label={t('mosque.reg.region')}
                testId="reg-region-input"
                value={region}
                maxLength={80}
                placeholder={t('mosque.reg.regionPh')}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setError('');
                }}
              />
            ) : (
              <div className="reg-region">
                <PickerList
                  items={regionItems}
                  value={region || null}
                  ariaLabel={t('mosque.reg.region')}
                  testId="reg-region"
                  search={{
                    placeholder: t('ui.search'),
                    empty: t('ui.noResults'),
                    clearLabel: t('ui.clear'),
                  }}
                  onSelect={(r) => {
                    setRegion(r);
                    setError('');
                  }}
                />
              </div>
            )}
          </Wizard>
        </div>
      );

    case 'name': {
      const onNameKey = (e: KeyboardEvent<HTMLInputElement>) => {
        // Enter in the name field goes on to the city when it is still empty.
        if (e.key === 'Enter' && tidy(name) && !tidy(city)) {
          e.preventDefault();
          cityRef.current?.focus();
        }
      };
      const preview = mosqueTitle(name, city);
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={<ArtMosqueCity />}
            title={t('mosque.wiz.name.title')}
            subtitle={t('mosque.wiz.name.sub')}
            next={nextBtn}
          >
            <div className="reg-fields">
              <span className="reg-label">{t('mosque.reg.name')}</span>
              <BigField
                label={t('mosque.reg.name')}
                testId="reg-name"
                value={name}
                maxLength={120}
                placeholder={t('mosque.reg.namePh')}
                onKeyDown={onNameKey}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
              />
              <span className="reg-label">{t('mosque.reg.city')}</span>
              <BigField
                ref={cityRef}
                label={t('mosque.reg.city')}
                testId="reg-city"
                data-autofocus={undefined}
                value={city}
                maxLength={80}
                placeholder={t('mosque.reg.cityPh')}
                enterKeyHint="done"
                onChange={(e) => {
                  setCity(e.target.value);
                  setError('');
                }}
              />
            </div>
            <p className={`reg-preview${preview ? '' : ' empty'}`} data-testid="reg-preview">
              <MapPin size={16} strokeWidth={2} aria-hidden="true" />
              <span>{preview || t('mosque.wiz.name.previewEmpty')}</span>
            </p>
          </Wizard>
        </div>
      );
    }

    case 'type':
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            title={t('mosque.wiz.type.title')}
            subtitle={t('mosque.wiz.type.sub')}
            next={nextBtn}
          >
            <ChoiceCards
              choices={TYPES.map((x) => ({
                value: x,
                title: t(`mosque.type.${x}`),
                subtitle: t(`mosque.wiz.type.${x}`),
                art: <ArtMosqueType kind={x} />,
                testId: `reg-type-${x}`,
              }))}
              value={type}
              onChange={(x) => {
                setType(x);
                setError('');
              }}
              ariaLabel={t('mosque.reg.type')}
              testId="reg-type"
            />
          </Wizard>
        </div>
      );

    case 'map':
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={<ArtPin />}
            title={t('mosque.wiz.map.title')}
            subtitle={t('mosque.wiz.map.sub')}
            next={nextBtn}
          >
            <ListGroup className="map-group">
              <Suspense fallback={<div className="map-loading" aria-hidden="true" />}>
                <MapPicker
                  center={pin ? [pin.lat, pin.lng, 16] : mapCenterFor(country)}
                  value={pin}
                  onChange={(p) => {
                    setPin(p);
                    setError('');
                  }}
                />
              </Suspense>
              <div className="map-foot">
                <span className={pin ? 'map-status placed' : 'map-status'} data-testid="map-status">
                  <MapPin size={16} strokeWidth={2} aria-hidden="true" />
                  {pin ? t('mosque.reg.mapPlaced') : t('mosque.reg.mapHint')}
                </span>
                <Button
                  variant="tinted"
                  size="small"
                  testId="reg-locate"
                  disabled={locating}
                  icon={<LocateFixed size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={locate}
                >
                  {t('mosque.reg.locate')}
                </Button>
              </div>
            </ListGroup>
          </Wizard>
        </div>
      );

    case 'fajr': {
      if (!pin) {
        // The Fajr is computed from the pin: place it first.
        return (
          <div className="reg-wiz">
            <Wizard
              {...common}
              art={<ArtPin />}
              title={t('mosque.wiz.fajr.needPin')}
              next={{
                label: t('mosque.wiz.fajr.toMap'),
                onClick: () => go('map', 'back'),
                testId: 'fajr-to-map',
              }}
            />
          </div>
        );
      }
      if (fajrEdit !== null) {
        const offset = offsetOf(fajrEdit);
        const note =
          offset === null
            ? t('mosque.wiz.fajr.fixedNote')
            : offset === 0
              ? t('mosque.wiz.fajr.sameNote')
              : offset > 0
                ? t('mosque.wiz.fajr.laterNote', { count: offset })
                : t('mosque.wiz.fajr.earlierNote', { count: -offset });
        return (
          <div className="reg-wiz">
            <Wizard
              {...common}
              onBack={() => {
                setDir('back');
                setFajrEdit(null);
              }}
              title={t('mosque.wiz.fajr.editTitle')}
              subtitle={t('mosque.wiz.fajr.editSub')}
              next={{ label: t('mosque.wiz.fajr.useTime'), onClick: next, testId: 'fajr-save' }}
            >
              <div className="fajr-wheel ui-card">
                <TimeWheel
                  value={fajrEdit}
                  onChange={setFajrEdit}
                  labels={{ hours: t('ui.hours'), minutes: t('ui.minutes') }}
                  testId="fajr"
                />
              </div>
              <p className="fajr-note t-subhead" data-testid="fajr-note">
                <Sunrise size={16} strokeWidth={2} aria-hidden="true" />
                <span>{note}</span>
              </p>
            </Wizard>
          </div>
        );
      }
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={<ArtSunrise />}
            title={t('mosque.wiz.fajr.title')}
            subtitle={t('mosque.wiz.fajr.sub')}
            next={{ label: t('mosque.wiz.fajr.yes'), onClick: next, testId: 'fajr-yes' }}
            secondary={
              <Button
                variant="plain"
                testId="fajr-no"
                onClick={() => {
                  setDir('forward');
                  setError('');
                  setFajrEdit(fajrOk ? fajr!.time : proposed);
                }}
              >
                {t('mosque.wiz.fajr.no')}
              </Button>
            }
          >
            <div className="fajr-card ui-card">
              <span className="fajr-label t-subhead">{t('mosque.wiz.fajr.today')}</span>
              <span className="fajr-time" dir="ltr" data-testid="fajr-proposed">
                {proposed}
              </span>
              {fajrOk && fajr!.time !== proposed && (
                <span className="ui-badge ui-badge-gold" data-testid="fajr-chosen">
                  {t('mosque.wiz.fajr.chosen', { time: fajr!.time })}
                </span>
              )}
            </div>
          </Wizard>
        </div>
      );
    }

    case 'review': {
      const offset = fajr ? offsetOf(fajr.time) : null;
      return (
        <div className="reg-wiz">
          <Wizard
            {...common}
            art={<ArtChecklist />}
            title={t('mosque.wiz.review.title')}
            subtitle={t('mosque.wiz.review.sub')}
            next={{
              label: busy ? t('mosque.reg.sending') : t('mosque.reg.submit'),
              onClick: next,
              busy,
              testId: 'reg-submit',
              icon: <Send className="ui-flip" size={18} strokeWidth={2} aria-hidden="true" />,
            }}
          >
            <ListGroup testId="reg-review">
              <ListRow
                title={t('mosque.reg.country')}
                detail={
                  <>
                    <CountryFlag code={country} small />
                    <span>{countryName(country, lang)}</span>
                  </>
                }
                chevron
                onClick={() => edit('country')}
                testId="review-country"
              />
              <ListRow
                title={t('mosque.reg.region')}
                detail={regionLabel(
                  (regions ?? []).find((r) => r.en === region) ?? { en: tidy(region) },
                  lang,
                )}
                chevron
                onClick={() => edit('region')}
                testId="review-region"
              />
              <ListRow
                title={t('mosque.wiz.review.mosque')}
                subtitle={mosqueTitle(name, city)}
                chevron
                onClick={() => edit('name')}
                testId="review-name"
              />
              <ListRow
                title={t('mosque.reg.type')}
                detail={type ? t(`mosque.type.${type}`) : ''}
                chevron
                onClick={() => edit('type')}
                testId="review-type"
              />
              <ListRow
                title={t('mosque.wiz.review.location')}
                detail={t('mosque.reg.mapPlaced')}
                chevron
                onClick={() => edit('map')}
                testId="review-map"
              />
              <ListRow
                title={t('mosque.reg.fajr')}
                subtitle={
                  offset === null ? t('mosque.wiz.review.fixed') : t('mosque.wiz.review.daily')
                }
                detail={<span dir="ltr">{fajr?.time}</span>}
                chevron
                onClick={() => edit('fajr')}
                testId="review-fajr"
              />
            </ListGroup>
            <ListGroup footer={advanced ? t('mosque.wiz.review.tzHint') : undefined}>
              <ListRow
                icon={<Settings2 size={18} strokeWidth={2} />}
                title={t('mosque.wiz.review.advanced')}
                detail={advanced ? undefined : <span dir="ltr">{tz}</span>}
                chevron={!advanced}
                onClick={() => setAdvanced((a) => !a)}
                testId="reg-advanced"
              />
              {advanced && (
                <TimeZonePicker
                  label={t('mosque.reg.tz')}
                  value={tz}
                  onChange={setTz}
                  zones={zones}
                  lang={lang}
                  labels={labels}
                  testId="reg-tz"
                  icon={<Earth size={18} strokeWidth={2} />}
                />
              )}
            </ListGroup>
          </Wizard>
        </div>
      );
    }
  }
}
