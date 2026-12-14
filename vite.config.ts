import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

const pwa = VitePWA({
  registerType: 'autoUpdate',
  includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
  manifest: {
    name: 'Lift tracker',
    short_name: 'Lifts',
    description: 'Log your lifts in seconds.',
    theme_color: '#0e1014',
    background_color: '#0e1014',
    display: 'standalone',
    orientation: 'portrait',
    start_url: '/#home',
    icons: [
      { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    runtimeCaching: [
      {
        urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
        handler: 'CacheFirst',
        options: { cacheName: 'fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
      },
    ],
  },
})

// `npm run build` → installable, offline-capable PWA in dist/.
// `npm run build:single` → one self-contained index.html in dist-single/ (for a quick shareable preview).
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'single' ? viteSingleFile() : pwa],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  build: mode === 'single' ? { outDir: 'dist-single' } : {},
}))
