/** Pictures of every screen at phone size, for a quick look after a change: `npm run shots`, or `npm run shots hotel sheet-` for some of them. */
import { mkdirSync } from 'node:fs';
import { desk } from './phone.mjs';

const only = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const d = await desk();
const errors = [];
let n = 0;
async function album(part, of) {
  const p = await d.phone({ dpr: 2 });
  const save = (name) => p.page.screenshot({ path: `shots/${name}.png` });
  if (!only.length && !part) {
    await p.wait(1200);
    await save('title');
  }
  const list = (await p.sample()).filter((s) => !only.length || only.some((o) => s.name.startsWith(o)));
  if (!only.length && !part) {
    await p.wait(2500);
    await save('map');
  }
  // drawing the city behind the screens is slow without a graphics card
  await p.wait(600);
  await p.run('map.city.stop(); map.city.start = () => {};');
  for (const [i, s] of list.entries()) {
    if (i % of !== part) continue;
    await p.open(s);
    await p.wait(900);
    // the review of a year lies over the city, so that one is drawn
    if (s.k === 'year') {
      await p.run('for (let i = 0; i < 60; i++) map.city.update(0.05); map.city.draw();');
      await p.wait(1700);
    }
    await save(s.name);
    n++;
  }
  errors.push(...p.errors);
}
await Promise.all([album(0, 3), album(1, 3), album(2, 3)]);
await d.close();
console.log(`${n} screens in shots/`);
if (errors.length) {
  console.log(errors.join('\n'));
  process.exit(1);
}
