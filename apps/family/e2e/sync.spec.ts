import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import {
  makeMosque,
  mockSupabase,
  mosqueQR,
  scan,
  startWithChild,
  submitAnswer,
  type SubmitHandler,
} from './helpers';

// C-06: offline sync queue, per-row answers, retry with backoff, 7-day rule, update prompt.
const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const DAY = 86_400_000;
const SW_FILE = resolve('apps/family/dist/sw.js'); // served by `vite preview` (cwd = repo root)

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('rijal.lang')) localStorage.setItem('rijal.lang', 'en');
  });
});

const rejectAll =
  (reason: string): SubmitHandler =>
  (scans) => ({
    status: 200,
    body: {
      serverNow: Date.now(),
      results: scans.map((s) => ({ id: s.id, status: 'rejected', reason })),
    },
  });

/** Status of every attendance row in IndexedDB. */
async function rowStatuses(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const rows = await new Promise<{ status: string }[]>((res) => {
      const r = idb.transaction('attendance').objectStore('attendance').getAll();
      r.onsuccess = () => res(r.result as { status: string }[]);
    });
    idb.close();
    return rows.map((r) => r.status);
  });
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

async function scanAndGoHome(page: Page) {
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();
}

test('scan offline → pending shown → back online → confirmed', async ({ page, context }) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  await context.setOffline(true);
  await scanAndGoHome(page);
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await expect(page.getByTestId('day-pending')).toHaveCount(1);
  expect(await rowStatuses(page)).toEqual(['pending']);

  mocks.submit = submitAnswer();
  await context.setOffline(false); // fires `online` → clock, mosques, queue
  await expect(page.getByTestId('day-confirmed')).toHaveCount(1);
  await expect(page.getByTestId('pending-cloud')).toHaveCount(0);
  await expect(page.getByTestId('streak-current')).toHaveText('1');
  expect(await rowStatuses(page)).toEqual(['confirmed']);

  // The request matches the contract: code + step + time, never a secret.
  const sent = mocks.batches.at(-1)!;
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    mosqueId: MOSQUE_ID,
    totpCode: 'ABCDEFGHIJKLM',
    source: 'child_scan',
  });
  expect(typeof sent[0]!.totpStep).toBe('number');
  // The `time` function was called on start / online (clock offset).
  expect(mocks.requests.some((r) => r.url.includes('/functions/v1/time'))).toBe(true);
});

test('cached mosque settings are refreshed on start', async ({ page }) => {
  const mosque = makeMosque(MOSQUE_ID, true);
  const mocks = await mockSupabase(page, [mosque]);
  await startWithChild(page);
  await scanAndGoHome(page); // caches the mosque
  // The imam moves Fajr 12 hours away; the next start refreshes the cached copy.
  Object.assign(mosque, makeMosque(MOSQUE_ID, false));
  await page.reload();
  await expect
    .poll(() => mocks.requests.some((r) => r.method === 'GET' && r.url.includes('id=in.')))
    .toBe(true);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234568));
  await expect(page.getByTestId('outside-window')).toBeVisible();
});

test('a rejected row is marked rejected, not counted, and kept on the phone', async ({ page }) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.submit = rejectAll('bad_code');
  await startWithChild(page);
  await scanAndGoHome(page);
  await expect.poll(() => rowStatuses(page)).toEqual(['rejected']);
  await expect(page.getByTestId('pending-cloud')).toHaveCount(0);
  await expect(page.getByTestId('day-pending')).toHaveCount(0);
  await expect(page.getByTestId('streak-total')).toHaveText('0');
});

test('server_error keeps the row pending; a failed sync retries with backoff, even after a restart', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.submit = rejectAll('server_error');
  await startWithChild(page);
  await scanAndGoHome(page);
  await expect.poll(() => mocks.batches.length).toBeGreaterThanOrEqual(1);
  expect(await rowStatuses(page)).toEqual(['pending']);

  // Server down (network error), and the app is restarted: the pending day survives.
  mocks.submit = () => 'abort';
  const beforeRestart = mocks.batches.length;
  await page.reload();
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await expect.poll(() => mocks.batches.length).toBeGreaterThan(beforeRestart); // start-up try
  expect(await rowStatuses(page)).toEqual(['pending']);

  // Server back: the next automatic retry (backoff ≈ 10 s; no reload, no `online`) confirms it.
  const failed = mocks.batches.length;
  mocks.submit = submitAnswer();
  await expect(page.getByTestId('day-confirmed')).toHaveCount(1, { timeout: 25_000 });
  expect(mocks.batches.length).toBe(failed + 1);
  expect(await rowStatuses(page)).toEqual(['confirmed']);
});

test('7-day rule: daily reminder banner and no new scans until synced', async ({ page }) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  // Offline for 8 days: the server cannot be reached and the last sync is old.
  mocks.timeUp = false;
  mocks.submit = () => 'abort';
  await setMeta(page, 'lastSyncAt', Date.now() - 8 * DAY);
  await page.reload();

  const banner = page.getByTestId('sync-reminder');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('Connect to the internet to keep your streak');

  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toBeVisible();
  await expect(page.getByTestId('sync-days')).toHaveText('Last connected 8 days ago');
  // The camera path (test hook) is blocked too: nothing is stored.
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('celebration')).toHaveCount(0);
  expect(await rowStatuses(page)).toEqual([]);

  // Arabic: RTL and the Arabic plural for 8 days.
  await page.evaluate(() => localStorage.setItem('rijal.lang', 'ar'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(banner).toContainText('اتصل بالإنترنت لتحافظ على سلسلتك');
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toContainText('اتصل بالإنترنت لتحافظ على سلسلتك');
  await expect(page.getByTestId('sync-days')).toHaveText('آخر اتصال قبل 8 أيام');
  await page.getByTestId('sync-blocked-back').click();

  // Dismissed for today: stays hidden after a restart.
  await page.getByTestId('sync-reminder-close').click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('streak-current')).toBeVisible();
  await expect(banner).toHaveCount(0);

  // Still blocked after the restart; back online, "try again" syncs and scanning works again.
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('sync-blocked')).toBeVisible();
  mocks.timeUp = true;
  await page.getByTestId('sync-retry').click();
  await expect(page.getByTestId('sync-blocked')).toHaveCount(0);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('celebration')).toBeVisible();
});

test.describe('service worker update', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the "new version" prompt reloads without losing pending days', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'service worker updates are only reliable in Chromium here',
    );
    test.skip(!existsSync(SW_FILE), 'needs the built app (npm run build -w apps/family)');
    await mockSupabase(context, [makeMosque(MOSQUE_ID, true)]);
    const original = readFileSync(SW_FILE, 'utf8');
    test
      .info()
      .attach('note', { body: 'dist/sw.js is changed during this test and restored after' });
    try {
      await startWithChild(page);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
      await page.reload(); // like any later visit: the page is now controlled by the worker
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      await scanAndGoHome(page);
      await expect(page.getByTestId('pending-cloud')).toBeVisible();

      // A new deploy: the server now serves a byte-different sw.js.
      writeFileSync(
        SW_FILE,
        `${original}
// next version ${Date.now()}
`,
      );
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.update()));
      const prompt = page.getByTestId('update-prompt');
      await expect(prompt).toBeVisible({ timeout: 20_000 });
      await expect(prompt).toContainText('New version');
      // Nothing reloads on its own; the pending day is still there before and after the reload.
      expect(await rowStatuses(page)).toEqual(['pending']);
      await Promise.all([page.waitForEvent('load'), page.getByTestId('update-reload').click()]);
      await expect(page.getByTestId('pending-cloud')).toBeVisible();
      await expect(page.getByTestId('update-prompt')).toHaveCount(0);
      expect(await rowStatuses(page)).toEqual(['pending']);
    } finally {
      writeFileSync(SW_FILE, original);
    }
  });
});
