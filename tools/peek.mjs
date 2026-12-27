// Take one screenshot of a dev page: node tools/peek.mjs <url-path> <out.png> [w] [h] [dpr] [waitTitle]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [path, out, w = '1200', h = '900', dpr = '1', wait = 'ready'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text().slice(0, 1200)));
p.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 1500)));
await p.goto(`http://localhost:5173/${path}`);
try { await p.waitForFunction((t) => document.title.startsWith(t), wait, { timeout: 60000 }); } catch { console.log('timeout; title:', await p.title()); }
await p.screenshot({ path: out });
console.log(await p.title());
await b.close();
