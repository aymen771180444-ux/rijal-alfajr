import { test, expect } from '@playwright/test';
import {
  addChild,
  makeMosque,
  mockSupabase,
  mosqueQR,
  pickCountry,
  scan,
  startWithChild,
} from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';

// Fresh context per test = fresh IndexedDB. No service worker, so page.route sees every request.
test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rijal.lang', 'en'));
});

test('onboarding, scan, celebration, pending cloud, then "already counted"', async ({ page }) => {
  const mocks = await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await page.goto('/');
  await expect(page.getByTestId('app-name')).toBeVisible();

  // Validation first
  await page.getByTestId('save-child').click();
  await expect(page.getByTestId('form-error')).toBeVisible();

  await addChild(page, 'Yusuf', 'Ahmed', '7');
  await expect(page.getByTestId('child-name')).toHaveText('Yusuf');
  await expect(page.getByTestId('streak-current')).toHaveText('0');

  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('celebration')).toBeVisible();
  await expect(page.getByTestId('done-streak')).toContainText('1');
  await expect(page.getByTestId('done-pending')).toBeVisible();
  await page.getByTestId('done-home').click();

  await expect(page.getByTestId('streak-current')).toHaveText('1');
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await expect(page.getByTestId('day-pending')).toHaveCount(1);

  // Second scan the same day: friendly message, no new row
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID, 1234568));
  await expect(page.getByTestId('already-counted')).toBeVisible();
  await page.getByTestId('already-home').click();
  await expect(page.getByTestId('streak-total')).toHaveText('1');

  // Backend contract: guardian row then child row were sent (best effort), without any secret
  const posts = mocks.requests.filter((r) => r.method === 'POST').map((r) => r.url);
  expect(posts.some((u) => u.includes('/rest/v1/guardians'))).toBe(true);
  const childPost = mocks.requests.find(
    (r) => r.method === 'POST' && r.url.includes('/rest/v1/children'),
  );
  expect(childPost).toBeTruthy();
  expect(JSON.parse(childPost!.body!)).toMatchObject({
    first_name: 'Yusuf',
    father_name: 'Ahmed',
    age: 7,
    country: 'DZ',
  });
});

test('siblings: "who came today?" chooser stores only the chosen children', async ({ page }) => {
  await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
  await startWithChild(page, 'Yusuf');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('add-child').click();
  await addChild(page, 'Omar', 'Ahmed', '9');
  await expect(page.getByTestId('child-tab-Yusuf')).toBeVisible();

  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('who-came')).toBeVisible();
  await expect(page.getByTestId('who-confirm')).toBeDisabled();
  await page.getByTestId('who-Omar').check();
  await page.getByTestId('who-confirm').click();
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();

  await expect(page.getByTestId('child-name')).toHaveText('Omar');
  await expect(page.getByTestId('streak-current')).toHaveText('1');
  await page.getByTestId('child-tab-Yusuf').click();
  await expect(page.getByTestId('child-name')).toHaveText('Yusuf');
  await expect(page.getByTestId('streak-current')).toHaveText('0');
});

test('outside the Fajr window: gentle message and nothing stored', async ({ page }) => {
  await mockSupabase(page, [makeMosque(MOSQUE_ID, false)]);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID));
  await expect(page.getByTestId('outside-window')).toBeVisible();
  await page.getByTestId('outside-back').click();
  await expect(page.getByTestId('streak-total')).toHaveText('0');
  await expect(page.getByTestId('pending-cloud')).toHaveCount(0);
});

test('a pocket-card QR is rejected kindly; garbage too', async ({ page }) => {
  await mockSupabase(page);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await scan(page, 'RAFC1|33333333-3333-4333-8333-333333333333');
  await expect(page.getByTestId('scan-notice')).toHaveAttribute('data-kind', 'card');
  await scan(page, 'hello');
  await expect(page.getByTestId('scan-notice')).toHaveAttribute('data-kind', 'invalid');
  await expect(page.getByTestId('celebration')).toHaveCount(0);
});

test('pocket card shows the QR (RAFC1) and the first name only', async ({ page }) => {
  await mockSupabase(page);
  await startWithChild(page, 'Yusuf');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('card-Yusuf').click();
  const qr = page.getByTestId('card-qr');
  await expect(qr).toBeVisible();
  await expect(qr).toHaveAttribute('data-payload', /^RAFC1\|[0-9a-f-]{36}$/);
  await expect(page.getByTestId('card-name')).toHaveText('Yusuf');
  await expect(page.getByTestId('pocket-card')).not.toContainText('Ahmed');
  const box = await qr.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(113); // 3 cm at 96 dpi = 113 px
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('card-print')).toBeHidden();
  await expect(qr).toBeVisible();
});

test('offline: the scan is still stored as pending', async ({ page, context }) => {
  await mockSupabase(page);
  await startWithChild(page);
  await context.setOffline(true);
  await page.getByTestId('scan-button').click();
  await scan(page, mosqueQR(MOSQUE_ID)); // unknown mosque offline: stored with the device date
  await expect(page.getByTestId('celebration')).toBeVisible();
  await page.getByTestId('done-home').click();
  await expect(page.getByTestId('streak-current')).toHaveText('1');
  await expect(page.getByTestId('pending-cloud')).toBeVisible();
  await context.setOffline(false);
});

test('streak broken: comfort message and record, no shame', async ({ page }) => {
  await mockSupabase(page);
  await startWithChild(page);
  // Seed three old days ending 3 days ago directly into IndexedDB.
  await page.evaluate(async () => {
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const child = await new Promise<{ id: string }>((res) => {
      const r = idb.transaction('children').objectStore('children').getAll();
      r.onsuccess = () => res(r.result[0]);
    });
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    const tx = idb.transaction('attendance', 'readwrite');
    [3, 4, 5].forEach((n, i) =>
      tx.objectStore('attendance').add({
        id: `seed-${i}`,
        childId: child.id,
        mosqueId: 'm',
        date: day(n),
        source: 'child_scan',
        scannedAt: new Date().toISOString(),
        status: 'confirmed',
      }),
    );
    await new Promise((res) => (tx.oncomplete = res));
  });
  await page.reload();
  await expect(page.getByTestId('streak-current')).toHaveText('0');
  await expect(page.getByTestId('streak-longest')).toHaveText('3');
  await expect(page.getByTestId('comfort')).toContainText('3');
});

test('camera blocked: help screen with iPhone and Android steps', async ({ page }) => {
  await mockSupabase(page);
  await page.addInitScript(() => {
    const err = new DOMException('denied', 'NotAllowedError');
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: () => Promise.reject(err),
        enumerateDevices: () => Promise.resolve([]),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
      configurable: true,
    });
  });
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  const help = page.getByTestId('camera-help');
  await expect(help).toBeVisible();
  await expect(help).toContainText('iPhone');
  await expect(help).toContainText('Android');
});

test.describe('iPhone in Safari', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  test('shows a dismissible Add to Home Screen banner', async ({ page }) => {
    await mockSupabase(page);
    await startWithChild(page);
    await expect(page.getByTestId('ios-banner')).toBeVisible();
    await page.getByTestId('ios-banner').getByRole('button').click();
    await expect(page.getByTestId('ios-banner')).toHaveCount(0);
  });
});

test('delete local data asks for confirmation', async ({ page }) => {
  await mockSupabase(page);
  await startWithChild(page);
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('delete-data').click();
  await expect(page.getByTestId('delete-confirm')).toBeVisible();
  await page.getByTestId('delete-yes').click();
  await expect(page.getByTestId('save-child')).toBeVisible();
  await expect(page.getByTestId('first-name')).toHaveValue('');
});

test('age chips: one choice at a time, validation needs an age', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.getByTestId('first-name').fill('Yusuf');
  await page.getByTestId('father-name').fill('Ahmed');
  await pickCountry(page, 'DZ');
  await page.getByTestId('save-child').click();
  await expect(page.getByTestId('form-error')).toContainText('age');
  await page.getByTestId('age-9').click();
  await expect(page.getByTestId('age-9')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('age-4').click();
  await expect(page.getByTestId('age-4')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('age-9')).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('save-child').click();
  await expect(page.getByTestId('child-name')).toHaveText('Yusuf');
});

test('country sheet: search in Arabic and Latin, flags, select closes and shows the choice', async ({
  page,
}) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.getByTestId('country').click();
  const sheet = page.getByTestId('country-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('role', 'dialog');
  await expect(sheet).toHaveAttribute('aria-modal', 'true');

  // Arabic search works from the English UI too (names in every language are searchable).
  await page.getByTestId('country-search').fill('جزا');
  const dz = page.getByTestId('country-option-DZ');
  await expect(dz).toBeVisible();
  await expect(dz.locator('[data-flag="DZ"] svg')).toBeVisible();
  await expect(page.getByTestId('country-option-MA')).toHaveCount(0);

  await page.getByTestId('country-search').fill('alg');
  await expect(dz).toContainText('Algeria');
  await page.getByTestId('country-search').fill('zzzz');
  await expect(page.getByTestId('country-empty')).toBeVisible();
  await page.getByTestId('country-search').fill('ALGÉ');
  await dz.click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('country')).toContainText('Algeria');
  await expect(page.getByTestId('country').locator('[data-flag="DZ"]')).toBeVisible();

  // Reopen: the chosen row has the checkmark; Esc closes without changing it.
  await page.getByTestId('country').click();
  await expect(page.getByTestId('country-option-DZ')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('country')).toContainText('Algeria');
});
