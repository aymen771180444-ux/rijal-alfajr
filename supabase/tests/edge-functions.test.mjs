// HTTP tests for the deployed Edge Functions `time`, `submit-scans`, `staff-mark` (dev project only).
// Node 24+ (imports packages/core TypeScript directly via built-in type stripping).
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the environment (see root .env). Prints no keys,
// tokens or secrets.
//
//   node supabase/tests/edge-functions.test.mjs smoke     # no sign-in needed
//   node supabase/tests/edge-functions.test.mjs setup     # needs Anonymous sign-ins ENABLED in the project
//     -> then run the SQL it prints (SQL editor / MCP execute_sql): makes the staff user an assistant of the
//        demo mosque and switches it to fajr_mode 'auto' (D35) with a longitude + offset chosen so that
//        TODAY's computed Fajr is "now": the window is open only because of the daily Fajr
//   node supabase/tests/edge-functions.test.mjs run
//   node supabase/tests/edge-functions.test.mjs outside   # optional, after `run`: first move the computed
//                                                         # Fajr 3 h away (SQL printed by `run`); checks D31
//   node supabase/tests/edge-functions.test.mjs cleanup   # prints the SQL that deletes the throwaway users
//                                                         # (cascades to their children/attendance) and
//                                                         # restores the demo mosque (fixed 06:05, original
//                                                         # longitude/method/offset)
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { generateCode, stepFor } from '../../packages/core/src/totp.ts';
import { isInWindow, localDateFor } from '../../packages/core/src/window.ts';
import { defaultMethodFor, fajrMinutesOn, fajrTimeOn } from '../../packages/core/src/fajr.ts';

const URL_ = process.env.VITE_SUPABASE_URL;
const ANON = process.env.VITE_SUPABASE_ANON_KEY;
if (!URL_ || !ANON) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (e.g. load the root .env).');
  process.exit(2);
}
const DEMO_MOSQUE = 'a0000000-0000-4000-8000-00000000d001';
const DEMO_FAJR = '06:05';
const DEMO_TZ = 'Africa/Algiers';
const STATE = join(tmpdir(), 'rijal-edge-test-state.json');

let failures = 0;
function check(name, cond, detail = '') {
  if (!cond) failures++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function call(path, { method = 'POST', token = ANON, body } = {}) {
  const res = await fetch(`${URL_}${path}`, {
    method,
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { status: res.status, data };
}

async function signInAnonymously() {
  const r = await call('/auth/v1/signup', { body: {} });
  if (r.status !== 200 || !r.data?.access_token) {
    throw new Error(
      `anonymous sign-in failed (HTTP ${r.status}): ${r.data?.msg ?? r.data?.error_code ?? ''}`,
    );
  }
  return { id: r.data.user.id, token: r.data.access_token };
}

function hexToBytes(v) {
  const hex = v.startsWith('\\x') ? v.slice(2) : v;
  return Uint8Array.from(hex.match(/../g).map((h) => parseInt(h, 16)));
}

async function smoke() {
  const t = await call('/functions/v1/time', { method: 'GET' });
  check('time: 200 with numeric now', t.status === 200 && typeof t.data?.now === 'number');
  check(
    'time: within 5 s of this machine',
    Math.abs(t.data.now - Date.now()) < 5000,
    `${t.data.now - Date.now()} ms`,
  );
  for (const fn of ['submit-scans', 'staff-mark']) {
    const opt = await fetch(`${URL_}/functions/v1/${fn}`, { method: 'OPTIONS' });
    check(`${fn}: CORS preflight 204`, opt.status === 204);
    const noUser = await call(`/functions/v1/${fn}`, { body: {} });
    check(
      `${fn}: anon key without a user session -> 401`,
      noUser.status === 401,
      JSON.stringify(noUser.data),
    );
    const noJwt = await fetch(`${URL_}/functions/v1/${fn}`, { method: 'POST', body: '{}' });
    check(`${fn}: no Authorization header -> 401`, noJwt.status === 401);
  }
}

async function setup() {
  const guardian = await signInAnonymously();
  const staff = await signInAnonymously();
  const child1 = randomUUID();
  const child2 = randomUUID();
  const g = await call('/rest/v1/guardians', { token: guardian.token, body: {} });
  if (g.status !== 201) throw new Error(`guardian insert failed: HTTP ${g.status}`);
  const c = await call('/rest/v1/children', {
    token: guardian.token,
    body: [
      {
        id: child1,
        first_name: 'TestScan',
        father_name: 'Edge',
        age: 9,
        country: 'DZ',
        primary_mosque_id: DEMO_MOSQUE,
      },
      {
        id: child2,
        first_name: 'TestCard',
        father_name: 'Edge',
        age: 7,
        country: 'DZ',
        primary_mosque_id: DEMO_MOSQUE,
      },
    ],
  });
  if (c.status !== 201) throw new Error(`children insert failed: HTTP ${c.status}`);
  // Remember the demo mosque's daily-Fajr fields so cleanup restores them exactly.
  const m = await call(
    `/rest/v1/mosques?select=lat,lng,time_zone,fajr_mode,fajr_method,fajr_offset_min&id=eq.${DEMO_MOSQUE}`,
    { method: 'GET', token: guardian.token },
  );
  if (m.status !== 200 || m.data?.length !== 1)
    throw new Error(`demo mosque read failed: HTTP ${m.status}`);
  const original = m.data[0];
  const auto = autoConfigWithFajrAt(Date.now(), original.lat, original.time_zone);
  writeFileSync(STATE, JSON.stringify({ guardian, staff, child1, child2, original, auto }));
  const today = localDateFor(new Date(), auto);
  console.log(
    `Auto config: lng ${auto.lng}, ${auto.fajrMethod}, offset ${auto.fajrOffsetMin} -> Fajr ${fajrTimeOn(today, auto)} on ${today} (${DEMO_TZ})`,
  );
  console.log('Setup done. Run this SQL as postgres, then `run`:');
  console.log(
    `  insert into public.mosque_staff (mosque_id, user_id, role) values ('${DEMO_MOSQUE}', '${staff.id}', 'assistant');`,
  );
  console.log(
    `  update public.mosques set fajr_mode = 'auto', fajr_method = '${auto.fajrMethod}', lng = ${auto.lng}, fajr_offset_min = ${auto.fajrOffsetMin} where id = '${DEMO_MOSQUE}';`,
  );
}

/**
 * An 'auto' config for the demo mosque (its real latitude and zone) whose computed Fajr TODAY is at
 * `atMs` (within a minute): the longitude moves the solar Fajr, the offset absorbs the remainder.
 */
function autoConfigWithFajrAt(atMs, lat, timeZone, method = defaultMethodFor('DZ')) {
  const wall = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(atMs));
  const target = Number(wall.slice(0, 2)) * 60 + Number(wall.slice(3));
  const date = new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(atMs));
  const base = {
    timeZone,
    fajrTime: DEMO_FAJR,
    fajrMode: 'auto',
    lat,
    fajrMethod: method,
    fajrOffsetMin: 0,
  };
  let best = null;
  for (let lng = -180; lng <= 180; lng += 0.25) {
    const diff = target - fajrMinutesOn(date, { ...base, lng });
    if (best === null || Math.abs(diff) < Math.abs(best.diff)) best = { lng, diff };
  }
  const cfg = { ...base, lng: best.lng, fajrOffsetMin: Math.round(best.diff) };
  if (!isInWindow(new Date(atMs), cfg) || !isInWindow(new Date(atMs + 30 * 60_000), cfg)) {
    throw new Error('could not build an auto config with the window open now');
  }
  return cfg;
}

async function run() {
  const { guardian, staff, child1, child2, auto } = JSON.parse(readFileSync(STATE, 'utf8'));

  // The demo mosque is now 'auto' (SQL from setup): the server must use the same daily Fajr.
  const md = await call(
    `/rest/v1/mosques?select=fajr_mode,fajr_method,lng,fajr_offset_min,fajr_time&id=eq.${DEMO_MOSQUE}`,
    { method: 'GET', token: guardian.token },
  );
  const row = md.data?.[0];
  check(
    'demo mosque is in auto mode with the setup config',
    row?.fajr_mode === 'auto' &&
      row?.lng === auto.lng &&
      row?.fajr_offset_min === auto.fajrOffsetMin,
    JSON.stringify(row),
  );
  const fixedOpen = isInWindow(new Date(), {
    timeZone: DEMO_TZ,
    fajrTime: row?.fajr_time ?? DEMO_FAJR,
  });
  const today = localDateFor(new Date(), auto);
  console.log(
    `info  stored fajr_time ${row?.fajr_time}: fixed-mode window ${fixedOpen ? 'WOULD' : 'would NOT'} be open now; computed Fajr ${fajrTimeOn(today, auto)} on ${today}`,
  );

  // Staff device path: read the mosque secret through RLS (kept in memory only, never printed).
  const s = await call(`/rest/v1/mosque_secrets?select=secret&mosque_id=eq.${DEMO_MOSQUE}`, {
    method: 'GET',
    token: staff.token,
  });
  check('staff reads the demo mosque secret via RLS', s.status === 200 && s.data?.length === 1);
  const g = await call(`/rest/v1/mosque_secrets?select=secret`, {
    method: 'GET',
    token: guardian.token,
  });
  check('guardian reads no secret via RLS', g.status === 200 && g.data?.length === 0);
  const secret = hexToBytes(s.data[0].secret);

  const now = Date.now();
  const step = stepFor(now);
  const code = await generateCode(secret, DEMO_MOSQUE, step);
  const scan = (over = {}) => ({
    id: randomUUID(),
    childId: child1,
    mosqueId: DEMO_MOSQUE,
    scannedAt: new Date(now).toISOString(),
    totpStep: step,
    totpCode: code,
    source: 'child_scan',
    ...over,
  });
  const forgedCode = code === 'AAAAAAAAAAAAA' ? 'BBBBBBBBBBBBB' : 'AAAAAAAAAAAAA';
  const oldMs = now - 3 * 60 * 60 * 1000; // 3 h ago: valid code for that step, but outside the window
  const oldCode = await generateCode(secret, DEMO_MOSQUE, stepFor(oldMs));

  const valid = scan();
  const batch1 = await call('/functions/v1/submit-scans', {
    token: guardian.token,
    body: {
      scans: [
        scan({ totpCode: forgedCode }),
        valid,
        scan({ totpStep: step + 5 }),
        scan({
          scannedAt: new Date(oldMs).toISOString(),
          totpStep: stepFor(oldMs),
          totpCode: oldCode,
        }),
        scan({ scannedAt: new Date(now - 31 * 864e5).toISOString() }),
        { id: 'not-a-uuid' },
        // D39: 8 days old is NOT too old any more (30-day limit); this one fails only on its step.
        scan({ scannedAt: new Date(now - 8 * 864e5).toISOString() }),
      ],
    },
  });
  const r = batch1.data?.results ?? [];
  check('submit-scans: HTTP 200 with per-row results', batch1.status === 200 && r.length === 7);
  check(
    'submit-scans: forged code rejected (bad_code)',
    r[0]?.status === 'rejected' && r[0]?.reason === 'bad_code',
  );
  check(
    "submit-scans: valid code confirmed (window = today's computed Fajr)",
    r[1]?.status === 'confirmed' && !r[1]?.duplicate,
    JSON.stringify(r[1]),
  );
  check(
    'submit-scans: date = core localDateFor with the auto config',
    r[1]?.date === localDateFor(new Date(now), auto),
    `${r[1]?.date}`,
  );
  check(
    'submit-scans: step too far rejected',
    r[2]?.status === 'rejected' && r[2]?.reason === 'step_out_of_range',
  );
  check(
    'submit-scans: outside window rejected',
    r[3]?.status === 'rejected' && r[3]?.reason === 'outside_window',
  );
  check(
    'submit-scans: older than 30 days rejected (too_old, D39)',
    r[4]?.status === 'rejected' && r[4]?.reason === 'too_old',
  );
  check(
    'submit-scans: malformed row rejected',
    r[5]?.status === 'rejected' && r[5]?.reason === 'malformed',
  );
  check(
    'submit-scans: 8 days old is not too_old (D39 30-day limit)',
    r[6]?.status === 'rejected' && r[6]?.reason === 'step_out_of_range',
    JSON.stringify(r[6]),
  );

  const again = await call('/functions/v1/submit-scans', {
    token: guardian.token,
    body: { scans: [valid, scan()] },
  });
  const a = again.data?.results ?? [];
  check(
    'submit-scans: same row resent -> confirmed, duplicate',
    a[0]?.status === 'confirmed' && a[0]?.duplicate === true && a[0]?.attendanceId === valid.id,
  );
  check(
    'submit-scans: second scan same day -> confirmed no-op',
    a[1]?.status === 'confirmed' && a[1]?.duplicate === true && a[1]?.attendanceId === valid.id,
  );

  const notMine = await call('/functions/v1/submit-scans', {
    token: staff.token,
    body: { scans: [scan({ childId: child2 })] },
  });
  check(
    "submit-scans: someone else's child rejected",
    notMine.data?.results?.[0]?.reason === 'not_your_child',
  );

  const rows = await call(
    `/rest/v1/attendance?select=id,date,status,source&child_id=eq.${child1}`,
    { method: 'GET', token: guardian.token },
  );
  check(
    'exactly one attendance row for the scanned child',
    rows.data?.length === 1 && rows.data[0].status === 'confirmed',
  );

  // staff-mark
  const denied = await call('/functions/v1/staff-mark', {
    token: guardian.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2 },
  });
  check(
    'staff-mark: non-staff refused (403 not_staff)',
    denied.status === 403 && denied.data?.reason === 'not_staff',
  );
  const yesterday = new Date(now - 864e5).toISOString().slice(0, 10);
  const past = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2, date: yesterday },
  });
  check(
    'staff-mark: past day refused (422 not_same_day)',
    past.status === 422 && past.data?.reason === 'not_same_day',
  );
  const card = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: `RAFC1|${child2}` },
  });
  check(
    'staff-mark: card scan by staff confirmed',
    card.status === 200 && card.data?.status === 'confirmed' && card.data?.duplicate === false,
    JSON.stringify(card.data),
  );
  const manual = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2 },
  });
  check(
    'staff-mark: repeat same day is a no-op',
    manual.status === 200 && manual.data?.duplicate === true,
  );
  const rec = await call(`/rest/v1/attendance?select=recorded_by,source&child_id=eq.${child2}`, {
    method: 'GET',
    token: staff.token,
  });
  check(
    'staff-mark: recorded_by = staff, child now visible to staff',
    rec.data?.length === 1 && rec.data[0].recorded_by === staff.id,
  );
  const badCard = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: 'RAF1|x|1|AAAAAAAAAAAAA' },
  });
  check('staff-mark: non-card QR refused (400)', badCard.status === 400);

  // Move the computed Fajr ~3 h later (45 degrees west; east if that leaves the valid range).
  const shifted = { ...auto, lng: auto.lng - 45 >= -180 ? auto.lng - 45 : auto.lng + 45 };
  const closed = [0, 10, 20, 30].every(
    (min) => !isInWindow(new Date(Date.now() + min * 60_000), shifted),
  );
  console.log(
    `Optional D31 check (${closed ? 'window closed for the next 30 min' : 'WARNING: window still open'}): run this SQL, then \`outside\`:`,
  );
  console.log(`  update public.mosques set lng = ${shifted.lng} where id = '${DEMO_MOSQUE}';`);
}

// D31: with the window closed, staff card scans and manual adds are refused and nothing is written.
async function outside() {
  const { staff, child1 } = JSON.parse(readFileSync(STATE, 'utf8'));
  const card = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: `RAFC1|${child1}` },
  });
  check(
    'staff-mark: card scan outside window refused (422 outside_window)',
    card.status === 422 && card.data?.reason === 'outside_window',
    JSON.stringify(card.data),
  );
  const manual = await call('/functions/v1/staff-mark', {
    token: staff.token,
    body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child1 },
  });
  check(
    'staff-mark: manual add outside window refused (422 outside_window)',
    manual.status === 422 && manual.data?.reason === 'outside_window',
    JSON.stringify(manual.data),
  );
}

function cleanup() {
  if (!existsSync(STATE)) {
    console.log('No state file; nothing to clean.');
    return;
  }
  const { guardian, staff, original } = JSON.parse(readFileSync(STATE, 'utf8'));
  const o = original ?? { lng: 3.0588, fajr_method: 'MWL', fajr_offset_min: 0 };
  console.log('Run this SQL as postgres to remove all test data and restore the demo mosque:');
  console.log(`  delete from auth.users where id in ('${guardian.id}', '${staff.id}');`);
  console.log(
    `  update public.mosques set fajr_mode = 'fixed', fajr_time = '${DEMO_FAJR}', lng = ${o.lng}, fajr_method = '${o.fajr_method}', fajr_offset_min = ${o.fajr_offset_min} where id = '${DEMO_MOSQUE}';`,
  );
  rmSync(STATE);
}

const phase = process.argv[2] ?? 'smoke';
const phases = { smoke, setup, run, outside, cleanup };
if (!phases[phase]) {
  console.error(`unknown phase ${phase}`);
  process.exit(2);
}
await phases[phase]();
if (phase === 'smoke' || phase === 'run' || phase === 'outside') {
  console.log(failures === 0 ? 'ALL PASSED' : `${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}
