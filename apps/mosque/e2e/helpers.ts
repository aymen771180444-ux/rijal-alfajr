import type { Page, Route } from '@playwright/test';

export const MOSQUE_ID = '11111111-1111-4111-8111-111111111111';
export const USER_ID = '22222222-2222-4222-8222-222222222222';
export const CHILD_ID = '33333333-3333-4333-8333-333333333333';
// Any 64 hex chars in PostgREST's bytea form (a literal backslash + x). Not a real secret.
export const SECRET_BYTEA = '\\x' + '0123456789abcdef'.repeat(4);

/** Mosque in Algiers (UTC+1, no DST), Fajr 05:30 local -> window 04:30-06:30 local = 03:30-05:30 UTC. */
export const BEFORE_WINDOW = '2026-11-30T01:00:00Z'; // 02:00 local, window opens in 2h30
export const IN_WINDOW = '2026-11-30T04:45:10Z'; // 05:45 local, inside [04:30, 06:30]

export type MosqueStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export function mosqueRow(status: MosqueStatus = 'approved') {
  return {
    id: MOSQUE_ID,
    name: 'مسجد النور',
    city: 'الجزائر',
    country: 'DZ',
    region: 'Algiers',
    type: 'masjid',
    lat: 36.75,
    lng: 3.06,
    time_zone: 'Africa/Algiers',
    fajr_time: '05:30',
    status,
  };
}

export interface MockState {
  /** null = this user has no mosque yet (registration). */
  mosque: ReturnType<typeof mosqueRow> | null;
  /** Status a newly registered mosque gets from the server (C-16 / D40: approved at once). */
  registerStatus: MosqueStatus;
  /** Epoch ms the `time` function returns. */
  serverNow: () => number;
  children: unknown[];
  today: unknown[];
  staffMark: (body: Record<string, unknown>) => { status: number; body: Record<string, unknown> };
  calls: {
    staffMark: Record<string, unknown>[];
    mosquesInsert: Record<string, unknown>[];
    childrenInsert: Record<string, unknown>[];
    guardiansInsert: number;
    outbound: string[];
  };
}

function b64url(s: string): string {
  return Buffer.from(s).toString('base64url');
}

function fakeJwt(): string {
  const payload = {
    sub: USER_ID,
    role: 'authenticated',
    aud: 'authenticated',
    exp: 4102444800,
    is_anonymous: true,
  };
  return `${b64url('{"alg":"HS256","typ":"JWT"}')}.${b64url(JSON.stringify(payload))}.sig`;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': '*',
};

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
    body: body === undefined ? '' : JSON.stringify(body),
  });

export function newState(overrides: Partial<MockState> = {}): MockState {
  return {
    mosque: mosqueRow('approved'),
    registerStatus: 'approved',
    serverNow: () => Date.parse(IN_WINDOW),
    children: [],
    today: [],
    staffMark: () => ({
      status: 200,
      body: {
        status: 'confirmed',
        attendanceId: 'a1',
        date: '2026-11-30',
        duplicate: false,
        child: { firstName: 'Yusuf', fatherName: 'Ali', age: 9 },
      },
    }),
    calls: {
      staffMark: [],
      mosquesInsert: [],
      childrenInsert: [],
      guardiansInsert: 0,
      outbound: [],
    },
    ...overrides,
  };
}

/** Mocks ALL Supabase traffic (auth, rest, functions) and OSM tiles. Nothing reaches the real project. */
export async function mockSupabase(page: Page, state: MockState): Promise<void> {
  await seedDevice(page);
  const session = {
    access_token: fakeJwt(),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 4102444800,
    refresh_token: 'refresh',
    user: {
      id: USER_ID,
      aud: 'authenticated',
      role: 'authenticated',
      is_anonymous: true,
      app_metadata: {},
      user_metadata: {},
      created_at: '2026-11-29T00:00:00Z',
    },
  };

  // Map tiles (any OSM tile host) are mocked too (a plain land-colored pixel): no network in e2e.
  await page.route(/tile\.openstreetmap\.org\//, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN49uohAAVrArL8ffr+AAAAAElFTkSuQmCC',
        'base64',
      ),
    }),
  );

  await page.route('**/auth/v1/**', (route) => {
    const req = route.request();
    state.calls.outbound.push(`${req.method()} ${new URL(req.url()).pathname}`);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === 'GET') return json(route, 200, session.user);
    return json(route, 200, session);
  });

  await page.route('**/functions/v1/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    state.calls.outbound.push(`${req.method()} ${path}`);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (path.endsWith('/time')) return json(route, 200, { now: state.serverNow() });
    if (path.endsWith('/staff-mark')) {
      const body = JSON.parse(req.postData() ?? '{}') as Record<string, unknown>;
      state.calls.staffMark.push(body);
      const r = state.staffMark(body);
      return json(route, r.status, r.body);
    }
    return json(route, 404, { error: 'not_mocked' });
  });

  await page.route('**/rest/v1/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^.*\/rest\/v1\//, '');
    const method = req.method();
    state.calls.outbound.push(`${method} /rest/v1/${path}`);
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const body = (): Record<string, unknown> =>
      JSON.parse(req.postData() ?? '{}') as Record<string, unknown>;

    if (path === 'mosque_staff' && method === 'GET') {
      return json(route, 200, state.mosque ? [{ role: 'imam', mosques: state.mosque }] : []);
    }
    if (path === 'mosques' && method === 'POST') {
      const b = body();
      state.calls.mosquesInsert.push(b);
      state.mosque = { ...mosqueRow(state.registerStatus), ...(b as object) } as ReturnType<
        typeof mosqueRow
      >;
      return json(route, 201, undefined);
    }
    if (path === 'mosque_secrets') return json(route, 200, [{ secret: SECRET_BYTEA }]);
    if (path === 'attendance') return json(route, 200, state.today);
    if (path === 'children' && method === 'GET') return json(route, 200, state.children);
    if (path === 'children' && method === 'POST') {
      state.calls.childrenInsert.push(body());
      return json(route, 201, undefined);
    }
    if (path === 'guardians' && method === 'POST') {
      state.calls.guardiansInsert++;
      return json(route, 201, undefined);
    }
    return json(route, 404, { message: 'not mocked' });
  });
}

/** Sets the app language before the page loads. */
export async function setLang(page: Page, lang: 'ar' | 'en' | 'fr'): Promise<void> {
  await page.addInitScript((l) => {
    try {
      localStorage.setItem('rijal.lang', l);
    } catch {
      /* ignore */
    }
  }, lang);
}

/**
 * C-15: older tests expect the pre-C-15 first launch: Arabic and no first-use tour. Seeds both only
 * when absent (a test's own choice wins). Tests of the tour / device language call `freshDevice()`.
 */
export async function seedDevice(page: Page | import('@playwright/test').BrowserContext) {
  await page.addInitScript(() => {
    try {
      if ((window as unknown as { __rijalFresh?: boolean }).__rijalFresh) return;
      if (localStorage.getItem('rijal.lang') === null) localStorage.setItem('rijal.lang', 'ar');
      if (localStorage.getItem('rijal.tour.mosque') === null)
        localStorage.setItem('rijal.tour.mosque', '1');
    } catch {
      /* ignore */
    }
  });
}

/** Opt out of `seedDevice` (call BEFORE mockSupabase): device language and the tour behave as on a new phone. */
export async function freshDevice(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __rijalFresh?: boolean }).__rijalFresh = true;
  });
}
