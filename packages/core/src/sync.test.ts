import { describe, expect, it } from 'vitest';
import type { Attendance } from './types';
import {
  applyClockOffset,
  backoffDelayMs,
  BACKOFF_BASE_MS,
  BACKOFF_MAX_MS,
  batchesOf,
  clockOffsetFrom,
  initialSyncState,
  isSyncStale,
  isTransientStatus,
  mapResults,
  nextSyncState,
  parseSubmitResponse,
  pendingForSync,
  reminderDue,
  runSync,
  shouldAttempt,
  SYNC_STALE_MS,
  toSubmitScan,
  type RowUpdate,
  type SendResult,
  type SubmitResult,
  type SubmitScan,
} from './sync';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 30, 5, 0, 0);

let seq = 0;
function row(over: Partial<Attendance> = {}): Attendance {
  seq++;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    childId: 'c1',
    mosqueId: 'm1',
    date: '2026-11-30',
    source: 'child_scan',
    scannedAt: new Date(NOW - seq * 1000).toISOString(),
    totpStep: 100 + seq,
    totpCode: 'ABCDEFGHIJKLM',
    status: 'pending',
    ...over,
  };
}

/** In-memory fake of `submit-scans` + a local store, driven by a per-row decision function. */
function fakeServer(
  decide: (s: SubmitScan) => Omit<SubmitResult, 'id'> = () => ({ status: 'confirmed' }),
  opts: { failCalls?: number[]; failWith?: SendResult; serverNow?: number } = {},
) {
  const calls: SubmitScan[][] = [];
  let n = 0;
  return {
    calls,
    send: async (scans: SubmitScan[]): Promise<SendResult> => {
      n++;
      calls.push(scans);
      if (opts.failCalls?.includes(n)) return opts.failWith ?? { kind: 'network' };
      return {
        kind: 'ok',
        body: {
          serverNow: opts.serverNow ?? NOW,
          results: scans.map((s) => ({ id: s.id, ...decide(s) })),
        },
      };
    },
  };
}

function store(rows: Attendance[]) {
  const db = new Map(rows.map((r) => [r.id, { ...r }]));
  return {
    db,
    load: async () => [...db.values()],
    apply: async (updates: RowUpdate[]) => {
      for (const u of updates) {
        const r = db.get(u.id)!;
        r.status = u.status;
        if (u.date) r.date = u.date;
      }
    },
  };
}

describe('pendingForSync / toSubmitScan / batchesOf', () => {
  it('keeps only pending child scans with a code, oldest first', () => {
    const a = row({ scannedAt: '2026-11-29T05:00:00.000Z' });
    const b = row({ scannedAt: '2026-11-28T05:00:00.000Z' });
    const c = row({ scannedAt: '2026-11-28T05:00:00.000Z' }); // same time: stable
    const rows = [
      a,
      row({ status: 'confirmed' }),
      row({ status: 'rejected' }),
      row({ source: 'card_scan' }),
      row({ totpCode: undefined }),
      row({ totpStep: undefined }),
      b,
      c,
    ];
    expect(pendingForSync(rows).map((r) => r.id)).toEqual([b.id, c.id, a.id]);
  });

  it('maps a row to the wire shape', () => {
    const r = row({ recordedBy: 'x' });
    expect(toSubmitScan(r)).toEqual({
      id: r.id,
      childId: 'c1',
      mosqueId: 'm1',
      scannedAt: r.scannedAt,
      totpStep: r.totpStep,
      totpCode: 'ABCDEFGHIJKLM',
      source: 'child_scan',
    });
  });

  it('batches', () => {
    expect(batchesOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(batchesOf([], 2)).toEqual([]);
    expect(batchesOf([1, 2], 0)).toEqual([[1], [2]]);
    expect(batchesOf(Array.from({ length: 250 }, (_, i) => i)).map((b) => b.length)).toEqual([
      100, 100, 50,
    ]);
  });
});

describe('parseSubmitResponse', () => {
  it('accepts the contract shape', () => {
    expect(
      parseSubmitResponse({
        serverNow: 5,
        results: [
          { id: 'a', status: 'confirmed', date: '2026-11-30', attendanceId: 'a', duplicate: true },
          { id: null, status: 'rejected', reason: 'malformed' },
        ],
      }),
    ).toEqual({
      serverNow: 5,
      results: [
        { id: 'a', status: 'confirmed', date: '2026-11-30', attendanceId: 'a', duplicate: true },
        { id: null, status: 'rejected', reason: 'malformed' },
      ],
    });
  });

  it('rejects anything else', () => {
    expect(parseSubmitResponse(null)).toBeNull();
    expect(parseSubmitResponse('x')).toBeNull();
    expect(parseSubmitResponse({ now: 1 })).toBeNull(); // the `time` answer
    expect(parseSubmitResponse({ results: [null] })).toBeNull();
    expect(parseSubmitResponse({ results: [{ id: 'a', status: 'ok' }] })).toBeNull();
    expect(parseSubmitResponse({ results: [], serverNow: NaN })).toEqual({ results: [] });
  });
});

describe('mapResults', () => {
  it('confirmed, rejected (final), server_error (retry), missing (retry)', () => {
    const out = mapResults(
      ['a', 'b', 'c', 'd'],
      [
        { id: 'a', status: 'confirmed', date: '2026-11-29' },
        { id: 'b', status: 'rejected', reason: 'bad_code' },
        { id: 'c', status: 'rejected', reason: 'server_error' },
      ],
    );
    expect(out.updates).toEqual([
      { id: 'a', status: 'confirmed', date: '2026-11-29' },
      { id: 'b', status: 'rejected', reason: 'bad_code' },
    ]);
    expect(out.retry).toEqual(['c', 'd']);
  });

  it('matches ids case-insensitively, in any order, and ignores unknown ids', () => {
    const out = mapResults(
      ['AA', 'bb'],
      [
        { id: 'BB', status: 'confirmed' },
        { id: 'zz', status: 'confirmed' },
        { id: 'aa', status: 'confirmed' },
      ],
    );
    expect(out.updates.map((u) => u.id)).toEqual(['AA', 'bb']);
    expect(out.retry).toEqual([]);
  });

  it('falls back to position when the server could not read the id', () => {
    const out = mapResults(['a', 'b'], [{ id: null, status: 'rejected', reason: 'malformed' }]);
    expect(out.updates).toEqual([{ id: 'a', status: 'rejected', reason: 'malformed' }]);
    expect(out.retry).toEqual(['b']);
  });

  it('first answer wins for a repeated id; rejected duplicate without reason', () => {
    const out = mapResults(
      ['a', 'b'],
      [
        { id: 'a', status: 'confirmed' },
        { id: 'a', status: 'rejected', reason: 'bad_code' },
        { id: 'b', status: 'rejected', duplicate: true },
      ],
    );
    expect(out.updates).toEqual([
      { id: 'a', status: 'confirmed' },
      { id: 'b', status: 'rejected', reason: 'duplicate' },
    ]);
    expect(mapResults(['x'], [{ id: 'x', status: 'rejected' }]).updates[0]!.reason).toBe('unknown');
  });
});

describe('backoffDelayMs', () => {
  it('doubles from the base and is capped', () => {
    expect(backoffDelayMs(0)).toBe(0);
    expect(backoffDelayMs(1)).toBe(BACKOFF_BASE_MS);
    expect(backoffDelayMs(2)).toBe(2 * BACKOFF_BASE_MS);
    expect(backoffDelayMs(3)).toBe(4 * BACKOFF_BASE_MS);
    expect(backoffDelayMs(50)).toBe(BACKOFF_MAX_MS);
    expect(backoffDelayMs(1000)).toBe(BACKOFF_MAX_MS);
  });

  it('jitter stays within ±20 % and never above the cap', () => {
    expect(backoffDelayMs(1, 0)).toBe(0.8 * BACKOFF_BASE_MS);
    expect(backoffDelayMs(1, 1)).toBe(1.2 * BACKOFF_BASE_MS);
    expect(backoffDelayMs(1, -5)).toBe(0.8 * BACKOFF_BASE_MS);
    expect(backoffDelayMs(99, 1)).toBe(BACKOFF_MAX_MS);
    expect(backoffDelayMs(2, 0.5, 1000, 3000)).toBe(2000);
  });
});

describe('clock offset', () => {
  it('uses the midpoint of the round trip', () => {
    expect(clockOffsetFrom(10_000, 1_000, 1_200)).toBe(8_900);
    // phone 2 minutes slow → positive offset; 2 minutes fast → negative
    expect(clockOffsetFrom(NOW, NOW - 120_000, NOW - 120_000)).toBe(120_000);
    expect(clockOffsetFrom(NOW, NOW + 120_000, NOW + 120_000)).toBe(-120_000);
  });

  it('refuses untrustworthy round trips', () => {
    expect(clockOffsetFrom(NOW, 2_000, 1_000)).toBeNull();
    expect(clockOffsetFrom(NOW, 0, 10_001)).toBeNull();
    expect(clockOffsetFrom(NaN, 0, 1)).toBeNull();
  });

  it('applies the offset (ignores a broken one)', () => {
    expect(applyClockOffset(1_000, 250)).toBe(1_250);
    expect(applyClockOffset(1_000, -250)).toBe(750);
    expect(applyClockOffset(1_000, NaN)).toBe(1_000);
  });
});

describe('7-day rule', () => {
  it('is stale only after more than 7 days since the last successful sync', () => {
    expect(isSyncStale(NOW - SYNC_STALE_MS, null, NOW)).toBe(false);
    expect(isSyncStale(NOW - SYNC_STALE_MS - 1, null, NOW)).toBe(true);
    expect(isSyncStale(NOW - 8 * DAY, NOW, NOW)).toBe(true); // lastSyncAt wins over firstSeen
  });

  it('before any sync, counts from the first launch; unknown = not stale', () => {
    expect(isSyncStale(null, NOW - 6 * DAY, NOW)).toBe(false);
    expect(isSyncStale(undefined, NOW - 8 * DAY, NOW)).toBe(true);
    expect(isSyncStale(null, null, NOW)).toBe(false);
    expect(isSyncStale(null, NaN, NOW)).toBe(false);
  });

  it('a last sync in the future (clock moved back) is not stale', () => {
    expect(isSyncStale(NOW + DAY, null, NOW)).toBe(false);
  });

  it('uses the corrected clock: a phone 2 days behind is not stale early', () => {
    const offset = 2 * DAY;
    const deviceNow = NOW - offset;
    expect(isSyncStale(NOW - 8 * DAY, null, applyClockOffset(deviceNow, offset))).toBe(true);
    expect(isSyncStale(NOW - 6 * DAY, null, applyClockOffset(deviceNow + 3 * DAY, offset))).toBe(
      true,
    );
  });

  it('daily reminder: shows once per local day while stale', () => {
    expect(reminderDue(true, null, '2026-11-30')).toBe(true);
    expect(reminderDue(true, '2026-11-30', '2026-11-30')).toBe(false);
    expect(reminderDue(true, '2026-11-29', '2026-11-30')).toBe(true);
    expect(reminderDue(false, null, '2026-11-30')).toBe(false);
  });
});

describe('sync state', () => {
  it('success resets failures and records the server time', () => {
    const s = { failures: 3, nextAttemptAt: NOW + 5, lastSyncAt: 1 };
    expect(
      nextSyncState(
        s,
        { ok: true, sent: 1, confirmed: 1, rejected: 0, retry: [], serverNow: 42 },
        NOW,
      ),
    ).toEqual({ failures: 0, nextAttemptAt: null, lastSyncAt: 42 });
    expect(
      nextSyncState(s, { ok: true, sent: 0, confirmed: 0, rejected: 0, retry: [] }, NOW).lastSyncAt,
    ).toBe(NOW);
  });

  it('failure or leftovers back off and keep lastSyncAt', () => {
    let s = initialSyncState(7);
    s = nextSyncState(s, { ok: false, sent: 0, confirmed: 0, rejected: 0, retry: ['a'] }, NOW);
    expect(s).toEqual({ failures: 1, nextAttemptAt: NOW + BACKOFF_BASE_MS, lastSyncAt: 7 });
    s = nextSyncState(s, { ok: true, sent: 1, confirmed: 0, rejected: 0, retry: ['a'] }, NOW);
    expect(s).toEqual({ failures: 2, nextAttemptAt: NOW + 2 * BACKOFF_BASE_MS, lastSyncAt: 7 });
  });

  it('automatic attempts wait for the backoff, forced ones do not', () => {
    const s = { failures: 1, nextAttemptAt: NOW + 1000, lastSyncAt: null };
    expect(shouldAttempt(s, NOW)).toBe(false);
    expect(shouldAttempt(s, NOW + 1000)).toBe(true);
    expect(shouldAttempt(s, NOW, true)).toBe(true);
    expect(shouldAttempt(initialSyncState(), NOW)).toBe(true);
  });
});

describe('runSync with a fake server', () => {
  it('confirms every pending row and takes the server date', async () => {
    const rows = [row(), row(), row({ status: 'confirmed' })];
    const st = store(rows);
    const srv = fakeServer(() => ({ status: 'confirmed', date: '2026-11-29' }));
    const res = await runSync({ load: st.load, apply: st.apply, send: srv.send });
    expect(res).toEqual({
      ok: true,
      sent: 2,
      confirmed: 2,
      rejected: 0,
      retry: [],
      serverNow: NOW,
    });
    expect(srv.calls).toHaveLength(1);
    expect([...st.db.values()].every((r) => r.status === 'confirmed')).toBe(true);
    expect(st.db.get(rows[0]!.id)!.date).toBe('2026-11-29');
  });

  it('marks rejected rows, keeps server_error rows pending, never deletes', async () => {
    const [a, b, c] = [row(), row(), row()];
    const st = store([a!, b!, c!]);
    const srv = fakeServer((s) =>
      s.id === b!.id
        ? { status: 'rejected', reason: 'bad_code' }
        : s.id === c!.id
          ? { status: 'rejected', reason: 'server_error' }
          : { status: 'confirmed' },
    );
    const res = await runSync({ load: st.load, apply: st.apply, send: srv.send });
    expect(res).toMatchObject({ ok: true, sent: 3, confirmed: 1, rejected: 1, retry: [c!.id] });
    expect(st.db.size).toBe(3);
    expect(st.db.get(b!.id)!.status).toBe('rejected');
    expect(st.db.get(c!.id)!.status).toBe('pending');
  });

  it('sends in batches and stops at the first failed batch', async () => {
    const rows = Array.from({ length: 5 }, () => row());
    const st = store(rows);
    const srv = fakeServer(undefined, { failCalls: [2] });
    const res = await runSync({ load: st.load, apply: st.apply, send: srv.send, batchSize: 2 });
    expect(srv.calls.map((c) => c.length)).toEqual([2, 2]);
    expect(res.ok).toBe(false);
    expect(res.sent).toBe(2);
    expect(res.confirmed).toBe(2);
    expect(res.retry).toHaveLength(3);
    expect([...st.db.values()].filter((r) => r.status === 'pending')).toHaveLength(3);
  });

  it('network error, HTTP error, throw and malformed body change nothing', async () => {
    for (const send of [
      async (): Promise<SendResult> => ({ kind: 'network' }),
      async (): Promise<SendResult> => ({ kind: 'http', status: 401 }),
      async (): Promise<SendResult> => ({ kind: 'http', status: 500 }),
      async (): Promise<SendResult> => ({ kind: 'ok', body: { now: NOW } }),
      async (): Promise<SendResult> => {
        throw new Error('boom');
      },
    ]) {
      const rows = [row(), row()];
      const st = store(rows);
      let applied = 0;
      const res = await runSync({
        load: st.load,
        send,
        apply: async (u) => {
          applied += u.length;
          await st.apply(u);
        },
      });
      expect(res.ok).toBe(false);
      expect(res.retry).toEqual(pendingForSync(rows).map((r) => r.id));
      expect(applied).toBe(0);
      expect([...st.db.values()].every((r) => r.status === 'pending')).toBe(true);
    }
  });

  it('a failed sync is retried later and then succeeds (backoff schedule)', async () => {
    const st = store([row()]);
    const srv = fakeServer(undefined, { failCalls: [1, 2] });
    let state = initialSyncState();
    let now = NOW;
    const delays: number[] = [];
    for (let i = 0; i < 3; i++) {
      expect(shouldAttempt(state, now)).toBe(true);
      const res = await runSync({ load: st.load, apply: st.apply, send: srv.send });
      const next = nextSyncState(state, res, now);
      if (next.nextAttemptAt !== null) {
        delays.push(next.nextAttemptAt - now);
        expect(shouldAttempt(next, now + 1)).toBe(false);
        now = next.nextAttemptAt;
      }
      state = next;
    }
    expect(delays).toEqual([BACKOFF_BASE_MS, 2 * BACKOFF_BASE_MS]);
    expect(state).toEqual({ failures: 0, nextAttemptAt: null, lastSyncAt: NOW });
    expect([...st.db.values()][0]!.status).toBe('confirmed');
  });

  it('nothing to send: success if the ping reaches the server', async () => {
    const st = store([row({ status: 'confirmed' })]);
    const send = async (): Promise<SendResult> => {
      throw new Error('must not send');
    };
    expect(await runSync({ load: st.load, apply: st.apply, send })).toEqual({
      ok: true,
      sent: 0,
      confirmed: 0,
      rejected: 0,
      retry: [],
    });
    expect(
      await runSync({ load: st.load, apply: st.apply, send, ping: async () => 99 }),
    ).toMatchObject({ ok: true, serverNow: 99 });
    expect(
      (await runSync({ load: st.load, apply: st.apply, send, ping: async () => null })).ok,
    ).toBe(false);
    expect(
      (
        await runSync({
          load: st.load,
          apply: st.apply,
          send,
          ping: () => Promise.reject(new Error('offline')),
        })
      ).ok,
    ).toBe(false);
  });

  it('double scan idempotency: a duplicate answer confirms with the existing date', async () => {
    const a = row({ date: '2026-11-30' });
    const st = store([a]);
    const srv = fakeServer(() => ({ status: 'confirmed', duplicate: true, date: '2026-11-30' }));
    const res = await runSync({ load: st.load, apply: st.apply, send: srv.send });
    expect(res.confirmed).toBe(1);
    expect(st.db.get(a.id)!.status).toBe('confirmed');
  });
});

describe('isTransientStatus (D-6)', () => {
  it('network errors, timeouts, rate limits and 5xx are transient', () => {
    for (const s of [0, 408, 429, 500, 502, 503, 504]) expect(isTransientStatus(s)).toBe(true);
    expect(isTransientStatus(undefined)).toBe(true);
    expect(isTransientStatus(null)).toBe(true);
    expect(isTransientStatus(Number.NaN)).toBe(true);
  });
  it('other 4xx are permanent', () => {
    for (const s of [400, 401, 403, 404, 409, 422]) expect(isTransientStatus(s)).toBe(false);
  });
});
