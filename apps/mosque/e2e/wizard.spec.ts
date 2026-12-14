import { test, expect, type Page } from '@playwright/test';
import { fajrTimeOn } from '../../../packages/core/src/fajr.ts';
import {
  CHILD_ID,
  IN_WINDOW,
  USER_ID,
  mockSupabase,
  mosqueRow,
  newState,
  setLang,
  type MockState,
} from './helpers';

// The imam registers at the mosque in Algiers: the phone's zone and position are the mosque's.
test.use({
  serviceWorkers: 'block',
  timezoneId: 'Africa/Algiers',
  geolocation: { latitude: 36.7525, longitude: 3.042 },
  permissions: ['geolocation'],
  locale: 'en-US',
});

const SHOTS = 'apps/mosque/e2e/screenshots';

async function open(page: Page, state: MockState, lang: 'ar' | 'en' | 'fr' = 'en') {
  state.serverNow = () => Date.parse(IN_WINDOW);
  await setLang(page, lang);
  await mockSupabase(page, state);
  await page.clock.install({ time: new Date(IN_WINDOW) });
  await page.goto('/');
}

const wiz = (page: Page) => page.getByTestId('register');
const next = (page: Page) => page.getByTestId('wiz-next').click();

/** Opens a picker sheet, searches, chooses a row and waits for the sheet to slide away. */
async function pick(page: Page, testId: string, value: string, query: string) {
  await page.getByTestId(testId).click();
  await expect(page.getByTestId(`${testId}-sheet`)).toBeVisible();
  await page.getByTestId(`${testId}-search`).fill(query);
  await page.getByTestId(`${testId}-option-${value}`).click();
  await expect(page.getByTestId(`${testId}-sheet`)).toHaveCount(0);
}

/** Country, province, name + city, type and map (via "use my location"), up to the Fajr step. */
async function toFajrStep(page: Page) {
  await expect(wiz(page)).toHaveAttribute('data-step', 'country');
  await pick(page, 'reg-country', 'DZ', 'alg');
  await next(page);
  await page.getByTestId('reg-region-search').fill('algiers');
  await page.getByTestId('reg-region-option-Algiers').click();
  await next(page);
  await page.getByTestId('reg-name').fill('Masjid Al-Nour');
  await page.getByTestId('reg-city').fill('Bab El Oued');
  await next(page);
  await page.getByTestId('reg-type-jami').click();
  await next(page);
  await page.getByTestId('reg-locate').click();
  await expect(page.getByTestId('map-status')).toHaveText('Pin placed.');
  await next(page);
  await expect(wiz(page)).toHaveAttribute('data-step', 'fajr');
}

const addMinutes = (hhmm: string, n: number) => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  const t = (((h * 60 + m + n) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

test('registration wizard: one step per screen, back keeps answers, gentle validation', async ({
  page,
}) => {
  const state = newState({ mosque: null });
  await open(page, state);

  // 1. Country (C-15: phone zone Africa/Algiers wins over the en-US locale -> preselected Algeria);
  //    still editable; Next is refused only when empty.
  await expect(wiz(page)).toHaveAttribute('data-step', 'country');
  await expect(page.getByTestId('wiz-dots')).toHaveAttribute('data-step', '1');
  await expect(page.getByTestId('wiz-back')).toHaveCount(0);
  await expect(page.getByTestId('reg-country')).toContainText('Algeria');
  await pick(page, 'reg-country', 'US', 'united');
  await expect(page.getByTestId('reg-country')).toContainText('United States');
  await pick(page, 'reg-country', 'DZ', 'alg');
  await expect(page.getByTestId('flag-hero').locator('[data-flag="DZ"]')).toBeVisible();
  await next(page);

  // 2. Province: a list for the country, required.
  await expect(wiz(page)).toHaveAttribute('data-step', 'region');
  await expect(page.getByTestId('wiz-dots')).toHaveAttribute('data-step', '2');
  await next(page);
  await expect(page.getByTestId('wiz-error')).toBeVisible();
  await page.getByTestId('reg-region-search').fill('oran');
  await page.getByTestId('reg-region-option-Oran').click();
  await expect(page.getByTestId('wiz-error')).toHaveCount(0);
  await next(page);

  // 3. Name and city on the same screen, shown as «name – city». Enter in the name goes to the city.
  await expect(wiz(page)).toHaveAttribute('data-step', 'name');
  await expect(page.getByTestId('reg-name')).toBeFocused();
  await page.getByTestId('reg-name').fill('Masjid Al-Nour');
  await page.getByTestId('reg-name').press('Enter');
  await expect(page.getByTestId('reg-city')).toBeFocused();
  await expect(wiz(page)).toHaveAttribute('data-step', 'name');
  await next(page);
  await expect(page.getByTestId('wiz-error')).toBeVisible();
  await page.getByTestId('reg-city').fill('Oran');
  await expect(page.getByTestId('reg-preview')).toHaveText('Masjid Al-Nour – Oran');
  await page.getByTestId('reg-city').press('Enter');

  // 4. Type: three big cards, one choice, required.
  await expect(wiz(page)).toHaveAttribute('data-step', 'type');
  await next(page);
  await expect(page.getByTestId('wiz-error')).toBeVisible();
  await page.getByTestId('reg-type-musalla').click();
  await page.getByTestId('reg-type-jami').click();
  await expect(page.getByTestId('reg-type-jami')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('reg-type-musalla')).toHaveAttribute('aria-checked', 'false');
  await next(page);

  // 5. Map: a pin is required (tap the map).
  await expect(wiz(page)).toHaveAttribute('data-step', 'map');
  await next(page);
  await expect(page.getByTestId('wiz-error')).toBeVisible();
  await page.getByTestId('map').click({ position: { x: 120, y: 120 } });
  await expect(page.getByTestId('map-status')).toHaveText('Pin placed.');

  // Back all the way keeps every answer.
  await page.getByTestId('wiz-back').click();
  await expect(page.getByTestId('reg-type-jami')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('wiz-back').click();
  await expect(page.getByTestId('reg-name')).toHaveValue('Masjid Al-Nour');
  await expect(page.getByTestId('reg-city')).toHaveValue('Oran');
  await page.getByTestId('wiz-back').click();
  await expect(page.getByTestId('reg-region-option-Oran')).toHaveAttribute('aria-selected', 'true');
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByTestId('map-status')).toHaveText('Pin placed.');
  await next(page);

  // 6. Fajr is proposed; 7. review.
  await expect(wiz(page)).toHaveAttribute('data-step', 'fajr');
  await expect(page.getByTestId('fajr-proposed')).toHaveText(/^\d\d:\d\d$/);
  await page.getByTestId('fajr-yes').click();
  await expect(wiz(page)).toHaveAttribute('data-step', 'review');
  await expect(page.getByTestId('wiz-dots')).toHaveAttribute('data-step', '7');
  await expect(page.getByTestId('review-name')).toContainText('Masjid Al-Nour – Oran');

  // Editing from the review comes back to the review.
  await page.getByTestId('review-type').click();
  await expect(wiz(page)).toHaveAttribute('data-step', 'type');
  await page.getByTestId('reg-type-masjid').click();
  await next(page);
  await expect(wiz(page)).toHaveAttribute('data-step', 'review');
  await expect(page.getByTestId('review-type')).toContainText('Masjid');
  expect(state.calls.mosquesInsert.length).toBe(0);
});

test('Fajr "yes": today\'s computed Fajr is saved as auto with the country method and offset 0', async ({
  page,
}) => {
  const state = newState({ mosque: null });
  await open(page, state);
  await toFajrStep(page);
  const proposed = (await page.getByTestId('fajr-proposed').textContent())!;
  // Same computation as core (D35): device zone, Algeria method, the pin from the phone.
  expect(proposed).toBe(
    fajrTimeOn('2026-11-30', {
      timeZone: 'Africa/Algiers',
      fajrMode: 'auto',
      lat: 36.7525,
      lng: 3.042,
      fajrMethod: 'Algeria',
      fajrOffsetMin: 0,
      fajrTime: '05:00',
    }),
  );
  await page.getByTestId('fajr-yes').click();

  // The time zone is never asked: it only shows under "Advanced".
  await expect(page.getByTestId('reg-tz')).toHaveCount(0);
  await page.getByTestId('reg-advanced').click();
  await expect(page.getByTestId('reg-tz')).toContainText('Algiers');

  await page.getByTestId('reg-submit').click();
  // C-16 (D40): a new mosque is approved at once and opens on its home screen.
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(page.getByTestId('mosque-name')).toContainText('Masjid Al-Nour');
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
    city: 'Bab El Oued',
    country: 'DZ',
    region: 'Algiers',
    type: 'jami',
    lat: 36.7525,
    lng: 3.042,
    time_zone: 'Africa/Algiers',
    fajr_time: proposed,
    fajr_mode: 'auto',
    fajr_method: 'Algeria',
    fajr_offset_min: 0,
  });
});

test('Fajr "no": the wheel time is saved as the offset from the computed Fajr', async ({
  page,
}) => {
  const state = newState({ mosque: null });
  await open(page, state);
  await toFajrStep(page);
  const proposed = (await page.getByTestId('fajr-proposed').textContent())!;

  await page.getByTestId('fajr-no').click();
  await expect(page.getByTestId('fajr-wheel')).toBeVisible();
  await expect(page.getByTestId('fajr-note')).toHaveText('Same as the calculated time.');
  const later = addMinutes(proposed, 12);
  await page.getByTestId(`fajr-h-${later.slice(0, 2)}`).click();
  await page.getByTestId(`fajr-m-${later.slice(3)}`).click();
  await expect(page.getByTestId('fajr-note')).toHaveText(
    '12 minutes after the calculated time, every day.',
  );
  // Back from the wheel returns to the question, keeping nothing chosen yet.
  await page.getByTestId('wiz-back').click();
  await expect(page.getByTestId('fajr-yes')).toBeVisible();
  await page.getByTestId('fajr-no').click();
  await page.getByTestId(`fajr-h-${later.slice(0, 2)}`).click();
  await page.getByTestId(`fajr-m-${later.slice(3)}`).click();
  await page.getByTestId('fajr-save').click();
  await expect(wiz(page)).toHaveAttribute('data-step', 'review');
  await expect(page.getByTestId('review-fajr')).toContainText(later);
  await expect(page.getByTestId('review-fajr')).toContainText('Adjusted every day');

  await page.getByTestId('reg-submit').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  expect(state.calls.mosquesInsert[0]).toMatchObject({
    fajr_time: later,
    fajr_mode: 'auto',
    fajr_method: 'Algeria',
    fajr_offset_min: 12,
  });
});

test('Fajr far from the computed time (edited from the review) is saved as a fixed time', async ({
  page,
}) => {
  const state = newState({ mosque: null });
  await open(page, state);
  await toFajrStep(page);
  const proposed = (await page.getByTestId('fajr-proposed').textContent())!;
  await page.getByTestId('fajr-yes').click();
  await expect(page.getByTestId('review-fajr')).toContainText(proposed);

  await page.getByTestId('review-fajr').click();
  await page.getByTestId('fajr-no').click();
  const far = addMinutes(proposed, 120);
  await page.getByTestId(`fajr-h-${far.slice(0, 2)}`).click();
  await page.getByTestId(`fajr-m-${far.slice(3)}`).click();
  await expect(page.getByTestId('fajr-note')).toContainText('this exact time will be used');
  await page.getByTestId('fajr-save').click();
  await expect(wiz(page)).toHaveAttribute('data-step', 'review');
  await expect(page.getByTestId('review-fajr')).toContainText('Same time every day');

  await page.getByTestId('reg-submit').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  expect(state.calls.mosquesInsert[0]).toMatchObject({
    fajr_time: far,
    fajr_mode: 'fixed',
    fajr_method: 'Algeria',
    fajr_offset_min: 0,
  });
});

test('pending: "check again" while still pending opens a friendly dialog', async ({ page }) => {
  const state = newState({ mosque: mosqueRow('pending') });
  await open(page, state);
  await expect(page.getByTestId('pending-screen')).toBeVisible();
  await expect(page.getByTestId('pending-mosque')).toHaveText('مسجد النور – الجزائر');
  await page.getByTestId('pending-check').click();
  const dialog = page.getByTestId('pending-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('being processed');
  await page.getByTestId('pending-ok').click();
  await expect(dialog).toHaveCount(0);

  // Approved in the meantime: "check again" opens the mosque, no dialog.
  state.mosque = mosqueRow('approved');
  await page.getByTestId('pending-check').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await expect(page.getByTestId('pending-dialog')).toHaveCount(0);
});

test('C-16: a mosque suspended by the owner shows a paused screen, never the code (ar, RTL)', async ({
  page,
  browserName,
}) => {
  const state = newState({ mosque: mosqueRow('suspended') });
  await open(page, state, 'ar');
  const screen = page.getByTestId('suspended-screen');
  await expect(screen).toBeVisible();
  await expect(screen).toContainText('تم إيقاف حساب المسجد مؤقتًا');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('code-qr')).toHaveCount(0);
  if (browserName === 'chromium') await page.screenshot({ path: `${SHOTS}/ar-suspended.png` });

  // Re-activated by the owner: the next check opens the code screen again.
  state.mosque = mosqueRow('approved');
  await page.reload();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});

test("home shows today's Fajr from the daily calculation, and «name – city»", async ({ page }) => {
  const row = {
    ...mosqueRow('approved'),
    fajr_mode: 'auto' as const,
    fajr_method: 'Algeria',
    fajr_offset_min: 7,
  };
  await open(page, newState({ mosque: row as ReturnType<typeof mosqueRow> }));
  const expected = fajrTimeOn('2026-11-30', {
    timeZone: row.time_zone,
    fajrTime: row.fajr_time,
    fajrMode: 'auto',
    lat: row.lat,
    lng: row.lng,
    fajrMethod: 'Algeria',
    fajrOffsetMin: 7,
  });
  expect(expected).not.toBe(row.fajr_time);
  await expect(page.getByTestId('fajr-today')).toContainText(expected);
  await expect(page.getByTestId('mosque-name')).toHaveText('مسجد النور – الجزائر');
});

const OTHER_ID = '55555555-5555-4555-8555-555555555555';
const cardsState = (ar = false) =>
  newState({
    today: [
      {
        id: 'a1',
        child_id: CHILD_ID,
        scanned_at: '2026-11-30T04:40:00Z',
        children: { first_name: ar ? 'يوسف' : 'Yusuf', father_name: 'Ali', age: 9 },
      },
    ],
    children: [
      {
        id: CHILD_ID,
        first_name: 'Yusuf',
        father_name: 'Ali',
        age: 9,
        country: 'DZ',
        guardian_id: 'someone-else',
      },
      ...Array.from({ length: 16 }, (_, i) => ({
        id: `${OTHER_ID.slice(0, -2)}${String(i).padStart(2, '0')}`,
        first_name: ar
          ? ['عمر', 'علي', 'حمزة', 'بلال'][i % 4]!
          : ['Omar', 'Ali', 'Hamza', 'Bilal'][i % 4]!,
        father_name: 'Khaled',
        age: 7,
        country: 'DZ',
        guardian_id: USER_ID,
      })),
      {
        id: '66666666-6666-4666-8666-666666666666',
        first_name: 'Zaid',
        father_name: 'Omar',
        age: 8,
        country: 'DZ',
        guardian_id: 'another-family',
      },
    ],
  });

test('print cards: choose children, A4 sheet with 3 columns, cut marks, QR ≥ 3 cm, first name only', async ({
  page,
  browserName,
}) => {
  await open(page, cardsState());
  await page.getByTestId('print-cards-btn').click();
  const layer = page.getByTestId('print-cards');
  await expect(layer).toBeVisible();

  // Today's child is preselected; children registered by this imam are offered; others are not.
  await expect(page.getByTestId(`cards-child-${CHILD_ID}`)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('cards-mine').getByRole('checkbox')).toHaveCount(16);
  await expect(layer).not.toContainText('Zaid');
  await expect(page.getByTestId('a4-card')).toHaveCount(1);
  await page.getByTestId('cards-mine-all').click();
  await expect(page.getByTestId('a4-card')).toHaveCount(17);
  await expect(page.getByTestId('a4-page')).toHaveCount(2); // 15 per page
  await expect(page.getByTestId('cards-print')).toHaveText('Print 17 cards');

  // First name only, the pocket-card payload with error correction H.
  const first = page.getByTestId('a4-card').first();
  await expect(first).toContainText('Yusuf');
  await expect(first).toHaveText('Rijal Al-FajrYusuf'); // no father's name
  await expect(page.getByTestId('a4-sheet')).not.toContainText('Khaled');
  await expect(page.getByTestId('a4-qr').first()).toHaveAttribute(
    'data-payload',
    `RAFC1|${CHILD_ID}`,
  );

  // Print media: only the sheet, real size, 3 columns, light dashed cut lines.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('cards-print')).toBeHidden();
  await expect(page.getByTestId('cards-mine')).toBeHidden();
  const cards = page.getByTestId('a4-card');
  const boxes = await cards.evaluateAll((els) =>
    els.slice(0, 6).map((e) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: r.width };
    }),
  );
  expect(new Set(boxes.map((b) => b.x)).size).toBe(3);
  expect(boxes[0]!.y).toBe(boxes[2]!.y);
  expect(boxes[3]!.y).toBeGreaterThan(boxes[0]!.y);
  expect(boxes[0]!.w).toBeGreaterThan(230); // ~63 mm
  const qr = await page.getByTestId('a4-qr').first().boundingBox();
  expect(qr!.width).toBeGreaterThanOrEqual(113); // 3 cm at 96 dpi
  const border = await first.evaluate((e) => getComputedStyle(e).borderBlockEndStyle);
  expect(border).toBe('dashed');
  if (browserName === 'chromium') {
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: `${SHOTS}/en-cards-a4-print.png`, fullPage: true });
    await page.pdf({ path: `${SHOTS}/en-cards-a4.pdf`, format: 'A4', preferCSSPageSize: true });
  }
  await page.emulateMedia({ media: 'screen' });
  await page.keyboard.press('Escape');
  await expect(layer).toHaveCount(0);
});

for (const lang of ['ar', 'en', 'fr'] as const) {
  test(`screenshots in ${lang}: every registration step, pending dialog, print cards`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'screenshots are taken in Chromium only');
    const shot = (name: string, fullPage = false) =>
      page.screenshot({ path: `${SHOTS}/${lang}-${name}.png`, fullPage });
    const settle = () => page.waitForTimeout(650);
    const ar = lang === 'ar';
    await page.setViewportSize({ width: 390, height: 844 });
    // Legacy pending screen kept for screenshots (new mosques are approved at once since C-16).
    const state = newState({ mosque: null, registerStatus: 'pending' });
    await open(page, state, lang);
    await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    await page.evaluate(() => document.fonts.ready);

    await settle();
    await shot('wizard-1-country');
    await page.getByTestId('reg-country').click();
    await page.getByTestId('reg-country-search').fill(ar ? 'جزا' : 'alg');
    await page.waitForTimeout(400);
    await shot('country-sheet');
    await page.getByTestId('reg-country-option-DZ').click();
    await expect(page.getByTestId('reg-country-sheet')).toHaveCount(0);
    await next(page);

    await settle();
    await shot('wizard-2-region');
    await page.getByTestId('reg-region-option-Algiers').click();
    await next(page);

    await page
      .getByTestId('reg-name')
      .fill(ar ? 'مسجد النور' : lang === 'fr' ? 'Mosquée En-Nour' : 'Al-Nour Mosque');
    await page.getByTestId('reg-city').fill(ar ? 'باب الوادي' : 'Bab El Oued');
    await settle();
    await shot('wizard-3-name');
    await next(page);

    await page.getByTestId('reg-type-masjid').click();
    await settle();
    await shot('wizard-4-type');
    await next(page);

    await page.getByTestId('reg-locate').click();
    await expect(page.getByTestId('map-status')).toHaveAttribute('class', /placed/);
    await settle();
    await shot('wizard-5-map');
    await next(page);

    await settle();
    await shot('wizard-6-fajr');
    await page.getByTestId('fajr-no').click();
    await page.getByTestId('fajr-m-30').click();
    await settle();
    await shot('wizard-6-fajr-edit');
    await page.getByTestId('wiz-back').click();
    await page.getByTestId('fajr-yes').click();

    await settle();
    await page.getByTestId('reg-advanced').click();
    await shot('wizard-7-review');
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(300);
    await shot('wizard-7-review-advanced');
    await page.getByTestId('reg-submit').click();
    await expect(page.getByTestId('pending-screen')).toBeVisible();
    await page.getByTestId('pending-check').click();
    await expect(page.getByTestId('pending-dialog')).toBeVisible();
    await page.waitForTimeout(400);
    await shot('pending-dialog');
  });

  test(`screenshots in ${lang}: print cards screen`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'screenshots are taken in Chromium only');
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, cardsState(lang === 'ar'), lang);
    await page.getByTestId('print-cards-btn').click();
    await page.getByTestId('cards-mine-all').click();
    await expect(page.getByTestId('a4-card')).toHaveCount(17);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${lang}-cards.png` });
    await page.getByTestId('a4-sheet').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${lang}-cards-preview.png` });
  });
}
