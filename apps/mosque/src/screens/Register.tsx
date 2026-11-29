import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { parseFajrTime, type Mosque } from '@rijal/core';
import { MapPicker } from '../components/MapPicker';
import {
  COUNTRIES,
  countryName,
  deviceTimeZone,
  mapCenterFor,
  timeZoneList,
  useRegions,
} from '../lib/geo';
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
  const countries = useMemo(
    () =>
      [...COUNTRIES].sort((a, b) => countryName(a, lang).localeCompare(countryName(b, lang), lang)),
    [lang],
  );
  const zones = useMemo(() => timeZoneList(deviceTimeZone()), []);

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
    <form className="screen stack" onSubmit={submit} data-testid="register-form" noValidate>
      <h2>{t('mosque.reg.title')}</h2>
      <p className="muted">{t('mosque.reg.intro')}</p>

      <label className="field">
        <span>{t('mosque.reg.country')}</span>
        <select
          data-testid="reg-country"
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setRegion('');
          }}
        >
          <option value="">{t('mosque.reg.countryPick')}</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {countryName(c, lang)}
            </option>
          ))}
        </select>
      </label>

      {country && (
        <label className="field">
          <span>{regions ? t('mosque.reg.region') : t('mosque.reg.regionFree')}</span>
          {regions ? (
            <select
              data-testid="reg-region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            >
              <option value="">{t('mosque.reg.regionPick')}</option>
              {regions.map((r) => (
                <option key={r.en} value={r.en}>
                  {lang === 'ar' && r.ar ? r.ar : r.en}
                </option>
              ))}
            </select>
          ) : (
            <input
              data-testid="reg-region"
              value={region}
              maxLength={80}
              onChange={(e) => setRegion(e.target.value)}
              disabled={regions === undefined}
            />
          )}
        </label>
      )}

      <label className="field">
        <span>{t('mosque.reg.name')}</span>
        <input
          data-testid="reg-name"
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="field">
        <span>{t('mosque.reg.city')}</span>
        <input
          data-testid="reg-city"
          value={city}
          maxLength={80}
          onChange={(e) => setCity(e.target.value)}
        />
      </label>

      <fieldset className="field">
        <legend>{t('mosque.reg.type')}</legend>
        <div className="seg" role="radiogroup">
          {TYPES.map((x) => (
            <button
              key={x}
              type="button"
              role="radio"
              aria-checked={type === x}
              className={type === x ? 'seg-on' : ''}
              data-testid={`reg-type-${x}`}
              onClick={() => setType(x)}
            >
              {t(`mosque.type.${x}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <span>{t('mosque.reg.map')}</span>
        <MapPicker center={center} value={pin} onChange={setPin} />
        <div className="row-between">
          <small className="muted" data-testid="map-status">
            {pin ? t('mosque.reg.mapPlaced') : t('mosque.reg.mapHint')}
          </small>
          <button type="button" className="btn-ghost" onClick={locate}>
            {t('mosque.reg.locate')}
          </button>
        </div>
      </div>

      <label className="field">
        <span>{t('mosque.reg.fajr')}</span>
        <input
          data-testid="reg-fajr"
          type="time"
          value={fajr}
          onChange={(e) => setFajr(e.target.value)}
        />
        <small className="muted">{t('mosque.reg.fajrHint')}</small>
      </label>

      <label className="field">
        <span>{t('mosque.reg.tz')}</span>
        <select data-testid="reg-tz" value={tz} onChange={(e) => setTz(e.target.value)}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </label>

      <p className="muted soon">{t('mosque.reg.soon')}</p>

      {error && (
        <p className="error" role="alert" data-testid="reg-error">
          {t(error)}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={busy} data-testid="reg-submit">
        {busy ? t('mosque.reg.sending') : t('mosque.reg.submit')}
      </button>
    </form>
  );
}
