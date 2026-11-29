import { useEffect, useState } from 'react';

/** Countries and localized names are shared with the family app (same picker, same flags). */
export { COUNTRIES, countryName } from '@rijal/ui';

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ');

/** "Name – City" as shown to the imam (kept here so the waiting screens don't load the wizard). */
export function mosqueTitle(name: string, city: string): string {
  return [tidy(name), tidy(city)].filter(Boolean).join(' – ');
}

/** Rough map centers [lat, lng, zoom]; countries without an entry get a world view. */
const CENTERS: Record<string, [number, number, number]> = {
  DZ: [28.0, 2.6, 5],
  MA: [31.8, -7.1, 6],
  TN: [34.0, 9.5, 6],
  EG: [26.8, 30.8, 6],
  SA: [24.0, 45.0, 5],
  YE: [15.5, 47.5, 6],
  JO: [31.2, 36.5, 7],
  PS: [31.9, 35.2, 8],
  IQ: [33.2, 43.7, 6],
  SY: [35.0, 38.5, 7],
  LB: [33.9, 35.9, 8],
  LY: [27.0, 17.0, 5],
  SD: [15.5, 30.0, 5],
  AE: [24.3, 54.4, 7],
  KW: [29.3, 47.6, 8],
  QA: [25.3, 51.2, 9],
  BH: [26.1, 50.55, 10],
  OM: [21.0, 57.0, 6],
  TR: [39.0, 35.0, 6],
  FR: [46.6, 2.4, 6],
  GB: [54.0, -2.5, 5],
  US: [39.0, -98.0, 4],
  CA: [56.0, -96.0, 3],
};
export function mapCenterFor(country: string): [number, number, number] {
  return CENTERS[country] ?? [25, 20, 3];
}

export interface Region {
  en: string;
  ar?: string;
  fr?: string;
}

/** The region name in the UI language; the English name (stored in the database) otherwise. */
export function regionLabel(r: Region, lang: string): string {
  return (lang === 'ar' ? r.ar : lang === 'fr' ? r.fr : undefined) ?? r.en;
}

const regionFiles = import.meta.glob<Region[]>(
  '../../../../packages/core/src/data/regions/*.json',
  {
    import: 'default',
  },
);

/** Region list for a country: a list, null when the country has no list (free text), undefined while loading. */
export function useRegions(country: string): Region[] | null | undefined {
  const [state, setState] = useState<{ country: string; list: Region[] | null } | null>(null);
  useEffect(() => {
    if (!country) return;
    const key = Object.keys(regionFiles).find((k) => k.endsWith(`/${country}.json`));
    let live = true;
    if (!key) {
      setState({ country, list: null });
    } else {
      void regionFiles[key]!().then((list) => {
        if (live) setState({ country, list });
      });
    }
    return () => {
      live = false;
    };
  }, [country]);
  if (!country) return null;
  return state && state.country === country ? state.list : undefined;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function timeZoneList(current: string): string[] {
  let list: string[] = [];
  try {
    list =
      (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.(
        'timeZone',
      ) ?? [];
  } catch {
    list = [];
  }
  return list.includes(current) ? list : [current, ...list];
}
