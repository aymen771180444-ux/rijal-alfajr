#!/usr/bin/env node
// Generates packages/core/src/data/tz-countries.json (C-15): IANA time zone -> ISO country code, used to
// suggest the country in the wizards from the device time zone (no IP lookup, no geolocation).
//
// Source: Unicode CLDR `cldr-core/supplemental/windowsZones.json` (every territory lists its IANA zones).
// Unicode License (Unicode-3.0): Copyright © 1991-2026 Unicode, Inc. Used under https://www.unicode.org/license.txt.
//
// Usage: node scripts/gen-tz-countries.mjs   (idempotent)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = JSON.parse(
  readFileSync(join(ROOT, 'node_modules/cldr-core/supplemental/windowsZones.json'), 'utf8'),
);
const map = {};
for (const { mapZone } of src.supplemental.windowsZones.mapTimezones) {
  const territory = mapZone._territory;
  if (!/^[A-Z]{2}$/.test(territory) || territory === 'ZZ') continue;
  for (const zone of mapZone._type.split(' ')) if (zone) map[zone] ??= territory;
}
const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(
  join(ROOT, 'packages/core/src/data/tz-countries.json'),
  JSON.stringify(sorted, null, 0).replace(/,"/g, ',\n"') + '\n',
);
console.log(`tz-countries.json: ${Object.keys(sorted).length} zones`);
