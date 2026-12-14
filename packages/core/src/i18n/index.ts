import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';

export const LANGUAGES = ['ar', 'en', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'ar';
const STORAGE_KEY = 'rijal.lang';

export const resources = {
  ar: { translation: ar },
  en: { translation: en },
  fr: { translation: fr },
};

export function directionOf(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/**
 * C-15: first launch follows the device. The first of the phone's preferred languages that we support
 * wins ("fr-DZ" -> fr, "en-US" -> en); anything else falls back to Arabic.
 */
export function detectLanguage(preferred: readonly string[] | undefined | null): Language {
  for (const tag of preferred ?? []) {
    const base = typeof tag === 'string' ? tag.toLowerCase().split(/[-_]/)[0] : '';
    if (isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

function deviceLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

/** The saved choice; on first launch (nothing saved) the device language (C-15). */
export function loadSavedLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    // storage unavailable (private mode etc.): fall back to the device language
  }
  return detectLanguage(deviceLanguages());
}

function applyToDocument(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = directionOf(lang);
}

export function setLanguage(lang: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore: the choice just won't persist
  }
  void i18next.changeLanguage(lang);
}

/** Per-app strings, merged over the shared ones (app keys use a prefix: `family.*` or `mosque.*`). */
export type AppResources = Record<Language, Record<string, string>>;

export function initI18n(appResources?: AppResources) {
  const lang = loadSavedLanguage();
  const merged = appResources
    ? Object.fromEntries(
        LANGUAGES.map((l) => [
          l,
          { translation: { ...resources[l].translation, ...appResources[l] } },
        ]),
      )
    : resources;
  i18next.on('languageChanged', (l) => {
    if (isLanguage(l)) applyToDocument(l);
  });
  void i18next.use(initReactI18next).init({
    resources: merged,
    lng: lang,
    fallbackLng: 'ar',
    interpolation: { escapeValue: false },
    keySeparator: false,
  });
  applyToDocument(lang);
  return i18next;
}
