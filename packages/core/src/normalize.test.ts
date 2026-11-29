import { describe, expect, it } from 'vitest';
import { normalizeName, sameName } from './normalize';

describe('normalizeName', () => {
  it('treats the required Arabic name pairs as equal', () => {
    expect(sameName('محمد', 'محمّد')).toBe(true); // shadda
    expect(sameName('أحمد', 'احمد')).toBe(true); // hamza on alef
    expect(sameName('مصطفى', 'مصطفي')).toBe(true); // alef maksura
  });

  it('removes tashkeel (all harakat, tanween, sukun, dagger alef)', () => {
    expect(normalizeName('مُحَمَّدٌ')).toBe('محمد');
    expect(normalizeName('عَبْدُ الرَّحْمٰنِ')).toBe('عبد الرحمن');
    expect(normalizeName('سَعِيدًا')).toBe('سعيدا');
  });

  it('removes tatweel', () => {
    expect(normalizeName('محـــمد')).toBe('محمد');
  });

  it('unifies أ إ آ to ا', () => {
    expect(normalizeName('إسلام')).toBe('اسلام');
    expect(normalizeName('آدم')).toBe('ادم');
    expect(sameName('إبراهيم', 'ابراهيم')).toBe(true);
    expect(sameName('أسامة', 'اسامه')).toBe(true);
  });

  it('handles decomposed hamza/madda (alef + combining mark)', () => {
    expect(normalizeName('أحمد')).toBe('احمد'); // ا + hamza above
    expect(normalizeName('آدم')).toBe('ادم'); // ا + maddah
    expect(normalizeName('إسماعيل')).toBe('اسماعيل'); // ا + hamza below
  });

  it('unifies ى to ي and ة to ه', () => {
    expect(normalizeName('يحيى')).toBe('يحيي');
    expect(normalizeName('موسى')).toBe('موسي');
    expect(sameName('حمزة', 'حمزه')).toBe(true);
    expect(sameName('طلحة', 'طلحه')).toBe(true);
  });

  it('trims and collapses whitespace (including tabs, newlines, NBSP)', () => {
    expect(normalizeName('  عبد   الله  ')).toBe('عبد الله');
    expect(normalizeName('عبد\t\nالله')).toBe('عبد الله');
    expect(normalizeName('عبد الله')).toBe('عبد الله');
    expect(normalizeName('   ')).toBe('');
  });

  it('keeps different names different', () => {
    expect(sameName('محمد', 'أحمد')).toBe(false);
    expect(sameName('عمر', 'عمار')).toBe(false);
    expect(sameName('علي', 'عليا')).toBe(false);
  });

  it('leaves Latin names unchanged apart from spaces (no case folding in the contract)', () => {
    expect(normalizeName('  Youssef   Ali ')).toBe('Youssef Ali');
    expect(normalizeName('Yanis')).toBe('Yanis');
  });

  it('does not change the original string (comparison only)', () => {
    const display = 'مُحَمَّد';
    normalizeName(display);
    expect(display).toBe('مُحَمَّد');
  });

  it('returns an empty string for non-string input', () => {
    expect(normalizeName(undefined as unknown as string)).toBe('');
    expect(normalizeName(null as unknown as string)).toBe('');
  });
});
