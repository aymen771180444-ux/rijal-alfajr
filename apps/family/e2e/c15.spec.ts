// C-15: first-use tour, device language, help/contact, rear camera, demo code, install prompt, country.
// Supabase is fully mocked (helpers.ts): nothing reaches a real project.
import { test, expect, type Page } from '@playwright/test';
import { addChild, freshDevice, mockSupabase, passLanguage, scan, startWithChild } from './helpers';

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' });

const tour = (page: Page) => page.getByTestId('tour');

test('tour: shows once after the first child, can be skipped, and is replayed from Help', async ({
  page,
}) => {
  await freshDevice(page);
  await mockSupabase(page);
  await page.goto('/');
  await addChild(page, 'Yusuf');
  await expect(tour(page)).toBeVisible();
  // First mark: the flame, with a light on it and one sentence.
  await expect(page.getByTestId('tour-spot')).toHaveAttribute('data-target', 'streak');
  await expect(page.getByTestId('tour-text')).toContainText('flame');
  await page.getByTestId('tour-next').click();
  await expect(page.getByTestId('tour-spot')).toHaveAttribute('data-target', 'week');
  await page.getByTestId('tour-skip').click();
  await expect(tour(page)).toHaveCount(0);

  // Shown once: not again after a restart.
  await page.reload();
  await expect(page.getByTestId('streak-current')).toBeVisible();
  await expect(tour(page)).toHaveCount(0);

  // Replay from Help, then go through every step to the end.
  await page.getByTestId('help-button').click();
  await page.getByTestId('replay-tour').click();
  await expect(tour(page)).toBeVisible();
  const targets: string[] = [];
  for (let i = 0; i < 5; i++) {
    targets.push((await page.getByTestId('tour-spot').getAttribute('data-target')) ?? '');
    await page.getByTestId('tour-next').click();
  }
  expect(targets).toEqual(['streak', 'week', 'scan-button', 'guardian-gear', 'help-button']);
  await expect(tour(page)).toHaveCount(0);
});

test('tour: Esc skips it, and the flag survives without storage errors', async ({ page }) => {
  await freshDevice(page);
  await mockSupabase(page);
  await page.goto('/');
  await addChild(page, 'Yusuf');
  await expect(tour(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tour(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('rijal.tour.family'))).toBe('1');
});

for (const [locale, lang, dir] of [
  ['fr-FR', 'fr', 'ltr'],
  ['en-GB', 'en', 'ltr'],
  ['ar-DZ', 'ar', 'rtl'],
  ['de-DE', 'ar', 'rtl'],
] as const) {
  test.describe(`device language ${locale}`, () => {
    test.use({ locale });
    test(`first launch opens in ${lang}, and the user can still switch`, async ({ page }) => {
      await freshDevice(page);
      await mockSupabase(page);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
      // The saved choice wins over the device afterwards.
      await page.getByRole('radio', { name: /English/ }).click();
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    });
  });
}

test.describe('country from the device time zone', () => {
  test.use({ timezoneId: 'Africa/Casablanca', locale: 'en-US' });
  test('Morocco is preselected (time zone wins over the en-US locale), and stays editable', async ({
    page,
  }) => {
    await mockSupabase(page);
    await page.goto('/');
    await passLanguage(page);
    await page.getByTestId('first-name').fill('Yusuf');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('father-name').fill('Ahmed');
    await page.getByTestId('wiz-next').click();
    await page.getByTestId('age-7').click();
    await page.getByTestId('wiz-next').click();
    await expect(page.getByTestId('flag-hero').locator('[data-flag="MA"]')).toBeVisible();
    await page.getByTestId('country').click();
    await expect(page.getByTestId('country-option-MA')).toHaveAttribute('aria-selected', 'true');
  });
});

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`help (${lang}): FAQ, about us and the three contact links`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('rijal.lang', l), lang);
    await mockSupabase(page);
    await startWithChild(page);
    await page.getByTestId('help-button').click();
    await expect(page.getByTestId('help-screen')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    const links = {
      instagram: 'https://www.instagram.com/rijal.al.fajr',
      tiktok: 'https://www.tiktok.com/@rijal.al.fajr',
      facebook: 'https://www.facebook.com/profile.php?id=61597112097778',
    };
    for (const [id, url] of Object.entries(links)) {
      const a = page.getByTestId(`contact-${id}`);
      await expect(a).toHaveAttribute('href', url);
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
    }
    // No e-mail anywhere (owner decision 2026-12-14).
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
    // A question opens its answer in place.
    const q = page.getByTestId('faq-2');
    await q.locator('summary').click();
    await expect(q).toHaveAttribute('open', '');
    await expect(page.getByTestId('about')).toContainText(
      { ar: 'مستقل', en: 'independent', fr: 'indépendante' }[lang],
    );
    await page.getByTestId('help-back').click();
    await expect(page.getByTestId('streak-current')).toBeVisible();
  });
}

test('rear camera: the scanner asks for the environment-facing camera', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __constraints: unknown[] };
    w.__constraints = [];
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: (c: unknown) => {
          w.__constraints.push(c);
          const canvas = document.createElement('canvas');
          canvas.width = 320;
          canvas.height = 240;
          canvas.getContext('2d')!.fillRect(0, 0, 320, 240);
          return Promise.resolve(canvas.captureStream());
        },
        enumerateDevices: () =>
          Promise.resolve([{ kind: 'videoinput', deviceId: 'x', label: 'back camera' }]),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });
  await mockSupabase(page);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.stringify((window as never as { __constraints: unknown[] }).__constraints),
      ),
    )
    .toContain('environment');
  const first = await page.evaluate(
    () =>
      (window as never as { __constraints: { video: { facingMode: unknown } }[] }).__constraints[0],
  );
  expect(JSON.stringify(first.video.facingMode)).toContain('environment');
});

test('camera blocked: "Allow camera again" asks again; still blocked shows the settings steps', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
        enumerateDevices: () =>
          Promise.resolve([{ kind: 'videoinput', deviceId: 'x', label: 'c' }]),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });
  await mockSupabase(page);
  await startWithChild(page);
  await page.getByTestId('scan-button').click();
  await expect(page.getByTestId('camera-retry')).toHaveText('اسمح بالكاميرا مرة أخرى');
  await expect(page.getByTestId('camera-steps-iphone')).toBeVisible();
  await expect(page.getByTestId('camera-steps-android')).toBeVisible();
  await page.getByTestId('camera-retry').click();
  await expect(page.getByTestId('camera-still-blocked')).toBeVisible();
  // Never tells the user to clear site data as a fix (it would delete the anonymous account).
  await expect(page.getByTestId('camera-still-blocked')).toContainText('لا تحذف بيانات الموقع');
});

test('demo code from the mosque demo mode: celebration, nothing saved, nothing sent', async ({
  page,
}) => {
  const mocks = await mockSupabase(page);
  await startWithChild(page);
  const before = mocks.batches.length;
  await scan(page, 'RAFD1|1234567');
  await expect(page.getByTestId('celebration')).toBeVisible();
  await expect(page.getByTestId('done-demo')).toBeVisible();
  await expect(page.getByTestId('done-pending')).toHaveCount(0);
  await page.getByTestId('done-home').click();
  await expect(page.getByTestId('streak-current')).toHaveText('0');
  await expect(page.getByTestId('day-pending')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(mocks.batches.length).toBe(before);
  expect(mocks.requests.some((r) => r.url.includes('submit-scans'))).toBe(false);
});

test('install (Android/Chrome): our own button opens the browser install dialog; dismiss is remembered', async ({
  page,
}) => {
  await mockSupabase(page);
  await page.goto('/');
  // Not on first paint: the onboarding has no install card.
  await expect(page.getByTestId('install-card')).toHaveCount(0);
  await addChild(page, 'Yusuf');
  await page.evaluate(() => {
    const w = window as unknown as { __prompted: number };
    w.__prompted = 0;
    const e = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    e.prompt = () => {
      w.__prompted++;
      return Promise.resolve();
    };
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    window.dispatchEvent(e);
  });
  const card = page.getByTestId('install-card');
  await expect(card).toHaveAttribute('data-mode', 'android');
  await page.getByTestId('install-button').click();
  await expect
    .poll(() => page.evaluate(() => (window as never as { __prompted: number }).__prompted))
    .toBe(1);
  await page.getByTestId('install-dismiss').click();
  await expect(card).toHaveCount(0);
});
