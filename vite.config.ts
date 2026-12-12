/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Eski WebView lar (global qoida "old browsers"): legacy bölaklar + polyfill lar; eng past muhit — package.json
// "browserslist" (Chrome/Android WebView 61+, iOS Safari 12+). Build oxirida es-check şu röyxat böyiça tekşiradi.
export default defineConfig({
  plugins: [react(), legacy({ modernPolyfills: true, renderLegacyChunks: true })],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    // Mantine bitta vendor bölak (~115 kB gzip) — ogohlantiriş çegarasi undan yuqori.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Katta kutubxonalar öz bölaklarida: deploy lar orasida keşda qoladi. Sahifalar — router dagi lazy bölaklar.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return 'react';
          if (id.includes('@mantine') || id.includes('@floating-ui')) return 'mantine';
          if (id.includes('@tanstack')) return 'query';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
      '/mcp': process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
      '/oauth': process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
      '/.well-known': process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080',
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
