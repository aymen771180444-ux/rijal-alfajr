#!/usr/bin/env node
// Generates packages/core/src/data/regions/<CC>.json (D38): the first-level subdivisions (province /
// state / wilaya ...) of every country, as `[{ en, ar?, fr? }]`. The English name is what the database
// stores; the apps show the localized name when there is one.
//
// Source: Unicode CLDR (https://cldr.unicode.org), through the npm packages `cldr-core`
// (supplemental/subdivisionContainment.json: which subdivisions belong to which country) and
// `cldr-subdivisions-full` (subdivision display names). Both are root devDependencies only: nothing
// from CLDR is loaded at runtime, only the generated JSON files (lazy-loaded per country).
//
// Unicode License (Unicode-3.0): Copyright © 1991-2026 Unicode, Inc. CLDR data is used and
// redistributed under the Unicode License v3 (https://www.unicode.org/license.txt), which permits
// copying, modification and distribution with this notice.
//
// Curated countries: the 23 countries that had hand-checked lists before C-09 keep their list as it
// is (English spelling already stored in the database, curated Arabic names). CLDR only fills in an
// Arabic or French name that the curated row lacks. Every other country is generated from CLDR.
// CLDR ships subdivision names almost only in English, so most generated rows have `en` only; the
// apps fall back to English.
//
// Usage: node scripts/gen-regions.mjs   (idempotent; run it again after a CLDR update)

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'packages/core/src/data/regions');
const MODULES = join(ROOT, 'node_modules');

/** Lists checked by hand before C-09 (their English names are already in the database). */
// prettier-ignore
const CURATED = new Set([
  'AE', 'BH', 'CA', 'DZ', 'EG', 'FR', 'GB', 'IQ', 'JO', 'KW', 'LB', 'LY',
  'MA', 'OM', 'PS', 'QA', 'SA', 'SD', 'SY', 'TN', 'TR', 'US', 'YE',
]);

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const containment = readJson(join(MODULES, 'cldr-core/supplemental/subdivisionContainment.json'))
  .supplemental.subdivisionContainment;

/** Subdivision names of one CLDR locale: { 'dz01': 'Adrar', ... } ({} when the locale is missing). */
function namesFor(locale) {
  const file = join(MODULES, `cldr-subdivisions-full/subdivisions/${locale}/${locale}.json`);
  if (!existsSync(file)) return {};
  return readJson(file).subdivisions.localeDisplayNames.subdivisions ?? {};
}

const NAMES = { en: namesFor('en'), ar: namesFor('ar'), fr: namesFor('fr') };

/** CLDR names sometimes carry footnote marks ("Île-de-France²"); strip them and tidy spaces. */
function clean(name) {
  if (typeof name !== 'string') return undefined;
  const out = name
    .replace(/[²³¹⁰-₟]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return out || undefined;
}

/** One region row with only the languages we have; `en` first so the files read the same everywhere. */
function row(en, ar, fr) {
  const r = { en };
  if (ar && ar !== en) r.ar = ar;
  if (fr && fr !== en) r.fr = fr;
  return r;
}

const countries = Object.keys(containment)
  .filter((k) => /^[A-Z]{2}$/.test(k))
  .sort();

mkdirSync(OUT, { recursive: true });
let written = 0;
let rows = 0;

for (const cc of countries) {
  const codes = (containment[cc]._contains ?? []).filter((c) => /^[a-z]{2}[a-z0-9]+$/.test(c));
  const fromCldr = codes
    .map((code) => ({
      en: clean(NAMES.en[code]),
      ar: clean(NAMES.ar[code]),
      fr: clean(NAMES.fr[code]),
    }))
    .filter((r) => r.en);
  const file = join(OUT, `${cc}.json`);

  let list;
  if (CURATED.has(cc) && existsSync(file)) {
    const byEn = new Map(fromCldr.map((r) => [r.en, r]));
    list = readJson(file).map((r) => {
      const c = byEn.get(r.en);
      return row(r.en, r.ar ?? c?.ar, r.fr ?? c?.fr);
    });
  } else {
    // Unique English names (a few CLDR entries repeat), sorted the way an English speaker expects.
    const seen = new Set();
    list = fromCldr
      .filter((r) => !seen.has(r.en) && seen.add(r.en))
      .map((r) => row(r.en, r.ar, r.fr))
      .sort((a, b) => a.en.localeCompare(b.en, 'en'));
  }
  if (list.length === 0) continue;
  writeFileSync(file, `${JSON.stringify(list, null, 2)}\n`);
  written++;
  rows += list.length;
}

const stale = readdirSync(OUT).filter((f) => !countries.includes(f.replace(/\.json$/, '')));
console.log(`regions: ${written} countries, ${rows} rows -> ${OUT}`);
if (stale.length) console.log(`not in CLDR (kept): ${stale.join(', ')}`);
