import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const api = process.env.NOTEBOOK_API ?? 'http://127.0.0.1:5000';

const proxy = Object.fromEntries(['/sources', '/upload', '/chat', '/briefing', '/quiz', '/generate-image', '/health'].map((path) => [path, api]));

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 3000, proxy },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
  // Only the reader needs pdf.js, and it is loaded when the first PDF is opened.
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
