import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
  base: demo ? './' : '/',
  resolve: {
    alias: {
      '@demo': r(demo ? './src/demo/index.tsx' : './src/demo/stub.tsx'),
      ...(demo ? { '@supabase/supabase-js': r('./src/demo/fake-supabase.ts') } : {})
    }
  },
  plugins: [
    react(),
    !demo && VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'RUAGENTS',
        short_name: 'RUAGENTS',
        description: 'Command center konten Kira & Nofri',
        lang: 'id',
        start_url: '/',
        display: 'standalone',
        background_color: '#FCFBFB',
        theme_color: '#3E2F59',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      injectManifest: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'] },
      devOptions: { enabled: false }
    })
  ]
  };
});
