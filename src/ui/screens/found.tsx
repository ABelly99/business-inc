/** Founding a company: what it does, who owns it, how it looks, how much money it starts with. */
import { useMemo, useState } from 'preact/hooks';
import { look as show, visit } from '../../app/go';
import { back, layers, room, run, sheet, toast, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import type { Glyph } from '../../data/glyphs';
import { found, type Look, rebrand } from '../../sim/actions';
import { creditLeft } from '../../sim/bank';
import { spare } from '../../sim/market';
import { mine, YOU } from '../../sim/own';
import { FROM, reach } from '../../sim/plan';
import { money } from '../../sim/say';
import type { Game, Industry } from '../../sim/types';
import { Btn, H, Icon, Logo } from '../kit/base';
import { Face } from '../kit/face';
import { KIND_ICON, TONE } from '../kit/parts';
import { Dial } from '../kit/slider';
import { Sheet } from '../kit/shell';
import { COLORS, SignMaker } from '../kit/signmaker';

type Kind = Industry | 'holding';
const KINDS: { id: Kind; name: string; note: string }[] = [
  { id: 'coffee', name: 'Coffee', note: 'Small steps, quick money' },
  { id: 'taxi', name: 'Taxis', note: 'Steady, loves bad weather' },
  { id: 'hotel', name: 'Hotels', note: 'Slow to build, rich for decades' },
  { id: 'airline', name: 'Airline', note: 'Huge sales, thin margins' },
  { id: 'holding', name: 'Holding', note: 'Owns other companies, like a family tree' },
];
/** What an owner could give away today, in full thousands. */
const purseOf = (g: Game, who: string) => {
  const c = g.cos[who];
  return Math.floor((who === YOU ? g.you.cash : c ? Math.max(0, spare(c), c.books.cash * 0.8) : 0) / 1000) * 1000;
};
const START: Record<string, { color: number; glyph: Glyph }> = { coffee: { color: COLORS[1], glyph: 'coffee-bean' }, hotel: { color: COLORS[10], glyph: 'moon-stars' }, taxi: { color: COLORS[3], glyph: 'steering-wheel' }, airline: { color: COLORS[7], glyph: 'airplane-tilt' }, holding: { color: COLORS[13], glyph: 'crown-simple' } };

export function FoundSheet({ id }: { id?: string }) {
  const g = useGame();
  const payers = mine(g).filter((c) => !c.ext && c.books.cash > 0);
  // the first business that you do not have yet, paid by whoever can afford it best
  const [first] = useState<Kind>(() => (id as Kind) || (KINDS.find((k) => k.id !== 'holding' && !mine(g).some((c) => c.sector === k.id))?.id ?? 'coffee'));
  const [kind, setKind] = useState<Kind>(first);
  const [look, setLook] = useState<Look>({ name: '', ...START[first] });
  // a holding stands above the others, so it is yours: somebody below cannot own it well
  const [who, setWho] = useState(() => (first === 'holding' && g.you.cash >= 6000 ? YOU : payers.reduce((a, c) => (purseOf(g, c.id) > purseOf(g, a) * 1.5 ? c.id : a), YOU)));
  const payer = g.cos[who];
  const max = purseOf(g, who);
  const [x, setX] = useState(0);
  const from = kind === 'holding' ? 0 : FROM[kind];
  // enough for some places, but nobody needs a cab company with thirty million in the drawer
  const usual = kind === 'holding' ? Math.max(5000, Math.min(50e3, Math.round((max * 0.2) / 1000) * 1000)) : Math.max(Math.min(Math.round((max * 0.7) / 1000) * 1000, from * 8), from * 1.2);
  const v = Math.min(x || usual, max);
  const can = useMemo(() => (kind === 'holding' ? null : reach(g, kind, v)), [g.week, kind, Math.round(v / 5000)]);
  // so much that a first place can be paid and the owner keeps something for its own week
  const lack = can && !can.can && payer ? Math.ceil(Math.min(from * 1.2 - spare(payer), from * 1.5 - payer.books.cash) / 1000) * 1000 : 0;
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
            // back to the plan that waits for this company, or on to the addresses where it could begin
            const waiting = layers.value.some((l) => l.k === 'open');
            back();
            if (kind === 'holding') room('company', g.focus);
            else if (!waiting) {
              show(kind === 'airline' ? 'all' : kind);
              if (kind === 'airline') setTimeout(() => visit('jfk'), 400);
            }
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
              <span class="t12 gold w7" style={{ padding: '4px 10px 0' }}>{k.id === 'holding' ? 'any sum' : `from ${money(FROM[k.id])}`}</span>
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
        <Dial
          name="Starting money" value={money(v)} label="Starting money" text={money(v)} v={v} min={0} max={Math.max(1000, max)} step={1000} log onInput={setX}
          note={can ? <span class={can.good ? 'good' : can.can ? '' : 'bad'}>{can.t}</span> : 'A holding needs little. The companies that you put below it bring the money.'}
        />
        {lack > 0 && creditLeft(g, payer) >= lack && <div style={{ marginTop: '10px' }}><Btn wide size="small" icon="bank" onClick={() => sheet('loan', who, `:${lack}`)}>Let {payer.name} borrow {money(lack)}</Btn></div>}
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
