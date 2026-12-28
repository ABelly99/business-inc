/** Portraits. Nobody has eyes or a mouth: hair, clothes and posture are enough to know who is writing. */
import { HAIR, SKIN } from '../../gfx/models/actors';
import { cx, hex } from './base';

type Wear = 'suit' | 'blazer' | 'shirt' | 'knit' | 'hood' | 'apron' | 'dress' | 'coat' | 'uniform';
type Hair = 'side' | 'crew' | 'long' | 'bob' | 'bun' | 'curls' | 'bald' | 'tail' | 'waves' | 'quiff' | 'scarf' | 'locs' | 'pixie' | 'cap';
interface Look {
  skin: number;
  hair: Hair;
  tint: number;
  wear: Wear;
  cloth: number;
  second: number;
  glasses?: 1 | 2;
  beard?: 1 | 2 | 3;
  ear?: boolean;
  back: number;
}
const CLOTH = [0x2f3b52, 0x6a2f3b, 0x2f5a4c, 0x8a5a2f, 0x54406b, 0x35454d, 0x9c4634, 0x3a5f86, 0xb58a3c, 0x4b4a52, 0x7d8c5a, 0xc07a5a];
const SECOND = [0xf3ead8, 0xd9e4ee, 0xf0cdb2, 0xe9dfa6, 0xcfe5d6, 0xe7d3e6];
const BACK = [0x7f9c96, 0xb98f64, 0x8f8aa6, 0xa3736a, 0x7a93ab, 0x9a9a72, 0xb0866f, 0x6f8a7a];
const STYLES: Hair[] = ['side', 'crew', 'long', 'bob', 'bun', 'curls', 'bald', 'tail', 'waves', 'quiff', 'scarf', 'locs', 'pixie', 'side', 'curls', 'long'];
/** People the player meets again and again are drawn by hand. */
const CAST: Record<number, Look> = {
  4: { skin: SKIN[1], hair: 'bun', tint: 0xd8d4cc, wear: 'knit', cloth: 0xa8463a, second: 0xf3ead8, glasses: 1, ear: true, back: 0xc99b5c },
  7: { skin: SKIN[3], hair: 'bob', tint: 0x2a2024, wear: 'blazer', cloth: 0x2f5a4c, second: 0xf3ead8, glasses: 2, back: 0x7f9c96 },
  29: { skin: SKIN[0], hair: 'side', tint: 0x7a7672, wear: 'suit', cloth: 0x2f3b52, second: 0x9c4634, glasses: 1, back: 0x6f8a7a },
  6: { skin: SKIN[4], hair: 'curls', tint: 0x241b1a, wear: 'blazer', cloth: 0x8a5a2f, second: 0xd9e4ee, ear: true, back: 0x8f8aa6 },
  35: { skin: SKIN[2], hair: 'waves', tint: 0x5b3a25, wear: 'coat', cloth: 0xe9e6de, second: 0x3a5f86, glasses: 2, back: 0x9a9a72 },
  8: { skin: SKIN[1], hair: 'curls', tint: 0x9a5a2c, wear: 'apron', cloth: 0xe7dcc4, second: 0x6a2f3b, beard: 3, back: 0xb98f64 },
};
const mix = (n: number) => {
  let x = (n ^ 0x9e3779b9) >>> 0;
  return () => {
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
    x = (x + 0x6d2b79f5) >>> 0;
    return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
  };
};
const from = <T,>(a: readonly T[], r: number) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
function lookOf(face: number, wear?: Wear): Look {
  const c = CAST[face];
  if (c) return c;
  const r = mix(face + 1);
  const hair = from(STYLES, r());
  const grey = r() < 0.16;
  const masc = hair === 'side' || hair === 'crew' || hair === 'bald' || hair === 'quiff';
  const w = wear ?? from<Wear>(['suit', 'blazer', 'shirt', 'knit', 'hood', 'dress'], r());
  const b = r();
  return {
    skin: from(SKIN, r()), hair, tint: grey ? 0xbdb8b1 : from(HAIR, r()), wear: w, cloth: from(CLOTH, r()), second: from(SECOND, r()),
    glasses: r() < 0.27 ? (r() < 0.5 ? 1 : 2) : undefined,
    beard: masc && b < 0.45 ? (b < 0.18 ? 1 : b < 0.32 ? 2 : 3) : undefined,
    ear: !masc && r() < 0.45, back: from(BACK, r()),
  };
}
/** Skin and hair of a face, for the small figure in the rooms. */
export const tints = (face: number) => {
  const l = lookOf(face);
  return { skin: l.skin, hair: l.tint };
};
const shade = (c: number, k: number) => {
  const f = (s: number) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k)));
  return hex((f(16) << 16) | (f(8) << 8) | f(0));
};

function Back({ l }: { l: Look }) {
  const c = shade(l.tint, 0.82);
  switch (l.hair) {
    case 'long': return <path fill={c} d="M29 40C26 19 38 12 50 12s24 7 21 28c0 14 2 25 5 36-7 4-14 3-17 0H41c-3 3-10 4-17 0 3-11 5-22 5-36Z" />;
    case 'bob': return <path fill={c} d="M29 41C26 20 38 13 50 13s24 7 21 28c1 10 0 17-3 22-5 3-9 2-11 0H43c-2 2-6 3-11 0-3-5-4-12-3-22Z" />;
    case 'bun': return <><circle cx="50" cy="11.5" r="8.2" fill={c} /><path fill={c} d="M31 41C28 22 39 14 50 14s22 8 19 27Z" /></>;
    case 'curls': return <path fill={c} d="M50 7c5-3 11-1 13 3 6-1 11 4 11 9 5 3 6 9 3 13 3 5 1 11-3 13 0 6-5 9-9 8H35c-4 1-9-2-9-8-4-2-6-8-3-13-3-4-2-10 3-13 0-5 5-10 11-9 2-4 8-6 13-3Z" />;
    case 'tail': return <path fill={c} d="M60 17c14-3 22 6 21 20-1 11-4 20-10 27-2-6-2-12-2-18-1-8-4-14-9-19Z" />;
    case 'waves': return <path fill={c} d="M30 42c-7-18 4-31 20-31s27 13 20 31c4 7 1 11 3 17 2 5-1 9-5 9-5 0-8-4-8-8H40c0 4-3 8-8 8-4 0-7-4-5-9 2-6-1-10 3-17Z" />;
    case 'scarf': return <path fill={shade(l.second, 0.88)} d="M27 44C25 22 36 12 50 12s25 10 23 32c0 13 2 24 7 34H20c5-10 7-21 7-34Z" />;
    case 'locs': return <path fill={c} d="M30 40C27 20 38 12 50 12s23 8 20 28l4 30c0 4-5 4-6 0l-3-20H35l-3 20c-1 4-6 4-6 0Z" />;
    default: return null;
  }
}
function Front({ l }: { l: Look }) {
  const c = hex(l.tint);
  const hi = 'rgb(255 255 255 / .13)';
  switch (l.hair) {
    case 'side': return <><path fill={c} d="M32.4 40C30 25 38 14.5 51 14.5 64 14.5 70.5 24 67.6 40c-1-5-2.4-8.400-4.600-11-8 1.500-17 .5-24-4.200-3.600 3.700-5.600 8.700-6.600 15.200Z" /><path fill={hi} d="M42 18c6-2.500 14-1.500 18 2-6-1-12-1-18-2Z" /></>;
    case 'crew': return <path fill={c} d="M33 37C31.500 23 41 16.500 50 16.500S68.500 23 67 37c-1.200-6-4-9.600-8.600-11-5.600-1.700-11.200-1.700-16.800 0C37 27.400 34.200 31 33 37Z" />;
    case 'long': return <><path fill={c} d="M33 42c-1.500-12 6-18.500 18-21 9.500 2.500 17 8.500 16 21 5-16-2-27-17-27S28 26 33 42Z" /><path fill={hi} d="M39 20c4-3 9-3.600 13-3-5 1-9 3-12 6Z" /></>;
    case 'bob': return <><path fill={c} d="M32.600 40C32 24 40 16 50 16s18 8 17.400 24C62 32.500 56 30.500 50 30.500S38 32.500 32.600 40Z" /><path fill={hi} d="M38 22c6-4 17-4 23 0-7-1.500-16-1.500-23 0Z" /></>;
    case 'bun': return <path fill={c} d="M32.800 39C31.500 23 41 16.500 50 16.500S68.500 23 67.200 39C64.500 28 58 24.500 50 24.500S35.500 28 32.800 39Z" />;
    case 'curls': return <path fill={c} d="M32 37c-3-9 3-17 10-18 4-4 13-4 17 0 7 1 12 9 9 18-2-2-4-3-4-6-3 1-5-1-6-3-3 2-6 2-8 0-3 2-6 2-8-1-1 3-3 4-6 4 0 3-2 5-4 6Z" />;
    case 'bald': return <path fill="rgb(255 255 255 / .16)" d="M42 25c4-3 10-3 14-1-4 0-10 0-14 1Z" />;
    case 'tail': return <path fill={c} d="M32.800 38C31.500 23 41 16 51 16c10 0 18 7 16.200 22C64 28 57 25.500 49 25.500 41 25.500 35 29 32.800 38Z" />;
    case 'waves': return <path fill={c} d="M32.500 41c-3-13 4-24 17-25C62 15 71 26 67.500 41c-1-7-4-11-9-14-5 5-14 6-20 3-3 3-5 6-6 11Z" />;
    case 'quiff': return <><path fill={c} d="M33 38c-2.500-9 0-15 4-17.500C40 11.500 58 8 66 16.500c5 6 3.500 14 1 21.500-1.500-6-4-9.500-8-11-8 2.500-14.500 2-19-.500-3.500 2.500-5.800 6-7 11.500Z" /><path fill={hi} d="M42 18c5-4 13-5 19-1-7-.500-13 .500-19 1Z" /></>;
    case 'scarf': return <path fill={hex(l.second)} fill-rule="evenodd" d="M29 45c-2-21 8-31.500 21-31.500S73 24 71 45c0 12-8 24-21 24S29 57 29 45Zm5.200-4C34.200 52 41 63 50 63s15.800-11 15.800-22S58 25 50 25s-15.800 5-15.800 16Z" />;
    case 'locs': return <path fill={c} d="M32.500 41c-3-15 5-25.500 17.500-25.500S70.500 26 67.500 41l-4-11-5 2-5-3-5 3-5-3-5 2Z" />;
    case 'pixie': return <path fill={c} d="M32 42c-3-16 5-27 18.500-27S71 25 68 42c-1-4-2-6-4-8-9 1-17-2-22-8-2 6-6 9-7.500 10-1 2-2 3.500-2.500 6Z" />;
    case 'cap': return <><path fill={hex(l.second)} d="M31 32c0-13 8-19 19-19s19 6 19 19Z" /><path fill={shade(l.second, 0.78)} d="M29 31.500h33c8 0 12 2 13 5H31c-2 0-3-3-2-5Z" /></>;
  }
}
function Clothes({ l }: { l: Look }) {
  const c = hex(l.cloth);
  const d = shade(l.cloth, 0.78);
  const s = hex(l.second);
  const body = 'M8 104c0-16 8-25.500 24-29 5-1.200 8.500-2.500 10-5h16c1.500 2.500 5 3.800 10 5 16 3.500 24 13 24 29Z';
  switch (l.wear) {
    case 'suit': return <><path fill={c} d={body} /><path fill="#f5f0e6" d="M41 71 50 92l9-21-3-3H44Z" /><path fill={hex(l.second === 0xf3ead8 ? 0x9c4634 : l.second)} d="m47.500 76h5l1 4 2 24h-11l2-24Z" /><path fill={d} d="M41 69 34 75l6 8-3 3 13 18-7-23Zm18 0 7 6-6 8 3 3-13 18 7-23Z" /></>;
    case 'blazer': return <><path fill={c} d={body} /><path fill={s} d="m42 71 8 25 8-25-4 2h-8Z" /><path fill={d} d="M42 69 33 76l7 7-3 3 13 18-7-24Zm16 0 9 7-7 7 3 3-13 18 7-24Z" /></>;
    case 'shirt': return <><path fill={s} d={body} /><path fill={shade(l.second, 0.86)} d="M49 80h2v24h-2Z" /><path fill={shade(l.second, 1.06)} d="m41 69-5 7 9 8 5-7Zm18 0 5 7-9 8-5-7Z" /></>;
    case 'knit': return <><path fill={c} d={body} /><path fill={d} d="M39 70c4 6 18 6 22 0l3 4c-5 8-23 8-28 0Z" /></>;
    case 'hood': return <><path fill={c} d={body} /><path fill={d} d="M33 74c2-7 10-9 17-9s15 2 17 9c-5 8-29 8-34 0Z" /><path stroke={s} stroke-width="1.600" fill="none" stroke-linecap="round" d="M45 79v11M55 79v9" /></>;
    case 'dress': return <><path fill={c} d={body} /><path fill={hex(l.skin)} d="M40 70c2 9 6 13 10 13s8-4 10-13Z" /><path fill="none" stroke={s} stroke-width="2.200" stroke-dasharray=".1 3.300" stroke-linecap="round" d="M41 74c3 8 15 8 18 0" /></>;
    case 'apron': return <><path fill={s} d={body} /><path fill={shade(l.second, 1.06)} d="m41 69-5 7 9 8 5-7Zm18 0 5 7-9 8-5-7Z" /><path fill={c} d="M34 104V86h32v18ZM35 74l3 12h-3l-4-11Zm30 0-3 12h3l4-11Z" /></>;
    case 'coat': return <><path fill={c} d={body} /><path fill={s} d="m42 71 8 22 8-22Z" /><path fill={shade(l.cloth, 0.86)} d="M42 69 33 76l5 10 12 18-6-24Zm16 0 9 7-5 10-12 18 6-24Z" /></>;
    case 'uniform': return <><path fill="#22304a" d={body} /><path fill="#f5f0e6" d="M41 71 50 90l9-19-3-3H44Z" /><path fill="#1a2233" d="M48 76h4l2 28h-8Z" /><path fill="#e3b04a" d="m14 88 12-6 1 2-12 6Zm-2 5 12-6 1 2-12 6Zm74-5-12-6-1 2 12 6Zm2 5-12-6-1 2 12 6Z" /></>;
  }
}
export function Face({ f, s = 44, wear, bust }: { f: number; s?: number; wear?: Wear; bust?: boolean }) {
  const l = lookOf(f, wear);
  const skin = hex(l.skin);
  return (
    <svg class={cx('face', bust && 'bust')} width={s} height={s} viewBox={bust ? '6 2 88 98' : '8 6 84 84'} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {!bust && <rect x="0" y="0" width="100" height="104" fill={hex(l.back)} />}
      <Back l={l} />
      <path fill={shade(l.skin, 0.84)} d="M42.500 54h15v14c0 5-3 9-7.500 9s-7.500-4-7.500-9Z" />
      <Clothes l={l} />
      {l.hair !== 'scarf' && <><circle cx="33.600" cy="44" r="3.600" fill={shade(l.skin, 0.93)} /><circle cx="66.400" cy="44" r="3.600" fill={shade(l.skin, 0.88)} /></>}
      <path fill={skin} d="M33.500 38C33.500 26 41 20 50 20s16.500 6 16.500 18c0 13-5 26-16.500 26S33.500 51 33.500 38Z" />
      <path fill="rgb(60 20 0 / .07)" d="M58 21.500c5.500 2.500 8.500 8 8.500 16.500 0 13-5 26-16.500 26 9-5 12-16 11.500-27-.3-6-1.500-11-3.500-15.500Z" />
      {l.beard && l.beard >= 2 && <path fill={hex(l.tint)} opacity={l.beard === 2 ? 0.45 : 1} d="M33.700 43C34 57 40 67 50 67s16-10 16.300-24c-2 6-5 8.500-9 8.500-3-1.500-11.600-1.500-14.600 0-4 0-7-2.500-9-8.500Zm12 13.500h8.600c-1.200 2.400-7.400 2.400-8.600 0Z" fill-rule="evenodd" />}
      {l.beard === 1 && <path fill={hex(l.tint)} d="M41.500 55.500c2-4 6-4.500 8.500-3 2.500-1.500 6.500-1 8.500 3-3 1-6 .6-8.500-.8-2.500 1.400-5.500 1.800-8.500.8Z" />}
      <Front l={l} />
      {l.ear && l.hair !== 'scarf' && <><circle cx="33.400" cy="49.500" r="1.700" fill="#e8c25a" /><circle cx="66.600" cy="49.500" r="1.700" fill="#e8c25a" /></>}
      {l.glasses && (
        <g fill="rgb(255 255 255 / .22)" stroke={l.glasses === 1 ? '#8a6a34' : '#26252b'} stroke-width="1.700">
          {l.glasses === 1 ? <><circle cx="42.600" cy="42.500" r="5.600" /><circle cx="57.400" cy="42.500" r="5.600" /></> : <><rect x="36.400" y="38" width="12" height="9" rx="2.600" /><rect x="51.600" y="38" width="12" height="9" rx="2.600" /></>}
          <path fill="none" d="M48.200 42h3.600" />
        </g>
      )}
    </svg>
  );
}
export const wearOf = (role: string, kind?: string): Wear => (role === 'manager' ? (kind === 'coffee' ? 'apron' : kind === 'airline' ? 'uniform' : kind === 'taxi' ? 'shirt' : 'suit') : role === 'cpo' ? 'coat' : role === 'cmo' ? 'blazer' : 'suit');
