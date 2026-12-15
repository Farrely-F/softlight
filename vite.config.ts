import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { handleAiRequest } from './server/ai-proxy.mjs'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_BASE || '/'
  // Absolute URL of the deployed site (e.g. https://user.github.io/softlight/). Social crawlers need
  // absolute og:image URLs; when unset we fall back to the base path, which works for same-origin use.
  const siteUrl = (env.VITE_SITE_URL ? env.VITE_SITE_URL.replace(/\/?$/, '/') : base)

  return {
    base,
    build: {
      // Main bundle includes Motion + landing; the editor is lazy-loaded and heic2any is on-demand.
      chunkSizeWarningLimit: 1500,
    },
    plugins: [
      {
        // Same optional AI proxy in dev as in `npm run server`, reading AI_* from .env.
        name: 'softlight-ai-proxy',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            handleAiRequest(req, res, { ...process.env, ...env }).then((handled) => {
              if (!handled) next()
            }, next)
          })
        },
      },
      {
        name: 'softlight-site-url',
        transformIndexHtml: (html: string) => html.replaceAll('%SITE_URL%', siteUrl),
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
        manifest: {
          name: 'Softlight',
          short_name: 'Softlight',
          description: 'Photo presets without the guesswork. 120 original looks, guided picks, and honest sliders — all on your device.',
          id: './',
          lang: 'en',
          categories: ['photo', 'graphics', 'productivity'],
          theme_color: '#090808',
          background_color: '#090808',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: './',
          scope: './',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest,json,woff,woff2,ttf}'],
          // Keep the HEIC decoder and sample photos out of the install precache.
          globIgnores: ['**/heic2any-*.js', '**/samples/**', '**/og-image.png'],
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/heic2any-.*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'softlight-heic2any',
                expiration: { maxEntries: 2 },
              },
            },
            {
              urlPattern: /\/samples\/.*\.(?:jpg|jpeg|png|webp)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'softlight-samples',
                expiration: { maxEntries: 12 },
              },
            },
          ],
        },
      }),
    ],
  }
})
