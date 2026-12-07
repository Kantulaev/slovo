import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: '/',
          name: 'SLOVO — Learn Russian through the Bible',
          short_name: 'SLOVO',
          description:
            'Warm, interactive Russian language learning through living Scripture (BTI Russian & BSB English) with 3D companions, 10-step lessons, and offline PWA support.',
          theme_color: '#2D6A4F',
          background_color: '#FCF9F2',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallbackDenylist: [/^\/fonts\//, /^\/data\//, /^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /\/data\/manifest\.json$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/data\/.*\.json\.gz$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'slovo-offline-bibles-v2',
                expiration: {maxEntries: 25, maxAgeSeconds: 60 * 60 * 24 * 90},
              },
            },
            {
              urlPattern: /^https:\/\/bolls\.life\/static\/bolls\/app\/views\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'bolls-metadata',
                expiration: {maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 7},
              },
            },
            {
              urlPattern: /^https:\/\/bolls\.life\/(get-text|get-books|dictionary-definition)\/.*/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'bolls-api-runtime',
                expiration: {maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14},
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    build: {
      target: ['es2020', 'safari14'],
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (
              id.includes('firebase-firestore') ||
              id.includes('/@firebase/firestore') ||
              id.includes('/firebase/firestore/')
            ) {
              return 'vendor-firestore';
            }
            if (id.includes('/firebase/') || id.includes('/@firebase/')) return 'vendor-firebase';
            if (id.includes('/leaflet/')) return 'vendor-map';
            if (
              id.includes('/@dicebear/toon-head') ||
              id.includes('/@dicebear/adventurer') ||
              id.includes('/@dicebear/avataaars')
            ) {
              return 'vendor-avatar-styles';
            }
            if (id.includes('/@dicebear/')) return 'vendor-avatar';
            if (id.includes('/framer-motion/')) return 'vendor-motion';
            if (id.includes('/dexie/') || id.includes('/fflate/')) return 'vendor-offline';
            if (id.includes('/lucide-react/')) return 'vendor-icons';
            if (id.includes('/react/') || id.includes('/react-dom/')) return 'vendor-react';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
