import { test, expect, type Page } from '@playwright/test';
import { mockSupabase } from './helpers';

test.use({ serviceWorkers: 'block' });

/**
 * Left edges of the three language segments (DOM order ar, en, fr) relative to the control, once
 * the step slide-in animation has finished.
 */
async function segmentXs(page: Page): Promise<number[]> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  return page.getByTestId('lang-switch').evaluate((el) => {
    const left = el.getBoundingClientRect().left;
    return Array.from(el.querySelectorAll('button')).map((b) =>
      Math.round(b.getBoundingClientRect().left - left),
    );
  });
}

test('opens in Arabic RTL and switches language', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('app-name')).toHaveText('رجال الفجر');

  await page.getByTestId('lang-switch-en').click();
  await expect(page.getByTestId('lang-switch-en')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('app-name')).toHaveText('Rijal Al-Fajr');

  await page.getByTestId('lang-switch-fr').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

  await page.getByTestId('lang-switch-ar').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('app-name')).toHaveText('رجال الفجر');
});

test('language control: fixed order العربية · English · Français with letter badges, in RTL and LTR', async ({
  page,
}) => {
  await mockSupabase(page);
  await page.goto('/');
  const control = page.getByTestId('lang-switch');
  await expect(control).toContainText('ع');
  await expect(control).toContainText('EN');
  await expect(control).toContainText('FR');
  await expect(control.locator('[data-flag]')).toHaveCount(0); // no flags for languages

  const before = await segmentXs(page);
  expect(before[0]).toBeLessThan(before[1]!);
  expect(before[1]).toBeLessThan(before[2]!);
  for (const l of ['en', 'fr', 'ar'] as const) {
    await page.getByTestId(`lang-switch-${l}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', l);
    // The Arabic segment never jumps sides when the page direction flips.
    expect(await segmentXs(page)).toEqual(before);
  }
});
