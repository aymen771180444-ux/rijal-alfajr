// C-15 screenshots (Chromium, phone size) for the manager's RTL review: tour, Help, About, camera retry.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { freshDevice, mockSupabase, startWithChild } from './helpers';

const DIR = path.join(process.cwd(), 'apps/family/e2e/screenshots');

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 390, height: 844 } });

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`C-15 screenshots (${lang})`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'screenshots are taken once, in Chromium');
    const shot = (name: string, fullPage = false) =>
      page.screenshot({ path: path.join(DIR, `c15-${lang}-${name}.png`), fullPage });
    await freshDevice(page);
    await page.addInitScript((l) => localStorage.setItem('rijal.lang', l), lang);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
          enumerateDevices: () => Promise.resolve([{ kind: 'videoinput', deviceId: 'x', label: 'c' }]),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        },
      });
    });
    await mockSupabase(page);
    await startWithChild(page, lang === 'ar' ? 'يوسف' : 'Yusuf');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('tour')).toBeVisible();
    await shot('tour-1');
    await page.getByTestId('tour-next').click();
    await page.getByTestId('tour-next').click();
    await shot('tour-3');
    await page.getByTestId('tour-skip').click();

    await page.getByTestId('help-button').click();
    await page.getByTestId('faq-2').locator('summary').click();
    await shot('help', true);

    await page.getByTestId('help-back').click();
    await page.getByTestId('scan-button').click();
    await page.getByTestId('camera-retry').click();
    await expect(page.getByTestId('camera-still-blocked')).toBeVisible();
    await shot('camera-retry', true);
  });
}
