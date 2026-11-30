// C-10: fixes for the C-06 tester pass and the owner items (D-3 undo, D-6 clean sync, D-9 first-scan
// primary mosque, D-10 mosque switch). Supabase is fully mocked (helpers.ts); nothing reaches a real project.
import { test, expect, type Page } from '@playwright/test';
import {
  addChild,
  makeMosque,
  mockSupabase,
  mosqueQR,
  scan,
  startWithChild,
  submitAnswer,
  type Mocks,
} from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';
const UNKNOWN_ID = '44444444-4444-4444-8444-444444444444';
const DAY = 86_400_000;

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('rijal.lang')) localStorage.setItem('rijal.lang', 'en');
  });
});

/** Runs `fn(store)` on one object store of the family database (readwrite) and returns its result. */
async function idb<T>(page: Page, store: string, fn: string, arg?: unknown): Promise<T> {
  return page.evaluate(
    async ([name, body, a]) => {
      const open = indexedDB.open('rijal-family');
      const db: IDBDatabase = await new Promise((res, rej) => {
        open.onsuccess = () => res(open.result);
        open.onerror = () => rej(open.error);
      });
      const tx = db.transaction(name as string, 'readwrite');
      const os = tx.objectStore(name as string);
      const req = new Function('os', 'a', body as string)(os, a) as IDBRequest | undefined;
      const out = req
        ? await new Promise((res, rej) => {
            req.onsuccess = () => res(req.result);
            req.onerror = () => rej(req.error);
          })
        : undefined;
      await new Promise((res) => (tx.oncomplete = res));
      db.close();
      return out as T;
    },
    [store, fn, arg] as const,
  );
}

interface Row {
  id: string;
  childId: string;
  mosqueId: string;
  date: string;
  status: string;
}
interface Kid {
  id: string;
  firstName: string;
  primaryMosqueId: string | null;
  primaryPending?: boolean;
  synced: boolean;
}

const rows = (page: Page) => idb<Row[]>(page, 'attendance', 'return os.getAll();');
const kids = (page: Page) => idb<Kid[]>(page, 'children', 'return os.getAll();');
const getMeta = async (page: Page, key: string) =>
  (await idb<{ value: unknown } | undefined>(page, 'meta', 'return os.get(a);', key))?.value;
const setMeta = (page: Page, key: string, value: unknown) =>
  idb(page, 'meta', 'os.put({ key: a[0], value: a[1] });', [key, value]);
const fireOnline = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));

/** PATCH requests that set a child's primary mosque, as `{ id, primary }`. */
function primaryPatches(mocks: Mocks) {
  return mocks.requests
    .filter((r) => r.method === 'PATCH' && r.url.includes('/rest/v1/children'))
    .map((r) => ({
      id: /id=eq\.([0-9a-f-]+)/.exec(decodeURIComponent(r.url))?.[1],
      primary: (JSON.parse(r.body ?? '{}') as { primary_mosque_id?: string | null })
        .primary_mosque_id,
    }));
}

async function twoChildren(page: Page) {
  await startWithChild(page, 'Yusuf');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('add-child').click();
  await addChild(page, 'Omar', 'Ahmed', '9');
  await expect(page.getByTestId('child-tab-Yusuf')).toBeVisible();
}

// ---------------------------------------------------------------------------------------------
// D-3: siblings can undo a wrong tick
// ---------------------------------------------------------------------------------------------
test('D-3: on the done screen, a wrongly ticked sibling is undone before anything is sent', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  mocks.submit = submitAnswer();
  await twoChildren(page);
  const sentBefore = mocks.batches.length;
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('who-Yusuf').check();
  await page.getByTestId('who-Omar').check();
  await page.getByTestId('who-confirm').click();
  await expect(page.getByTestId('celebration')).toBeVisible();
  expect(await rows(page)).toHaveLength(2);

  await page.getByTestId('undo-Omar').click();
  await expect(page.getByTestId('undo-Omar')).toHaveCount(0);
  await expect(page.getByTestId('done-streak')).toHaveCount(1);
  const [left] = await rows(page);
  const all = await kids(page);
  expect(left!.childId).toBe(all.find((k) => k.firstName === 'Yusuf')!.id);
  // Omar had no other day: the mosque link made by this scan is undone too.
  expect(all.find((k) => k.firstName === 'Omar')!.primaryMosqueId).toBeNull();

  // Leaving the screen sends only Yusuf's day.
  await page.getByTestId('done-home').click();
  await expect.poll(() => mocks.batches.length).toBeGreaterThan(sentBefore);
  expect(mocks.batches.slice(sentBefore).flat()).toHaveLength(1);
  await expect.poll(async () => (await rows(page)).map((r) => r.status)).toEqual(['confirmed']);
});

test('D-3: undoing the only child on the done screen returns home with nothing counted', async ({
  page,
}) => {
  await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('undo-Yusuf').click();
  await expect(page.getByTestId('streak-current')).toHaveText('0');
  expect(await rows(page)).toHaveLength(0);
});

test("D-3: on Home, today's pending scan can be undone (with a confirmation); a confirmed one cannot", async ({
  page,
  context,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await twoChildren(page);
  await context.setOffline(true);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('who-Yusuf').check();
  await page.getByTestId('who-Omar').check();
  await page.getByTestId('who-confirm').click();
  await page.getByTestId('done-home').click();

  await page.getByTestId('child-tab-Omar').click();
  await expect(page.getByTestId('streak-current')).toHaveText('1');
  await page.getByTestId('home-undo').click();
  await expect(page.getByTestId('undo-confirm')).toBeVisible();
  await page.getByTestId('undo-yes').click();
  await expect(page.getByTestId('streak-current')).toHaveText('0');
  await expect(page.getByTestId('home-undo')).toHaveCount(0);
  expect(await rows(page)).toHaveLength(1);

  // Yusuf's day is confirmed by the server: no undo any more.
  mocks.submit = submitAnswer();
  await context.setOffline(false);
  await page.getByTestId('child-tab-Yusuf').click();
  await expect(page.getByTestId('day-confirmed')).toHaveCount(1);
  await expect(page.getByTestId('home-undo')).toHaveCount(0);
  expect((await rows(page)).map((r) => r.status)).toEqual(['confirmed']);
});

test('D-3: Arabic undo texts, RTL', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('rijal.lang', 'ar'));
  await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page, 'يوسف');
  await context.setOffline(true);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('undo-يوسف')).toContainText('ألغِ التسجيل');
  await page.getByTestId('done-home').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('home-undo')).toContainText('إلغاء تسجيل اليوم');
});

// ---------------------------------------------------------------------------------------------
// D-6: a child refused for good does not keep the sync from being clean
// ---------------------------------------------------------------------------------------------
for (const [label, status, clean] of [
  ['a permanent 4xx refusal', 403, true],
  ['a 5xx failure', 500, false],
] as const) {
  test(`D-6: a held-back child after ${label} ${clean ? 'does not block' : 'still blocks'} a clean sync`, async ({
    page,
  }) => {
    const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
    mocks.submit = submitAnswer();
    await page.route('**/rest/v1/children**', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ code: status === 403 ? '42501' : 'XX000', message: 'no' }),
        });
        return;
      }
      await route.fallback();
    });
    await startWithChild(page);
    await page.getByTestId('scan-button').click();
    await scan(page, mosqueQR(MOSQUE_ID));
    await page.getByTestId('done-home').click();
    await page.waitForTimeout(1000); // let the post-scan sync finish
    const old = Date.now() - 6 * DAY;
    await setMeta(page, 'lastSyncAt', old);
    await page.reload();
    await expect(page.getByTestId('streak-current')).toHaveText('1');
    await fireOnline(page);
    await page.waitForTimeout(1500);
    expect(mocks.batches).toHaveLength(0); // the unknown child's scan is never sent
    expect((await rows(page)).map((r) => r.status)).toEqual(['pending']); // and never lost
    if (clean) {
      await expect
        .poll(async () => ((await getMeta(page, 'lastSyncAt')) as number) > old)
        .toBe(true);
    } else {
      expect(await getMeta(page, 'lastSyncAt')).toBe(old);
    }
  });
}

// ---------------------------------------------------------------------------------------------
// D-9: the first scan links the child to the mosque, reliably
// ---------------------------------------------------------------------------------------------
test('D-9: first scan of an UNcached mosque, offline: the child is linked at once and the link is pushed later', async ({
  page,
  context,
}) => {
  const mocks = await mockSupabase(page, []); // the mosque is not readable/cached
  await startWithChild(page);
  await context.setOffline(true);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(UNKNOWN_ID));
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();
  const [kid] = await kids(page);
  expect(kid!.primaryMosqueId).toBe(UNKNOWN_ID);
  expect(kid!.primaryPending).toBe(true);
  expect(primaryPatches(mocks)).toHaveLength(0);

  await context.setOffline(false);
  await expect
    .poll(() => primaryPatches(mocks))
    .toContainEqual({ id: kid!.id, primary: UNKNOWN_ID });
  await expect.poll(async () => (await kids(page))[0]!.primaryPending).toBe(false);
});

test('D-9: a failed push (5xx) is retried on the next sync until the server has it', async ({
  page,
}) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  let patchFails = true;
  await page.route('**/rest/v1/children**', async (route) => {
    if (route.request().method() === 'PATCH' && patchFails) {
      mocks.requests.push({ method: 'PATCH-FAILED', url: route.request().url(), body: null });
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ message: 'down' }),
      });
      return;
    }
    await route.fallback();
  });
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await page.getByTestId('done-home').click();
  await expect
    .poll(() => mocks.requests.filter((r) => r.method === 'PATCH-FAILED').length)
    .toBeGreaterThan(0);
  expect((await kids(page))[0]!.primaryPending).toBe(true);

  patchFails = false;
  await fireOnline(page);
  await expect.poll(async () => (await kids(page))[0]!.primaryPending).toBe(false);
  expect(primaryPatches(mocks).at(-1)!.primary).toBe(MOSQUE_ID);
});

// ---------------------------------------------------------------------------------------------
// D-10: automatic primary mosque switch after 14 confirmed days elsewhere (D21)
// ---------------------------------------------------------------------------------------------
for (const days of [14, 13]) {
  test(`D-10: ${days} confirmed days at another mosque ${days >= 14 ? 'switch' : 'do not switch'} the primary mosque`, async ({
    page,
  }) => {
    const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
    await startWithChild(page);
    const [kid] = await kids(page);
    await idb(
      page,
      'children',
      'os.put(Object.assign(a[0], { primaryMosqueId: a[1], primaryPending: false }));',
      [kid, MOSQUE_ID],
    );
    // One confirmed day at the primary, then `days` confirmed days at another mosque.
    const base = Date.parse('2026-10-01T05:00:00Z');
    const seed = [
      { mosqueId: MOSQUE_ID, at: base },
      ...Array.from({ length: days }, (_, i) => ({ mosqueId: OTHER_ID, at: base + (i + 1) * DAY })),
    ].map((d, i) => ({
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      childId: kid!.id,
      mosqueId: d.mosqueId,
      date: new Date(d.at).toISOString().slice(0, 10),
      source: 'child_scan',
      scannedAt: new Date(d.at).toISOString(),
      totpStep: 1,
      totpCode: 'X',
      status: 'confirmed',
    }));
    await idb(page, 'attendance', 'for (const r of a) os.put(r);', seed);
    await fireOnline(page);
    if (days >= 14) {
      await expect.poll(async () => (await kids(page))[0]!.primaryMosqueId).toBe(OTHER_ID);
      await expect
        .poll(() => primaryPatches(mocks))
        .toContainEqual({ id: kid!.id, primary: OTHER_ID });
      await expect.poll(async () => (await kids(page))[0]!.primaryPending).toBe(false);
    } else {
      await page.waitForTimeout(1500);
      expect((await kids(page))[0]!.primaryMosqueId).toBe(MOSQUE_ID);
      expect(primaryPatches(mocks).filter((p) => p.primary === OTHER_ID)).toHaveLength(0);
    }
  });
}
