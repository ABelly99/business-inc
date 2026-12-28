/** A drawn street front, for trying out a name, a colour and a logo. */
import { inkOn } from '../../city/atlas';
import type { Glyph } from '../../data/glyphs';
import { hex, Icon } from './base';

const IconPath = ({ n }: { n: Glyph }) => <path d={(Icon({ n }).props.children as unknown as { props: { d: string } }).props.d} />;
/** The sign on a street front, drawn flat. */
export function Shopfront({ look }: { look: { name: string; color: number; glyph: Glyph } }) {
  const bg = hex(look.color);
  const ink = inkOn(look.color);
  const n = look.name || 'Your name';
  const size = Math.min(23, 250 / Math.max(6, n.length) * 1.55);
  return (
    <div class="shopfront">
      <svg viewBox="0 0 340 128" width="100%" height="128" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`Sign of ${n}`}>
        <rect width="340" height="128" fill="#a9644a" />
        {Array.from({ length: 11 }, (_, r) => <g key={r} stroke="#955440" stroke-width="1.200"><path d={`M0 ${r * 12}H340`} />{Array.from({ length: 13 }, (_, k) => <path key={k} d={`M${k * 28 + (r % 2) * 14} ${r * 12}v12`} />)}</g>)}
        <rect x="16" y="44" width="308" height="84" fill="#2b2321" />
        <rect x="24" y="50" width="118" height="78" fill="#f2cf8d" /><rect x="198" y="50" width="118" height="78" fill="#f2cf8d" />
        <g fill="#d9a55c"><path d="M24 104h118v24H24zM198 104h118v24H198z" opacity=".7" /><circle cx="54" cy="64" r="6" /><circle cx="104" cy="64" r="6" /><circle cx="234" cy="64" r="6" /><circle cx="284" cy="64" r="6" /></g>
        <path d="M54 50v8M104 50v8M234 50v8M284 50v8" stroke="#2b2321" stroke-width="1.500" />
        <rect x="150" y="52" width="40" height="76" fill="#4a3630" /><rect x="156" y="58" width="28" height="42" fill="#f7dfae" /><circle cx="183" cy="106" r="2" fill="#e3b04a" />
        <rect x="8" y="8" width="324" height="38" rx="3" fill={bg} /><rect x="11.500" y="11.500" width="317" height="31" rx="1.500" fill="none" stroke={ink} stroke-opacity=".45" />
        <g transform="translate(20 14.500) scale(.098)" fill={ink}><IconPath n={look.glyph} /></g>
        <text x="183" y={27 + size * 0.34} text-anchor="middle" fill={ink} font-size={size} font-weight="760" letter-spacing="-.3">{n}</text>
        <g>{Array.from({ length: 17 }, (_, k) => <path key={k} d={`M${16 + k * 18.120} 46h18.120l1 15a9.500 6 0 0 1-19 0Z`} fill={k % 2 ? '#f6efe2' : bg} />)}</g>
      </svg>
    </div>
  );
}
