// C-15 screenshots (Chromium, phone size) for the manager's RTL review: tour, Help, contact, demo mode.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { BEFORE_WINDOW, IN_WINDOW, freshDevice, mockSupabase, newState, setLang } from './helpers';

const DIR = path.join(process.cwd(), 'apps/mosque/e2e/screenshots');

test.use({
  serviceWorkers: 'block',
  timezoneId: 'Africa/Algiers',
  viewport: { width: 390, height: 844 },
});

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`C-15 screenshots (${lang})`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'screenshots are taken once, in Chromium');
    const shot = (name: string, fullPage = false) =>
      page.screenshot({ path: path.join(DIR, `c15-${lang}-${name}.png`), fullPage });
    const state = newState();
    state.serverNow = () => Date.parse(IN_WINDOW);
    await freshDevice(page);
    await setLang(page, lang);
    await mockSupabase(page, state);
    await page.clock.install({ time: new Date(IN_WINDOW) });
    await page.goto('/');
    await expect(page.getByTestId('code-qr')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('tour')).toBeVisible();
    await shot('tour-1');
    await page.getByTestId('tour-next').click();
    await shot('tour-2');
    await page.getByTestId('tour-skip').click();
    await shot('home', true);

    await page.getByTestId('help-button').click();
    await expect(page.getByTestId('help-sheet')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('help');

    await page.getByTestId('demo-open').click();
    await expect(page.getByTestId('demo-banner')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('demo');
  });
}

test('C-15 screenshot: demo mode outside the window (ar)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'screenshots are taken once, in Chromium');
  const state = newState();
  state.serverNow = () => Date.parse(BEFORE_WINDOW);
  await setLang(page, 'ar');
  await mockSupabase(page, state);
  await page.clock.install({ time: new Date(BEFORE_WINDOW) });
  await page.goto('/?demo=1');
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(DIR, 'c15-ar-demo-outside.png') });
});
