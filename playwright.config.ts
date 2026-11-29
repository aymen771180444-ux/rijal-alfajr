import { defineConfig, devices } from '@playwright/test';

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
  ],
  webServer: [
    {
      command: 'npm run build -w apps/family && npm run preview -w apps/family',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run build -w apps/mosque && npm run preview -w apps/mosque',
      url: 'http://localhost:4174',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
