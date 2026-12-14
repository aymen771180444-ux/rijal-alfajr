import { describe, expect, it } from 'vitest';
import { countryFromLocale, countryFromTimeZone, suggestCountry } from './country';

const KNOWN = ['DZ', 'MA', 'SA', 'FR', 'US', 'YE', 'GB'];

describe('country suggestion (C-15)', () => {
  it('maps time zones to countries', () => {
    expect(countryFromTimeZone('Africa/Algiers')).toBe('DZ');
    expect(countryFromTimeZone('Asia/Riyadh')).toBe('SA');
    expect(countryFromTimeZone('Europe/Paris')).toBe('FR');
    expect(countryFromTimeZone('America/Chicago')).toBe('US');
    expect(countryFromTimeZone('UTC')).toBeNull();
    expect(countryFromTimeZone('')).toBeNull();
  });
  it('reads the region of a language tag', () => {
    expect(countryFromLocale('ar-DZ')).toBe('DZ');
    expect(countryFromLocale('zh-Hant-TW')).toBe('TW');
    expect(countryFromLocale('fr')).toBeNull();
  });
  it('time zone wins over the language region', () => {
    expect(suggestCountry({ timeZone: 'Africa/Algiers', languages: ['en-US'] }, KNOWN)).toBe('DZ');
  });
  it('falls back to the language region, then to the fallback', () => {
    expect(suggestCountry({ timeZone: 'UTC', languages: ['en-US'] }, KNOWN)).toBe('US');
    expect(suggestCountry({ timeZone: 'UTC', languages: ['ar', 'fr-MA'] }, KNOWN)).toBe('MA');
    expect(suggestCountry({ timeZone: null, languages: ['ar'] }, KNOWN)).toBe('DZ');
    expect(suggestCountry({ timeZone: 'Asia/Tokyo', languages: [] }, KNOWN, 'SA')).toBe('SA');
  });
});
