/** Drawn fronts for trying out a name, a colour and a logo: every kind of business has its own. */
import type { ComponentChildren } from 'preact';
import { inkOn } from '../../city/atlas';
import type { Glyph } from '../../data/glyphs';
import { hex, Icon } from './base';

const IconPath = ({ n }: { n: Glyph }) => <path d={(Icon({ n }).props.children as unknown as { props: { d: string } }).props.d} />;
const row = (n: number, f: (i: number) => ComponentChildren) => Array.from({ length: n }, (_, i) => f(i));

interface Art {
  n: string;
  bg: string;
  ink: string;
  glyph: Glyph;
}
/** the board with logo and name, the same on every front */
function Sign({ n, bg, ink, glyph, x = 8, y = 8, w = 324, h = 38 }: Art & { x?: number; y?: number; w?: number; h?: number }) {
  const size = Math.min(h * 0.6, ((w - 57) * 1.45) / Math.max(6, n.length));
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="3" fill={bg} /><rect x={x + 3.5} y={y + 3.5} width={w - 7} height={h - 7} rx="1.500" fill="none" stroke={ink} stroke-opacity=".45" />
      <g transform={`translate(${x + 12} ${y + h / 2 - 12.5}) scale(.098)`} fill={ink}><IconPath n={glyph} /></g>
      <text x={x + w / 2 + 13} y={y + h / 2 + size * 0.34} text-anchor="middle" fill={ink} font-size={size} font-weight="760" letter-spacing="-.3">{n}</text>
    </>
  );
}
const Bricks = ({ wall, joint, w = 28 }: { wall: string; joint: string; w?: number }) => (
  <>
    <rect width="340" height="128" fill={wall} />
    <g stroke={joint} stroke-width="1.200">{row(11, (r) => <g key={r}><path d={`M0 ${r * 12}H340`} />{row(Math.ceil(340 / w) + 1, (k) => <path key={k} d={`M${k * w + (r % 2) * (w / 2)} ${r * 12}v12`} />)}</g>)}</g>
  </>
);

const Cafe = (a: Art) => (
  <>
    <Bricks wall="#a9644a" joint="#955440" />
    <rect x="16" y="44" width="308" height="84" fill="#2b2321" />
    <rect x="24" y="50" width="118" height="78" fill="#f2cf8d" /><rect x="198" y="50" width="118" height="78" fill="#f2cf8d" />
    <g fill="#d9a55c"><path d="M24 104h118v24H24zM198 104h118v24H198z" opacity=".7" /><circle cx="54" cy="64" r="6" /><circle cx="104" cy="64" r="6" /><circle cx="234" cy="64" r="6" /><circle cx="284" cy="64" r="6" /></g>
    <path d="M54 50v8M104 50v8M234 50v8M284 50v8" stroke="#2b2321" stroke-width="1.500" />
    <rect x="150" y="52" width="40" height="76" fill="#4a3630" /><rect x="156" y="58" width="28" height="42" fill="#f7dfae" /><circle cx="183" cy="106" r="2" fill="#e3b04a" />
    <Sign {...a} />
    <g>{row(17, (k) => <path key={k} d={`M${16 + k * 18.12} 46h18.120l1 15a9.500 6 0 0 1-19 0Z`} fill={k % 2 ? '#f6efe2' : a.bg} />)}</g>
  </>
);
const Hotel = (a: Art) => (
  <>
    <Bricks wall="#cdb993" joint="#bca67d" w={44} />
    {[14, 60, 246, 292].map((x) => (
      <g key={x}>
        <rect x={x - 2} y="56" width="38" height="52" fill="#a58c62" /><rect x={x} y="58" width="34" height="48" fill="#f6d998" />
        <path d={`M${x} 58h34v5c-9 1-12 16-13 27h-8c-1-11-4-26-13-27Z`} fill="#fbeec9" /><path d={`M${x} 58h12c-2 20-7 34-12 40ZM${x + 34} 58H${x + 22}c2 20 7 34 12 40Z`} fill="#93404c" />
        <path d={`M${x + 17} 58v48M${x} 82h34`} stroke="#6d4f33" stroke-width="1.800" /><rect x={x - 4} y="106" width="42" height="4" fill="#e2d1ad" />
      </g>
    ))}
    <rect x="132" y="60" width="76" height="68" fill="#3a2a22" /><rect x="138" y="70" width="31" height="54" fill="#f7dfae" /><rect x="171" y="70" width="31" height="54" fill="#f7dfae" />
    <path d="M154 70v54M186 70v54" stroke="#e9c987" stroke-width="1" /><path d="M166 90v16M174 90v16" stroke="#c9a24e" stroke-width="2.200" stroke-linecap="round" />
    <path d="M140 122h60l12 6h-84Z" fill="#9b2f3a" />
    {[114, 226].map((x) => <g key={x}><rect x={x - 8} y="114" width="16" height="14" fill="#5c4632" /><rect x={x - 1} y="100" width="2" height="14" fill="#5c4632" /><circle cx={x} cy="96" r="9" fill="#3e6b47" /><circle cx={x - 2} cy="93" r="6" fill="#4d7f57" /></g>)}
    <path d="M106 74v54M234 74v54" stroke="#c9a24e" stroke-width="2.600" />
    <Sign {...a} x={38} y={8} w={264} h={36} />
    <path d="M116 48h108l14 18H102Z" fill={a.bg} /><path d="M116 48h108l14 18H102Z" fill="#000" opacity=".12" />
    <g>{row(8, (k) => <path key={k} d={`M${102 + k * 17} 66h17v6a8.500 6 0 0 1-17 0Z`} fill={k % 2 ? '#f6efe2' : a.bg} />)}</g>
  </>
);
const Depot = (a: Art) => (
  <>
    <Bricks wall="#5b6370" joint="#515966" />
    <rect x="52" y="46" width="236" height="68" fill="#262b34" /><g stroke="#343b47" stroke-width="2">{row(6, (r) => <path key={r} d={`M52 ${50 + r * 5}h236`} />)}</g>
    <rect y="110" width="340" height="18" fill="#30353e" /><path d="M0 119h340" stroke="#e0b23e" stroke-width="2.200" stroke-dasharray="20 14" />
    <ellipse cx="172" cy="118" rx="104" ry="4" fill="#1d2128" />
    <path d="M72 108V90c0-6 3-9 10-10l28-4 19-18c4-4 8-5 13-5h52c6 0 10 2 14 5l24 18 28 4c9 1 14 6 14 13v11c0 3-2 4-5 4H77c-3 0-5-1-5-4Z" fill={a.bg} />
    <path d="M120 76l15-14c3-3 5-4 9-4h25v18ZM175 58h18c5 0 8 1 11 3l19 15h-48Z" fill="#c4e2ee" /><path d="M150 58l-12 18h-9l14-17ZM196 58l-8 18h-6l8-18Z" fill="#e6f4f8" />
    <g>{row(26, (k) => <rect key={k} x={84 + k * 7} y={k % 2 ? 95 : 92} width="7" height="3" fill="#1d2128" />)}</g>
    <path d="M172 78v30M120 78v30" stroke="#000" stroke-opacity=".22" stroke-width="1.400" /><path d="M160 84h7M212 84h7" stroke={a.ink} stroke-opacity=".6" stroke-width="2" stroke-linecap="round" />
    <rect x="155" y="44" width="34" height="9" rx="2" fill="#fff3c8" stroke="#1d2128" stroke-width="1.400" /><text x="172" y="51" text-anchor="middle" font-size="6.500" font-weight="800" fill="#1d2128">TAXI</text>
    <rect x="263" y="85" width="8" height="7" rx="2" fill="#fff3c8" /><rect x="72" y="86" width="5" height="8" rx="1.500" fill="#d6473a" />
    {[108, 236].map((x) => <g key={x}><circle cx={x} cy="108" r="12.500" fill="#1d2128" /><circle cx={x} cy="108" r="6" fill="#cfd4db" /><circle cx={x} cy="108" r="2" fill="#7c838f" /></g>)}
    <Sign {...a} y={5} h={36} />
  </>
);
const Plane = (a: Art) => {
  const size = Math.min(23, 330 / Math.max(6, a.n.length));
  // light colours would disappear on the white fuselage
  const text = a.ink === '#ffffff' ? a.bg : '#23303d';
  return (
    <>
      <rect width="340" height="128" fill="#8cc4e6" /><rect y="66" width="340" height="62" fill="#a9d5ee" />
      <g fill="#f4fafd"><path d="M206 30a9 9 0 0 1 17-4 12 12 0 0 1 22 2 8 8 0 0 1 6 15h-46a7 7 0 0 1 1-13ZM292 20a7 7 0 0 1 13-3 10 10 0 0 1 18 2 6 6 0 0 1 4 12h-35a6 6 0 0 1 0-11Z" /></g>
      <rect y="116" width="340" height="12" fill="#aeb3ba" /><path d="M0 122h340" stroke="#e0b23e" stroke-width="2" /><ellipse cx="170" cy="118" rx="150" ry="3" fill="#90969f" />
      <path d="M8 58 34 6c1-3 3-4 6-4h28c3 0 4 1 5 4l15 52Z" fill={a.bg} /><path d="M8 58 34 6c1-3 3-4 6-4h6L24 58Z" fill="#000" opacity=".14" />
      <g transform="translate(38 14) scale(.125)" fill={a.ink}><IconPath n={a.glyph} /></g>
      <path d="M-6 52h258c40 0 62 14 74 28 5 6 3 12-5 15-14 6-34 8-60 8H52C24 103 6 92-6 80Z" fill="#fbfaf6" />
      <path d="M-6 80c12 12 30 23 58 23h209c26 0 46-2 60-8 6-2 8-6 7-10-12 7-34 9-62 9H50C26 94 8 88-6 76Z" fill={a.bg} />
      <path d="M284 60c14 4 25 10 33 18h-26c-4 0-6-2-6-5Z" fill="#26323f" /><path d="M296 63v15M307 69v9" stroke="#fbfaf6" stroke-width="1.600" />
      <g fill="#5d7488">{row(17, (k) => <rect key={k} x={74 + k * 11.5} y="78" width="5.500" height="8" rx="2.200" />)}</g>
      <path d="M50 58h14v31H50z" fill="none" stroke="#b9c1c9" stroke-width="1.400" />
      <path d="M128 97h74l-64 24h-26Z" fill="#d3d9df" /><path d="M128 97h74l-6 2.500h-72Z" fill="#eef1f3" />
      <rect x="150" y="101" width="50" height="17" rx="8" fill={a.bg} /><path d="M192 101a8 8.500 0 0 1 0 17Z" fill="#26323f" />
      <path d="M284 101v10M112 103v8" stroke="#8b939d" stroke-width="3" /><circle cx="284" cy="113" r="4.500" fill="#23282f" /><circle cx="107" cy="113" r="4.500" fill="#23282f" /><circle cx="117" cy="113" r="4.500" fill="#23282f" />
      <text x="174" y={64 + size * 0.36} text-anchor="middle" fill={text} font-size={size} font-weight="780" letter-spacing="-.3">{a.n}</text>
    </>
  );
};
const Plate = (a: Art) => (
  <>
    <rect width="340" height="128" fill="#3a4a45" />
    <g stroke="#30403b" stroke-width="2">{row(4, (r) => <g key={r}><path d={`M0 ${r * 32}h340`} />{row(6, (k) => <path key={k} d={`M${k * 70 + (r % 2) * 35} ${r * 32}v32`} />)}</g>)}</g>
    <path d="M262 128V20c0-6 4-10 10-10h50c6 0 10 4 10 10v108Z" fill="#c4b393" /><path d="M270 128V24c0-4 2-6 6-6h42c4 0 6 2 6 6v104Z" fill="#54311f" />
    <g fill="none" stroke="#3f2415" stroke-width="2.200"><rect x="278" y="28" width="16" height="36" /><rect x="300" y="28" width="16" height="36" /><rect x="278" y="72" width="16" height="42" /><rect x="300" y="72" width="16" height="42" /></g>
    <path d="M297 18v110" stroke="#3f2415" stroke-width="1.600" /><circle cx="292" cy="70" r="2.600" fill="#e0bd68" /><circle cx="302" cy="70" r="2.600" fill="#e0bd68" />
    <path d="M118 14h24l10 12h-44Z" fill="#c8a04a" /><path d="M70 104 108 26h44l38 78Z" fill="#fff0c4" opacity=".13" />
    <rect x="16" y="32" width="230" height="74" rx="5" fill="#8f6e2e" /><rect x="16" y="30" width="230" height="73" rx="5" fill="#d6b160" /><rect x="19" y="33" width="224" height="67" rx="3" fill="none" stroke="#f0d592" stroke-width="1.600" />
    {[[25, 39], [237, 39], [25, 94], [237, 94]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="2.600" fill="#8f6e2e" /><path d={`M${x - 1.6} ${y - 1.6}l3.200 3.200`} stroke="#5d4519" stroke-width=".900" /></g>)}
    <Sign {...a} x={32} y={42} w={198} h={49} />
  </>
);

const FRONT: Record<string, (a: Art) => ComponentChildren> = { coffee: Cafe, hotel: Hotel, taxi: Depot, airline: Plane, holding: Plate };
export function Shopfront({ look, kind = 'coffee' }: { look: { name: string; color: number; glyph: Glyph }; kind?: string }) {
  const n = look.name || 'Your name';
  const Front = FRONT[kind] ?? Plate;
  return (
    <div class="shopfront">
      <svg viewBox="0 0 340 128" width="100%" role="img" aria-label={`Sign of ${n}`}>
        <Front n={n} bg={hex(look.color)} ink={inkOn(look.color)} glyph={look.glyph} />
      </svg>
    </div>
  );
}
