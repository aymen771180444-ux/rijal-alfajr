// C-15: mosque app tour, help + contact, demo mode (and the real window rule), device language.
// Supabase is fully mocked (helpers.ts): nothing reaches a real project.
import { test, expect, type Page } from '@playwright/test';
import {
  BEFORE_WINDOW,
  IN_WINDOW,
  freshDevice,
  mockSupabase,
  mosqueRow,
  newState,
  setLang,
  type MockState,
} from './helpers';

test.use({ serviceWorkers: 'block', timezoneId: 'Africa/Algiers', locale: 'en-US' });

async function open(
  page: Page,
  at: string,
  opts: { lang?: 'ar' | 'en' | 'fr'; fresh?: boolean; state?: MockState; path?: string } = {},
) {
  const state = opts.state ?? newState();
  state.serverNow = () => Date.parse(at);
  if (opts.fresh) await freshDevice(page);
  if (opts.lang) await setLang(page, opts.lang);
  await mockSupabase(page, state);
  await page.clock.install({ time: new Date(at) });
  await page.goto(opts.path ?? '/');
  return state;
}

test('tour: first home screen in the window walks through every button once; replay from Help', async ({
  page,
}) => {
  await open(page, IN_WINDOW, { fresh: true, lang: 'en' });
  await expect(page.getByTestId('code-qr')).toBeVisible();
  const tour = page.getByTestId('tour');
  await expect(tour).toBeVisible();
  const targets: string[] = [];
  for (let i = 0; i < 6; i++) {
    targets.push((await page.getByTestId('tour-spot').getAttribute('data-target')) ?? '');
    await page.getByTestId('tour-next').click();
  }
  expect(targets).toEqual([
    'code-card',
    'scan-btn',
    'add-btn',
    'today',
    'print-cards-btn',
    'help-button',
  ]);
  await expect(tour).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('code-qr')).toBeVisible();
  await expect(tour).toHaveCount(0);

  await page.getByTestId('help-button').click();
  await page.getByTestId('replay-tour').click();
  await expect(tour).toBeVisible();
  await page.getByTestId('tour-skip').click();
  await expect(tour).toHaveCount(0);
});

test('tour outside the window skips the buttons that are not shown (no card scanner)', async ({
  page,
}) => {
  await open(page, BEFORE_WINDOW, { fresh: true, lang: 'ar' });
  await expect(page.getByTestId('countdown')).toBeVisible();
  const targets: string[] = [];
  for (let i = 0; i < 5; i++) {
    targets.push((await page.getByTestId('tour-spot').getAttribute('data-target')) ?? '');
    await page.getByTestId('tour-next').click();
  }
  expect(targets).toEqual(['code-card', 'add-btn', 'today', 'print-cards-btn', 'help-button']);
  await expect(page.getByTestId('tour')).toHaveCount(0);
});

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`help + contact (${lang}): FAQ for the imam, about us, links, visible "Problem? Contact us"`, async ({
    page,
  }) => {
    await open(page, IN_WINDOW, { lang });
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    // The imam's visible contact button on the home screen.
    await page.getByTestId('contact-problem').click();
    await expect(page.getByTestId('contact-sheet')).toBeVisible();
    await expect(page.getByTestId('contact-instagram')).toHaveAttribute(
      'href',
      'https://www.instagram.com/rijal.al.fajr',
    );
    await expect(page.getByTestId('contact-tiktok')).toHaveAttribute(
      'href',
      'https://www.tiktok.com/@rijal.al.fajr',
    );
    await expect(page.getByTestId('contact-facebook')).toHaveAttribute(
      'href',
      'https://www.facebook.com/profile.php?id=61597112097778',
    );
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('contact-sheet')).toHaveCount(0);

    await page.getByTestId('help-button').click();
    const sheet = page.getByTestId('help-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('faq')).toBeVisible();
    await expect(sheet.locator('a[href^="mailto:"]')).toHaveCount(0);
    await expect(sheet.getByTestId('about')).toContainText(
      { ar: 'الجهة المنظِّمة', en: 'not the organizers', fr: 'pas les organisateurs' }[lang],
    );
    // Wording (item 6): the role is «الإمام أو مدير المبادرة».
    await expect(sheet.getByTestId('faq')).toContainText(
      {
        ar: 'إمام أو مدير المبادرة',
        en: 'imam or program leader',
        fr: "l'imam ou le responsable de l'initiative",
      }[lang],
    );
  });
}

test('rejected / suspended mosque: the contact links are on the screen', async ({ page }) => {
  await open(page, IN_WINDOW, { lang: 'ar', state: newState({ mosque: mosqueRow('suspended') }) });
  await expect(page.getByTestId('suspended-screen')).toBeVisible();
  await expect(page.getByTestId('contact-links')).toBeVisible();
});

test('demo mode: a practice code at any time; nothing is counted; the real mosque keeps its countdown', async ({
  page,
}) => {
  const state = await open(page, BEFORE_WINDOW, { lang: 'en' });
  // The real mosque is outside its window: countdown, no code.
  await expect(page.getByTestId('countdown')).toBeVisible();
  await expect(page.getByTestId('code-qr')).toHaveCount(0);

  await page.getByTestId('help-button').click();
  await page.getByTestId('demo-open').click();
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  const qr = page.getByTestId('code-qr');
  await expect(qr).toBeVisible();
  // The practice code belongs to no mosque (never `RAF1|<mosqueId>|…`).
  await expect(qr).toHaveAttribute('data-payload', /^RAFD1\|\d+$/);
  await expect(page.getByTestId('add-btn')).toHaveCount(0);
  await expect(page.getByTestId('print-cards-btn')).toHaveCount(0);

  // A card scan in demo mode is only a message: staff-mark is never called.
  await page.waitForFunction(() => typeof window.__rijalScan === 'function');
  await page.evaluate(() => window.__rijalScan!('RAFC1|33333333-3333-4333-8333-333333333333'));
  await expect(page.getByTestId('toast')).toContainText('Demo mode');
  expect(state.calls.staffMark).toHaveLength(0);

  // Leaving demo mode: the real mosque still shows only the countdown.
  await page.getByTestId('demo-exit').click();
  await expect(page.getByTestId('demo-banner')).toHaveCount(0);
  await expect(page.getByTestId('countdown')).toBeVisible();
  await expect(page.getByTestId('code-qr')).toHaveCount(0);
});

test('demo mode works before registering too (?demo=1), without creating anything', async ({
  page,
}) => {
  const state = await open(page, BEFORE_WINDOW, {
    lang: 'ar',
    state: newState({ mosque: null }),
    path: '/?demo=1',
  });
  await expect(page.getByTestId('demo-banner')).toBeVisible();
  await expect(page.getByTestId('code-qr')).toHaveAttribute('data-payload', /^RAFD1\|/);
  expect(state.calls.mosquesInsert).toHaveLength(0);
});

test.describe('device language', () => {
  test.use({ locale: 'fr-FR' });
  test('first launch on a French phone opens in French', async ({ page }) => {
    await open(page, IN_WINDOW, { fresh: true });
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });
});
