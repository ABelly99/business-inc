import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// Built output goes to /docs so GitHub Pages can serve it straight from the main branch.
export default defineConfig(({ command }) => ({
  base: './',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 2048,
    chunkSizeWarningLimit: 900,
  },
  server: { host: true, port: 5173 },
  define: { __DEV__: JSON.stringify(command === 'serve'), __VERSION__: JSON.stringify(pkg.version) },
}));
