import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { PALETTE } from './src/geo/palette.js';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      workbox: {
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,webmanifest,png,jpg,jpeg,webp,svg}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /\/audio\/.+\.json$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'em-audio-meta-v2',
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 30
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /\/audio\/.+\.(m4a|mp3|wav)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'em-audio-v2',
              expiration: {
                maxEntries: 240,
                maxAgeSeconds: 60 * 60 * 24 * 30
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      manifest: {
        name: '工程机械：超市建造',
        short_name: '工程机械',
        description: '3D 工程机械双龄科普与超市建造沙盘：支持 8 机接管驾驶、图鉴解剖、萌娃启蒙卡与离线 PWA',
        display: 'standalone',
        orientation: 'any',
        scope: './',
        start_url: './',
        lang: 'zh-CN',
        background_color: PALETTE.UI_INK,
        theme_color: PALETTE.YELLOW,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
});
