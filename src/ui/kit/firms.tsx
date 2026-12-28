/** Companies, owners and purses: the same small pieces on every money screen. */
import { room, sheet, useGame } from '../../app/state';
import { avg } from '../../sim/core';
import { SECTOR_NAMES } from '../../sim/data/world';
import { cap, purse } from '../../sim/market';
import { MARKET, mine, stake, wouldLoop, YOU, yours } from '../../sim/own';
import { cents, FIRST_YEAR, money, pct } from '../../sim/say';
import type { Company, Game } from '../../sim/types';
import { sfx } from '../../audio/sound';
import { buzz } from '../../app/haptics';
import { cx, Icon, type Kids, Li, Logo } from './base';
import { slotColor, Spark } from './charts';
import { Face } from './face';

/** Profit of a year, estimated from the weeks that are known. */
export const yearly = (c: Company) => (c.ext ? c.ext.e : avg(c.wkNet, 52) * 52);
export const quarterName = (q: number, short = false) => `Q${((q - 1) % 4) + 1}${short ? '' : ` ${FIRST_YEAR + Math.floor((q - 1) / 4)}`}`;
/** How far the price has moved over some weeks. */
export function moved(c: Company, weeks = 1): number {
  const n = c.px.length;
  if (n < 2) return 0;
  const was = c.px[Math.max(0, n - 1 - weeks)];
  return was > 0 ? c.px[n - 1] / was - 1 : 0;
}
/** Price of one share. */
export const quote = (v: number) => (v < 1000 ? cents(v) : money(v, true));
export const what = (c: Company) => (c.units.length ? `${SECTOR_NAMES[c.sector]}, ${c.units.length} ${c.units.length === 1 ? 'place' : 'places'}` : SECTOR_NAMES[c.sector]);
export const share = (v: number) => (v >= 0.0995 || v === 0 ? pct(v) : v < 0.001 ? 'under 0.1 %' : pct(v, 1));

/** A change in percent with its direction. */
export function Move({ v, d = 1 }: { v: number; d?: number }) {
  if (Math.abs(v) < 0.0005) return <span class="dim3 num">0.0 %</span>;
  return (
    <span class={cx('num', v > 0 ? 'good' : 'bad')} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}>
      <Icon n={v > 0 ? 'arrow-up' : 'arrow-down'} s={12} />
      {pct(Math.abs(v), Math.abs(v) >= 1 ? 0 : d)}
    </span>
  );
}
/** Portrait of a person, sign of a company, or the crowd of public shareholders. */
export function Owner({ id, s = 36 }: { id: string; s?: number }) {
  const g = useGame();
  if (id === YOU) return <Face f={g.you.face} s={s} />;
  if (g.cos[id]) return <Logo c={g.cos[id]} s={s} />;
  if (g.people[id]) return <Face f={g.people[id].face} s={s} wear="suit" />;
  return <span class="crowd" style={{ width: `${s}px`, height: `${s}px` }}><Icon n="users-three" s={Math.round(s * 0.58)} /></span>;
}
export const ownerName = (g: Game, id: string) => (id === YOU ? 'You' : id === MARKET ? 'Public shareholders' : (g.cos[id]?.name ?? g.people[id]?.name ?? 'An investor'));

/** Everybody who could pay for something: you and the companies that you control. */
export const purses = (g: Game, target?: string) => [YOU, ...mine(g).filter((c) => c.id !== target && (!target || !wouldLoop(g, c.id, target)) && c.books.cash > 0).sort((a, b) => b.books.cash - a.books.cash).map((c) => c.id)];
export function PayerPick({ list, v, onPick, label = 'Who pays', off }: { list: string[]; v: string; onPick: (id: string) => void; label?: string; off?: (id: string) => string | null }) {
  const g = useGame();
  return (
    <div class="payers" role="radiogroup" aria-label={label}>
      {list.map((id) => {
        const no = off?.(id);
        return (
          <button
            type="button" role="radio" key={id} aria-checked={id === v} class={cx('payer', no && 'no')}
            onClick={() => { sfx('tab'); buzz('tap'); onPick(id); }}
          >
            <Owner id={id} s={34} />
            <span>
              <b class="cut">{id === YOU ? 'You' : g.cos[id]?.name}</b>
              <span class="t12 dim num">{no ?? money(purse(g, id))}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One line for a company that leads to its page. */
export function FirmRow({ c, sub, right, spark, onClick }: { c: Company; sub?: Kids; right?: Kids; spark?: boolean; onClick?: () => void }) {
  const g = useGame();
  const up = moved(c, 52);
  return (
    <Li go={!right} onClick={onClick ?? (() => room('company', c.id))}>
      <Logo c={c} s={40} />
      <span class="grow">
        <b class="cut" style={{ display: 'block' }}>{c.name}</b>
        <span class="t13 dim cut" style={{ display: 'block' }}>{sub ?? what(c)}</span>
      </span>
      {spark && <Spark d={c.px.slice(-52)} w={58} h={26} tone={up < 0 ? 'bad' : 'good'} />}
      {right ?? <b class="num t14">{money(cap(g, c))}</b>}
    </Li>
  );
}

/** Who owns a company. Everybody keeps their colour while shares move. */
export function Owners({ c }: { c: Company }) {
  const g = useGame();
  const keys = Object.keys(c.holders).filter((h) => c.holders[h] / c.shares > 0.0004);
  const slots = keys.filter((h) => h !== YOU && h !== MARKET);
  const col = (h: string) => (h === YOU ? 'var(--accent)' : h === MARKET ? 'var(--s0)' : slotColor(slots.indexOf(h)));
  const list = [...keys].sort((a, b) => c.holders[b] - c.holders[a]);
  return (
    <div class="list">
      <div class="parts thin" style={{ margin: '12px 12px 4px' }} aria-hidden="true">
        {list.map((h) => <span key={h} style={{ flex: `${Math.max(0.008, stake(c, h))} 0 0`, background: col(h) }} />)}
      </div>
      {list.map((h) => {
        const p = g.people[h];
        const go = h === YOU ? undefined : g.cos[h] ? () => room('company', h) : p ? () => sheet('tycoon', h, c.id) : undefined;
        return (
          <Li key={h} onClick={go} go={!!go}>
            <i class="swatch" style={{ background: col(h) }} />
            <Owner id={h} s={34} />
            <span class="grow">
              <b class="cut" style={{ display: 'block' }}>{ownerName(g, h)}</b>
              <span class="t13 dim cut" style={{ display: 'block' }}>
                {h === YOU ? 'Private account' : h === MARKET ? 'Trade on the exchange' : g.cos[h] ? (yours(g, h) ? 'Your company' : what(g.cos[h])) : p?.line}
              </span>
            </span>
            <b class="num">{share(stake(c, h))}</b>
          </Li>
        );
      })}
    </div>
  );
}
