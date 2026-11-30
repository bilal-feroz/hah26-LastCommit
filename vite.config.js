import { defineConfig } from 'vite';

// Relative base so the built book can be opened from any folder or static host.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1400 },
});
