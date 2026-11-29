import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleExclamationPoint, Clock, Earth, LocateFixed, MapPin, Send } from 'lucide-react';
import { parseFajrTime, type Mosque } from '@rijal/core';
import {
  Button,
  CountryPicker,
  FieldRow,
  ListGroup,
  ListRow,
  NavBar,
  PickerField,
  TimePicker,
  TimeZonePicker,
} from '@rijal/ui';
import { MapPicker } from '../components/MapPicker';
import { pickerLabels } from '../components/ui';
import { deviceTimeZone, mapCenterFor, timeZoneList, useRegions } from '../lib/geo';
import { insertMosque } from '../lib/api';

const TYPES: Mosque['type'][] = ['jami', 'masjid', 'musalla'];

export function Register({ onSent }: { onSent: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState<Mosque['type']>('masjid');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [fajr, setFajr] = useState('');
  const [tz, setTz] = useState(deviceTimeZone());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const regions = useRegions(country);
  const regionItems = useMemo(
    () =>
      (regions ?? []).map((r) => ({
        value: r.en,
        label: lang === 'ar' && r.ar ? r.ar : r.en,
        keywords: [r.en, r.ar ?? ''],
      })),
    [regions, lang],
  );
  const zones = useMemo(() => timeZoneList(deviceTimeZone()), []);
  const labels = pickerLabels(t);

  const locate = () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setPin({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => undefined,
      { timeout: 8000 },
    );
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!country || !region.trim() || !name.trim() || !city.trim())
      return setError('mosque.reg.err.fields');
    if (!pin) return setError('mosque.reg.err.pin');
    if (parseFajrTime(fajr) === null) return setError('mosque.reg.err.fajr');
    setError('');
    setBusy(true);
    try {
      await insertMosque({
        id: crypto.randomUUID(),
        name: name.trim(),
        city: city.trim(),
        country,
        region: region.trim(),
        type,
        lat: pin.lat,
        lng: pin.lng,
        time_zone: tz,
        fajr_time: fajr,
      });
      onSent();
    } catch {
      setError('mosque.reg.err.failed');
      setBusy(false);
    }
  };

  const center = mapCenterFor(country);

  return (
    <form className="screen stack form" onSubmit={submit} data-testid="register-form" noValidate>
      <NavBar className="bleed" title={t('mosque.reg.title')} subtitle={t('mosque.reg.intro')} />

      <ListGroup header={t('mosque.reg.mosqueHeader')}>
        <FieldRow label={t('mosque.reg.name')}>
          <input
            className="ui-input"
            data-testid="reg-name"
            value={name}
            maxLength={120}
            autoComplete="off"
            placeholder={t('mosque.reg.namePh')}
            onChange={(e) => setName(e.target.value)}
          />
        </FieldRow>
      </ListGroup>

      <ListGroup header={t('mosque.reg.type')} role="radiogroup" ariaLabel={t('mosque.reg.type')}>
        {TYPES.map((x) => (
          <ListRow
            key={x}
            title={t(`mosque.type.${x}`)}
            checked={type === x}
            onClick={() => setType(x)}
            testId={`reg-type-${x}`}
            role="radio"
            ariaLabel={t(`mosque.type.${x}`)}
          />
        ))}
      </ListGroup>

      <ListGroup header={t('mosque.reg.whereHeader')}>
        <CountryPicker
          value={country}
          onChange={(c) => {
            if (c !== country) setRegion('');
            setCountry(c);
          }}
          lang={lang}
          label={t('mosque.reg.country')}
          placeholder={t('mosque.reg.countryPick')}
          labels={labels}
          testId="reg-country"
        />
        {country &&
          (regions ? (
            <PickerField
              label={t('mosque.reg.region')}
              sheetTitle={t('mosque.reg.region')}
              value={region}
              onChange={setRegion}
              items={regionItems}
              placeholder={t('mosque.reg.regionPick')}
              labels={labels}
              testId="reg-region"
            />
          ) : (
            <FieldRow label={t('mosque.reg.region')}>
              <input
                className="ui-input"
                data-testid="reg-region"
                value={region}
                maxLength={80}
                placeholder={t('mosque.reg.regionPh')}
                onChange={(e) => setRegion(e.target.value)}
                disabled={regions === undefined}
              />
            </FieldRow>
          ))}
        <FieldRow label={t('mosque.reg.city')}>
          <input
            className="ui-input"
            data-testid="reg-city"
            value={city}
            maxLength={80}
            autoComplete="off"
            placeholder={t('mosque.reg.cityPh')}
            onChange={(e) => setCity(e.target.value)}
          />
        </FieldRow>
      </ListGroup>

      <ListGroup header={t('mosque.reg.map')} className="map-group">
        <MapPicker center={center} value={pin} onChange={setPin} />
        <div className="map-foot">
          <span className={pin ? 'map-status placed' : 'map-status'} data-testid="map-status">
            <MapPin size={16} strokeWidth={2} aria-hidden="true" />
            {pin ? t('mosque.reg.mapPlaced') : t('mosque.reg.mapHint')}
          </span>
          <Button
            variant="tinted"
            size="small"
            icon={<LocateFixed size={16} strokeWidth={2} aria-hidden="true" />}
            onClick={locate}
          >
            {t('mosque.reg.locate')}
          </Button>
        </div>
      </ListGroup>

      <ListGroup header={t('mosque.reg.timeHeader')} footer={t('mosque.reg.fajrHint')}>
        <TimePicker
          label={t('mosque.reg.fajr')}
          value={fajr}
          onChange={setFajr}
          testId="reg-fajr"
          icon={<Clock size={18} strokeWidth={2} />}
          labels={{
            done: t('ui.done'),
            cancel: t('ui.cancel'),
            hours: t('ui.hours'),
            minutes: t('ui.minutes'),
          }}
        />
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
      </ListGroup>

      <p className="t-footnote t-secondary soon">{t('mosque.reg.soon')}</p>

      {error && (
        <p className="form-error" role="alert" data-testid="reg-error">
          <CircleExclamationPoint size={18} strokeWidth={2} aria-hidden="true" />
          <span>{t(error)}</span>
        </p>
      )}
      <Button
        type="submit"
        disabled={busy}
        testId="reg-submit"
        icon={<Send className="ui-flip" size={18} strokeWidth={2} aria-hidden="true" />}
      >
        {busy ? t('mosque.reg.sending') : t('mosque.reg.submit')}
      </Button>
    </form>
  );
}
