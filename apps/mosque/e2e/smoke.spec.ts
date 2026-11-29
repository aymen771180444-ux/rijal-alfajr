import { test, expect } from '@playwright/test';
import { mockSupabase, newState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('opens in Arabic RTL and switches language', async ({ page }) => {
  await mockSupabase(page, newState({ mosque: null }));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('app-name')).toHaveText('رجال الفجر — المسجد');

  await page.getByTestId('lang-button').click();
  await expect(page.getByTestId('lang-sheet')).toBeVisible();
  await page.getByTestId('lang-switch-en').click();
  await expect(page.getByTestId('lang-switch-en')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('app-name')).toHaveText('Rijal Al-Fajr — Mosque');

  await page.getByTestId('lang-switch-fr').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('lang-switch-ar').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('lang-sheet')).toHaveCount(0);
  await expect(page.getByTestId('app-name')).toHaveText('رجال الفجر — المسجد');
});

test('language control keeps العربية · English · Français in a fixed order with letter badges', async ({
  page,
}) => {
  await mockSupabase(page, newState({ mosque: null }));
  await page.goto('/');
  await page.getByTestId('lang-button').click();
  const control = page.getByTestId('lang-switch');
  await expect(control).toBeVisible();
  await expect(control).toContainText('ع');
  await expect(control).toContainText('EN');
  await expect(control).toContainText('FR');
  const order = () =>
    control.evaluate((el) => {
      const left = el.getBoundingClientRect().left;
      return Array.from(el.querySelectorAll('button')).map((b) =>
        Math.round(b.getBoundingClientRect().left - left),
      );
    });
  const before = await order();
  expect(before[0]).toBeLessThan(before[1]!);
  expect(before[1]).toBeLessThan(before[2]!);
  for (const l of ['en', 'fr', 'ar'] as const) {
    await page.getByTestId(`lang-switch-${l}`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', l);
    expect(await order()).toEqual(before);
  }
});
