/** Pictures of every screen at phone size, for a quick look after a change: `npm run shots`, or `npm run shots hotel sheet-` for some of them. */
import { mkdirSync } from 'node:fs';
import { desk } from './phone.mjs';

const only = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const d = await desk();
const p = await d.phone({ dpr: 2 });
await p.wait(1200);
const save = (name) => p.page.screenshot({ path: `shots/${name}.png` });
if (!only.length) await save('title');
const list = await p.sample();
if (!only.length) {
  await p.wait(1500);
  await save('map');
}
let n = 0;
for (const s of list) {
  if (only.length && !only.some((o) => s.name.startsWith(o))) continue;
  await p.open(s);
  await p.wait(900);
  await save(s.name);
  n++;
}
await d.close();
console.log(`${n} screens in shots/`);
if (p.errors.length) {
  console.log(p.errors.join('\n'));
  process.exit(1);
}
