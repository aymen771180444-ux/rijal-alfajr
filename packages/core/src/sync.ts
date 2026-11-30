// Offline sync queue (CONTRACTS: Sync). Pure logic: no network, no storage, no Date.now().
// The app passes the time in and injects the transport (`send`) and the storage (`load` / `apply`),
// so the whole flow can be tested against a fake server.
//
// Rules:
// - Only `child_scan` rows with status 'pending' are sent, oldest first, at most SYNC_BATCH_MAX per request.
// - Each row is marked from its own answer: confirmed, or rejected with a final reason.
//   `server_error` is transient: the row stays pending and is retried. A row with no answer stays pending.
// - A failed request (network, 401, 5xx, malformed body) changes no row; the next try waits (exponential backoff).
// - A sync is "successful" (updates lastSyncAt) only when the server was reached and nothing is left to retry.
import type { Attendance, LocalDate } from './types';

export const SYNC_BATCH_MAX = 100; // same limit as the `submit-scans` Edge Function
export const SYNC_STALE_MS = 7 * 24 * 60 * 60 * 1000; // D6: offline scans allowed up to 7 days
export const SYNC_INTERVAL_MS = 3 * 60 * 1000; // periodic sync while the app is open
export const BACKOFF_BASE_MS = 10_000;
export const BACKOFF_MAX_MS = 10 * 60 * 1000;

/** Wire shape of one row in the `submit-scans` request. */
export interface SubmitScan {
  id: string;
  childId: string;
  mosqueId: string;
  scannedAt: string;
  totpStep: number;
  totpCode: string;
  source: 'child_scan';
}

/** One per-row answer of `submit-scans`. */
export interface SubmitResult {
  id: string | null;
  status: 'confirmed' | 'rejected';
  reason?: string;
  date?: LocalDate;
  attendanceId?: string;
  duplicate?: boolean;
}

export interface SubmitResponse {
  serverNow?: number;
  results: SubmitResult[];
}

/** A final answer to store on the local row. */
export interface RowUpdate {
  id: string;
  status: 'confirmed' | 'rejected';
  reason?: string;
  /** The server's attendance date, when it gave one (may differ from an offline guess). */
  date?: LocalDate;
}

/** What the transport returns: a parsed body on HTTP 200, or why it failed. */
export type SendResult =
  { kind: 'ok'; body: unknown } | { kind: 'http'; status: number } | { kind: 'network' };

/** Reasons the server gives that mean "try again later", not "this scan is invalid". */
export const TRANSIENT_REASONS: readonly string[] = ['server_error'];

const isTransient = (reason: string | undefined) =>
  reason !== undefined && TRANSIENT_REASONS.includes(reason);

/**
 * D-6 (C-10): an HTTP status from an upload (e.g. a child row) that means "try again later":
 * no answer at all (0 = network error), timeouts, rate limits and 5xx. Any other 4xx is permanent:
 * retrying the same request will not help, so it must not keep a sync from counting as clean.
 */
export function isTransientStatus(status: number | null | undefined): boolean {
  if (typeof status !== 'number' || !Number.isFinite(status)) return true;
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

/** Pending child scans that can be sent, oldest first. Rows without a code (bad data) are skipped. */
export function pendingForSync(rows: readonly Attendance[]): Attendance[] {
  return rows
    .filter(
      (r) =>
        r.status === 'pending' &&
        r.source === 'child_scan' &&
        typeof r.totpStep === 'number' &&
        typeof r.totpCode === 'string',
    )
    .sort((a, b) => (a.scannedAt < b.scannedAt ? -1 : a.scannedAt > b.scannedAt ? 1 : 0));
}

export function toSubmitScan(r: Attendance): SubmitScan {
  return {
    id: r.id,
    childId: r.childId,
    mosqueId: r.mosqueId,
    scannedAt: r.scannedAt,
    totpStep: r.totpStep as number,
    totpCode: r.totpCode as string,
    source: 'child_scan',
  };
}

/** Splits a list into chunks of at most `size` (size < 1 is treated as 1). */
export function batchesOf<T>(items: readonly T[], size: number = SYNC_BATCH_MAX): T[][] {
  const n = Math.max(1, Math.floor(size));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

/** Validates the `submit-scans` 200 body. Returns null when it is not the expected shape. */
export function parseSubmitResponse(body: unknown): SubmitResponse | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.results)) return null;
  const results: SubmitResult[] = [];
  for (const raw of b.results) {
    if (typeof raw !== 'object' || raw === null) return null;
    const r = raw as Record<string, unknown>;
    if (r.status !== 'confirmed' && r.status !== 'rejected') return null;
    const item: SubmitResult = {
      id: typeof r.id === 'string' ? r.id : null,
      status: r.status,
    };
    if (typeof r.reason === 'string') item.reason = r.reason;
    if (typeof r.date === 'string') item.date = r.date;
    if (typeof r.attendanceId === 'string') item.attendanceId = r.attendanceId;
    if (r.duplicate === true) item.duplicate = true;
    results.push(item);
  }
  const out: SubmitResponse = { results };
  if (typeof b.serverNow === 'number' && Number.isFinite(b.serverNow)) out.serverNow = b.serverNow;
  return out;
}

export interface BatchOutcome {
  updates: RowUpdate[];
  /** Ids that stay pending (transient error or no answer). */
  retry: string[];
}

/**
 * Maps per-row answers onto the ids that were sent. Answers are matched by id (case-insensitive);
 * an answer without an id falls back to its position (the server keeps the request order).
 * Answers for ids that were not sent are ignored.
 */
export function mapResults(
  sentIds: readonly string[],
  results: readonly SubmitResult[],
): BatchOutcome {
  const byId = new Map<string, SubmitResult>();
  results.forEach((r, i) => {
    const key = r.id !== null ? r.id.toLowerCase() : sentIds[i]?.toLowerCase();
    if (key !== undefined && !byId.has(key)) byId.set(key, r);
  });
  const updates: RowUpdate[] = [];
  const retry: string[] = [];
  for (const id of sentIds) {
    const r = byId.get(id.toLowerCase());
    if (!r || (r.status === 'rejected' && isTransient(r.reason))) {
      retry.push(id);
      continue;
    }
    const u: RowUpdate = { id, status: r.status };
    if (r.status === 'rejected') u.reason = r.reason ?? (r.duplicate ? 'duplicate' : 'unknown');
    if (r.date !== undefined) u.date = r.date;
    updates.push(u);
  }
  return { updates, retry };
}

/**
 * Delay before retry number `failures` (1 = first retry): base * 2^(failures-1), capped.
 * `rand` in [0, 1) spreads retries by ±20 % so phones don't retry in lockstep; 0.5 = no jitter.
 */
export function backoffDelayMs(
  failures: number,
  rand = 0.5,
  baseMs = BACKOFF_BASE_MS,
  maxMs = BACKOFF_MAX_MS,
): number {
  if (failures <= 0) return 0;
  const exp = Math.min(maxMs, baseMs * 2 ** Math.min(failures - 1, 30));
  const r = Math.min(1, Math.max(0, rand));
  return Math.round(Math.min(maxMs, exp * (0.8 + 0.4 * r)));
}

/** Offset so that `deviceNow + offsetMs` = server time (CONTRACTS: Rotating code), from one round trip. */
export function clockOffsetFrom(
  serverNow: number,
  sentAt: number,
  receivedAt: number,
): number | null {
  if (![serverNow, sentAt, receivedAt].every(Number.isFinite)) return null;
  if (receivedAt < sentAt) return null; // device clock jumped during the call
  if (receivedAt - sentAt > 10_000) return null; // too slow to trust
  return Math.round(serverNow - (sentAt + receivedAt) / 2);
}

/** Device time corrected by the server offset. */
export const applyClockOffset = (deviceNowMs: number, offsetMs: number): number =>
  deviceNowMs + (Number.isFinite(offsetMs) ? offsetMs : 0);

/**
 * 7-day rule (D6): true when the last successful sync is more than 7 days ago.
 * Before the first successful sync the clock starts at `firstSeenAt` (first launch on this phone).
 * Unknown on both = not stale. A last sync in the "future" (clock moved back) is not stale.
 */
export function isSyncStale(
  lastSyncAt: number | null | undefined,
  firstSeenAt: number | null | undefined,
  nowMs: number,
): boolean {
  const anchor = typeof lastSyncAt === 'number' ? lastSyncAt : firstSeenAt;
  if (typeof anchor !== 'number' || !Number.isFinite(anchor)) return false;
  return nowMs - anchor > SYNC_STALE_MS;
}

/** The daily reminder shows when stale, unless it was already dismissed on `today` (a local date). */
export function reminderDue(
  stale: boolean,
  dismissedOn: string | null | undefined,
  today: string,
): boolean {
  return stale && dismissedOn !== today;
}

export interface SyncState {
  /** Consecutive failed attempts (0 after a success). */
  failures: number;
  /** Earliest time of the next automatic attempt (ms, corrected clock); null = any time. */
  nextAttemptAt: number | null;
  lastSyncAt: number | null;
}

export const initialSyncState = (lastSyncAt: number | null = null): SyncState => ({
  failures: 0,
  nextAttemptAt: null,
  lastSyncAt,
});

/** Automatic attempts wait for the backoff; `force` (start, `online`, user tap) does not. */
export function shouldAttempt(state: SyncState, nowMs: number, force = false): boolean {
  return force || state.nextAttemptAt === null || nowMs >= state.nextAttemptAt;
}

export interface SyncRunResult {
  /** The server was reached and every request got a valid answer. */
  ok: boolean;
  sent: number;
  confirmed: number;
  rejected: number;
  /** Ids still pending after this run. */
  retry: string[];
  serverNow?: number;
}

/** Next state after a run. Success = ok and nothing left to retry. */
export function nextSyncState(
  state: SyncState,
  run: SyncRunResult,
  nowMs: number,
  rand = 0.5,
): SyncState {
  if (run.ok && run.retry.length === 0) {
    return { failures: 0, nextAttemptAt: null, lastSyncAt: run.serverNow ?? nowMs };
  }
  const failures = state.failures + 1;
  return {
    failures,
    nextAttemptAt: nowMs + backoffDelayMs(failures, rand),
    lastSyncAt: state.lastSyncAt,
  };
}

export interface SyncDeps {
  /** All local attendance rows (the queue is derived from them). */
  load: () => Promise<Attendance[]>;
  /** POST one batch to `submit-scans`. Must not throw; a throw is treated as a network failure. */
  send: (scans: SubmitScan[]) => Promise<SendResult>;
  /** Store the final answers. Called once per answered batch, before the next batch is sent. */
  apply: (updates: RowUpdate[]) => Promise<void>;
  /** Checks that the server is reachable when there is nothing to send (e.g. the `time` call). */
  ping?: () => Promise<number | null>;
  batchSize?: number;
}

/**
 * One sync run. Never deletes a row; never marks a row without an answer for it.
 * Stops at the first failed request (the rest stays pending for the next try).
 */
export async function runSync(deps: SyncDeps): Promise<SyncRunResult> {
  const queue = pendingForSync(await deps.load());
  const result: SyncRunResult = { ok: true, sent: 0, confirmed: 0, rejected: 0, retry: [] };
  if (queue.length === 0) {
    if (deps.ping) {
      const now = await deps.ping().catch(() => null);
      if (now === null) result.ok = false;
      else result.serverNow = now;
    }
    return result;
  }
  const batches = batchesOf(queue, deps.batchSize ?? SYNC_BATCH_MAX);
  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b]!;
    const ids = batch.map((r) => r.id);
    let res: SendResult;
    try {
      res = await deps.send(batch.map(toSubmitScan));
    } catch {
      res = { kind: 'network' };
    }
    const parsed = res.kind === 'ok' ? parseSubmitResponse(res.body) : null;
    if (!parsed) {
      result.ok = false;
      for (const rest of batches.slice(b)) result.retry.push(...rest.map((r) => r.id));
      break;
    }
    result.sent += batch.length;
    if (parsed.serverNow !== undefined) result.serverNow = parsed.serverNow;
    const { updates, retry } = mapResults(ids, parsed.results);
    if (updates.length > 0) await deps.apply(updates);
    for (const u of updates) {
      if (u.status === 'confirmed') result.confirmed++;
      else result.rejected++;
    }
    result.retry.push(...retry);
  }
  return result;
}
