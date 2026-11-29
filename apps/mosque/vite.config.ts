import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // The single .env (git-ignored) lives at the repo root.
  envDir: '../..',
  plugins: [
    react(),
    VitePWA({
      // Prompt, never auto-reload: an update must not interrupt a scan or touch IndexedDB (C-06).
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      // Precache the bundled fonts too (D34), so the app looks the same offline.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'رجال الفجر — المسجد',
        short_name: 'رجال الفجر — المسجد',
        description: 'Fajr attendance for children',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b1d3a',
        theme_color: '#0b1d3a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
