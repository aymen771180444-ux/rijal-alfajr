// Independent tester pass (C-06): blind spots from docs/TESTING.md that the author's specs do not cover.
// Written by the tester agent. Supabase is fully mocked (helpers.ts); nothing reaches a real project.
// Defects found here (D-2, D-4, D-5, D-8) were fixed in C-10; their tests are now normal tests.
import { test, expect, type Page } from '@playwright/test';
import {
  addChild,
  makeMosque,
  mockSupabase,
  mosqueQR,
  pickCountry,
  scan,
  startWithChild,
  submitAnswer,
  submitDown,
  type MockMosque,
  type SubmitHandler,
} from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const DAY = 86_400_000;

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('rijal.lang')) localStorage.setItem('rijal.lang', 'en');
  });
});

interface Row {
  id: string;
  childId: string;
  date: string;
  status: string;
  scannedAt: string;
}

/** Every attendance row in IndexedDB. */
async function rows(page: Page): Promise<Row[]> {
  return page.evaluate(async () => {
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const all = await new Promise<Row[]>((res) => {
      const r = idb.transaction('attendance').objectStore('attendance').getAll();
      r.onsuccess = () => res(r.result as Row[]);
    });
    idb.close();
    return all;
  });
}

async function getMeta(page: Page, key: string): Promise<unknown> {
  return page.evaluate(async (k) => {
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const v = await new Promise<unknown>((res) => {
      const r = idb.transaction('meta').objectStore('meta').get(k);
      r.onsuccess = () => res((r.result as { value: unknown } | undefined)?.value);
    });
    idb.close();
    return v;
  }, key);
}

async function setMeta(page: Page, key: string, value: unknown) {
  await page.evaluate(
    async ([k, v]) => {
      const open = indexedDB.open('rijal-family');
      const idb: IDBDatabase = await new Promise((res, rej) => {
        open.onsuccess = () => res(open.result);
        open.onerror = () => rej(open.error);
      });
      const tx = idb.transaction('meta', 'readwrite');
      tx.objectStore('meta').put({ key: k, value: v });
      await new Promise((res) => (tx.oncomplete = res));
      idb.close();
    },
    [key, value] as const,
  );
}

const statuses = async (page: Page) => (await rows(page)).map((r) => r.status);
const fireOnline = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));

const rejectAll =
  (reason: string): SubmitHandler =>
  (scans) => ({
    status: 200,
    body: {
      serverNow: Date.now(),
      results: scans.map((s) => ({ id: s.id, status: 'rejected', reason })),
    },
  });

async function scanAndGoHome(page: Page, step?: number) {
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, step));
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();
}

/** A phone whose clock runs `skewMs` ahead (negative = behind) of real time. Timers are untouched. */
async function skewPhoneClock(page: Page, skewMs: number) {
  await page.addInitScript((skew) => {
    const Real = Date;
    class Skewed extends Real {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(Real.now() + skew);
        else super(...(args as [number]));
      }
      static override now() {
        return Real.now() + skew;
      }
    }
    window.Date = Skewed as unknown as DateConstructor;
  }, skewMs);
}

// ---------------------------------------------------------------------------------------------
// Blind spot: phone clock is wrong
// ---------------------------------------------------------------------------------------------
for (const skewMin of [2, -2]) {
  test(`wrong clock: a phone ${skewMin} min off is calibrated by the time function and sends true time`, async ({
    page,
  }) => {
    const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
    await skewPhoneClock(page, skewMin * 60_000);
    await startWithChild(page);
    // The offset is stored: roughly -skew.
    await expect
      .poll(async () =>
        Math.abs(((await getMeta(page, 'clockOffsetMs')) as number) + skewMin * 60_000),
      )
      .toBeLessThan(5_000);
    await scanAndGoHome(page);
    await expect.poll(() => mocks.batches.length).toBeGreaterThan(0);
    const sent = mocks.batches[0]![0]!;
    // scannedAt is within seconds of the real (server) time, so the server's ±1 step check holds.
    expect(Math.abs(Date.parse(sent.scannedAt) - Date.now())).toBeLessThan(10_000);
  });
}

// Fixed in C-10 (D-4): when the `time` call fails (cold Edge Function, captive Wi-Fi), the phone retries it
// before the scan; if it still fails, the day stays pending, the done screen does not claim success, and the
// first sync after a calibration corrects the raw scan time by the measured offset before sending it.
test('wrong clock: an UNcalibrated phone 2 min off says "will be checked", then sends a corrected time', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.timeUp = false;
  await skewPhoneClock(page, 2 * 60_000);
  await startWithChild(page);
  const timeCalls = () => mocks.requests.filter((r) => r.url.includes('/functions/v1/time')).length;
  const before = timeCalls();
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('celebration')).toBeVisible();
  await expect(page.getByTestId('done-unchecked')).toBeVisible();
  await expect(page.getByTestId('done-pending')).toHaveCount(0);
  expect(timeCalls()).toBeGreaterThan(before); // retried before the scan
  await page.getByTestId('done-home').click();
  expect(await statuses(page)).toEqual(['pending']);
  // Even a server that answers never receives the uncorrected time (it would reject it for good).
  mocks.submit = submitAnswer();
  await fireOnline(page);
  await page.waitForTimeout(1500);
  expect(mocks.batches).toHaveLength(0);
  expect(await statuses(page)).toEqual(['pending']);

  // The time function comes back: the next sync calibrates, corrects the row, then sends it.
  mocks.timeUp = true;
  mocks.submit = submitAnswer();
  await fireOnline(page);
  await expect.poll(() => statuses(page)).toEqual(['confirmed']);
  const sent = mocks.batches.at(-1)![0]!; // the batch the server confirmed
  const stepDiff = Math.abs(
    Math.floor(Date.parse(sent.scannedAt) / 30_000) - Math.floor(Date.now() / 30_000),
  );
  expect(stepDiff).toBeLessThanOrEqual(1);
});

// ---------------------------------------------------------------------------------------------
// Blind spot: Safari 7-day eviction / install prompt
// ---------------------------------------------------------------------------------------------
test.describe('iPhone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });

  test('Safari tab: install banner shows and stays dismissed after a restart', async ({ page }) => {
    await mockSupabase(page);
    await startWithChild(page);
    await expect(page.getByTestId('ios-banner')).toBeVisible();
    await page.getByTestId('ios-banner').getByRole('button').click();
    await page.reload();
    await expect(page.getByTestId('streak-current')).toBeVisible();
    await expect(page.getByTestId('ios-banner')).toHaveCount(0);
  });

  test('installed to the Home Screen (standalone): no install banner at all', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    });
    await mockSupabase(page);
    await startWithChild(page);
    await expect(page.getByTestId('streak-current')).toBeVisible();
    await expect(page.getByTestId('ios-banner')).toHaveCount(0);
  });
});

test('Android Chrome: no iOS install banner', async ({ page }) => {
  await mockSupabase(page);
  await startWithChild(page);
  await expect(page.getByTestId('ios-banner')).toHaveCount(0);
});

test('7 offline days: scanning works until the 7th day, pending days survive, and sync after reconnect', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  await scanAndGoHome(page); // server down (503): the day is pending
  expect(await statuses(page)).toEqual(['pending']);

  mocks.timeUp = false;
  mocks.submit = () => 'abort';

  // 6 days 23 h after the last sync: still allowed (not blocked, no banner).
  await setMeta(page, 'lastSyncAt', Date.now() - (7 * DAY - 3_600_000));
  await page.reload();
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await expect(page.getByTestId('sync-reminder')).toHaveCount(0);
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toHaveCount(0);
  await page.getByRole('button', { name: /back/i }).click(); // camera help (no camera in CI) or scan screen

  // 7 days + 1 h: blocked and reminded, but the pending day is still on the phone and counted.
  await setMeta(page, 'lastSyncAt', Date.now() - (7 * DAY + 3_600_000));
  await page.reload();
  await expect(page.getByTestId('sync-reminder')).toBeVisible();
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await expect(page.getByTestId('streak-current')).toHaveText('1');
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toBeVisible();
  expect(await statuses(page)).toEqual(['pending']);

  // Back online: one tap and the old pending day is confirmed.
  mocks.timeUp = true;
  mocks.submit = submitAnswer();
  await page.getByTestId('sync-retry').click();
  await expect(page.getByTestId('sync-blocked')).toHaveCount(0);
  await expect.poll(() => statuses(page)).toEqual(['confirmed']);
  expect(typeof (await getMeta(page, 'lastSyncAt'))).toBe('number');
});

test('fresh install that never reached the server: the 7 days count from the first launch', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  mocks.timeUp = false;
  mocks.submit = () => 'abort';
  await setMeta(page, 'firstSeenAt', Date.now() - 8 * DAY);
  await page.evaluate(async () => {
    // forget any successful sync
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const tx = idb.transaction('meta', 'readwrite');
    tx.objectStore('meta').delete('lastSyncAt');
    await new Promise((res) => (tx.oncomplete = res));
    idb.close();
  });
  await page.reload();
  await expect(page.getByTestId('sync-reminder')).toBeVisible();
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toBeVisible();
});

test('opening the app on day 8 WITH a connection syncs at once: no reminder, scanning works', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.submit = submitAnswer();
  await startWithChild(page);
  await setMeta(page, 'lastSyncAt', Date.now() - 8 * DAY);
  await page.reload();
  await expect(page.getByTestId('streak-current')).toBeVisible();
  await expect
    .poll(async () => ((await getMeta(page, 'lastSyncAt')) as number) > Date.now() - DAY)
    .toBe(true);
  await expect(page.getByTestId('sync-reminder')).toHaveCount(0);
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toHaveCount(0);
});

// ---------------------------------------------------------------------------------------------
// Blind spot: double scan
// ---------------------------------------------------------------------------------------------
test('double scan: two scans fired in the same instant make exactly one attendance', async ({
  page,
}) => {
  await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await page.waitForFunction(() => typeof window.__rijalScan === 'function');
  await page.evaluate(
    ([a, b]) => {
      window.__rijalScan!(a!);
      window.__rijalScan!(b!);
    },
    [mosqueQR(MOSQUE_ID, 1234567), mosqueQR(MOSQUE_ID, 1234568)],
  );
  await expect(page.getByTestId('celebration')).toBeVisible();
  expect(await rows(page)).toHaveLength(1);
  await page.getByTestId('done-home').click();
  await expect(page.getByTestId('streak-total')).toHaveText('1');
});

test('double scan: a second scan after the server already confirmed the day is "already counted"', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  // No `date` in the answer: helpers.submitAnswer() uses the UTC date of scannedAt, which differs from the
  // mosque date for an hour around 00:00 UTC (a harness artefact, the real server uses localDateFor).
  mocks.submit = (scans) => ({
    status: 200,
    body: { serverNow: Date.now(), results: scans.map((s) => ({ id: s.id, status: 'confirmed' })) },
  });
  await startWithChild(page);
  await scanAndGoHome(page);
  await expect.poll(() => statuses(page)).toEqual(['confirmed']);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234999));
  await expect(page.getByTestId('already-counted')).toBeVisible();
  expect(await rows(page)).toHaveLength(1);
});

// Fixed in C-10 (D-2): a day the server rejected (bad_code, outside_window, unknown_mosque...) no longer
// counts as "already counted": scanning again in the same window records a new pending day, and the
// rejected row is kept for history.
test('rejected day: scanning again in the same window records a new pending day', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.submit = rejectAll('bad_code');
  await startWithChild(page);
  await scanAndGoHome(page);
  await expect.poll(() => statuses(page)).toEqual(['rejected']);
  mocks.submit = submitDown;
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234600));
  await expect(page.getByTestId('celebration')).toBeVisible({ timeout: 3_000 });
  expect((await statuses(page)).sort()).toEqual(['pending', 'rejected']);
});

// ---------------------------------------------------------------------------------------------
// Blind spots: failed sync + siblings on one phone
// ---------------------------------------------------------------------------------------------
async function twoChildren(page: Page) {
  await startWithChild(page, 'Yusuf');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('add-child').click();
  await addChild(page, 'Omar', 'Ahmed', '9');
  await expect(page.getByTestId('child-tab-Yusuf')).toBeVisible();
}

test('failed sync in every flavour keeps both siblings pending; a partial answer settles only the answered row', async ({
  page,
}) => {
  test.slow(); // seven server flavours in one flow; WebKit under parallel load needs the time
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await twoChildren(page);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('who-Yusuf').check();
  await page.getByTestId('who-Omar').check();
  await page.getByTestId('who-confirm').click();
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();
  expect(await statuses(page)).toEqual(['pending', 'pending']);
  const syncedBefore = await getMeta(page, 'lastSyncAt'); // set by the clean start-up sync

  const flavours: Array<[string, SubmitHandler]> = [
    ['HTTP 500', () => ({ status: 500, body: { error: 'boom' } })],
    ['HTTP 401', () => ({ status: 401, body: { error: 'unauthorized' } })],
    ['network error', () => 'abort'],
    ['malformed 200 body', () => ({ status: 200, body: { nope: true } })],
    ['empty result list', () => ({ status: 200, body: { results: [] } })],
    [
      'rows answered with server_error',
      (scans) => ({
        status: 200,
        body: {
          results: scans.map((s) => ({ id: s.id, status: 'rejected', reason: 'server_error' })),
        },
      }),
    ],
  ];
  for (const [label, handler] of flavours) {
    mocks.submit = handler;
    const before = mocks.batches.length;
    await fireOnline(page);
    await expect.poll(() => mocks.batches.length, { message: label }).toBeGreaterThan(before);
    expect(await statuses(page), label).toEqual(['pending', 'pending']);
  }
  expect(await getMeta(page, 'lastSyncAt')).toBe(syncedBefore);

  // The server answers for the first row only: that one is confirmed, the other waits.
  mocks.submit = (scans) => ({
    status: 200,
    body: {
      serverNow: Date.now(),
      results: [{ id: scans[0]!.id, status: 'confirmed', date: scans[0]!.scannedAt.slice(0, 10) }],
    },
  });
  const before = mocks.batches.length;
  await fireOnline(page);
  await expect.poll(() => mocks.batches.length).toBeGreaterThan(before);
  await expect.poll(async () => (await statuses(page)).sort()).toEqual(['confirmed', 'pending']);
  expect(await getMeta(page, 'lastSyncAt')).toBe(syncedBefore); // not a clean sync yet

  mocks.submit = submitAnswer();
  await fireOnline(page);
  await expect.poll(async () => (await statuses(page)).sort()).toEqual(['confirmed', 'confirmed']);
  await expect.poll(async () => (await getMeta(page, 'lastSyncAt')) !== syncedBefore).toBe(true);
});

test('siblings: a second scan with both chosen counts only the child who is missing', async ({
  page,
}) => {
  await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await twoChildren(page);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('who-Yusuf').check();
  await page.getByTestId('who-confirm').click();
  await page.getByTestId('done-home').click();
  expect(await rows(page)).toHaveLength(1);

  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234700));
  await page.getByTestId('who-Yusuf').check();
  await page.getByTestId('who-Omar').check();
  await page.getByTestId('who-confirm').click();
  await expect(page.getByTestId('celebration')).toBeVisible();
  const all = await rows(page);
  expect(all).toHaveLength(2);
  expect(new Set(all.map((r) => r.childId)).size).toBe(2);
});

// ---------------------------------------------------------------------------------------------
// Realistic failure: scans of a child that is not on the server yet
// ---------------------------------------------------------------------------------------------
test('scan of a child not yet uploaded is held back, then uploaded first and confirmed', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  let childInsertFails = true;
  await page.route('**/rest/v1/children**', async (route) => {
    if (route.request().method() === 'POST' && childInsertFails) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ code: 'XX000', message: 'down' }),
      });
      return;
    }
    await route.fallback();
  });
  mocks.submit = submitAnswer();
  await startWithChild(page);
  await scanAndGoHome(page);
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await page.waitForTimeout(1500); // let the start-up and post-scan syncs run
  expect(mocks.batches).toHaveLength(0); // no scan of an unknown child is sent
  expect(await statuses(page)).toEqual(['pending']);

  childInsertFails = false;
  await fireOnline(page);
  await expect.poll(() => statuses(page)).toEqual(['confirmed']);
  const urls = mocks.requests.map((r) => `${r.method} ${r.url}`);
  const childPost = urls.findIndex((u) => u.startsWith('POST') && u.includes('/rest/v1/children'));
  const submit = urls.findIndex((u) => u.includes('/functions/v1/submit-scans'));
  expect(childPost).toBeGreaterThanOrEqual(0);
  expect(submit).toBeGreaterThan(childPost);
});

// ---------------------------------------------------------------------------------------------
// Blind spot: day boundary and DST, through the app (device zone differs from the mosque zone)
// ---------------------------------------------------------------------------------------------
interface DayCase {
  name: string;
  mosque: Omit<MockMosque, 'id' | 'name'>;
  deviceZone: string;
  at: string;
  expectDate: string;
}
const DAY_CASES: DayCase[] = [
  {
    name: 'New York fall-back day, phone set to UTC+14 (device date is a day later)',
    mosque: { time_zone: 'America/New_York', fajr_time: '06:00' },
    deviceZone: 'Pacific/Kiritimati',
    at: '2026-11-01T10:30:00Z',
    expectDate: '2026-11-01',
  },
  {
    name: 'Paris spring-forward day, phone set to Los Angeles (device date is the day before)',
    mosque: { time_zone: 'Europe/Paris', fajr_time: '05:45' },
    deviceZone: 'America/Los_Angeles',
    at: '2026-03-29T03:30:00Z',
    expectDate: '2026-03-29',
  },
  {
    name: 'Fajr 00:30, scan at 23:50 before midnight belongs to the next date',
    mosque: { time_zone: 'UTC', fajr_time: '00:30' },
    deviceZone: 'UTC',
    at: '2026-06-10T23:50:00Z',
    expectDate: '2026-06-11',
  },
];
for (const c of DAY_CASES) {
  test.describe(c.name, () => {
    test.use({ timezoneId: c.deviceZone });
    test('the attendance date is the MOSQUE date', async ({ page }) => {
      const mocks = await mockSupabase(page, [{ id: MOSQUE_ID, name: 'Tester', ...c.mosque }]);
      mocks.timeUp = false; // the fake server clock is real time; here the phone clock is pinned
      await page.clock.setFixedTime(new Date(c.at));
      await startWithChild(page);
      await scanAndGoHome(page);
      const [row] = await rows(page);
      expect(row!.date).toBe(c.expectDate);
      await expect(page.getByTestId('day-pending')).toHaveCount(1);
    });
  });
}

test('Fajr 00:30: a scan at 23:50 and another at 00:20 are one attendance', async ({ page }) => {
  const mocks = await mockSupabase(page, [
    { id: MOSQUE_ID, name: 'Tester', time_zone: 'UTC', fajr_time: '00:30' },
  ]);
  mocks.timeUp = false;
  await page.clock.setFixedTime(new Date('2026-06-10T23:50:00Z'));
  await startWithChild(page);
  await scanAndGoHome(page);
  await page.clock.setFixedTime(new Date('2026-06-11T00:20:00Z'));
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234800));
  await expect(page.getByTestId('already-counted')).toBeVisible();
  expect(await rows(page)).toHaveLength(1);
});

// ---------------------------------------------------------------------------------------------
// Blind spot: camera permission denied
// ---------------------------------------------------------------------------------------------
test('camera: "not found" and "denied" both lead to the help screen; Back works; Try again recovers when allowed', async ({
  page,
  browserName,
}) => {
  await mockSupabase(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __cam: 'denied' | 'ok' };
    w.__cam = 'denied';
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => {
          if (w.__cam === 'denied')
            return Promise.reject(new DOMException('no', 'NotAllowedError'));
          const c = document.createElement('canvas');
          c.width = 320;
          c.height = 240;
          c.getContext('2d')!.fillRect(0, 0, 320, 240);
          return Promise.resolve(c.captureStream());
        },
        enumerateDevices: () =>
          Promise.resolve([{ kind: 'videoinput', deviceId: 'x', label: 'cam' }]),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('camera-help')).toBeVisible();
  // Not stuck: Back returns home and the app still works.
  await page.getByRole('button', { name: /back/i }).click();
  await expect(page.getByTestId('streak-current')).toBeVisible();
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('camera-help')).toBeVisible();
  // The user allows the camera in the phone settings and taps "Try again".
  await page.evaluate(() => ((window as unknown as { __cam: string }).__cam = 'ok'));
  await page.getByRole('button', { name: /try again|retry/i }).click();
  if (browserName === 'chromium') {
    await expect(page.getByTestId('camera-help')).toHaveCount(0);
    await expect(page.getByTestId('camera')).toBeVisible();
  }
});

// ---------------------------------------------------------------------------------------------
// Blind spot: Arabic names
// ---------------------------------------------------------------------------------------------
test('Arabic names: tashkeel is kept for display, on the card and in what is uploaded', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await page.addInitScript(() => localStorage.setItem('rijal.lang', 'ar'));
  await page.goto('/');
  await addChild(page, 'محمّد', 'عَبْد الله', '8');
  await expect(page.getByTestId('child-name')).toHaveText('محمّد');
  await expect
    .poll(() =>
      mocks.requests.some((r) => r.method === 'POST' && r.url.includes('/rest/v1/children')),
    )
    .toBe(true);
  const post = mocks.requests.find(
    (r) => r.method === 'POST' && r.url.includes('/rest/v1/children'),
  )!;
  expect(JSON.parse(post.body!)).toMatchObject({ first_name: 'محمّد', father_name: 'عَبْد الله' });
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('card-محمّد').click();
  await expect(page.getByTestId('card-name')).toHaveText('محمّد');
});

test('Arabic names: «محمّد» next to «محمد» with the same father warns, but does not block (D-8)', async ({
  page,
}) => {
  await mockSupabase(page);
  await page.addInitScript(() => localStorage.setItem('rijal.lang', 'ar'));
  await page.goto('/');
  await addChild(page, 'محمد', 'عبد الله', '8');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('add-child').click();
  await page.getByTestId('first-name').fill('محمّد');
  await page.getByTestId('wiz-next').click();
  await page.getByTestId('father-name').fill('علي');
  await expect(page.getByTestId('dup-warning')).toHaveCount(0); // another father: no warning
  await page.getByTestId('father-name').fill('عبدالله');
  await expect(page.getByTestId('dup-warning')).toBeVisible();
  await expect(page.getByTestId('dup-warning')).toContainText('محمّد');
  await page.getByTestId('wiz-next').click(); // only a warning: the wizard goes on
  await page.getByTestId('age-8').click();
  await page.getByTestId('wiz-next').click();
  await pickCountry(page, 'DZ');
  await page.getByTestId('wiz-next').click();
  await page.getByTestId('welcome-go').click();
  await expect(page.getByTestId('child-tab-محمد')).toBeVisible();
  await expect(page.getByTestId('child-tab-محمّد')).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Realistic failure: IndexedDB unavailable (very old iOS private mode, blocked storage)
// ---------------------------------------------------------------------------------------------
// Fixed in C-10 (D-5): when IndexedDB is unavailable, the start-up failure is caught and a friendly
// screen explains how to allow storage (ar/en/fr), instead of an empty <main> forever.
for (const [lang, text] of [
  ['en', 'private browsing'],
  ['ar', 'التصفح الخاص'],
  ['fr', 'navigation privée'],
] as const) {
  test(`storage blocked (${lang}): a clear message, not a blank screen`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'WebKit does not let a script hide indexedDB');
    await mockSupabase(page);
    await page.addInitScript((l) => {
      localStorage.setItem('rijal.lang', l);
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    }, lang);
    await page.goto('/');
    await expect(page.getByTestId('storage-blocked')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('storage-blocked')).toContainText(text);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.getByTestId('storage-retry')).toBeVisible();
  });
}
