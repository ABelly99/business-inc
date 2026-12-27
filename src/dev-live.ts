/** Development page: the live city with sample companies. Not part of the published game. */
import { CityView, type Pin } from './city/view';
import type { UnitLook } from './city/units';
import { SITES } from './city/grid';

const q = new URLSearchParams(location.search);
const c = document.getElementById('c') as HTMLCanvasElement;
c.style.width = `${innerWidth}px`;
c.style.height = `${innerHeight}px`;
const v = new CityView(c, 'system-ui, sans-serif');
(window as unknown as { v: CityView }).v = v;
v.resize(innerWidth, innerHeight, devicePixelRatio);
const t0 = performance.now();
await v.load(() => {});
console.warn('load', Math.round(performance.now() - t0), 'ms');
const units: UnitLook[] = [];
const pins: Pin[] = [];
let n = 0;
const shops = SITES.filter((s) => s.kind === 'shop');
const mine = new Set(['s18', 's30', 's33', 's21', 's41', 's55']);
for (const s of SITES) {
  if (s.kind === 'shop') {
    n++;
    const own = mine.has(s.id);
    const riv = !own && n % 5 === 0;
    if (own || riv) {
      units.push({ site: s.id, industry: 'coffee', color: own ? 0xb5432f : 0x1f6f5c, ink: 0xffffff, logo: (own ? 'me' : 'rv') as unknown as number, level: 1 + (n % 5), size: s.size, progress: 1, mine: own });
      pins.push({ site: s.id, icon: '', brand: own ? 'me' : 'rv', rank: own ? 2 : 1, mine: own, badge: s.id === 's30' ? 'alert' : undefined });
    } else if (n % 2) pins.push({ site: s.id, icon: 'lease', rank: 0 });
  } else if (s.kind === 'lot') {
    const k = Number(s.id.slice(1));
    if (k % 4 === 1) {
      units.push({ site: s.id, industry: 'hotel', color: 0x6a2b45, ink: 0xf2d9a0, logo: 'ht' as unknown as number, level: 1 + (k % 5), size: s.size, progress: k === 9 ? 0.55 : 1, mine: true });
      pins.push({ site: s.id, icon: k === 9 ? 'crane' : '', brand: k === 9 ? undefined : 'ht', rank: 2 });
    } else pins.push({ site: s.id, icon: 'lot', rank: 0 });
  } else if (s.kind === 'garage') {
    const k = Number(s.id.slice(1));
    if (k % 4 === 2) {
      units.push({ site: s.id, industry: 'taxi', color: 0x2b2f38, ink: 0xffd23c, logo: 'tx' as unknown as number, level: 2, size: s.size, progress: 1, mine: true });
      pins.push({ site: s.id, icon: '', brand: 'tx', rank: 2 });
    } else pins.push({ site: s.id, icon: 'garage', rank: 0 });
  } else if (s.kind === 'office') {
    if (s.id === 'o2') {
      units.push({ site: s.id, industry: 'hq', color: 0xb5432f, ink: 0xffffff, logo: 'me' as unknown as number, level: 3, size: 1, progress: 1, mine: true });
      pins.push({ site: s.id, icon: '', brand: 'me', rank: 2 });
    } else pins.push({ site: s.id, icon: 'office', rank: 0 });
  } else if (s.kind === 'bank') pins.push({ site: s.id, icon: 'bank', rank: 1 });
  else if (s.kind === 'exchange') pins.push({ site: s.id, icon: 'exchange', rank: 1 });
  else if (s.kind === 'ibank') pins.push({ site: s.id, icon: 'ibank', rank: 1 });
  else if (s.kind === 'airport') pins.push({ site: s.id, icon: 'airport', rank: 1 });
  else if (s.id === 'home0') pins.push({ site: s.id, icon: 'home', rank: 2 });
}
void shops;
v.setWorld({
  brands: [
    { id: 'me', color: 0xb5432f, glyph: 'coffee' },
    { id: 'rv', color: 0x1f6f5c, glyph: 'leaf' },
    { id: 'ht', color: 0x6a2b45, glyph: 'crown-simple' },
    { id: 'tx', color: 0x2b2f38, glyph: 'lightning' },
  ],
  units,
  pins,
  cabs: { share: 0.4, color: 0x2b2f38, accent: 0xffd23c },
  gates: [{ color: 0x2f5fa8, accent: 0xf0b43c }, { color: 0xb8333a, accent: 0xffffff }, undefined as never, { color: 0x2b8a6a, accent: 0xffffff }],
  week: Number(q.get('week') ?? 22),
  weather: (q.get('wx') ?? 'clear') as 'clear',
});
v.cam.x = Number(q.get('x') ?? 150);
v.cam.z = Number(q.get('z') ?? 40);
v.cam.zoom = Number(q.get('zoom') ?? 2.6);
if (q.has('t')) v.hold = Number(q.get('t'));
for (let i = 0; i < 80; i++) v.update(0.03);
if (q.has('focus')) {
  v.focusSite(q.get('focus'), Number(q.get('fz') ?? 5.2));
  for (let i = 0; i < 80; i++) v.update(0.03);
}
if (q.has('fx')) {
  const f = q.get('focus') ?? 's30';
  v.celebrate(f);
  v.money('s33', '+$4.2k', true, 0);
  for (let i = 0; i < 16; i++) v.update(0.03);
}
const t1 = performance.now();
v.draw();
v.draw();
console.warn('tris', v.r.stats.tris, 'two frames', Math.round(performance.now() - t1), 'ms');
if (q.has('run')) v.start();
document.title = 'ready';
