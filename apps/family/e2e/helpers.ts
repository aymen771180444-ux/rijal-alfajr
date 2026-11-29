import { expect, type Page } from '@playwright/test';

export const USER_ID = '11111111-1111-4111-8111-111111111111';
export const CODE = 'ABCDEFGHIJKLM';

const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const fakeJwt = () =>
  `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    sub: USER_ID,
    role: 'authenticated',
    aud: 'authenticated',
    exp: 4_000_000_000,
  })}.sig`;

export interface MockMosque {
  id: string;
  name: string;
  time_zone: string;
  fajr_time: string;
}

/** A mosque in UTC whose Fajr window contains "now" (inWindow) or is ~12 hours away (not inWindow). */
export function makeMosque(id: string, inWindow: boolean): MockMosque {
  const d = new Date(Date.now() + (inWindow ? 0 : 12 * 3_600_000));
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return { id, name: 'Test Mosque', time_zone: 'UTC', fajr_time: `${hh}:${mm}` };
}

export interface Mocks {
  requests: { method: string; url: string; body: string | null }[];
}

/** Mocks ALL Supabase traffic: e2e never reaches the real project. */
export async function mockSupabase(page: Page, mosques: MockMosque[] = []): Promise<Mocks> {
  const mocks: Mocks = { requests: [] };
  const record = (r: import('@playwright/test').Request) =>
    mocks.requests.push({ method: r.method(), url: r.url(), body: r.postData() });

  await page.route('**/auth/v1/**', async (route) => {
    record(route.request());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: fakeJwt(),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: 4_000_000_000,
        refresh_token: 'refresh',
        user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', is_anonymous: true },
      }),
    });
  });
  await page.route('**/functions/v1/**', async (route) => {
    record(route.request());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ now: Date.now() }),
    });
  });
  await page.route('**/rest/v1/**', async (route) => {
    const req = route.request();
    record(req);
    const headers = { 'access-control-allow-origin': '*' };
    if (req.method() === 'GET' && req.url().includes('/mosques')) {
      const found = mosques.filter((m) => req.url().includes(`id=eq.${m.id}`));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers,
        body: JSON.stringify(found),
      });
      return;
    }
    if (req.method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          ...headers,
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      });
      return;
    }
    await route.fulfill({ status: 201, headers, body: '' });
  });
  return mocks;
}

/** Leaves the first-run language screen when it is showing (fresh install). */
export async function passLanguage(page: Page) {
  const start = page.getByTestId('wiz-start');
  await expect(start.or(page.getByTestId('first-name'))).toBeVisible();
  if (await start.isVisible()) await start.click();
  await expect(page.getByTestId('first-name')).toBeVisible();
}

/** Runs the whole onboarding wizard (D37) and lands on the home screen. */
export async function addChild(page: Page, firstName: string, fatherName = 'Ahmed', age = '7') {
  await passLanguage(page);
  await page.getByTestId('first-name').fill(firstName);
  await page.getByTestId('wiz-next').click();
  await page.getByTestId('father-name').fill(fatherName);
  await page.getByTestId('wiz-next').click();
  await page.getByTestId(`age-${age}`).click();
  await page.getByTestId('wiz-next').click();
  await pickCountry(page, 'DZ');
  await page.getByTestId('wiz-next').click();
  await expect(page.getByTestId('welcome-done')).toBeVisible();
  await page.getByTestId('welcome-go').click();
}

/** Opens the country sheet, picks a country and waits for the sheet to slide away. */
export async function pickCountry(page: Page, code: string) {
  await page.getByTestId('country').click();
  await expect(page.getByTestId('country-sheet')).toBeVisible();
  await page.getByTestId(`country-option-${code}`).click();
  await expect(page.getByTestId('country-sheet')).toHaveCount(0);
}

export const mosqueQR = (mosqueId: string, step = 1234567) => `RAF1|${mosqueId}|${step}|${CODE}`;

export async function scan(page: Page, text: string) {
  await page.waitForFunction(() => typeof window.__rijalScan === 'function');
  await page.evaluate((t) => window.__rijalScan!(t), text);
}

export async function startWithChild(page: Page, name = 'Yusuf') {
  await page.goto('/');
  await addChild(page, name);
  await expect(page.getByTestId('child-name')).toHaveText(name);
}

declare global {
  interface Window {
    __rijalScan?: (text: string) => void;
  }
}
