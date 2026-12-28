/** Plain-language hints: where to start and what is wrong with a location. Never the answer, only the symptom. */
import { AREAS, SITE } from '../city/grid';
import { quote } from './core';
import { draft, freeSites } from './delegate';
import { around, carsOf, crewNeed, hotelNeed } from './eval';
import { addCompany, newCompany } from './make';
import { prospect } from './forecast';
import { ri } from './rng';
import { money, pct } from './say';
import type { Company, Game, Unit } from './types';

/** Three good corners for a first café: not too dear, in different parts of the city, and close enough to see all of them at once. */
export function starters(g: Game): string[] {
  const probe = newCompany({ id: '_probe', name: 'Probe', sector: 'coffee', color: 0, glyph: 'coffee', tick: 'PRB' }, 0, 1, { you: 1 });
  addCompany(g, probe);
  const budget = Math.max(118e3, g.you.cash * 0.72);
  const list = freeSites(g, 'coffee').map((s) => {
    const u = draft(g, probe, s.id, 'coffee', 'classic');
    const cost = quote(g, s.id, 'coffee', u.cfg).total;
    return { id: s.id, area: s.area, x: s.x - s.z, y: s.x + s.z, cost, v: prospect(g, probe, u).profit / cost };
  });
  delete g.cos._probe;
  g.order = g.order.filter((x) => x !== '_probe');
  const good = list.filter((s) => s.cost < budget).sort((a, b) => b.v - a.v).slice(0, 34);
  const span = (q: number[]) => Math.max(...q) - Math.min(...q);
  const sets: { t: typeof good; v: number }[] = [];
  for (let i = 0; i < good.length; i++) for (let j = i + 1; j < good.length; j++) for (let k = j + 1; k < good.length; k++) {
    const t = [good[i], good[j], good[k]];
    if (span(t.map((s) => s.x)) > 235 || span(t.map((s) => s.y)) > 440) continue;
    sets.push({ t, v: t.reduce((n, s) => n + Math.max(0, s.v), 0) * [0, 0.2, 0.55, 1][new Set(t.map((s) => s.area)).size] });
  }
  sets.sort((x, y) => y.v - x.v);
  // not the same three in every career
  const close = sets.filter((x) => x.v > sets[0].v * 0.86).slice(0, 12);
  const one = close.length ? close[ri(g, 0, close.length - 1)].t : good.slice(0, 3);
  return one.sort((x, y) => y.v - x.v).map((x) => x.id);
}

export interface Hint {
  tone: 'good' | 'bad' | 'info';
  t: string;
  /** the same in two or three words, for lists */
  s?: string;
  /** tab of the location that can change it */
  tab: 'offer' | 'team' | 'promo' | 'money' | 'home';
  /** urgency */
  w: number;
}
const inTen = (x: number) => `${Math.max(1, Math.round(x * 10))} in 10`;
export function hints(g: Game, c: Company, u: Unit): Hint[] {
  const e = u.last;
  const out: Hint[] = [];
  const add = (w: number, tone: Hint['tone'], tab: Hint['tab'], t: string, s?: string) => out.push({ w, tone, tab, t, s });
  if (u.build > 0) return [{ tone: 'info', t: `The builders need ${u.build} more ${u.build === 1 ? 'week' : 'weeks'}.`, tab: 'home', w: 1 }];
  if (!e) return [{ tone: 'info', t: 'Open and ready. The first guests come this week.', tab: 'home', w: 1 }];
  const [price, product, service, fourth] = u.r4;
  const area = AREAS[SITE[u.site].area].name;
  if (u.kind === 'coffee') {
    if (e.util > 1.03) add(3 + e.util, 'bad', 'team', `About ${Math.round(e.lost).toLocaleString('en-US')} people a week see the queue and walk on.`, 'Queue too long');
    else if (e.util < 0.55 && u.staff.n > 2) add(2.4, 'info', 'team', 'The team stands around for half of the day.');
    if (price < 2.6) add(3.2 - price * 0.3, 'bad', 'offer', 'Guests say it is too expensive for what they get.', 'Too expensive');
    else if (price > 4.35) add(2, 'info', 'offer', 'Nobody complains about your prices. You could ask for more.');
    if (product < 2.9) add(2.6, 'bad', 'offer', 'The coffee is fine. Fine is not what people talk about.', 'Average coffee');
    if (fourth < 2.7) add(2.2, 'bad', 'home', 'People drink up and leave. The room could be nicer.', 'Bare room');
    if (service < 2.8) add(2.8, 'bad', 'team', 'Guests feel rushed. Training, pay or more hands would help.', 'Hurried service');
  } else if (u.kind === 'hotel') {
    if (e.want > e.cap * 1.12) add(3, 'info', 'offer', 'You turn guests away. The rooms are worth more than you ask.');
    else if (e.util < 0.55) add(3, 'bad', 'offer', `Only ${pct(e.util)} of the rooms are taken. Rate, promotion or amenities?`, 'Empty rooms');
    if (u.staff.n < hotelNeed(c, u) * 0.88) add(3.2, 'bad', 'team', 'Too few people for so many rooms. Beds are made at four.', 'Too few staff');
    if (price < 2.5) add(2.7, 'bad', 'offer', 'Guests ask what exactly they are paying for.', 'Too expensive');
    if (fourth < 2.5) add(2.3, 'bad', 'offer', `People expect more than a bed from ${u.cfg.star} stars.`, 'Too little on offer');
    if (service < 2.8) add(2.5, 'bad', 'team', 'The front desk is polite and slow.', 'Slow front desk');
  } else if (u.kind === 'taxi') {
    if (fourth < 2.6) add(3.2, 'bad', 'offer', 'People wait too long for a car and call somebody else.', 'Too few cars');
    else if (e.util < 0.5) add(2.8, 'bad', 'offer', 'Half of the cars drive around empty.', 'Too many cars');
    if (e.mem && e.mem < 165) add(3, 'bad', 'offer', 'Drivers do not earn enough here. Some shifts stay empty.', 'Drivers earn too little');
    if (product < 2.7) add(2.3, 'bad', 'offer', 'Riders mention the cars. Not in a good way.', 'Shabby cars');
    if (u.staff.n < crewNeed(u) * 0.85) add(2.4, 'bad', 'team', `${u.staff.n} mechanics for ${carsOf(u)} cars. Some cars stand still.`, 'Too few mechanics');
    if (price < 2.6) add(2.6, 'bad', 'offer', 'The fare scares people away.', 'Fare too high');
  } else {
    const idle = Object.entries(e.hours ?? {}).filter(([, h]) => h[0] < h[1] * 0.82);
    const over = Object.entries(e.hours ?? {}).filter(([, h]) => h[0] > h[1] * 1.001);
    const bad = Object.entries(e.routes ?? {}).filter(([, r]) => r.profit < 0);
    if (!Object.keys(u.cfg.routes).length) add(5, 'bad', 'offer', 'Aircraft on the ground earn nothing. Open a route.', 'No route yet');
    if (over.length) add(3.6, 'bad', 'offer', 'The timetable needs more aircraft than you have. Flights are cancelled.', 'Flights cancelled');
    if (idle.length) add(3, 'info', 'offer', 'Some aircraft have free hours. More flights cost only fuel and crew.');
    if (bad.length) add(3.1, 'bad', 'offer', `${bad.length === 1 ? 'One route loses' : `${bad.length} routes lose`} money.`, 'Weak routes');
    if (service < 2.7) add(2.5, 'bad', 'team', 'Too many late flights. Ground crew or care would help.', 'Late flights');
  }
  if (u.aw < 0.42) add(2.7 - u.aw, 'info', 'promo', `Only ${inTen(u.aw)} people in ${area} know this place.`);
  if (u.cond < 0.62) add(2.9, 'bad', 'home', 'Everything looks worn. A renovation would help every rating.', 'Worn out');
  if (u.staff.morale < 0.4) add(3, 'bad', 'team', 'The team is unhappy. Better pay or a calmer week would help.', 'Unhappy team');
  if (e.profit < 0 && u.hist.length > 6) add(3.4, 'bad', 'money', `This place lost ${money(-e.profit)} last week.`, 'Loses money');
  const a = around(g, c, u);
  if (a.tired > 0) add(3.1, 'bad', 'team', 'You look after too many places yourself. A manager would help.', 'Needs a manager');
  if (!out.length) add(1, 'good', 'home', (e.profit > 0 ? ['Everything runs. Guests are happy.', 'A good week, and nobody dropped anything.', 'Busy, friendly, profitable. Keep it like this.'] : ['Nothing is wrong, it just needs time to get known.'])[(g.week + u.id.length) % (e.profit > 0 ? 3 : 1)]);
  return out.sort((x, y) => y.w - x.w);
}
/** What is wrong in two or three words. The loss itself stands next to it, so a reason goes first. */
export function trouble(g: Game, c: Company, u: Unit): string | undefined {
  const bad = hints(g, c, u).filter((h) => h.tone === 'bad' && h.s);
  return (bad.find((h) => h.s !== 'Loses money') ?? bad[0])?.s;
}
