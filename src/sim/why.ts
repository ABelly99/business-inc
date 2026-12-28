/** Why the week went as it did, in a few words: the weather for the whole city, and the main reason of every place. */
import { RATINGS } from './data/offers';
import { SKY } from './eval';
import { SITE } from '../city/grid';
import type { Company, Game, Industry, Unit, UnitEval, Weather, WeekReport } from './types';

type Pair = [better: string, worse: string];
const DEMAND: Record<string, Pair> = {
  Menu: ['Guests like the menu better', 'Guests miss something on the menu'],
  Offer: ['Guests like the offer better', 'Guests miss something in the offer'],
  Promotion: ['The advertising works', 'Less advertising than last week'],
  'Known name': ['More people know your name', 'Fewer people know your name'],
  'Your group': ['Your other places send guests', 'Your other places send fewer guests'],
  'Rivals nearby': ['Competitors nearby got weaker', 'Competitors nearby got stronger'],
  'People know you': ['Word gets around', 'People start to forget this place'],
  'You are stretched': ['You have more time for it', 'You are stretched too thin'],
};
const AREA: Record<Industry, Pair> = {
  coffee: ['More people in the streets', 'Fewer people in the streets'], hotel: ['More travellers in town', 'Fewer travellers in town'],
  taxi: ['More rides in the area', 'Fewer rides in the area'], airline: ['More travellers', 'Fewer travellers'],
};
const ROOM: Record<Industry, Pair> = {
  coffee: ['More hands at the counter', 'Fewer hands at the counter'], hotel: ['More rooms to sell', 'Fewer rooms to sell'],
  taxi: ['More cars on the road', 'Fewer cars on the road'], airline: ['More seats on sale', 'Fewer seats on sale'],
};
const BILL: Record<Industry, Pair> = {
  coffee: ['Guests spend more each', 'Guests spend less each'], hotel: ['Better room rates', 'Lower room rates'], taxi: ['Longer rides', 'Shorter rides'], airline: ['Better fares', 'Lower fares'],
};
const GOODS: Record<Industry, Pair> = {
  coffee: ['Beans and milk cost less', 'Beans and milk cost more'], hotel: ['Supplies cost less', 'Supplies cost more'], taxi: ['Fuel costs less', 'Fuel costs more'], airline: ['Fuel costs less', 'Fuel costs more'],
};
const COST: Record<string, Pair> = {
  wages: ['Smaller wage bill', 'Bigger wage bill'], rent: ['Lower rent', 'Higher rent'], promo: ['Less spent on advertising', 'More spent on advertising'], other: ['Fewer repairs and bills', 'More repairs and bills'],
};
const wet = (w: Weather) => w === 'rain' || w === 'snow';

/** What stands between the profit of the places and the profit of the company: a name for the biggest parts, and the sum. */
export function between(c: Company, r: WeekReport): { t: string; v: number } | null {
  const f = c.prev;
  if (!f) return null;
  const rows = r.units.filter((x) => x.co === c.id);
  // a place that was sold since then took its bills with it
  if (rows.some((x) => !c.units.some((u) => u.id === x.unit))) return { t: 'Everything else', v: (r.co.find((x) => x.id === c.id)?.net ?? 0) - rows.reduce((t, x) => t + x.profit, 0) };
  const own = c.units.filter((u) => u.last && rows.some((x) => x.unit === u.id)).map((u) => u.last as UnitEval);
  const more = (k: 'goods' | 'rent' | 'promo' | 'other' | 'dep') => own.reduce((t, e) => t + e.cost[k], 0) - f[k];
  const wages = own.reduce((t, e) => t + e.cost.wages + e.cost.mgr, 0) - f.wages;
  const pay = -Math.min(c.salary, Math.max(0, -wages));
  const all: [string, number][] = [
    ['tax', -f.tax], ['head office', -f.hq], ['interest', -f.interest], ['your salary', pay], ['dividends and stakes', f.divIn + f.gain], ['campaigns', more('promo')], ['rent before opening', more('rent')],
    ['letters', f.rev + f.extra - own.reduce((t, e) => t + e.rev, 0) + more('other') + more('goods') + more('dep') + wages - pay],
  ];
  const v = all.reduce((t, x) => t + x[1], 0);
  const size = all.reduce((t, x) => t + Math.abs(x[1]), 0);
  if (size < 20) return null;
  const names = all.filter((x) => Math.abs(x[1]) > size * 0.13).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3).map((x) => x[0]);
  const t = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return { t: t.replace(/^./, (x) => x.toUpperCase()), v };
}
/** One line about the weather, when it changed enough for a café or a cab to feel it. `was` is the weather of the week before. */
export function skyLine(kinds: Set<Industry>, was: Weather, now: Weather): string {
  const c = kinds.has('coffee');
  const t = kinds.has('taxi');
  const feels = (k: 'coffee' | 'taxi') => Math.abs(Math.log(SKY[k][now] / SKY[k][was])) > 0.035;
  if (!((c && feels('coffee')) || (t && feels('taxi')))) return '';
  const both = (a: string, b: string) => [c && a, t && b].filter(Boolean).join(', ');
  if (now === 'snow') return `Snow all week: ${both('cafés are quieter', 'cabs are busy')}`;
  if (now === 'rain') return was === 'snow' ? `Rain, but no more snow: ${both('cafés are busier', 'cabs a little quieter')}` : `Rain all week: ${both('cafés are quieter', 'cabs are busy')}`;
  return `Dry again: ${both('cafés fill up', 'fewer people take a cab')}`;
}
/** The main reason for the change of one place. Nothing when it was the weather, or an ordinary up and down. */
export function because(g: Game, u: Unit, was: UnitEval | null | undefined, now: UnitEval, sky: Weather): string {
  if (u.opened === g.week) return 'The first week';
  if (!was || was.vol < 1 || now.vol < 1) return '';
  const d = now.profit - was.profit;
  if (Math.abs(d) < Math.max(120, Math.abs(was.profit) * 0.05)) return '';
  const up = d > 0;
  const say = (p: Pair) => p[up ? 0 : 1];
  const each = (e: UnitEval, x: number) => x / e.vol;
  const bill = each(now, now.rev) - each(was, was.rev);
  const goods = each(was, was.cost.goods) - each(now, now.cost.goods);
  const parts: [string, number][] = [
    ['vol', (now.vol - was.vol) * each(was, was.rev - was.cost.goods)], ['bill', bill * now.vol], ['goods', goods * now.vol],
    ['wages', was.cost.wages + was.cost.mgr - now.cost.wages - now.cost.mgr], ['rent', was.cost.rent - now.cost.rent], ['promo', was.cost.promo - now.cost.promo], ['other', was.cost.other - now.cost.other],
  ];
  const [top, x] = parts.filter((p) => p[1] > 0 === up).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] ?? ['', 0];
  if (Math.abs(x) < Math.abs(d) * 0.35) return '';
  if (top === 'bill') return u.kind === 'taxi' && u.cfg.surge && wet(sky) !== wet(g.weather) ? say([`${g.weather === 'snow' ? 'Snow' : 'Rain'} fares paid off`, 'A dry week, so no rain fares']) : say(BILL[u.kind]);
  if (top === 'goods') return say(GOODS[u.kind]);
  if (top !== 'vol') return say(COST[top]);

  // more or fewer guests: which of the drivers moved most, and is it more than chance?
  const old = new Map(was.why.map((w) => [w.label, w.v]));
  const moved: [string, number][] = now.why.map((w) => [w.label, Math.log(Math.max(0.02, 1 + w.v) / Math.max(0.02, 1 + (old.get(w.label) ?? 0)))]);
  if (was.util > 0.86 || now.util > 0.86) moved.push(['room', Math.log(Math.max(1, now.cap) / Math.max(1, was.cap))]);
  const [label, v] = moved.filter((p) => p[1] > 0 === up).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] ?? ['', 0];
  if (Math.abs(v) < Math.abs(Math.log(now.vol / was.vol)) * 0.3) return '';
  if (label === 'room') return say(ROOM[u.kind]);
  if (label === 'Location') return say(AREA[u.kind]);
  if (label.startsWith('Season') || label === 'Weather') {
    const byWeather = u.kind === 'coffee' || u.kind === 'taxi' ? Math.log(SKY[u.kind][g.weather] / SKY[u.kind][sky]) : 0;
    if (byWeather > 0 === up && Math.abs(byWeather) > Math.abs(v) * 0.5) return '';
    const fest = g.buzz[SITE[u.site].area];
    return fest && up === fest.v > 0 ? fest.label : say(['Busier time of the year', 'Quieter time of the year']);
  }
  const r = RATINGS[u.kind].indexOf(label);
  // people can find the same price dearer when times get hard
  if (label === 'Price' || r === 0) return Math.abs(Math.log(now.avg / was.avg)) > 0.012 ? say(['Lower prices bring guests', 'Higher prices cost guests']) : say(['People spend more easily', 'People watch their money']);
  if (r > 0) return say([`${label}: better than last week`, `${label}: worse than last week`]);
  return DEMAND[label] ? say(DEMAND[label]) : '';
}
