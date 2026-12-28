/** Founding a company: what it does, who owns it, how it looks, how much money it starts with. */
import { useState } from 'preact/hooks';
import { back, room, run, toast, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import type { Glyph } from '../../data/glyphs';
import { found, type Look, rebrand } from '../../sim/actions';
import { spare } from '../../sim/market';
import { mine, YOU } from '../../sim/own';
import { money } from '../../sim/say';
import type { Sector } from '../../sim/types';
import { Btn, H, Icon, Logo } from '../kit/base';
import { Face } from '../kit/face';
import { KIND_ICON, TONE } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Sheet } from '../kit/shell';
import { COLORS, SignMaker } from '../kit/signmaker';

const KINDS: { id: Sector; name: string; note: string; need: string }[] = [
  { id: 'coffee', name: 'Coffee', note: 'Small steps, quick money', need: 'from $90k' },
  { id: 'taxi', name: 'Taxis', note: 'Steady, loves bad weather', need: 'from $350k' },
  { id: 'hotel', name: 'Hotels', note: 'Slow to build, rich for decades', need: 'from $900k' },
  { id: 'airline', name: 'Airline', note: 'Huge sales, thin margins', need: 'from $2M' },
  { id: 'holding', name: 'Holding', note: 'Owns other companies, like a family tree', need: 'any sum' },
];
const START: Record<string, { color: number; glyph: Glyph }> = { coffee: { color: COLORS[1], glyph: 'coffee-bean' }, hotel: { color: COLORS[10], glyph: 'moon-stars' }, taxi: { color: COLORS[3], glyph: 'steering-wheel' }, airline: { color: COLORS[7], glyph: 'airplane-tilt' }, holding: { color: COLORS[13], glyph: 'crown-simple' } };

export function FoundSheet({ id }: { id?: string }) {
  const g = useGame();
  const [kind, setKind] = useState<Sector>((id as Sector) || 'coffee');
  const [look, setLook] = useState<Look>({ name: '', ...START[id || 'coffee'] });
  const [who, setWho] = useState(YOU);
  const payers = mine(g).filter((c) => !c.ext && c.books.cash > 0);
  const max = Math.floor((who === YOU ? g.you.cash : Math.max(0, g.cos[who] ? Math.max(spare(g.cos[who]), g.cos[who].books.cash * 0.8) : 0)) / 1000) * 1000;
  const [x, setX] = useState(0);
  const v = Math.min(x || Math.round((max * 0.7) / 1000) * 1000, max);
  return (
    <Sheet
      tone={TONE[kind] ?? 'r-city'} title="Found a company" sub="Shares belong to whoever pays"
      foot={
        <Btn
          size="big" wide icon="signature" sound={null} disabled={v < 5000 || look.name.trim().length < 2}
          onClick={() => {
            const ok = run((gg) => {
              const r = found(gg, who, look, kind, v);
              return typeof r === 'string' ? r : null;
            }, 'sign');
            if (!ok) return;
            toast(`${look.name.trim()} is founded`, 'good');
            back();
            const c = g.cos[g.focus];
            if (kind === 'holding' && c) room('company', c.id);
          }}
        >
          Found it with {money(v)}
        </Btn>
      }
    >
      {!id && (
        <div class="shelf" role="radiogroup" aria-label="Business">
          {KINDS.map((k) => (
            <button type="button" role="radio" aria-checked={k.id === kind} key={k.id} class="card" style={{ paddingTop: '12px' }} onClick={() => { sfx('tab'); setKind(k.id); setLook({ ...look, ...START[k.id] }); }}>
              <span style={{ padding: '0 10px 6px' }}><Icon n={KIND_ICON[k.id]} s={30} class="gold" /></span>
              <b>{k.name}</b>
              <span class="t12 dim">{k.note}</span>
              <span class="t12 gold w7" style={{ padding: '4px 10px 0' }}>{k.need}</span>
            </button>
          ))}
        </div>
      )}
      <SignMaker look={look} set={setLook} kind={kind} />
      <H>Who pays and owns it</H>
      <div class="list" role="radiogroup" aria-label="Owner">
        <button type="button" class="li" role="radio" aria-checked={who === YOU} onClick={() => { sfx('tab'); setWho(YOU); setX(0); }}>
          <Face f={g.you.face} s={36} />
          <span class="grow"><b>You, privately</b><span class="t13 dim" style={{ display: 'block' }}>{money(g.you.cash)} in your account</span></span>
          <span class={`tick${who === YOU ? ' on' : ''}`}>{who === YOU && <Icon n="check" s={14} />}</span>
        </button>
        {payers.map((c) => (
          <button type="button" class="li" key={c.id} role="radio" aria-checked={who === c.id} onClick={() => { sfx('tab'); setWho(c.id); setX(0); }}>
            <Logo c={c} s={36} />
            <span class="grow"><b class="cut" style={{ display: 'block' }}>{c.name}</b><span class="t13 dim">{money(c.books.cash)} in the account</span></span>
            <span class={`tick${who === c.id ? ' on' : ''}`}>{who === c.id && <Icon n="check" s={14} />}</span>
          </button>
        ))}
      </div>
      <div class="panel">
        <Dial name="Starting money" value={money(v)} label="Starting money" text={money(v)} v={v} min={0} max={Math.max(1000, max)} step={1000} log onInput={setX} />
      </div>
    </Sheet>
  );
}
export function BrandSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const [look, setLook] = useState<Look>({ name: c.name, color: c.color, glyph: c.glyph });
  const cost = c.units.length > 1 ? c.units.length * 1500 : 0;
  return (
    <Sheet tone={TONE[c.sector] ?? 'r-city'} title="Name and sign" foot={<Btn size="big" wide icon="paint-brush" onClick={() => run((gg) => rebrand(gg, c, look), 'good') && back()}>{cost ? `Change every sign for ${money(cost)}` : 'Use this sign'}</Btn>}>
      <SignMaker look={look} set={setLook} kind={c.sector} />
    </Sheet>
  );
}
