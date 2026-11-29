import { test, expect } from '@playwright/test';
import path from 'node:path';
import { addChild, makeMosque, mockSupabase, mosqueQR, scan } from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const DIR = path.join(process.cwd(), 'apps/family/e2e/screenshots');

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 390, height: 780 } });

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`screenshots: home and scan success in ${lang}`, async ({ page, browserName }) => {
    await page.addInitScript((l) => localStorage.setItem('rijal.lang', l), lang);
    await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await addChild(page, lang === 'ar' ? 'يوسف' : 'Yusuf');
    await page.getByTestId('scan-button').click();
    await scan(page, mosqueQR(MOSQUE_ID));
    await expect(page.getByTestId('celebration')).toBeVisible();
    await page.waitForTimeout(1200); // let the confetti spread
    if (browserName === 'chromium')
      await page.screenshot({ path: path.join(DIR, `${lang}-success.png`) });
    await page.getByTestId('done-home').click();
    await expect(page.getByTestId('pending-cloud')).toBeVisible();
    if (browserName === 'chromium')
      await page.screenshot({ path: path.join(DIR, `${lang}-home.png`) });
  });
}
