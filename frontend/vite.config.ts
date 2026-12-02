/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // En GitHub Pages la web vive en /<repositorio>/ (VITE_BASE la indica al compilar).
  base: (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.VITE_BASE ?? '/',
  plugins: [react()],
  test: {
    coverage: {
      // Lógica de la web. Los componentes y lo que depende del navegador (CheerpJ, service worker,
      // CodeMirror) se prueban de extremo a extremo con Playwright (carpeta e2e).
      include: ['src/lib/**', 'src/store/**'],
      exclude: ['src/**/*.test.ts', 'src/lib/browserEngine.ts', 'src/lib/offline.ts', 'src/lib/traceLine.ts', 'src/lib/editor.ts', 'src/store/theme.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      thresholds: { lines: 85, functions: 80 },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@codemirror') || id.includes('@lezer') || id.includes('@uiw')) return 'editor';
          if (id.includes('react-markdown') || id.includes('remark') || id.includes('rehype') || id.includes('highlight') || id.includes('micromark') || id.includes('mdast') || id.includes('hast')) return 'markdown';
        },
      },
    },
  },
});
