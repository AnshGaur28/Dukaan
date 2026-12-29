import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const API = process.env.API_URL || 'http://localhost:5454';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // The shop and its API share one address, also in production. So there is
    // no CORS, and the login cookie is a normal first-party cookie.
    proxy: { '/api': API, '/media': API },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['test/**/*.test.{js,jsx}'],
    setupFiles: ['test/setup.js'],
    // Longer than a single wait in test/setup.js, so a failure says what was missing.
    testTimeout: 15_000,
  },
});
