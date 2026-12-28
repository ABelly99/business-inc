/** Pieces of the business that appear on several screens. */
import { AREAS, SITE } from '../../city/grid';
import { askBank } from '../../app/go';
import type { Glyph } from '../../data/glyphs';
import { creditLeft } from '../../sim/bank';
import type { Quote } from '../../sim/core';
import { RATINGS, WORDS } from '../../sim/data/offers';
import { RANGE } from '../../sim/eval';
import { type Outlook, worth } from '../../sim/forecast';
import { money } from '../../sim/say';
import type { Company, Game, Industry, Unit } from '../../sim/types';
import { Btn, cx, Icon, type Kids, Num } from './base';

export const KIND_ICON: Record<string, Glyph> = {
  coffee: 'coffee', hotel: 'bed', taxi: 'taxi', airline: 'airplane-tilt', holding: 'tree-structure', tech: 'laptop', energy: 'lightning', bank: 'bank', retail: 'shopping-bag', media: 'newspaper', food: 'bread',
  property: 'buildings', motor: 'car', aero: 'airplane', health: 'first-aid-kit', leisure: 'ticket', fund: 'chart-pie-slice',
};
export const TONE: Record<string, string> = { coffee: 'r-coffee', hotel: 'r-hotel', taxi: 'r-taxi', airline: 'r-airline' };
export const placeName = (u: { kind: Industry; site: string }) => (u.kind === 'airline' ? 'JFK base' : SITE[u.site].name);
export const areaName = (site: string) => AREAS[SITE[site].area].name;
export const aUnit = (k: Industry) => ({ coffee: 'café', hotel: 'hotel', taxi: 'taxi depot', airline: 'airline base' })[k];

/** Who lives, works and walks around here. */
export function AreaTraits({ site }: { site: string }) {
  const a = AREAS[SITE[site].area];
  const rows: [Glyph, string, number][] = [
    ['briefcase', 'Offices', a.office], ['suitcase-rolling', 'Visitors', a.tourist], ['house-line', 'Residents', a.resident],
    ['student', 'Students', a.student], ['moon-stars', 'Nightlife', a.night], ['wallet', 'Spending', a.wealth],
  ];
  return (
    <div class="traits">
      {rows.map(([i, n, v]) => (
        <div key={n}>
          <Icon n={i} s={17} class="dim3" />
          <span>{n}</span>
          <span class="pips" role="img" aria-label={`${Math.max(1, Math.round(v * 5))} of 5`}>{[1, 2, 3, 4, 5].map((k) => <i key={k} class={v * 5 >= k - 0.5 || k === 1 ? 'on' : ''} />)}</span>
        </div>
      ))}
    </div>
  );
}
export const Facts = ({ items }: { items: [string, Kids][] }) => (
  <dl class="facts">
    {items.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);
/** Businesses of the same kind close by, strongest first. */
export function neighbours(g: Game, site: string, kind: Industry, not = ''): { c: Company; u: Unit; near: number }[] {
  const s = SITE[site];
  const out: { c: Company; u: Unit; near: number }[] = [];
  for (const id of g.order) {
    const c = g.cos[id];
    if (!c || c.dead) continue;
    for (const u of c.units) {
      if (u.kind !== kind || u.site === site || u.co === not) continue;
      const q = SITE[u.site];
      const near = Math.exp(-(((q.x - s.x) ** 2 + (q.z - s.z) ** 2) / RANGE[kind] ** 2));
      if (near > 0.12) out.push({ c, u, near });
    }
  }
  return out.sort((a, b) => b.near - a.near);
}

/** Range of the expected weekly profit, with the point where nothing is earned. */
export function Outcome({ o, now, big }: { o: Outlook; now?: number; big?: boolean }) {
  const lo = Math.round(o.lo / 50) * 50;
  const hi = Math.round(o.hi / 50) * 50;
  const m = (lo + hi) / 2;
  const tone = lo > 0 ? 'good' : hi < 0 ? 'bad' : 'warn';
  return (
    <div class="outcome" aria-live="polite">
      <div>
        <span class="t12 dim w6">{now == null ? 'Expected profit a week' : 'Leads to, per week'}</span>
        <b class={cx('num', tone, big ? 't24' : 't17')}><Num v={lo} ms={260} /> <span class="dim3 w6">to</span> <Num v={hi} ms={260} /></b>
      </div>
      {now != null && (
        <div class="right">
          <span class="t12 dim w6">Last week</span>
          <b class="t17 num">{money(now)}</b>
        </div>
      )}
      {now != null && <Icon n={m > now + Math.abs(now) * 0.02 ? 'trend-up' : m < now - Math.abs(now) * 0.02 ? 'trend-down' : 'arrow-right'} s={24} class={m > now + Math.abs(now) * 0.02 ? 'good' : m < now - Math.abs(now) * 0.02 ? 'bad' : 'dim3'} />}
    </div>
  );
}
/** What an investment brings a week, said before anybody pays for it. */
export const Worth = ({ x, cost }: { x: number; cost: number }) => (
  <p class="row t14" style={{ gap: '9px' }}>
    <Icon n={x >= 25 ? 'trend-up' : x <= -25 ? 'trend-down' : 'arrow-right'} s={21} class={x >= 25 ? 'good' : x <= -25 ? 'bad' : 'dim3'} />
    <span class="grow">{worth(x, cost)}</span>
  </p>
);
/** The way on when the money does not reach. */
export const Short = ({ g, c, sum }: { g: Game; c: Company; sum: number }) => (
  <div class="two">
    <Btn disabled>{money(sum)} missing</Btn>
    <Btn kind="dark" icon="bank" onClick={() => askBank(g, c, sum)}>{creditLeft(g, c) > sum ? 'Ask the bank' : 'Find money'}</Btn>
  </div>
);
export const BillList = ({ q }: { q: Quote }) => (
  <div>
    {q.bill.map((b) => (
      <div class="kv" key={b.label}>
        <span class="dim">{b.label}</span>
        <span class="w6">{money(b.amt, true)}</span>
      </div>
    ))}
    <div class="kv sum">
      <span>Together</span>
      <span>{money(q.total, true)}</span>
    </div>
  </div>
);
/** Four ratings: where they are and where they are heading. */
export function Ratings({ kind, v, aim, hide = 0 }: { kind: Industry; v: number[]; aim?: number[]; hide?: number }) {
  return (
    <div class="rate4">
      {RATINGS[kind].map((n, i) => {
        const d = aim ? aim[i] - v[i] : 0;
        return (
          <div key={n}>
            <span class="t13 dim">{n}</span>
            <span class="row" style={{ gap: '4px' }}>
              <b class="num t15">{v[i].toFixed(1)}</b>
              {Math.abs(d) > 0.12 && i >= hide && <Icon n={d > 0 ? 'caret-up' : 'caret-down'} s={13} class={d > 0 ? 'good' : 'bad'} />}
            </span>
            <div class="bar thin"><i style={{ width: `${(v[i] / 5) * 100}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}
export const words = WORDS;

const STAGES: Record<Industry, string[]> = {
  coffee: ['The old shop is being torn out.', 'Pipes and cables go into the walls.', 'The counter stands, the machine is on its way.', 'Last coat of paint.'],
  hotel: ['The old rooms are being torn out.', 'New bathrooms, floor by floor.', 'Beds arrive by the truckload.', 'Curtains, lamps and one test night.'],
  taxi: ['The hall is being cleared.', 'Pits and lifts go in.', 'The dispatch radio crackles.', 'The first cars get their paint.'],
  airline: ['The authority wants more paper.', 'The crews sit in the simulator.', 'The first gate gets your sign.', 'Test flights, with coffee for the inspectors.'],
};
/** What the builders are doing at the moment. */
export const stageOf = (u: Unit) => STAGES[u.kind][Math.min(3, Math.max(0, Math.floor((1 - u.build / Math.max(1, u.buildTotal)) * 4)))];
