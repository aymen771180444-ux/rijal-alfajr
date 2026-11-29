import { defineConfig, devices } from '@playwright/test';

// E2E_APP=family or E2E_APP=mosque builds and tests one app only; unset = both.
const only = process.env.E2E_APP;
const want = (app: string) => !only || only === app;

export default defineConfig({
  testDir: '.',
  testMatch: 'apps/*/e2e/*.spec.ts',
  fullyParallel: true,
  reporter: 'list',
  projects: [
    {
      name: 'family-chromium',
      testMatch: 'apps/family/e2e/*.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4173' },
    },
    {
      name: 'family-webkit',
      testMatch: 'apps/family/e2e/*.spec.ts',
      use: { ...devices['Desktop Safari'], baseURL: 'http://localhost:4173' },
    },
    {
      name: 'mosque-chromium',
      testMatch: 'apps/mosque/e2e/*.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4174' },
    },
    {
      name: 'mosque-webkit',
      testMatch: 'apps/mosque/e2e/*.spec.ts',
      use: { ...devices['Desktop Safari'], baseURL: 'http://localhost:4174' },
    },
  ].filter((p) => want(p.name.split('-')[0]!)),
  webServer: (['family', 'mosque'] as const)
    .filter(want)
    .map((app) => ({
      command: `npm run build -w apps/${app} && npm run preview -w apps/${app}`,
      url: `http://localhost:${app === 'family' ? 4173 : 4174}`,
      reuseExistingServer: true,
      timeout: 120_000,
    })),
});
