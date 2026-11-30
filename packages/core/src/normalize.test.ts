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
    expect(normalizeName('عَبْدُ الرَّحْمٰنِ')).toBe('عبدالرحمن');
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
    expect(normalizeName('  يوسف   علي  ')).toBe('يوسف علي');
    expect(normalizeName('يوسف\t\nعلي')).toBe('يوسف علي');
    expect(normalizeName('يوسف علي')).toBe('يوسف علي');
    expect(normalizeName('   ')).toBe('');
  });

  it('D-8: «عبد X» with or without the space is one name', () => {
    expect(sameName('عبد الله', 'عبدالله')).toBe(true);
    expect(sameName('عبد  الرحمن', 'عبدالرحمن')).toBe(true);
    expect(sameName('عَبْد الله', 'عبدالله')).toBe(true);
    expect(normalizeName('  عبد   الله  ')).toBe('عبدالله');
    expect(normalizeName('محمد عبد الله')).toBe('محمد عبدالله');
    expect(normalizeName('عبد')).toBe('عبد'); // alone: nothing to join
    expect(normalizeName('عبده علي')).toBe('عبده علي'); // «عبده» is another word
    expect(normalizeName('العبد الصالح')).toBe('العبد الصالح'); // not at a word start
  });

  it('D-8: unifies ؤ -> و and ئ -> ي (also when the hamza is decomposed)', () => {
    expect(sameName('مؤمن', 'مومن')).toBe(true);
    expect(sameName('هانئ', 'هاني')).toBe(true); // ئ -> ي (D-8 maps the letter, it does not drop it)
    expect(normalizeName('هانئ')).toBe('هاني'); // ي + combining hamza above
    expect(normalizeName('مؤمن')).toBe('مومن'); // و + combining hamza above
  });

  it('D-8: unifies Persian/Urdu yeh and keheh with the Arabic letters', () => {
    expect(sameName('علی', 'علي')).toBe(true);
    expect(sameName('کریم', 'كريم')).toBe(true);
    expect(normalizeName('کریم')).toBe('كريم');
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
