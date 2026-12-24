import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

function seoSiteUrlPlugin(siteUrl) {
  const DEFAULT_ORIGIN = 'https://bookmate-app.pages.dev';
  const normalized = (siteUrl || DEFAULT_ORIGIN).trim().replace(/\/+$/, '');

  return {
    name: 'bookmate-seo-site-url',
    transformIndexHtml(html) {
      return html.replaceAll(DEFAULT_ORIGIN, normalized);
    },
    closeBundle() {
      if (normalized === DEFAULT_ORIGIN) return;
      for (const file of ['robots.txt', 'sitemap.xml']) {
        const target = path.resolve(process.cwd(), 'dist', file);
        if (fs.existsSync(target)) {
          const content = fs.readFileSync(target, 'utf8');
          fs.writeFileSync(target, content.replaceAll(DEFAULT_ORIGIN, normalized), 'utf8');
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), seoSiteUrlPlugin(env.VITE_SITE_URL)],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('leaflet')) return 'vendor-map';
            if (id.includes('@mui') || id.includes('@emotion')) return 'vendor-mui';
            if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/')) {
              return 'vendor-react';
            }
            if (id.includes('axios') || id.includes('qrcode')) return 'vendor-utils';
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/tests/setupTests.js',
    },
  };
});
