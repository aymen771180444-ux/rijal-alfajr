// HTTP tests for the deployed Edge Functions `time`, `submit-scans`, `staff-mark` (dev project only).
// Node 24+ (imports packages/core TypeScript directly via built-in type stripping).
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the environment (see root .env). Prints no keys,
// tokens or secrets.
//
//   node supabase/tests/edge-functions.test.mjs smoke     # no sign-in needed
//   node supabase/tests/edge-functions.test.mjs setup     # needs Anonymous sign-ins ENABLED in the project
//     -> then run the SQL it prints (SQL editor / MCP execute_sql): makes the staff user an assistant of the
//        demo mosque and moves the demo Fajr time to "now" so the window is open
//   node supabase/tests/edge-functions.test.mjs run
//   node supabase/tests/edge-functions.test.mjs outside   # optional, after `run`: first move the demo Fajr
//                                                         # time 3 h away (SQL printed by `run`); checks D31
//   node supabase/tests/edge-functions.test.mjs cleanup   # prints the SQL that deletes the throwaway users
//                                                         # (cascades to their children/attendance) and
//                                                         # restores the demo Fajr time
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { generateCode, stepFor } from '../../packages/core/src/totp.ts';

const URL_ = process.env.VITE_SUPABASE_URL;
const ANON = process.env.VITE_SUPABASE_ANON_KEY;
if (!URL_ || !ANON) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (e.g. load the root .env).');
  process.exit(2);
}
const DEMO_MOSQUE = 'a0000000-0000-4000-8000-00000000d001';
const DEMO_FAJR = '06:05';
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
    throw new Error(`anonymous sign-in failed (HTTP ${r.status}): ${r.data?.msg ?? r.data?.error_code ?? ''}`);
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
  check('time: within 5 s of this machine', Math.abs(t.data.now - Date.now()) < 5000, `${t.data.now - Date.now()} ms`);
  for (const fn of ['submit-scans', 'staff-mark']) {
    const opt = await fetch(`${URL_}/functions/v1/${fn}`, { method: 'OPTIONS' });
    check(`${fn}: CORS preflight 204`, opt.status === 204);
    const noUser = await call(`/functions/v1/${fn}`, { body: {} });
    check(`${fn}: anon key without a user session -> 401`, noUser.status === 401, JSON.stringify(noUser.data));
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
      { id: child1, first_name: 'TestScan', father_name: 'Edge', age: 9, country: 'DZ', primary_mosque_id: DEMO_MOSQUE },
      { id: child2, first_name: 'TestCard', father_name: 'Edge', age: 7, country: 'DZ', primary_mosque_id: DEMO_MOSQUE },
    ],
  });
  if (c.status !== 201) throw new Error(`children insert failed: HTTP ${c.status}`);
  writeFileSync(STATE, JSON.stringify({ guardian, staff, child1, child2 }));
  const algiersNow = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Algiers', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date());
  console.log('Setup done. Run this SQL as postgres, then `run`:');
  console.log(`  insert into public.mosque_staff (mosque_id, user_id, role) values ('${DEMO_MOSQUE}', '${staff.id}', 'assistant');`);
  console.log(`  update public.mosques set fajr_time = '${algiersNow}' where id = '${DEMO_MOSQUE}';`);
}

async function run() {
  const { guardian, staff, child1, child2 } = JSON.parse(readFileSync(STATE, 'utf8'));

  // Staff device path: read the mosque secret through RLS (kept in memory only, never printed).
  const s = await call(`/rest/v1/mosque_secrets?select=secret&mosque_id=eq.${DEMO_MOSQUE}`, {
    method: 'GET', token: staff.token,
  });
  check('staff reads the demo mosque secret via RLS', s.status === 200 && s.data?.length === 1);
  const g = await call(`/rest/v1/mosque_secrets?select=secret`, { method: 'GET', token: guardian.token });
  check('guardian reads no secret via RLS', g.status === 200 && g.data?.length === 0);
  const secret = hexToBytes(s.data[0].secret);

  const now = Date.now();
  const step = stepFor(now);
  const code = await generateCode(secret, DEMO_MOSQUE, step);
  const scan = (over = {}) => ({
    id: randomUUID(), childId: child1, mosqueId: DEMO_MOSQUE, scannedAt: new Date(now).toISOString(),
    totpStep: step, totpCode: code, source: 'child_scan', ...over,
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
        scan({ scannedAt: new Date(oldMs).toISOString(), totpStep: stepFor(oldMs), totpCode: oldCode }),
        scan({ scannedAt: new Date(now - 8 * 864e5).toISOString() }),
        { id: 'not-a-uuid' },
      ],
    },
  });
  const r = batch1.data?.results ?? [];
  check('submit-scans: HTTP 200 with per-row results', batch1.status === 200 && r.length === 6);
  check('submit-scans: forged code rejected (bad_code)', r[0]?.status === 'rejected' && r[0]?.reason === 'bad_code');
  check('submit-scans: valid code confirmed', r[1]?.status === 'confirmed' && !r[1]?.duplicate, JSON.stringify(r[1]));
  check('submit-scans: step too far rejected', r[2]?.status === 'rejected' && r[2]?.reason === 'step_out_of_range');
  check('submit-scans: outside window rejected', r[3]?.status === 'rejected' && r[3]?.reason === 'outside_window');
  check('submit-scans: older than 7 days rejected', r[4]?.status === 'rejected' && r[4]?.reason === 'too_old');
  check('submit-scans: malformed row rejected', r[5]?.status === 'rejected' && r[5]?.reason === 'malformed');

  const again = await call('/functions/v1/submit-scans', { token: guardian.token, body: { scans: [valid, scan()] } });
  const a = again.data?.results ?? [];
  check('submit-scans: same row resent -> confirmed, duplicate', a[0]?.status === 'confirmed' && a[0]?.duplicate === true && a[0]?.attendanceId === valid.id);
  check('submit-scans: second scan same day -> confirmed no-op', a[1]?.status === 'confirmed' && a[1]?.duplicate === true && a[1]?.attendanceId === valid.id);

  const notMine = await call('/functions/v1/submit-scans', { token: staff.token, body: { scans: [scan({ childId: child2 })] } });
  check('submit-scans: someone else\'s child rejected', notMine.data?.results?.[0]?.reason === 'not_your_child');

  const rows = await call(`/rest/v1/attendance?select=id,date,status,source&child_id=eq.${child1}`, { method: 'GET', token: guardian.token });
  check('exactly one attendance row for the scanned child', rows.data?.length === 1 && rows.data[0].status === 'confirmed');

  // staff-mark
  const denied = await call('/functions/v1/staff-mark', { token: guardian.token, body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2 } });
  check('staff-mark: non-staff refused (403 not_staff)', denied.status === 403 && denied.data?.reason === 'not_staff');
  const yesterday = new Date(now - 864e5).toISOString().slice(0, 10);
  const past = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2, date: yesterday } });
  check('staff-mark: past day refused (422 not_same_day)', past.status === 422 && past.data?.reason === 'not_same_day');
  const card = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: `RAFC1|${child2}` } });
  check('staff-mark: card scan by staff confirmed', card.status === 200 && card.data?.status === 'confirmed' && card.data?.duplicate === false, JSON.stringify(card.data));
  const manual = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child2 } });
  check('staff-mark: repeat same day is a no-op', manual.status === 200 && manual.data?.duplicate === true);
  const rec = await call(`/rest/v1/attendance?select=recorded_by,source&child_id=eq.${child2}`, { method: 'GET', token: staff.token });
  check('staff-mark: recorded_by = staff, child now visible to staff', rec.data?.length === 1 && rec.data[0].recorded_by === staff.id);
  const badCard = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: 'RAF1|x|1|AAAAAAAAAAAAA' } });
  check('staff-mark: non-card QR refused (400)', badCard.status === 400);

  const later = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Algiers', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(Date.now() + 3 * 60 * 60 * 1000));
  console.log('Optional D31 check: run this SQL, then `outside`:');
  console.log(`  update public.mosques set fajr_time = '${later}' where id = '${DEMO_MOSQUE}';`);
}

// D31: with the window closed, staff card scans and manual adds are refused and nothing is written.
async function outside() {
  const { staff, child1 } = JSON.parse(readFileSync(STATE, 'utf8'));
  const card = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'card_scan', qr: `RAFC1|${child1}` } });
  check('staff-mark: card scan outside window refused (422 outside_window)', card.status === 422 && card.data?.reason === 'outside_window', JSON.stringify(card.data));
  const manual = await call('/functions/v1/staff-mark', { token: staff.token, body: { mosqueId: DEMO_MOSQUE, source: 'manual', childId: child1 } });
  check('staff-mark: manual add outside window refused (422 outside_window)', manual.status === 422 && manual.data?.reason === 'outside_window', JSON.stringify(manual.data));
}

function cleanup() {
  if (!existsSync(STATE)) {
    console.log('No state file; nothing to clean.');
    return;
  }
  const { guardian, staff } = JSON.parse(readFileSync(STATE, 'utf8'));
  console.log('Run this SQL as postgres to remove all test data:');
  console.log(`  delete from auth.users where id in ('${guardian.id}', '${staff.id}');`);
  console.log(`  update public.mosques set fajr_time = '${DEMO_FAJR}' where id = '${DEMO_MOSQUE}';`);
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
