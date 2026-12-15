import { defineConfig } from 'vite';

// base './' keeps every path relative, so the built game runs from any folder or link.
// The art pack already lives in public/assets, so Vite's own output goes to build/ instead.
export default defineConfig({
  base: './',
  build: { assetsDir: 'build', assetsInlineLimit: 48000, target: 'es2020' },
  test: { environment: 'node' },
});
