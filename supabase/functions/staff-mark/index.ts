// Edge Function `staff-mark`: the imam or an assistant marks a child present by scanning his pocket card
// (`RAFC1|<childId>`) or by manual add (D13, D19). Same day only: the date is always TODAY in the mosque's
// time zone (server clock); past days cannot be added or edited. recorded_by = the caller.
// Window only (D31): like the child scan, staff marks are accepted only inside the mosque's Fajr window.
//
// Auth: user JWT; the caller must be staff (imam or assistant) of `mosqueId`.
//
// Request  POST { "mosqueId": uuid, "source": "card_scan" | "manual",
//                 "qr"?: "RAFC1|<childId>"   (required for card_scan),
//                 "childId"?: uuid           (required for manual),
//                 "id"?: uuid                (client attendance id; generated if absent),
//                 "date"?: "YYYY-MM-DD"      (optional guard: must equal today, else not_same_day) }
// Response 200 { "status": "confirmed", "attendanceId", "date", "duplicate", "child": { firstName, fatherName, age } }
//          4xx { "status": "rejected", "reason": ... }
//            400 malformed | 401 unauthorized | 403 not_staff | 404 unknown_child | unknown_mosque
//            409 mosque_not_approved | id_conflict | 422 outside_window | not_same_day   500 server_error
import { parseQR } from '../../../packages/core/src/qr.ts';
import { isInWindow, localDateFor } from '../../../packages/core/src/window.ts';
import {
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

const rejected = (reason: string, status: number): Response =>
  json({ status: 'rejected', reason }, status);

Deno.serve(async (req: Request): Promise<Response> => {
  const early = preflight(req);
  if (early) return early;

  const admin = serviceClient();
  const callerId = await getCallerId(req, admin);
  if (!callerId) return rejected('unauthorized', 401);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (typeof parsed !== 'object' || parsed === null) return rejected('malformed', 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return rejected('malformed', 400);
  }

  const { mosqueId, source, qr, date: requestedDate } = body;
  if (!isUuid(mosqueId)) return rejected('malformed', 400);
  if (source !== 'card_scan' && source !== 'manual') return rejected('malformed', 400);
  if (body.id !== undefined && !isUuid(body.id)) return rejected('malformed', 400);
  if (requestedDate !== undefined && typeof requestedDate !== 'string')
    return rejected('malformed', 400);

  let childId: string;
  if (source === 'card_scan') {
    const card = parseQR(qr);
    if (!card.ok || card.payload.kind !== 'card' || !isUuid(card.payload.childId)) {
      return rejected('malformed', 400);
    }
    childId = card.payload.childId.toLowerCase();
  } else {
    if (!isUuid(body.childId)) return rejected('malformed', 400);
    childId = body.childId.toLowerCase();
  }
  const mosque_id = mosqueId.toLowerCase();

  const [staffRes, mosqueRes, childRes] = await Promise.all([
    admin
      .from('mosque_staff')
      .select('role')
      .eq('mosque_id', mosque_id)
      .eq('user_id', callerId)
      .maybeSingle(),
    admin.from('mosques').select(MOSQUE_COLS).eq('id', mosque_id).maybeSingle(),
    admin
      .from('children')
      .select('id, first_name, father_name, age')
      .eq('id', childId)
      .maybeSingle(),
  ]);
  if (staffRes.error || mosqueRes.error || childRes.error) {
    console.error('staff-mark lookup failed', staffRes.error ?? mosqueRes.error ?? childRes.error);
    return rejected('server_error', 500);
  }
  // Staff check first so non-staff callers learn nothing about mosques or children.
  if (!staffRes.data) return rejected('not_staff', 403);
  const mosque = mosqueRes.data as MosqueRow | null;
  if (!mosque) return rejected('unknown_mosque', 404);
  if (mosque.status !== 'approved') return rejected('mosque_not_approved', 409);
  const child = childRes.data;
  if (!child) return rejected('unknown_child', 404);

  const now = new Date();
  const cfg = windowConfigOf(mosque); // daily Fajr of the evaluated date (D35)
  let today: string;
  let open: boolean;
  try {
    today = localDateFor(now, cfg);
    open = isInWindow(now, cfg);
  } catch (err) {
    console.error('staff-mark bad mosque data', err);
    return rejected('server_error', 500);
  }
  if (!open) return rejected('outside_window', 422);
  if (requestedDate !== undefined && requestedDate !== today) return rejected('not_same_day', 422);

  const id = isUuid(body.id) ? body.id.toLowerCase() : crypto.randomUUID();
  const outcome = await insertAttendance(admin, {
    id,
    child_id: childId,
    mosque_id,
    date: today,
    source,
    scanned_at: now.toISOString(),
    recorded_by: callerId,
    status: 'confirmed',
  });
  const childOut = { firstName: child.first_name, fatherName: child.father_name, age: child.age };
  if (outcome.kind === 'inserted') {
    return json({
      status: 'confirmed',
      attendanceId: id,
      date: today,
      duplicate: false,
      child: childOut,
    });
  }
  if (outcome.kind === 'duplicate') {
    return json({
      status: outcome.status === 'rejected' ? 'rejected' : 'confirmed',
      attendanceId: outcome.id,
      date: outcome.date,
      duplicate: true,
      child: childOut,
    });
  }
  if (outcome.kind === 'id_conflict') return rejected('id_conflict', 409);
  console.error('staff-mark insert failed', outcome.message);
  return rejected('server_error', 500);
});
