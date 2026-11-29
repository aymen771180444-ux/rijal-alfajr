import {
  AE,
  AF,
  AL,
  AT,
  AU,
  BA,
  BD,
  BE,
  BH,
  BR,
  CA,
  CH,
  DE,
  DJ,
  DK,
  DZ,
  EG,
  ES,
  FR,
  GB,
  ID,
  IE,
  IN,
  IQ,
  IR,
  IT,
  JO,
  KE,
  KM,
  KW,
  LB,
  LY,
  MA,
  MK,
  ML,
  MR,
  MY,
  NE,
  NG,
  NL,
  NO,
  NZ,
  OM,
  PK,
  PS,
  PT,
  QA,
  RU,
  SA,
  SD,
  SE,
  SG,
  SN,
  SO,
  SY,
  TD,
  TN,
  TR,
  TZ,
  US,
  XK,
  YE,
  ZA,
} from 'country-flag-icons/react/3x2';

type Flag = typeof DZ;

/** SVG flags (Windows has no emoji flags). Only the countries we offer, so the bundle stays small. */
const FLAGS: Record<string, Flag> = {
  AE,
  AF,
  AL,
  AT,
  AU,
  BA,
  BD,
  BE,
  BH,
  BR,
  CA,
  CH,
  DE,
  DJ,
  DK,
  DZ,
  EG,
  ES,
  FR,
  GB,
  ID,
  IE,
  IN,
  IQ,
  IR,
  IT,
  JO,
  KE,
  KM,
  KW,
  LB,
  LY,
  MA,
  MK,
  ML,
  MR,
  MY,
  NE,
  NG,
  NL,
  NO,
  NZ,
  OM,
  PK,
  PS,
  PT,
  QA,
  RU,
  SA,
  SD,
  SE,
  SG,
  SN,
  SO,
  SY,
  TD,
  TN,
  TR,
  TZ,
  US,
  XK,
  YE,
  ZA,
};

/** Countries offered in both apps (ISO 3166-1 alpha-2). */
export const COUNTRIES: readonly string[] = Object.keys(FLAGS);

export function hasFlag(code: string): boolean {
  return code in FLAGS;
}

/** Country flag, 3:2, rounded 3 px with a hairline border. */
export function CountryFlag({ code, small }: { code: string; small?: boolean }) {
  const F = FLAGS[code];
  const cls = `ui-flag${small ? ' ui-flag-sm' : ''}`;
  if (!F) return <span className={`${cls} ui-flag-blank`} aria-hidden="true" />;
  return (
    <span className={cls} aria-hidden="true" data-flag={code}>
      <F style={{ display: 'block', inlineSize: '100%', blockSize: '100%' }} />
    </span>
  );
}

const nameCache = new Map<string, Intl.DisplayNames | null>();

/** Localized country name from the browser (Intl.DisplayNames), the code if unknown. */
export function countryName(code: string, lang: string): string {
  if (!nameCache.has(lang)) {
    try {
      nameCache.set(lang, new Intl.DisplayNames([lang], { type: 'region' }));
    } catch {
      nameCache.set(lang, null);
    }
  }
  try {
    return nameCache.get(lang)?.of(code) ?? code;
  } catch {
    return code;
  }
}
