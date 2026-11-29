import { test, expect, type Page } from '@playwright/test';
import {
  BEFORE_WINDOW,
  CHILD_ID,
  IN_WINDOW,
  mockSupabase,
  newState,
  setLang,
  type MockState,
} from './helpers';

// Every test mocks all Supabase traffic: nothing here can write to the real project.
test.use({ serviceWorkers: 'block' });

async function open(page: Page, state: MockState, time: string, lang: 'ar' | 'en' | 'fr' = 'en') {
  state.serverNow = () => Date.parse(time);
  await setLang(page, lang);
  await mockSupabase(page, state);
  await page.clock.install({ time: new Date(time) });
  await page.goto('/');
}

/** Opens a picker sheet, searches, chooses a row and waits for the sheet to slide away. */
async function pick(page: Page, testId: string, value: string, query: string) {
  await page.getByTestId(testId).click();
  await expect(page.getByTestId(`${testId}-sheet`)).toBeVisible();
  await page.getByTestId(`${testId}-search`).fill(query);
  await page.getByTestId(`${testId}-option-${value}`).click();
  await expect(page.getByTestId(`${testId}-sheet`)).toHaveCount(0);
}

const payloadOf = (page: Page) => page.getByTestId('code-qr').getAttribute('data-payload');

test('before the window: countdown only, no code, no scan or manual add', async ({ page }) => {
  await open(page, newState(), BEFORE_WINDOW);
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(page.getByTestId('countdown')).toHaveText(/^02:(29|30):\d\d$/);
  await expect(page.getByTestId('code-qr')).toHaveCount(0);
  await expect(page.getByTestId('scan-btn')).toHaveCount(0);
  await expect(page.getByTestId('add-btn')).toHaveCount(0);
  // The today list stays readable.
  await expect(page.getByTestId('today')).toBeVisible();
});

test('inside the window: QR shows and its payload changes after 30 s', async ({ page }) => {
  await open(page, newState(), IN_WINDOW);
  await expect(page.getByTestId('code-qr')).toBeVisible();
  const first = await payloadOf(page);
  expect(first).toMatch(/^RAF1\|11111111-1111-4111-8111-111111111111\|\d+\|[A-Z2-7]{13}$/);
  await expect(page.getByTestId('scan-btn')).toBeVisible();
  await expect(page.getByTestId('add-btn')).toBeVisible();

  await page.clock.fastForward(31_000);
  await expect.poll(() => payloadOf(page)).not.toBe(first);
});

test('offline inside the window: the code still shows and rotates', async ({ page, context }) => {
  await open(page, newState(), IN_WINDOW);
  await expect(page.getByTestId('code-qr')).toBeVisible();
  const first = await payloadOf(page);

  await context.setOffline(true);
  await page.clock.fastForward(31_000);
  await expect(page.getByTestId('code-qr')).toBeVisible();
  await expect.poll(() => payloadOf(page)).not.toBe(first);
  await expect(page.getByTestId('offline-chip')).toBeVisible();
});

test('card scan: success, duplicate and the gentle outside_window message', async ({ page }) => {
  const state = newState();
  await open(page, state, IN_WINDOW);
  await expect(page.getByTestId('code-qr')).toBeVisible();

  await page.evaluate((id) => window.__rijalScan?.(`RAFC1|${id}`), CHILD_ID);
  await expect(page.getByTestId('toast')).toHaveText('Yusuf Ali is marked present');
  expect(state.calls.staffMark[0]).toMatchObject({
    mosqueId: '11111111-1111-4111-8111-111111111111',
    source: 'card_scan',
    qr: `RAFC1|${CHILD_ID}`,
  });
  expect(typeof state.calls.staffMark[0]?.id).toBe('string');

  state.staffMark = () => ({
    status: 200,
    body: {
      status: 'confirmed',
      duplicate: true,
      child: { firstName: 'Yusuf', fatherName: 'Ali', age: 9 },
    },
  });
  await page.evaluate((id) => window.__rijalScan?.(`RAFC1|${id}`), CHILD_ID);
  await expect(page.getByTestId('toast')).toHaveText('Yusuf Ali is already counted today');

  state.staffMark = () => ({ status: 422, body: { status: 'rejected', reason: 'outside_window' } });
  await page.evaluate((id) => window.__rijalScan?.(`RAFC1|${id}`), CHILD_ID);
  await expect(page.getByTestId('toast')).toHaveText('Fajr time is over');

  // Not a pocket card: rejected on the device, the server is not called.
  const before = state.calls.staffMark.length;
  await page.evaluate(() => window.__rijalScan?.('hello'));
  await expect(page.getByTestId('toast')).toHaveText("This is not a child's card.");
  expect(state.calls.staffMark.length).toBe(before);
});

test('manual add finds "محمّد" when typing "محمد" and marks him present', async ({ page }) => {
  const state = newState({
    children: [
      { id: CHILD_ID, first_name: 'محمّد', father_name: 'علي', age: 9, country: 'DZ' },
      {
        id: '44444444-4444-4444-8444-444444444444',
        first_name: 'أحمد',
        father_name: 'علي',
        age: 9,
        country: 'DZ',
      },
    ],
  });
  await open(page, state, IN_WINDOW, 'ar');
  await page.getByTestId('add-btn').click();
  await page.getByTestId('find-first').fill('محمد');
  const rows = page.getByTestId('find-row');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('محمّد');

  await page.getByTestId('find-age-10').click();
  await expect(page.getByTestId('find-none')).toBeVisible();
  await page.getByTestId('find-age-9').click();
  await page.getByTestId('find-mark').click();
  await expect(page.getByTestId('toast')).toBeVisible();
  expect(state.calls.staffMark[0]).toMatchObject({ source: 'manual', childId: CHILD_ID });
});

test('register a child without a phone: guardian row, child row, mark and printable card', async ({
  page,
}) => {
  const state = newState();
  await open(page, state, IN_WINDOW);
  await page.getByTestId('add-btn').click();
  await page.getByTestId('tab-new').click();
  await page.getByTestId('new-first').fill('Omar');
  await page.getByTestId('new-father').fill('Khaled');
  await page.getByTestId('new-age-7').click();
  await page.getByTestId('new-submit').click();
  await expect(page.getByTestId('child-created')).toBeVisible();

  expect(state.calls.guardiansInsert).toBe(1);
  const child = state.calls.childrenInsert[0]!;
  expect(child).toMatchObject({
    first_name: 'Omar',
    father_name: 'Khaled',
    age: 7,
    country: 'DZ',
    primary_mosque_id: '11111111-1111-4111-8111-111111111111',
    guardian_id: '22222222-2222-4222-8222-222222222222',
  });

  await page.getByTestId('mark-now').click();
  await expect(page.getByTestId('toast')).toBeVisible();
  expect(state.calls.staffMark[0]).toMatchObject({ source: 'manual', childId: child.id });

  await page.getByTestId('print-card-btn').click();
  await expect(page.getByTestId('card-qr')).toHaveAttribute(
    'data-payload',
    `RAFC1|${String(child.id)}`,
  );
  await expect(page.getByTestId('print-card')).toContainText('Omar');
  await expect(page.getByTestId('print-card')).not.toContainText('Khaled');
});

test('registration reaches "waiting for approval"', async ({ page }) => {
  const state = newState({ mosque: null });
  await open(page, state, IN_WINDOW);
  await expect(page.getByTestId('register-form')).toBeVisible();

  // Submitting an empty form explains what is missing and sends nothing.
  await page.getByTestId('reg-submit').click();
  await expect(page.getByTestId('reg-error')).toBeVisible();
  expect(state.calls.mosquesInsert.length).toBe(0);

  await pick(page, 'reg-country', 'DZ', 'alg');
  await pick(page, 'reg-region', 'Algiers', 'algiers');
  await page.getByTestId('reg-name').fill('Masjid Al-Nour');
  await page.getByTestId('reg-city').fill('Algiers');
  await page.getByTestId('reg-type-jami').click();
  await expect(page.getByTestId('reg-type-jami')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('reg-type-masjid')).toHaveAttribute('aria-checked', 'false');

  // iOS-style time wheels: tap the hour and the minute, then Done.
  await page.getByTestId('reg-fajr').click();
  await expect(page.getByTestId('reg-fajr-sheet')).toBeVisible();
  await page.getByTestId('reg-fajr-h-05').click();
  await page.getByTestId('reg-fajr-m-30').click();
  await page.getByTestId('reg-fajr-done').click();
  await expect(page.getByTestId('reg-fajr-sheet')).toHaveCount(0);
  await expect(page.getByTestId('reg-fajr-value')).toHaveText('05:30');

  await pick(page, 'reg-tz', 'Africa/Algiers', 'algiers');
  await page.getByTestId('map').click({ position: { x: 120, y: 120 } });
  await expect(page.getByTestId('map-status')).toHaveText('Pin placed.');
  await page.getByTestId('reg-submit').click();

  await expect(page.getByTestId('pending-screen')).toBeVisible();
  const sent = state.calls.mosquesInsert[0]!;
  expect(Object.keys(sent).sort()).toEqual(
    [
      'city',
      'country',
      'fajr_method',
      'fajr_mode',
      'fajr_offset_min',
      'fajr_time',
      'id',
      'lat',
      'lng',
      'name',
      'region',
      'time_zone',
      'type',
    ].sort(),
  );
  expect(sent).toMatchObject({
    name: 'Masjid Al-Nour',
    country: 'DZ',
    region: 'Algiers',
    type: 'jami',
    fajr_time: '05:30',
    time_zone: 'Africa/Algiers',
    fajr_method: 'Algeria', // D35: the country's usual method
  });
  // 'auto' with the confirmed time as offset, or 'fixed' when it is too far from the computed Fajr.
  expect(['auto', 'fixed']).toContain(sent.fajr_mode);
  expect(sent.fajr_offset_min).toBeGreaterThanOrEqual(-30);
  expect(sent.fajr_offset_min).toBeLessThanOrEqual(60);
});

test('find: country filter offers "any country" and flags; nested sheets close one by one', async ({
  page,
}) => {
  const state = newState({
    children: [
      { id: CHILD_ID, first_name: 'Yusuf', father_name: 'Ali', age: 9, country: 'DZ' },
      {
        id: '44444444-4444-4444-8444-444444444444',
        first_name: 'Yusuf',
        father_name: 'Omar',
        age: 9,
        country: 'MA',
      },
    ],
  });
  await open(page, state, IN_WINDOW);
  await page.getByTestId('add-btn').click();
  await page.getByTestId('find-first').fill('Yusuf');
  await expect(page.getByTestId('find-row')).toHaveCount(2);
  await page.getByTestId('find-country').click();
  await expect(page.getByTestId('find-country-option-')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('find-country-search').fill('maroc');
  await expect(
    page.getByTestId('find-country-option-MA').locator('[data-flag="MA"]'),
  ).toBeVisible();
  await page.getByTestId('find-country-option-MA').click();
  await expect(page.getByTestId('find-country-sheet')).toHaveCount(0);
  await expect(page.getByTestId('add-sheet')).toBeVisible();
  await expect(page.getByTestId('find-row')).toHaveCount(1);
  await expect(page.getByTestId('find-row')).toContainText('Omar');

  // The age filter is optional: tapping the chosen age again clears it.
  await page.getByTestId('find-age-10').click();
  await expect(page.getByTestId('find-none')).toBeVisible();
  await page.getByTestId('find-age-10').click();
  await expect(page.getByTestId('find-row')).toHaveCount(1);

  // Esc closes only the top sheet.
  await page.getByTestId('find-country').click();
  await expect(page.getByTestId('find-country-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('find-country-sheet')).toHaveCount(0);
  await expect(page.getByTestId('add-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('add-sheet')).toHaveCount(0);
});

const SHOTS = 'apps/mosque/e2e/screenshots';
const SEARCH = { ar: 'جزا', en: 'alg', fr: 'alg' } as const;

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`screenshots in ${lang}: registration, country sheet and time sheet`, async ({
    page,
    browserName,
  }) => {
    const shot = async (name: string, fullPage = false) => {
      if (browserName === 'chromium')
        await page.screenshot({ path: `${SHOTS}/${lang}-${name}.png`, fullPage });
    };
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, newState({ mosque: null }), IN_WINDOW, lang);
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    await expect(page.getByTestId('register-form')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await shot('registration', true);

    await page.getByTestId('reg-country').click();
    await expect(page.getByTestId('reg-country-sheet')).toBeVisible();
    await page.getByTestId('reg-country-search').fill(SEARCH[lang]);
    await expect(page.getByTestId('reg-country-option-DZ')).toBeVisible();
    await expect(
      page.getByTestId('reg-country-option-DZ').locator('[data-flag="DZ"]'),
    ).toBeVisible();
    await page.waitForTimeout(400); // let the sheet finish sliding up
    await shot('country-sheet');
    await page.getByTestId('reg-country-option-DZ').click();
    await expect(page.getByTestId('reg-country-sheet')).toHaveCount(0);

    await page.getByTestId('reg-fajr').click();
    await expect(page.getByTestId('reg-fajr-sheet')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('time-sheet');
    await page.getByTestId('reg-fajr-done').click();
    await expect(page.getByTestId('reg-fajr-sheet')).toHaveCount(0);
    await shot('registration-filled', true);
  });

  test(`screenshots in ${lang}: code screen, add sheet and countdown`, async ({
    page,
    browserName,
  }) => {
    const shot = async (name: string) => {
      if (browserName === 'chromium')
        await page.screenshot({ path: `${SHOTS}/${lang}-${name}.png` });
    };
    await page.setViewportSize({ width: 390, height: 844 });
    const ar = lang === 'ar';
    const state = newState({
      today: [
        {
          id: 'a1',
          scanned_at: '2026-11-30T04:40:00Z',
          children: { first_name: ar ? 'يوسف' : 'Yusuf', father_name: ar ? 'علي' : 'Ali', age: 9 },
        },
      ],
    });
    await open(page, state, IN_WINDOW, lang);
    await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    await expect(page.getByTestId('code-qr')).toBeVisible();
    await expect(page.getByTestId('today-row')).toHaveCount(1);
    await page.evaluate(() => document.fonts.ready);
    await shot('code');

    await page.getByTestId('add-btn').click();
    await expect(page.getByTestId('add-sheet')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('add-sheet');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('add-sheet')).toHaveCount(0);

    await page.clock.setFixedTime(new Date(BEFORE_WINDOW));
    await page.clock.fastForward(1000);
    await expect(page.getByTestId('countdown')).toBeVisible();
    await shot('countdown');
  });
}
