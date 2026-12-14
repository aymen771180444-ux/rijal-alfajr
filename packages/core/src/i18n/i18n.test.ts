import { describe, expect, it } from 'vitest';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';
import { detectLanguage, directionOf, isLanguage } from './index';

describe('i18n', () => {
  it('Arabic is RTL, others LTR', () => {
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
    expect(directionOf('fr')).toBe('ltr');
  });
  it('all languages have the same keys', () => {
    const keys = Object.keys(ar).sort();
    expect(Object.keys(en).sort()).toEqual(keys);
    expect(Object.keys(fr).sort()).toEqual(keys);
  });
  it('validates language codes', () => {
    expect(isLanguage('ar')).toBe(true);
    expect(isLanguage('de')).toBe(false);
  });
});

describe('detectLanguage (C-15: first launch follows the device)', () => {
  it('takes the first supported language of the device', () => {
    expect(detectLanguage(['fr-DZ', 'ar'])).toBe('fr');
    expect(detectLanguage(['en-US'])).toBe('en');
    expect(detectLanguage(['ar-SA', 'en'])).toBe('ar');
    expect(detectLanguage(['de-DE', 'en-GB'])).toBe('en');
    expect(detectLanguage(['FR_fr'])).toBe('fr');
  });
  it('falls back to Arabic', () => {
    expect(detectLanguage(['de-DE', 'tr'])).toBe('ar');
    expect(detectLanguage([])).toBe('ar');
    expect(detectLanguage(undefined)).toBe('ar');
  });
});
