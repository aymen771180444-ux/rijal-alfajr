import { useSyncExternalStore } from 'react';
import { getI18n } from 'react-i18next';

// The i18next instance is created in @rijal/core and handed to react-i18next (initReactI18next);
// the app must not import `i18next` itself (npm may install a second copy with another instance).
function subscribe(onChange: () => void): () => void {
  const i18n = getI18n();
  i18n.on('languageChanged', onChange);
  return () => i18n.off('languageChanged', onChange);
}

/**
 * Same shape as react-i18next's useTranslation, but subscribed through useSyncExternalStore,
 * which re-reads the language right after subscribing. react-i18next subscribes in a passive
 * effect, so a language switch right after first paint could be missed (seen as a flaky e2e).
 */
export function useTranslation() {
  const language = useSyncExternalStore(subscribe, () => getI18n().language);
  return { t: getI18n().getFixedT(language), i18n: { language } };
}
