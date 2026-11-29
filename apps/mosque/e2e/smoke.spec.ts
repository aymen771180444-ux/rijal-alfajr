import { test, expect } from '@playwright/test';
import { mockSupabase, newState } from './helpers';

test.use({ serviceWorkers: 'block' });

test('opens in Arabic RTL and switches language', async ({ page }) => {
  await mockSupabase(page, newState({ mosque: null }));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('app-name')).toHaveText('رجال الفجر — المسجد');

  await page.getByTestId('lang-switch').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByTestId('app-name')).toHaveText('Rijal Al-Fajr — Mosque');

  await page.getByTestId('lang-switch').selectOption('fr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});
