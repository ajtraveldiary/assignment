import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `npm run dev` runs this Vite server and `wrangler dev` side by side; /api goes to the Worker.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        bypass(req) {
          if (req.headers.origin && req.headers.host && req.headers.origin === `http://${req.headers.host}`) {
            req.headers.origin = 'http://127.0.0.1:8787';
          }
        },
      },
    },
    // The design system lives one folder up and is imported directly, so the app never drifts from it.
    fs: { allow: ['..'] },
  },
  build: { outDir: 'dist', emptyOutDir: true },
  test: { environment: 'node', include: ['shared/**/*.test.ts', 'worker/**/*.test.ts', 'src/**/*.test.ts'] },
});
