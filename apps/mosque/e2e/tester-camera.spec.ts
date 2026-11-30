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
      await expect(sheet.locator('p')).not.toHaveText(/^\s*$/);
      await expect
        .poll(async () => (await sheet.innerText()).includes(lang === 'ar' ? 'جارٍ' : 'Starting'))
        .toBe(false);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await sheet.getByRole('button').first().click();
      await expect(sheet).toHaveCount(0);
      await expect(page.getByTestId('code-qr')).toBeVisible();
      // Manual add is the fallback when the camera is not available.
      await expect(page.getByTestId('add-btn')).toBeVisible();
    });
  }
}
