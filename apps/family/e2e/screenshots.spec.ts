import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { makeMosque, mockSupabase, mosqueQR, scan } from './helpers';

const MOSQUE_ID = '22222222-2222-4222-8222-222222222222';
const DIR = path.join(process.cwd(), 'apps/family/e2e/screenshots');

test.use({ serviceWorkers: 'block', timezoneId: 'UTC', viewport: { width: 390, height: 844 } });

/** Font actually used to draw an element (Chromium only, through the DevTools protocol). */
async function renderedFonts(page: Page, selector: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  await cdp.detach();
  return fonts.map((f) => f.familyName);
}

const SEARCH = { ar: 'جزا', en: 'alg', fr: 'alg' } as const;

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`screenshots: every onboarding step, home and success in ${lang}`, async ({
    page,
    browserName,
  }) => {
    const shot = async (name: string, fullPage = false) => {
      if (browserName === 'chromium')
        await page.screenshot({ path: path.join(DIR, `${lang}-${name}.png`), fullPage });
    };
    await page.addInitScript((l) => localStorage.setItem('rijal.lang', l), lang);
    await mockSupabase(page, [makeMosque(MOSQUE_ID, true)]);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    // The onboarding is a lazy chunk (C-06): wait for its text before waiting for the fonts.
    await expect(page.getByTestId('wiz-start')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    // The bundled fonts are really used (not Segoe UI / Arial) where Apple fonts are missing.
    if (browserName === 'chromium') {
      const fonts = await renderedFonts(page, '[data-testid="app-name"]');
      // e.g. ["Inter", "IBM Plex Sans Arabic SemiBold"] for Arabic, ["Inter"] for Latin.
      expect(fonts.join()).toMatch(lang === 'ar' ? /IBM Plex Sans Arabic/ : /^Inter/);
      expect(fonts.join()).not.toMatch(/Segoe|Arial|Tahoma|Times/);
    }

    const ar = lang === 'ar';
    const settle = () => page.waitForTimeout(650); // let the step slide in
    await settle();
    await shot('wizard-0-language');
    await page.getByTestId('wiz-start').click();

    await expect(page.getByTestId('first-name')).toBeFocused();
    await page.getByTestId('wiz-next').click();
    await expect(page.getByTestId('wiz-error')).toBeVisible();
    await settle();
    await shot('wizard-1-name-error');
    await page.getByTestId('first-name').fill(ar ? 'يوسف' : 'Yusuf');
    await shot('wizard-1-name');
    await page.getByTestId('wiz-next').click();

    await page.getByTestId('father-name').fill(ar ? 'أحمد' : 'Ahmed');
    await settle();
    await shot('wizard-2-father');
    await page.getByTestId('wiz-next').click();

    await page.getByTestId('age-7').click();
    await settle();
    await shot('wizard-3-age');
    await page.getByTestId('wiz-next').click();

    await expect(page.getByTestId('onboarding')).toHaveAttribute('data-step', 'country');
    await settle();
    await shot('wizard-4-country');
    await page.getByTestId('country').click();
    await expect(page.getByTestId('country-sheet')).toBeVisible();
    await page.waitForTimeout(400); // let the sheet finish sliding up
    await shot('country-sheet');
    await page.getByTestId('country-search').fill(SEARCH[lang]);
    await expect(page.getByTestId('country-option-DZ')).toBeVisible();
    await shot('country-search');
    await page.getByTestId('country-option-DZ').click();
    await expect(page.getByTestId('country-sheet')).toHaveCount(0);

    await page.getByTestId('wiz-next').click();
    await expect(page.getByTestId('welcome-done')).toBeVisible();
    await page.waitForTimeout(1000); // confetti
    await shot('wizard-5-done');
    await page.getByTestId('welcome-go').click();
    await expect(page.getByTestId('child-name')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await shot('home-start');

    await page.getByTestId('scan-button').click();
    await scan(page, mosqueQR(MOSQUE_ID));
    await expect(page.getByTestId('celebration')).toBeVisible();
    await page.waitForTimeout(1200); // let the confetti spread
    await shot('success');
    await page.getByTestId('done-home').click();
    await expect(page.getByTestId('pending-cloud')).toBeVisible();
    await shot('home');

    await page.getByTestId('guardian-gear').click();
    await expect(page.getByTestId('guardian-area')).toBeVisible();
    await shot('guardian');
  });
}
