// Independent tester pass (C-06), part 2: service-worker update with pending days, a folded pocket card,
// RTL / small-phone layout in ar, en and fr. Supabase is fully mocked (helpers.ts).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import {
  addChild,
  makeMosque,
  mockSupabase,
  mosqueQR,
  scan,
  startWithChild,
  submitAnswer,
} from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_MOSQUE_ID = '44444444-4444-4444-8444-444444444444';

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

async function statuses(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const open = indexedDB.open('rijal-family');
    const idb: IDBDatabase = await new Promise((res, rej) => {
      open.onsuccess = () => res(open.result);
      open.onerror = () => rej(open.error);
    });
    const all = await new Promise<{ status: string }[]>((res) => {
      const r = idb.transaction('attendance').objectStore('attendance').getAll();
      r.onsuccess = () => res(r.result as { status: string }[]);
    });
    idb.close();
    return all.map((r) => r.status);
  });
}

// ---------------------------------------------------------------------------------------------
// Blind spot: app update while days are pending (does not touch dist/sw.js: the "new deploy" is
// served through a route, so it cannot race with the author's own update test)
// ---------------------------------------------------------------------------------------------
test.describe('service worker update', () => {
  test.use({ serviceWorkers: 'allow' });

  test('update prompt while days are pending: nothing reloads alone, the days survive, then they sync', async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'service worker updates are only reliable in Chromium');
    const mocks = await mockSupabase(context, [makeMosque(MOSQUE_ID, true)]);
    await startWithChild(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

    // A pending day, taken while the server is down.
    await page.getByTestId('scan-button').click();
    await scan(page, mosqueQR(MOSQUE_ID));
    await expect(page.getByTestId('celebration')).toBeVisible();
    await page.getByTestId('done-home').click();
    expect(await statuses(page)).toEqual(['pending']);

    // The "next deploy": the registration is given a new worker script URL (same bytes). The browser
    // installs it next to the running one and it waits, exactly like a real update. dist/ is not touched.
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js?deploy=2'));
    await expect(page.getByTestId('update-prompt')).toBeVisible({ timeout: 20_000 });
    expect(await statuses(page)).toEqual(['pending']);
    // Still on the home screen: the update did not interrupt anything.
    await expect(page.getByTestId('pending-cloud')).toBeVisible();

    // Accept the update, then let the server answer: the old pending day is confirmed by the NEW version.
    mocks.submit = submitAnswer();
    await Promise.all([page.waitForEvent('load'), page.getByTestId('update-reload').click()]);
    await expect(page.getByTestId('update-prompt')).toHaveCount(0);
    await expect.poll(() => statuses(page)).toEqual(['confirmed']);
    await expect(page.getByTestId('streak-current')).toHaveText('1');
    await expect(page.getByTestId('pending-cloud')).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------------------------
// Blind spot: dirty or folded paper card. QR level H, >= 3 cm when printed.
// The card the app draws is decoded again with the same decoder the phones use (qr-scanner) after
// fold creases, a shadow and dirt are painted over it.
// ---------------------------------------------------------------------------------------------
test('folded and dirty pocket card still decodes (level H) and prints at 3 cm or more', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'decoder worker check runs in Chromium only');
  await mockSupabase(page);
  const lib = readFileSync(resolve('node_modules/qr-scanner/qr-scanner.min.js'), 'utf8');
  const worker = readFileSync(resolve('node_modules/qr-scanner/qr-scanner-worker.min.js'), 'utf8');
  await page.route('**/__tester/qr-scanner.min.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: lib }),
  );
  await page.route('**/__tester/qr-scanner-worker.min.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: worker }),
  );
  await startWithChild(page, 'Yusuf');
  await page.getByTestId('guardian-gear').click();
  await page.getByTestId('card-Yusuf').click();
  const qr = page.getByTestId('card-qr');
  await expect(qr).toBeVisible();
  const payload = await qr.getAttribute('data-payload');

  const result = await page.evaluate(async (expected) => {
    const mod = await import(/* @vite-ignore */ '/__tester/qr-scanner.min.js');
    const QrScanner = mod.default;
    QrScanner.WORKER_PATH = '/__tester/qr-scanner-worker.min.js';
    const img = document.querySelector<HTMLImageElement>('[data-testid="card-qr"]')!;
    await img.decode();
    const out: Record<string, string> = {};
    const decode = async (c: HTMLCanvasElement) => {
      try {
        const r = await QrScanner.scanImage(c, { returnDetailedScanResult: true });
        return r.data;
      } catch (e) {
        return `ERROR ${String(e)}`;
      }
    };
    const fresh = (size: number) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, size, size);
      g.drawImage(img, 0, 0, size, size);
      return { c, g };
    };
    // 1. Clean control.
    out.clean = await decode(fresh(480).c);
    // 2. Folded in four: a light crease with a dark shadow edge, horizontal and vertical.
    {
      const { c, g } = fresh(480);
      for (const [x, y, w, h] of [
        [0, 236, 480, 7],
        [236, 0, 7, 480],
      ] as const) {
        g.fillStyle = 'rgba(235,235,235,0.9)';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        if (w > h) g.fillRect(x, y + h, w, 5);
        else g.fillRect(x + w, y, 5, h);
      }
      out.folded = await decode(c);
    }
    // 3. Dirt: deterministic smudges covering roughly 4 % of the code.
    {
      const { c, g } = fresh(480);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.fillStyle = 'rgba(90,70,40,0.85)';
      for (let i = 0; i < 24; i++) {
        const x = rnd() * 480;
        const y = rnd() * 480;
        const r = 6 + rnd() * 9;
        // keep clear of the three big corner squares: a card with a torn corner is a reprint, not dirt
        const corner = (x < 120 && y < 120) || (x > 360 && y < 120) || (x < 120 && y > 360);
        if (corner) continue;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      out.dirty = await decode(c);
    }
    // 4. A shadow across one corner of the card (phone held at an angle).
    {
      const { c, g } = fresh(480);
      const grad = g.createLinearGradient(0, 0, 480, 480);
      grad.addColorStop(0, 'rgba(0,0,0,0.0)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 480, 480);
      out.shadow = await decode(c);
    }
    out.expected = expected as string;
    return out;
  }, payload);

  expect(result.clean).toBe(result.expected);
  expect(result.folded).toBe(result.expected);
  expect(result.dirty).toBe(result.expected);
  expect(result.shadow).toBe(result.expected);

  // Printed size: at least 3 cm (= 113.4 CSS px at 96 dpi), in screen and print media alike.
  const box = await qr.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(113.4);
  await page.emulateMedia({ media: 'print' });
  const printed = await qr.boundingBox();
  expect(printed!.width).toBeGreaterThanOrEqual(113.4);
  expect(printed!.height).toBeGreaterThanOrEqual(113.4);
});

// ---------------------------------------------------------------------------------------------
// Blind spot: RTL. The author's screenshots are never compared; these are real layout assertions
// on a small phone (360 x 640) in ar, en and fr.
// ---------------------------------------------------------------------------------------------
test.describe('layout on a small phone', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  /** No horizontal scroll, and no visible element sticking out of the screen. */
  async function expectFits(page: Page, where: string) {
    const bad = await page.evaluate(() => {
      const w = window.innerWidth;
      const out: string[] = [];
      if (document.documentElement.scrollWidth > w + 1) out.push('page scrolls horizontally');
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed')
          continue;
        // Anything inside a deliberate horizontal scroller (the children strip) may extend past the edge.
        let scroller = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ox = getComputedStyle(p).overflowX;
          if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') scroller = true;
        }
        if (scroller) continue;
        if (r.right > w + 1 || r.left < -1) {
          out.push(
            `${el.tagName.toLowerCase()}${el.dataset.testid ? `[${el.dataset.testid}]` : ''}.${String(el.className).slice(0, 30)} ${Math.round(r.left)}..${Math.round(r.right)}`,
          );
        }
      }
      return out.slice(0, 6);
    });
    expect(bad, where).toEqual([]);
  }

  for (const lang of ['ar', 'en', 'fr'] as const) {
    test(`${lang}: dir, mirrored header, no overflow on every screen`, async ({ page }) => {
      await page.addInitScript((l) => localStorage.setItem('rijal.lang', l), lang);
      const open = makeMosque(MOSQUE_ID, true);
      const closed = { ...makeMosque(OTHER_MOSQUE_ID, false) };
      const mocks = await mockSupabase(page, [open, closed]);
      const rtl = lang === 'ar';
      const long = rtl ? 'عبد الرحمن بن محمّد' : 'Abdurrahman-Muhammad';
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
      await addChild(page, long, long, '12');
      await page.getByTestId('guardian-gear').click();
      await page.getByTestId('add-child').click();
      await addChild(page, rtl ? 'يوسف' : 'Yusuf', 'Ahmed', '5');

      // Home: the brand sits at the start, the gear at the end: mirrored in RTL.
      await expect(page.getByTestId('guardian-gear')).toBeVisible();
      const brand = await page.getByTestId('app-name').boundingBox();
      const gear = await page.getByTestId('guardian-gear').boundingBox();
      if (rtl) expect(brand!.x).toBeGreaterThan(gear!.x);
      else expect(brand!.x).toBeLessThan(gear!.x);
      await expectFits(page, `${lang} home`);

      // Week strip: Saturday first = at the start edge (right in RTL).
      const days = page.locator('[data-testid^="day-"][data-weekday]');
      const first = await days.nth(0).boundingBox();
      const last = await days.nth(6).boundingBox();
      if (rtl) expect(first!.x).toBeGreaterThan(last!.x);
      else expect(first!.x).toBeLessThan(last!.x);

      // Who came today?
      await page.getByTestId('scan-button').click();
      await scan(page, mosqueQR(MOSQUE_ID));
      await expect(page.getByTestId('who-came')).toBeVisible();
      await expectFits(page, `${lang} who`);
      await page.getByTestId(`who-${rtl ? 'يوسف' : 'Yusuf'}`).check();
      await page.getByTestId('who-confirm').click();
      await expect(page.getByTestId('celebration')).toBeVisible();
      await expectFits(page, `${lang} done`);
      await page.getByTestId('done-home').click();

      // Already counted, outside the window.
      await page.getByTestId('scan-button').click();
      await scan(page, mosqueQR(MOSQUE_ID, 1234900));
      await page.getByTestId(`who-${rtl ? 'يوسف' : 'Yusuf'}`).check();
      await page.getByTestId('who-confirm').click();
      await expect(page.getByTestId('already-counted')).toBeVisible();
      await expectFits(page, `${lang} already`);
      await page.getByTestId('already-home').click();
      await page.getByTestId('scan-button').click();
      await scan(page, mosqueQR(OTHER_MOSQUE_ID));
      await expect(page.getByTestId('outside-window')).toBeVisible();
      await expectFits(page, `${lang} outside`);
      await page.getByTestId('outside-back').click();

      // Guardian area and pocket card.
      await page.getByTestId('guardian-gear').click();
      await expectFits(page, `${lang} guardian`);
      await page.getByTestId(`card-${rtl ? 'يوسف' : 'Yusuf'}`).click();
      await expect(page.getByTestId('card-qr')).toBeVisible();
      await expectFits(page, `${lang} card`);
      await page.getByTestId('card-back').click();
      await page.getByTestId('guardian-gear').count(); // keep the page alive for the next steps
      await page.reload();

      // 7-day block screen, with its Arabic plural.
      mocks.timeUp = false;
      mocks.submit = () => 'abort';
      await page.evaluate(async () => {
        const o = indexedDB.open('rijal-family');
        const idb: IDBDatabase = await new Promise((res) => (o.onsuccess = () => res(o.result)));
        const tx = idb.transaction('meta', 'readwrite');
        tx.objectStore('meta').put({ key: 'lastSyncAt', value: Date.now() - 9 * 86_400_000 });
        await new Promise((res) => (tx.oncomplete = res));
        idb.close();
      });
      await page.reload();
      await expect(page.getByTestId('sync-reminder')).toBeVisible();
      await expectFits(page, `${lang} reminder`);
      await page.getByTestId('scan-button').click();
      await expect(page.getByTestId('sync-blocked')).toBeVisible();
      await expectFits(page, `${lang} blocked`);
    });
  }

  test('camera help screen fits and is RTL in Arabic', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('rijal.lang', 'ar'));
    await mockSupabase(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
          enumerateDevices: () => Promise.resolve([]),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        },
      });
    });
    await page.goto('/');
    await addChild(page, 'يوسف');
    await page.getByTestId('scan-button').click();
    await expect(page.getByTestId('camera-help')).toBeVisible();
    await expect(page.getByTestId('camera-help')).toContainText('آيفون');
    await expect(page.getByTestId('camera-help')).toContainText('أندرويد');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expectFits(page, 'ar camera help');
  });
});
