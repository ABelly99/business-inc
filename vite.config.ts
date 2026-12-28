/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

/** Writes a service worker that knows every file of this build, so that the game starts without internet. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const pub = (readdirSync('public', { recursive: true }) as string[]).filter((f) => statSync(join('public', f)).isFile() && !f.startsWith('.') && !['share.jpg', 'icon-512.png', 'icon-mask.png'].includes(f));
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html');
      const hash = createHash('sha256').update(built.join());
      for (const f of pub) hash.update(readFileSync(join('public', f)));
      hash.update(readFileSync('index.html'));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(`bi-${hash.digest('hex').slice(0, 12)}`, ['./', ...built], pub.map((f) => f.replaceAll('\\', '/'))) });
    },
  };
}
const worker = (v: string, core: string[], pictures: string[]) => `// Made by vite.config.ts. Keeps the whole game on the phone.
const V = ${JSON.stringify(v)};
const CORE = ${JSON.stringify(core)};
const PICTURES = ${JSON.stringify(pictures)};
const fresh = (f) => new Request(f, { cache: 'reload' });
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then(async (c) => {
  await c.addAll(CORE.map(fresh));
  await Promise.all(PICTURES.map((f) => c.add(fresh(f)).catch(() => {})));
  await self.skipWaiting();
})));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('bi-') && n !== V).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // the newest version when there is internet, otherwise the one on the phone
    const late = new Promise((_, no) => setTimeout(no, 3500));
    e.respondWith(Promise.race([fetch(r).then((a) => (a.ok ? a : Promise.reject())), late]).catch(() => caches.match(r, { ignoreSearch: true, ignoreVary: true }).then((m) => m || caches.match('./', { ignoreVary: true })).then((m) => m || fetch(r))));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true, ignoreVary: true }).then((m) => m || fetch(r)));
});
`;

// Built output goes to /docs so GitHub Pages can serve it straight from the main branch.
export default defineConfig(({ command }) => ({
  base: './',
  plugins: [offline()],
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 2048,
    chunkSizeWarningLimit: 1200,
  },
  server: { host: true, port: 5173 },
  // some tests play years of the game
  test: { testTimeout: 30_000, hookTimeout: 60_000 },
  define: { __DEV__: JSON.stringify(command === 'serve'), __VERSION__: JSON.stringify(pkg.version) },
}));
