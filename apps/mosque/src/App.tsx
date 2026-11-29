import { useTranslation } from 'react-i18next';
import { LANGUAGES, setLanguage, type Language } from '@rijal/core';

const LABELS: Record<Language, string> = { ar: 'العربية', en: 'English', fr: 'Français' };

export function App() {
  const { t, i18n } = useTranslation();
  return (
    <main className="home">
      <h1 data-testid="app-name">{t('appName.mosque')}</h1>
      <label className="lang">
        <span>{t('language')}</span>
        <select
          data-testid="lang-switch"
          value={i18n.language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {LABELS[l]}
            </option>
          ))}
        </select>
      </label>
    </main>
  );
}
