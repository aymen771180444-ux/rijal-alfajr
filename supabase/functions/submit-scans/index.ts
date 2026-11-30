// Edge Function `submit-scans` (CONTRACTS: Sync). The family app POSTs its pending child scans in a batch;
// every row gets its own result: confirmed | rejected (with reason). Never fails the whole batch for one bad row.
//
// Auth: user JWT (anonymous sign-in allowed). A guardian may only submit scans for his own children.
//
// Request  POST { "scans": [ { "id": uuid, "childId": uuid, "mosqueId": uuid, "scannedAt": ISO-UTC,
//                              "totpStep": number, "totpCode": string, "source"?: "child_scan" } ] }   (1..100 rows)
// Response 200  { "serverNow": ms, "results": [ { "id", "status": "confirmed"|"rejected", "reason"?,
//                                                "date"?, "attendanceId"?, "duplicate"? } ] }  (same order)
//          400 { "error": "bad_request" }   401 { "error": "unauthorized" }
//
// Per-row rules: valid shape; child belongs to caller; scannedAt not older than 30 days (D39) and not in the future;
// mosque approved; code verified by packages/core verifyCode against stepFor(scannedAt) (±1 step);
// scannedAt inside the mosque's Fajr window; date = localDateFor(scannedAt). One row per (child, date):
// a repeat returns the existing row's status with duplicate = true (idempotent, not an error).
import { stepFor, verifyCode } from '../../../packages/core/src/totp.ts';
import { isInWindow, localDateFor } from '../../../packages/core/src/window.ts';
import {
  byteaToBytes,
  getCallerId,
  insertAttendance,
  isUuid,
  json,
  MOSQUE_COLS,
  type MosqueRow,
  preflight,
  serviceClient,
  windowConfigOf,
} from '../_shared/http.ts';

const MAX_BATCH = 100;
// D39: a pending scan is accepted up to 30 days after scannedAt. The phone still blocks NEW scans after
// 7 days without a clean sync (D6), so a day scanned offline is never lost because the phone reconnected late.
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_FUTURE_MS = 60_000; // small allowance for clock offset rounding

type Reason =
  | 'malformed'
  | 'not_your_child'
  | 'unknown_mosque'
  | 'mosque_not_approved'
  | 'too_old'
  | 'in_future'
  | 'step_out_of_range'
  | 'bad_code'
  | 'outside_window'
  | 'id_conflict'
  | 'server_error';

interface ScanResult {
  id: string | null;
  status: 'confirmed' | 'rejected';
  reason?: Reason;
  date?: string;
  attendanceId?: string;
  duplicate?: boolean;
}

interface ScanIn {
  id: string;
  childId: string;
  mosqueId: string;
  scannedAtMs: number;
  totpStep: number;
  totpCode: string;
}

function parseScan(raw: unknown): ScanIn | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (!isUuid(r.id) || !isUuid(r.childId) || !isUuid(r.mosqueId)) return null;
  if (r.source !== undefined && r.source !== 'child_scan') return null;
  if (typeof r.scannedAt !== 'string') return null;
  const scannedAtMs = Date.parse(r.scannedAt);
  if (!Number.isFinite(scannedAtMs)) return null;
  if (typeof r.totpStep !== 'number' || typeof r.totpCode !== 'string') return null;
  return {
    id: r.id.toLowerCase(),
    childId: r.childId.toLowerCase(),
    mosqueId: r.mosqueId.toLowerCase(),
    scannedAtMs,
    totpStep: r.totpStep,
    totpCode: r.totpCode,
  };
}

const reject = (id: string | null, reason: Reason): ScanResult => ({
  id,
  status: 'rejected',
  reason,
});

Deno.serve(async (req: Request): Promise<Response> => {
  const early = preflight(req);
  if (early) return early;

  const admin = serviceClient();
  const callerId = await getCallerId(req, admin);
  if (!callerId) return json({ error: 'unauthorized' }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  const rawScans = (body as { scans?: unknown })?.scans;
  if (!Array.isArray(rawScans) || rawScans.length === 0 || rawScans.length > MAX_BATCH) {
    return json({ error: 'bad_request' }, 400);
  }

  const parsed = rawScans.map(parseScan);
  const valid = parsed.filter((s): s is ScanIn => s !== null);
  const childIds = [...new Set(valid.map((s) => s.childId))];
  const mosqueIds = [...new Set(valid.map((s) => s.mosqueId))];

  // Batch lookups (service role; ownership is checked here, not by RLS).
  const [childrenRes, mosquesRes, secretsRes] = await Promise.all([
    childIds.length
      ? admin.from('children').select('id, guardian_id').in('id', childIds)
      : Promise.resolve({ data: [], error: null }),
    mosqueIds.length
      ? admin.from('mosques').select(MOSQUE_COLS).in('id', mosqueIds)
      : Promise.resolve({ data: [], error: null }),
    mosqueIds.length
      ? admin.from('mosque_secrets').select('mosque_id, secret').in('mosque_id', mosqueIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (childrenRes.error || mosquesRes.error || secretsRes.error) {
    console.error(
      'submit-scans lookup failed',
      childrenRes.error ?? mosquesRes.error ?? secretsRes.error,
    );
    return json({ error: 'server_error' }, 500);
  }
  const ownerOf = new Map(
    (childrenRes.data ?? []).map((c) => [c.id as string, c.guardian_id as string]),
  );
  const mosques = new Map((mosquesRes.data ?? []).map((m) => [m.id as string, m as MosqueRow]));
  const secrets = new Map<string, Uint8Array | null>(
    (secretsRes.data ?? []).map((s) => [s.mosque_id as string, byteaToBytes(s.secret)]),
  );

  const serverNow = Date.now();
  const results: ScanResult[] = [];

  for (let i = 0; i < rawScans.length; i++) {
    const scan = parsed[i];
    const rawId = (rawScans[i] as { id?: unknown })?.id;
    if (!scan) {
      results.push(reject(typeof rawId === 'string' ? rawId : null, 'malformed'));
      continue;
    }
    if (ownerOf.get(scan.childId) !== callerId) {
      results.push(reject(scan.id, 'not_your_child'));
      continue;
    }
    if (scan.scannedAtMs < serverNow - MAX_AGE_MS) {
      results.push(reject(scan.id, 'too_old'));
      continue;
    }
    if (scan.scannedAtMs > serverNow + MAX_FUTURE_MS) {
      results.push(reject(scan.id, 'in_future'));
      continue;
    }
    const mosque = mosques.get(scan.mosqueId);
    if (!mosque) {
      results.push(reject(scan.id, 'unknown_mosque'));
      continue;
    }
    const secret = secrets.get(scan.mosqueId);
    if (mosque.status !== 'approved' || !secret) {
      results.push(reject(scan.id, 'mosque_not_approved'));
      continue;
    }

    try {
      const check = await verifyCode(
        secret,
        scan.mosqueId,
        scan.totpStep,
        scan.totpCode,
        stepFor(scan.scannedAtMs),
      );
      if (!check.ok) {
        results.push(reject(scan.id, check.reason));
        continue;
      }
      const cfg = windowConfigOf(mosque); // daily Fajr of the evaluated date (D35)
      const scannedAt = new Date(scan.scannedAtMs);
      if (!isInWindow(scannedAt, cfg)) {
        results.push(reject(scan.id, 'outside_window'));
        continue;
      }
      const date = localDateFor(scannedAt, cfg);
      const outcome = await insertAttendance(admin, {
        id: scan.id,
        child_id: scan.childId,
        mosque_id: scan.mosqueId,
        date,
        source: 'child_scan',
        scanned_at: scannedAt.toISOString(),
        totp_step: scan.totpStep,
        totp_code: scan.totpCode,
        status: 'confirmed',
      });
      if (outcome.kind === 'inserted') {
        results.push({ id: scan.id, status: 'confirmed', date, attendanceId: scan.id });
      } else if (outcome.kind === 'duplicate') {
        results.push({
          id: scan.id,
          status: outcome.status === 'rejected' ? 'rejected' : 'confirmed',
          date: outcome.date,
          attendanceId: outcome.id,
          duplicate: true,
        });
      } else if (outcome.kind === 'id_conflict') {
        results.push(reject(scan.id, 'id_conflict'));
      } else {
        console.error('submit-scans insert failed', outcome.message);
        results.push(reject(scan.id, 'server_error'));
      }
    } catch (err) {
      // Only bad stored data (secret length, time zone, fajr time / daily-Fajr settings) can throw.
      console.error('submit-scans row failed', err);
      results.push(reject(scan.id, 'server_error'));
    }
  }

  return json({ serverNow, results });
});
