import { test, expect } from '@playwright/test';
import { mockSupabase } from './helpers';

test.use({ serviceWorkers: 'block' });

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
