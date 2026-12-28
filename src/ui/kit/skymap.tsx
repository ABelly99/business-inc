/** The world as seen from New York: every route is a line away from the centre, near places get more room. */
import { useMemo, useRef } from 'preact/hooks';
import { calm } from '../../app/state';
import { CITIES, CITY, kmTo, KM, PLANE } from '../../sim/data/offers';
import type { UnitOf } from '../../sim/types';

const LAND: [number, number][][] = [
  // North and Central America
  [[71, -156], [70, -141], [69, -130], [70, -115], [68, -108], [68, -95], [64, -88], [59, -94], [55, -82], [52, -79], [56, -77], [62, -77], [60, -65], [55, -59], [52, -56], [49, -65], [46, -61], [45, -66], [43, -70], [41.5, -70], [40.6, -73.6], [39, -74.6], [37, -76], [35, -76], [32, -80], [30, -81], [25.5, -80.3], [26, -82], [29.5, -84], [30, -89], [29, -94], [26, -97], [22, -98], [18.5, -95], [19, -91], [21.4, -90], [21.4, -87], [18, -88], [15.8, -88.5], [15.8, -83.5], [11, -83.7], [9, -81], [9, -77.5], [7.3, -78.5], [8, -82.5], [10, -85.8], [13, -88], [14.5, -92.5], [16, -95.5], [17, -101], [20, -105.5], [23, -106.5], [27, -110], [31, -113.5], [31.5, -114.5], [28, -112], [23, -109.7], [24.5, -112], [28, -114.5], [32.5, -117.2], [34.5, -120.7], [38, -123], [42, -124.3], [48.3, -124.6], [50, -125], [54, -130], [58, -136], [60, -145], [59, -152], [55, -162], [58.7, -157.5], [62, -165.5], [66, -168], [68.5, -166]],
  [[73, -85], [71, -72], [67, -62], [63, -65], [62.5, -72], [66, -78], [70, -88]],
  [[73, -115], [70, -101], [69, -108], [71, -118]],
  [[83, -70], [80, -66], [77, -78], [76.5, -89], [80, -95]],
  [[51.5, -55.6], [47, -53], [47.6, -59.2]],
  [[22, -84.8], [23.1, -81.5], [21, -75], [20, -74.3], [20, -77.5], [22, -80]],
  [[19.9, -73], [18.7, -68.4], [18, -71.5], [18.3, -74.4]],
  // Greenland and Iceland
  [[83, -35], [81, -15], [76, -19], [70, -22], [65, -40], [60, -43.5], [64, -51.5], [70, -54], [76, -68], [79, -72], [82, -55]],
  [[63.4, -19], [65, -13.6], [66.4, -16], [65.5, -24], [64, -22.7]],
  // South America
  [[12, -71.5], [11, -64], [8.5, -60], [5, -52.5], [0, -50], [-3, -40], [-5.5, -35.3], [-9, -35], [-13, -38.6], [-20, -40], [-23, -42], [-25, -48], [-30, -50.3], [-34.5, -54], [-35, -58], [-38.5, -58], [-41, -63], [-47, -66], [-52, -69], [-54.8, -66], [-55.5, -69], [-50, -75], [-42, -73.5], [-33, -71.7], [-23, -70.4], [-18, -70.4], [-14, -76.2], [-6, -81], [-2, -80], [1.5, -79], [7, -77.8], [9, -76], [11, -74.5]],
  // Europe and Asia
  [[37, -9], [43.3, -9.2], [43.5, -1.5], [48.5, -4.7], [49.5, -1], [51, 2], [53.5, 6], [54, 8.5], [57.5, 9], [57, 10.5], [54.5, 10.5], [54, 14], [54.5, 19], [57, 21.5], [59, 23], [60, 29.5], [60.5, 22], [63, 21], [65.7, 24.5], [64, 21], [60.5, 17.5], [56, 16], [55.4, 13], [59, 11], [58, 7], [62, 5], [67, 14], [71, 25.5], [69, 36], [66.5, 41], [65, 37], [64.5, 40], [68, 45], [69, 60], [72.5, 69], [72, 80], [76, 100], [77.5, 104], [73, 115], [72, 135], [70, 160], [69.5, 175], [66, -170], [62.5, 179], [60, 170], [60, 163], [56, 163], [51, 156.8], [57, 156], [61.5, 163], [59, 153], [59, 143], [54.5, 137], [53, 141], [46.5, 138], [43, 132.5], [40, 128], [37, 129.4], [35, 129], [34.5, 126.4], [37.5, 126.5], [40, 124.5], [39, 121.5], [40.5, 121.5], [39, 118], [37, 122.3], [35, 119.3], [31, 122], [27, 120.5], [23, 116.5], [21.5, 110], [21, 107.7], [18, 106.3], [12, 109.2], [9, 105], [13, 100.5], [9, 99.2], [6, 102], [1.4, 104], [4, 100.6], [8, 98.3], [16, 97], [16, 94.3], [20, 92.8], [22.5, 89], [19, 85], [15.5, 80.3], [10, 79.8], [8, 77.5], [13, 74.7], [19, 72.8], [21, 70], [24.5, 67], [25.3, 61], [27, 56.5], [30, 50], [30, 48], [26, 50.2], [24, 52], [26, 56.3], [22.5, 59.8], [17, 55], [12.7, 44], [17, 42.6], [22, 39], [28, 34.8], [31.3, 34.3], [36.5, 36], [36.5, 30.5], [37, 27.5], [40, 26.2], [41.2, 29], [41.7, 35], [41, 40], [43, 40], [45.5, 36.5], [46.5, 31], [44, 28.7], [41.2, 28.5], [40.8, 23], [38, 24], [36.5, 22.6], [40, 19.4], [45.6, 13.7], [44, 12.4], [40, 18.3], [38, 16], [40.6, 14.3], [44, 9], [43, 5], [42, 3.2], [39, 0], [36.8, -2], [36, -5.6]],
  [[50, -5.5], [51, 1.4], [53, 0.3], [55.5, -1.6], [58.6, -3.2], [58.5, -5], [55, -5], [53, -4.5], [51.6, -5]],
  [[51.6, -10], [52.2, -6.4], [55.2, -6.5], [54.3, -10]],
  [[31.5, 131], [34, 131], [35.5, 133], [37, 137], [41.4, 140.3], [45.4, 141.8], [43.3, 145.6], [42, 141], [38, 141], [35, 140.7], [33.7, 135.8]],
  // Africa
  [[36, -5.6], [37, 10], [33, 11], [31, 19.5], [31.3, 32.3], [28, 33.5], [18, 37.7], [12, 43], [11.8, 51], [4, 47.7], [-2, 41], [-10, 40], [-16, 40.2], [-20, 34.8], [-26, 32.9], [-29, 32], [-34, 26], [-34.5, 19], [-29, 16.8], [-18, 12], [-9, 13], [-1, 9], [4, 9.5], [6.3, 3], [4.6, -4], [4.5, -8], [10, -14.5], [14.7, -17.4], [21, -17], [28, -12.5], [33.5, -8]],
];
const W = 340;
const HGT = 312;
const CX = 138;
const CY = 168;
const R = 166;
const FAR = 11400;
const D = Math.PI / 180;
/** Distance on paper: near cities need room for a finger. */
const reach = (km: number) => R * (km / FAR) ** 0.46;
export function put(lat: number, lon: number): [number, number] {
  const km = kmTo({ lat, lon } as Parameters<typeof kmTo>[0]);
  const a = 40.64 * D;
  const b = lat * D;
  const l = (lon + 73.78) * D;
  const t = Math.atan2(Math.sin(l) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(l));
  const r = reach(km);
  return [CX + Math.sin(t) * r, CY - Math.cos(t) * r];
}
let coast = '';
/** Long edges are cut into short ones, because straight lines on a globe are bent on this map. */
const land = () => {
  if (coast) return coast;
  for (const ring of LAND) {
    const pts: string[] = [];
    ring.forEach(([la, lo], i) => {
      const [lb, l2] = ring[(i + 1) % ring.length];
      let dl = l2 - lo;
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      const n = Math.max(1, Math.ceil(Math.hypot(lb - la, dl) / 5));
      for (let k = 0; k < n; k++) {
        const [x, y] = put(la + ((lb - la) * k) / n, lo + (dl * k) / n);
        pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    });
    coast += `M${pts.join('L')}Z`;
  }
  return coast;
};
const AT = Object.fromEntries(CITIES.map((c) => [c.id, put(c.lat, c.lon)]));

export function SkyMap({ u, onPick, ideas = [] }: { u: UnitOf<'airline'>; onPick: (city: string) => void; ideas?: string[] }) {
  const el = useRef<SVGSVGElement>(null);
  const shore = useMemo(land, []);
  const flown = Object.keys(u.cfg.routes);
  const types = [...new Set(u.cfg.planes.map((p) => p.t))].sort((a, b) => PLANE[b].range - PLANE[a].range);
  const far = types[0] ? PLANE[types[0]].range : 0;
  const line = (id: string) => {
    const [x, y] = AT[id];
    const mx = (CX + x) / 2;
    const my = (CY + y) / 2;
    // a small bow, always towards the north, like on the maps in the seat pocket
    const k = 0.13;
    return `M${CX} ${CY}Q${(mx + (y - CY) * k * Math.sign(x - CX || 1)).toFixed(1)} ${(my - Math.abs(x - CX) * k).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  };
  const names = [...flown, ...ideas.filter((i) => !flown.includes(i))];
  const boxes: [number, number, number, number][] = [];
  const labels = names.flatMap((id) => {
    const [x, y] = AT[id];
    const w = CITY[id].name.length * 5.7 + 4;
    for (const [dx, dy, a] of [[7, 3.5, 'start'], [-7, 3.5, 'end'], [0, -8, 'middle'], [0, 15, 'middle']] as const) {
      const x0 = a === 'start' ? x + dx : a === 'end' ? x + dx - w : x - w / 2;
      const b: [number, number, number, number] = [x0, y + dy - 9, x0 + w, y + dy + 3];
      if (b[0] < 2 || b[2] > W - 2 || boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
      boxes.push(b);
      return [{ id, x: x + dx, y: y + dy, a, on: flown.includes(id) }];
    }
    return [];
  });
  // the longest range is written beside its circle, where no city is in the way
  const tag = types[0] ? `Range of the ${PLANE[types[0]].name.replace(' turboprop', '')}` : '';
  const rim = reach(Math.min(far, FAR * 1.1));
  const seat = (() => {
    const half = tag.length * 2.55;
    for (const k of [0, 15, -15, 30, -30, 45, -45, 165, 195, 150, 210]) {
      const t = k * D;
      const x = CX + Math.sin(t) * rim + half * Math.max(-1, Math.min(1, Math.sin(t) * 2));
      const y = CY + Math.cos(t) * rim + (Math.cos(t) > 0 ? 12 : -5);
      const b = [x - half, y - 9, x + half, y + 3];
      if (b[0] < 3 || b[2] > W - 3 || b[1] < 3 || b[3] > HGT - 2) continue;
      if (boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
      if (Object.values(AT).some(([p, q]) => p > b[0] - 5 && p < b[2] + 5 && q > b[1] - 5 && q < b[3] + 5)) continue;
      return { x, y };
    }
    return { x: CX, y: HGT - 4 };
  })();
  const still = calm();
  return (
    <div class="skymap">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: a tap finds the nearest dot; the cities worth flying to are buttons below the map */}
      <svg
        ref={el} viewBox={`0 0 ${W} ${HGT}`} role="group" aria-label="Flight map"
        onClick={(e) => {
          const b = el.current!.getBoundingClientRect();
          const px = ((e.clientX - b.left) / b.width) * W;
          const py = ((e.clientY - b.top) / b.height) * HGT;
          let best = '';
          let d = 26;
          for (const c of CITIES) {
            const q = Math.hypot(AT[c.id][0] - px, AT[c.id][1] - py) - (flown.includes(c.id) ? 3 : 0);
            if (q < d) [best, d] = [c.id, q];
          }
          if (best) onPick(best);
        }}
      >
        <path d={shore} class="land" />
        {[1000, 5000, 10000].map((k) => <circle key={k} cx={CX} cy={CY} r={reach(k)} class="ringline" />)}
        <circle cx={CX} cy={CY} r={rim} class="range" />
        {tag && <text x={seat.x} y={seat.y} text-anchor="middle" class="soft">{tag}</text>}
        {flown.map((id) => <path key={id} id={`fly-${id}`} d={line(id)} class="fly" stroke-width={1.2 + Math.min(2.4, u.cfg.routes[id].n / 14)} />)}
        {!still && flown.slice(0, 14).map((id, i) => {
          const s = 3.5 + KM[id] / 900;
          return (
            <g key={`p${id}`} class="jet">
              <path d="M7 0L1 -1.6L-1 -6H-2.800L-1.700 -1.500L-5 -1.200L-6.200 -3H-7.500L-6.900 0L-7.500 3H-6.200L-5 1.200L-1.700 1.500L-2.800 6H-1L1 1.600Z" />
              <animateMotion dur={`${s}s`} begin={`${-(i * 1.7) % s}s`} repeatCount="indefinite" rotate="auto" {...({ path: line(id) } as object)} />
            </g>
          );
        })}
        {CITIES.map((c) => {
          const [x, y] = AT[c.id];
          const on = flown.includes(c.id);
          const can = KM[c.id] <= far;
          return <circle key={c.id} cx={x} cy={y} r={on ? 4 : can ? 3.2 : 2} class={on ? 'on' : can ? (ideas.includes(c.id) ? 'idea' : 'can') : 'no'} />;
        })}
        {labels.map((l) => <text key={l.id} x={l.x} y={l.y} text-anchor={l.a} class={l.on ? 'name' : 'soft'}>{CITY[l.id].name}</text>)}
        <circle cx={CX} cy={CY} r="5.500" class="home" />
      </svg>
      <ul class="sr">
        {CITIES.map((c) => <li key={c.id}><button type="button" onClick={() => onPick(c.id)}>{c.name}{flown.includes(c.id) ? ', on your map' : KM[c.id] > far ? ', out of range' : ''}</button></li>)}
      </ul>
    </div>
  );
}
