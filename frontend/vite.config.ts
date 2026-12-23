import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Local development borrows the Firebase settings of the published site, for example
//   $env:FIREBASE_SITE="https://your-project.web.app"; npm run dev
const site = process.env.FIREBASE_SITE;
const proxy = site ? { '/__/firebase': { target: site, changeOrigin: true } } : undefined;

// Tells versions of the app apart (see services/update.ts). 0 outside a Git folder.
const version = (() => {
  try {
    return Number(execSync('git log -1 --format=%ct', { stdio: ['ignore', 'pipe', 'ignore'] })) || 0;
  } catch {
    return 0;
  }
})();

export default defineConfig({
  define: { __VERSION__: version },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
  build: { target: 'es2022' },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    restoreMocks: true,
  },
});
