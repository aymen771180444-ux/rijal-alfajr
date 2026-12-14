import TZ_COUNTRIES from './data/tz-countries.json';

/** IANA zone -> ISO 3166 country (Unicode CLDR, scripts/gen-tz-countries.mjs). */
export function countryFromTimeZone(zone: string | undefined | null): string | null {
  if (!zone) return null;
  return (TZ_COUNTRIES as Record<string, string>)[zone] ?? null;
}

/** Region part of a language tag ("ar-DZ" -> DZ, "zh-Hant-TW" -> TW), null when it has none. */
export function countryFromLocale(tag: string): string | null {
  const region = tag.split(/[-_]/).find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p));
  return region ? region.toUpperCase() : null;
}

/**
 * C-15: the country the wizards preselect (always editable). The device time zone wins (an Algerian
 * phone set to "en-US" still says Africa/Algiers); then the region of a preferred language; then the
 * fallback. No IP lookup and no geolocation (D4).
 */
export function suggestCountry(
  device: { timeZone?: string | null; languages?: readonly string[] | null },
  known: readonly string[],
  fallback = 'DZ',
): string {
  const ok = (c: string | null): c is string => !!c && known.includes(c);
  const fromZone = countryFromTimeZone(device.timeZone);
  if (ok(fromZone)) return fromZone;
  for (const tag of device.languages ?? []) {
    const c = countryFromLocale(tag);
    if (ok(c)) return c;
  }
  return fallback;
}

/** Reads the device (browser) time zone and languages. */
export function deviceCountryHints(): { timeZone: string | null; languages: readonly string[] } {
  let timeZone: string | null = null;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    timeZone = null;
  }
  const languages =
    typeof navigator === 'undefined'
      ? []
      : navigator.languages?.length
        ? navigator.languages
        : [navigator.language];
  return { timeZone, languages };
}
