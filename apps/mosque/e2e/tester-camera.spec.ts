// Independent tester pass (C-06): the mosque card scanner with a denied or missing camera.
// Supabase is fully mocked (helpers.ts); nothing reaches a real project.
import { test, expect, type Page } from '@playwright/test';
import { IN_WINDOW, mockSupabase, newState, setLang } from './helpers';

test.use({ serviceWorkers: 'block' });

async function open(page: Page, lang: 'ar' | 'en' | 'fr') {
  const state = newState();
  state.serverNow = () => Date.parse(IN_WINDOW);
  await setLang(page, lang);
  await mockSupabase(page, state);
  await page.clock.install({ time: new Date(IN_WINDOW) });
  await page.goto('/');
  await expect(page.getByTestId('code-qr')).toBeVisible();
}

for (const [mode, devices] of [
  ['permission denied', [{ kind: 'videoinput', deviceId: 'x', label: 'cam' }]],
  ['no camera at all', []],
] as const) {
  for (const lang of ['en', 'ar'] as const) {
    test(`camera ${mode} (${lang}): the scan sheet explains it, closes, and the code screen keeps working`, async ({
      page,
    }) => {
      await page.addInitScript(
        (list) => {
          Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: {
              getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
              enumerateDevices: () => Promise.resolve(list),
              addEventListener: () => undefined,
              removeEventListener: () => undefined,
            },
          });
        },
        devices as unknown as object[],
      );
      await open(page, lang);
      await page.getByTestId('scan-btn').click();
      const sheet = page.getByTestId('scan-sheet');
      await expect(sheet).toBeVisible();
      // The explanation replaces "starting the camera" (never an endless spinner).
      await expect(page.getByTestId('scan-status')).not.toHaveText(/^\s*$/);
      await expect
        .poll(async () => (await sheet.innerText()).includes(lang === 'ar' ? 'جارٍ' : 'Starting'))
        .toBe(false);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      // D-7 / C-15: how to allow the camera on iPhone and Android, and "Allow camera again".
      const help = page.getByTestId('camera-help');
      await expect(help).toContainText(lang === 'ar' ? 'آيفون' : 'iPhone');
      await expect(help).toContainText(lang === 'ar' ? 'أندرويد' : 'Android');
      await expect(page.getByTestId('camera-retry')).toHaveText(
        lang === 'ar' ? 'اسمح بالكاميرا مرة أخرى' : 'Allow camera again',
      );
      await sheet.getByRole('button').first().click();
      await expect(sheet).toHaveCount(0);
      await expect(page.getByTestId('code-qr')).toBeVisible();
      // Manual add is the fallback when the camera is not available.
      await expect(page.getByTestId('add-btn')).toBeVisible();
    });
  }
}

test('D-7 / C-15: "Allow camera again" restarts the camera once it is allowed', async ({
  page,
  browserName,
}) => {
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
  await open(page, 'en');
  await page.getByTestId('scan-btn').click();
  await expect(page.getByTestId('camera-help')).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __cam: string }).__cam = 'ok'));
  await page.getByTestId('camera-retry').click();
  if (browserName === 'chromium') {
    await expect(page.getByTestId('camera-help')).toHaveCount(0);
    await expect(page.getByTestId('scan-status')).toHaveText(
      'Hold the card in front of the camera.',
    );
  }
});

for (const [lang, text] of [
  ['ar', 'بعض الأطفال الذين مسحوا الرمز دون إنترنت'],
  ['en', 'Some children who scanned offline'],
  ['fr', 'Certains enfants qui ont scanné hors ligne'],
] as const) {
  test(`D-11 (${lang}): the today list explains that offline scans appear later`, async ({
    page,
  }) => {
    await open(page, lang);
    await expect(page.getByTestId('today-note')).toContainText(text);
  });
}
