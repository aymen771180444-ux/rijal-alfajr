import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/{types,totp,qr,fajr,window,streak,normalize,sync}.ts'],
      reporter: ['text'],
      thresholds: { lines: 90 },
    },
  },
});
