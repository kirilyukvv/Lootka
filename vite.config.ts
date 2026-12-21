import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// BASE_PATH is "/lootka/" on GitHub Pages and "/" everywhere else.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,png,svg}'],
        maximumFileSizeToCacheInBytes: 4_000_000,
        // Hero animations are cached as they are first shown, so they also play offline.
        // They keep their file names between versions, so the cached copy is refreshed in the background.
        runtimeCaching: [{ urlPattern: /\/heroes\/.*\.json$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'heroes-v6' } }],
      },
      manifest: {
        name: 'Lootka',
        short_name: 'Lootka',
        description: 'Family money as a game',
        lang: 'en',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
