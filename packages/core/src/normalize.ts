// Name normalization for COMPARISON ONLY, never for display (docs/CONTRACTS.md).
// Removes tashkeel and tatweel; unifies أ/إ/آ -> ا, ى -> ي, ة -> ه; trims and collapses spaces.
// C-10 (D-8): also ؤ -> و, ئ -> ي, Persian ی -> ي, Persian ک -> ك, and «عبد X» -> «عبدX»
// (the compound name is written with or without the space: عبد الله = عبدالله).
//
// Self-contained: NO imports.

// Tashkeel / Arabic combining marks:
//   U+0610-U+061A  honorific and Quranic signs above/below letters
//   U+064B-U+065F  fathatan ... (includes shadda U+0651, sukun U+0652, maddah U+0653, hamza above/below U+0654/U+0655)
//   U+0670         superscript alef (dagger alef)
//   U+06D6-U+06DC, U+06DF-U+06E4, U+06E7-U+06E8, U+06EA-U+06ED  Quranic annotation marks
const TASHKEEL_RE = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۤۧۨ-ۭ]/g;
const TATWEEL_RE = /ـ/g;
const ALEF_VARIANTS_RE = /[آأإ]/g; // آ أ إ
const ALEF_MAKSURA_RE = /ى/g; // ى
const TEH_MARBUTA_RE = /ة/g; // ة
const WAW_HAMZA_RE = /ؤ/g; // ؤ U+0624
const YEH_HAMZA_RE = /ئ/g; // ئ U+0626
const FARSI_YEH_RE = /ی/g; // ی U+06CC (Persian/Urdu yeh)
const KEHEH_RE = /ک/g; // ک U+06A9 (Persian/Urdu kaf)
const SPACES_RE = /\s+/g;
// «عبد» as a whole word followed by a space: the space is dropped (applied after spaces are collapsed).
const ABD_SPACE_RE = /(^| )عبد (?=\S)/g;

export function normalizeName(name: string): string {
  if (typeof name !== 'string') return '';
  return name
    .normalize('NFC') // compose decomposed hamza/madda forms so they map like their composed letters
    .replace(TASHKEEL_RE, '')
    .replace(TATWEEL_RE, '')
    .replace(ALEF_VARIANTS_RE, 'ا')
    .replace(ALEF_MAKSURA_RE, 'ي')
    .replace(TEH_MARBUTA_RE, 'ه')
    .replace(WAW_HAMZA_RE, 'و')
    .replace(YEH_HAMZA_RE, 'ي')
    .replace(FARSI_YEH_RE, 'ي')
    .replace(KEHEH_RE, 'ك')
    .replace(SPACES_RE, ' ')
    .trim()
    .replace(ABD_SPACE_RE, '$1عبد');
}

/** True if two names are the same after normalization. */
export function sameName(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b);
}
