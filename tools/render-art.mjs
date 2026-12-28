// Takes all pictures in public/ from the game's own 3D models: node tools/render-art.mjs [only]
// Needs the dev server (npm run dev) on port 5173.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const only = process.argv[2];
const JOBS = {
  item: ['plant', 'bike', 'record', 'machine', 'scope', 'dog', 'piano', 'chess', 'roadster', 'aquarium', 'painting', 'dino', 'statue', 'yacht', 'jet', 'capsule'],
  car: ['used', 'hybrid', 'ev', 'van', 'exec', 'robo'],
  plane: ['prop', 'jet', 'long', 'wide'],
  style: ['corner', 'loft', 'green', 'express', 'grand'],
};
const GIFTS = ['court', 'garden', 'music', 'library', 'ferry', 'hospital', 'stadium'];
const save = (file, url) => {
  const b = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(`public/${file}`, b);
  return b.length;
};
mkdirSync('public/art', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 900)));
p.on('console', (m) => m.type() === 'error' && console.log('[error]', m.text().slice(0, 900)));
await p.goto('http://localhost:5173/tools/studio.html');
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
let total = 0;
for (const [k, ids] of Object.entries(JOBS)) {
  if (only && only !== k) continue;
  for (const id of ids) total += save(`art/${k}-${id}.webp`, await p.evaluate(([k, id]) => window.studio[k](id), [k, id]));
}
if (!only || only === 'gift') for (const id of GIFTS) total += save(`art/gift-${id}.webp`, await p.evaluate((id) => window.gift(id), id));
if (!only || only === 'icon') for (const s of [180, 192, 512]) total += save(`icon-${s}.png`, await p.evaluate((s) => window.studio.icon(s), s));
if (!only || only === 'icon') total += save('icon-mask.png', await p.evaluate(() => window.studio.icon(512, 0.19)));
if (!only || only === 'share') {
  await p.evaluate(() => window.share());
  await p.waitForTimeout(400);
  await p.locator('#share').screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 84 });
}
console.log(`${Math.round(total / 1024)} kB of pictures`);
await b.close();
