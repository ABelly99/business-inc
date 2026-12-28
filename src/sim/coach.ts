/** Ruth, who ran a diner for forty years. First a short path of real moves, later one sentence when something becomes possible for the first time. */
import { creditLeft } from './bank';
import { avg } from './core';
import { livingCost } from './wealth';
import { floor } from './eval';
import { cap, ipoBlock } from './market';
import { live, mine, yours } from './own';
import type { Company, Game, Unit } from './types';

/** Where a sentence is said: over the map, while planning, inside a location. */
export type Spot = 'map' | 'plan' | 'place';
export interface Say {
  t: string;
  /** the button to look at */
  point?: string;
  /** addresses to look at */
  sites?: string[];
  /** the text of a button that ends this step */
  ok?: string;
}
export interface Lesson {
  id: 'pick' | 'wait' | 'in' | 'act' | 'price' | 'run' | 'end';
  say: Partial<Record<Spot, Say>>;
}
const had = (g: Game, id: string) => !!g.flags[`les_${id}`];
const places = (g: Game): { c: Company; u: Unit }[] => mine(g).flatMap((c) => c.units.map((u) => ({ c, u })));
/** The place that the tour is about: the first open one that you run yourself. */
const shown = (g: Game) => {
  const open = places(g).filter(({ u }) => u.build <= 0);
  return (open.find(({ u }) => !u.mgr) ?? open[0])?.u;
};
const marks = (g: Game) => Object.keys(g.flags).filter((k) => k.startsWith('mark_')).map((k) => k.slice(5));

/** The next step of the first weeks. Null when the tour is over or switched off. */
export function lesson(g: Game): Lesson | null {
  if (!g.tut) return null;
  const all = places(g);
  if (!all.length) {
    const taken = new Set(live(g).flatMap((c) => c.units.map((u) => u.site)));
    const sites = marks(g).filter((s) => !taken.has(s));
    return {
      id: 'pick',
      say: {
        map: { t: 'I marked three corners I would take myself. Tap one and have a look around.', sites },
        plan: { t: 'Choose what you like and watch the numbers at the bottom. When they look good, sign.' },
      },
    };
  }
  const u = shown(g);
  if (!u) return { id: 'wait', say: { map: { t: 'Now it is up to the builders. Let the weeks pass until the doors open.', point: 'next' }, place: { t: 'Dust, noise, and somebody drilled into a pipe. It is going well.' } } };
  const site = u.site;
  if (!had(g, 'in')) return { id: 'in', say: { map: { t: 'That is your place. Tap the sign and walk in.', sites: [site] } } };
  if (!had(g, 'act')) {
    return {
      id: 'act',
      say: {
        map: { t: 'Go back in and give the place one of your own hours.', sites: [site] },
        place: { t: 'Every week has a few hours that are yours. Spend one of them here, guests notice.', point: 'act' },
      },
    };
  }
  // a manager sets the prices already
  if (!had(g, 'price') && !u.mgr) {
    return {
      id: 'price',
      say: {
        map: { t: 'One more thing in there: the prices. Nobody will set them for you yet.', sites: [site] },
        place: { t: 'Good. Now the prices. Move them, and the forecast tells you what guests will think.', point: 'offer' },
      },
    };
  }
  if (g.week < u.opened + 4) return { id: 'run', say: { map: { t: 'That is most of the job. Let a few weeks go by. Hold the button and they fly.', point: 'next' }, place: { t: 'People need a few weeks to find a new place. Let time do some of the work.' } } };
  return { id: 'end', say: { map: { t: 'You have the hang of it. The card up there always knows your next goal. Call me when it gets big.', point: 'goal', ok: 'Thanks, Ruth' } } };
}
export const learn = (g: Game, id: 'in' | 'act' | 'price') => {
  g.flags[`les_${id}`] = 1;
};
/** The tour is over, or nobody wants it. */
export const endTour = (g: Game) => {
  g.tut = 0;
  g.flags.tipw = g.week;
};
/** Ruth has patience, but not forever: she stops the tour three weeks after her last word, or a quarter after the first opening. A sentence that nobody follows goes away too. */
export function patience(g: Game) {
  const t = tip(g);
  if (t) {
    const k = `said_${t.id}`;
    g.flags[k] ??= g.week;
    if (g.week >= g.flags[k] + 6) closeTip(g, t.id);
  }
  if (!g.tut) return;
  if (lesson(g)?.id === 'end') g.flags.les_end ??= g.week;
  const first = Math.min(...places(g).filter(({ u }) => u.build <= 0).map(({ u }) => u.opened));
  if (g.week >= Math.min(first + 13, (g.flags.les_end ?? 1e6) + 3)) endTour(g);
}

// ---------- one sentence when something becomes possible ----------
export interface Tip {
  id: string;
  t: string;
  /** what the button says and where it leads */
  ok: string;
  go: string;
}
interface TipDef {
  id: string;
  when: (g: Game) => string | false | undefined;
  t: string;
  ok: string;
}
const main = (g: Game) => mine(g).filter((c) => c.units.length && !c.ext).sort((a, b) => b.units.length - a.units.length)[0];
const kinds = (g: Game) => new Set(places(g).map((x) => x.u.kind)).size;
const purseMax = (g: Game) => Math.max(g.you.cash, ...mine(g).map((c) => c.books.cash));
const TIPS: TipDef[] = [
  { id: 'pay', t: 'Your own account is nearly empty, and your landlord does not take coffee. Pay yourself something, the company can carry it.', ok: 'Set a salary', when: (g) => {
    const c = main(g);
    return c && !c.salary && g.you.cash < livingCost(g) * 7 && c.books.cash > 24e3 && avg(c.wkOp, 6) > 900 && `money:${c.id}`;
  } },
  { id: 'mgr', t: 'You cannot stand in every place at once. A manager sets prices, people and offers for you, and costs less than your sleep.', ok: 'See applicants', when: (g) => {
    const x = places(g).filter(({ c, u }) => u.build <= 0 && !u.mgr && !c.ceo);
    const best = x.sort((a, b) => avg(b.u.hist.map((h) => h.p), 4) - avg(a.u.hist.map((h) => h.p), 4))[0];
    return best && !places(g).some(({ u }) => u.mgr) && avg(best.u.hist.map((h) => h.p), 4) > 2200 && `hire:${best.u.id}`;
  } },
  { id: 'second', t: 'Money in the account earns nothing. There is enough of it for a second place.', ok: 'Free addresses', when: (g) => {
    const c = main(g);
    return c && places(g).length === 1 && c.books.cash > 125e3 && 'lens:coffee';
  } },
  { id: 'loan', t: 'Your café earns money every week. A bank likes that. Borrow a little, and let the second place pay it back.', ok: 'To the bank', when: (g) => {
    const c = main(g);
    return c && places(g).length === 1 && !c.loans.length && c.units[0].hist.length > 9 && c.books.cash < 110e3 && creditLeft(g, c) > 60e3 && `loan:${c.id}`;
  } },
  { id: 'stock', t: 'Your private money sleeps in the account. On the exchange it could own a slice of somebody else’s work.', ok: 'To the exchange', when: (g) => g.week > 11 && !g.stats.trades && g.you.cash > 24e3 && 'room:market' },
  { id: 'hq', t: 'Three places, and your desk is a bar stool. Rent a head office and give away the work you like least.', ok: 'Free offices', when: (g) => {
    const c = main(g);
    return c && c.units.length >= 3 && !c.hq.site && c.books.cash > 60e3 && 'lens:office';
  } },
  { id: 'kind', t: 'Coffee is a fine start. But the people who drink it also need a ride and a bed. Found a second kind of company.', ok: 'Found a company', when: (g) => !g.flags.tip_kind2 && kinds(g) === 1 && places(g).length >= 3 && purseMax(g) > 340e3 && 'found:' },
  { id: 'kind2', t: 'The good corners for coffee are getting rare. Your company is strong enough to borrow for something new: cabs, or a small hotel. Their guests drink coffee too.', ok: 'Found a company', when: (g) => {
    const c = main(g);
    return !g.flags.tip_kind && c?.sector === 'coffee' && kinds(g) === 1 && places(g).length >= 6 && purseMax(g) > 180e3 && c.books.cash + creditLeft(g, c) > 420e3 && 'found:';
  } },
  { id: 'exec', t: 'Now you have a floor with a good carpet. Fill it. An executive looks after one subject in every location.', ok: 'Executive floor', when: (g) => {
    const c = mine(g).find((x) => floor(x, 'exec') > 0 && !Object.keys(x.hq.exec).length);
    return c && `hq:${c.id}`;
  } },
  { id: 'tree', t: 'Two companies, two accounts, one tired you. A holding can own them both, and move the money to where it is needed.', ok: 'My companies', when: (g) => mine(g).filter((c) => c.units.length && !c.ext).length >= 2 && !mine(g).some((c) => c.sector === 'holding') && 'room:empire' },
  { id: 'ceo', t: 'A chief executive could run the whole company: hiring, prices, new locations. You would only own it. Think about that.', ok: 'Head office', when: (g) => {
    const c = mine(g).find((x) => !x.ceo && !x.ext && x.units.length >= 7 && floor(x, 'exec') > 0);
    return c && `hq:${c.id}`;
  } },
  { id: 'home', t: 'You can afford a door that closes properly. Look at a real home.', ok: 'Homes', when: (g) => g.you.homes.length < 2 && g.you.cash > 460e3 && 'room:home:homes' },
  { id: 'ipo', t: 'Strangers would pay for a piece of your company now. You lose a slice of it and win a lot of money to build with.', ok: 'Go public', when: (g) => {
    const c = mine(g).find((x) => !x.ext && x.units.length >= 3 && x.listed === null && !ipoBlock(g, x).length);
    return c && `ipo:${c.id}`;
  } },
  { id: 'take', t: 'You are bigger than some of your competitors. Buying them is faster than beating them.', ok: 'Who is for sale', when: (g) => {
    const c = main(g);
    if (!c || !g.week || g.stats.bought) return false;
    const mineCap = Math.max(...mine(g).map((x) => cap(g, x)), g.you.cash);
    return live(g).some((x) => x.ai && !yours(g, x.id) && cap(g, x) < mineCap * 0.55) && 'room:deals';
  } },
  { id: 'gift', t: 'You have more than you need. The city would like a basketball court, and it remembers names.', ok: 'Give something', when: (g) => !g.projects.length && g.you.cash > 520e3 && g.you.homes.length > 1 && 'room:home:city' },
];
/** At most one sentence every few weeks, each only once in a career. */
export function tip(g: Game): Tip | null {
  if (g.tut || g.week < (g.flags.tipw ?? 0) + 2) return null;
  for (const d of TIPS) {
    if (g.flags[`tip_${d.id}`]) continue;
    const go = d.when(g);
    if (go) return { id: d.id, t: d.t, ok: d.ok, go };
  }
  return null;
}
/** The same under the results of a week, for people who go from week to week and never look at the map. */
export function word(g: Game): Tip | null {
  const l = lesson(g);
  if (!l) return tip(g);
  const u = shown(g);
  if (!u) return null;
  if (l.id === 'in') return { id: '', t: 'Your first place is open, and you have not been inside yet. Shall we?', ok: 'Walk in', go: `unit:${u.id}` };
  if (l.id === 'act') return { id: '', t: 'Guests like to see the owner. Give the place one of your own hours.', ok: 'Go there', go: `unit:${u.id}` };
  if (l.id === 'price') return { id: '', t: 'Nobody sets the prices for you yet. Move them and watch the forecast.', ok: 'To the prices', go: `unit:${u.id}:offer` };
  if (l.id === 'end') return { id: 'end', t: l.say.map?.t.replace('The card up there', 'The list down here') ?? '', ok: 'Thanks, Ruth', go: '' };
  return null;
}
export const closeTip = (g: Game, id: string) => {
  g.flags[`tip_${id}`] = 1;
  g.flags.tipw = g.week;
};

// ---------- the first time in a room ----------
export const MEET: Record<string, string> = {
  market: 'A share is a thin slice of a company. It pays you a part of the profit, and one day you sell it, hopefully for more. Own more than half of the slices and you are the boss there.',
  deals: 'Here whole companies change hands. Offer too little and they laugh. Offer enough and the sign over the door is yours.',
  empire: 'Your family tree. A company can own other companies. Whoever holds more than half decides, all the way down.',
  hq: 'Every floor takes work off your desk. Start with the work that annoys you most.',
  home: 'This is your own money, not the company’s. Your salary and dividends land here, and your rent leaves from here.',
  hotel: 'A bed that stays empty tonight is lost forever. Ask less in quiet weeks and more when the city is full.',
  taxi: 'A car earns only while somebody sits in it. Have enough that nobody waits, and few enough that none stands still.',
  airline: 'An aircraft costs the same full or empty. First fill its hours, then fill its seats.',
};
export const isNew = (g: Game, k: string) => !!MEET[k] && !g.flags[`met_${k}`];
export const met = (g: Game, k: string) => {
  g.flags[`met_${k}`] = 1;
};

/** Where a goal can be reached, as a link for the screens. */
export function whereTo(g: Game, id: string): string | null {
  const open = places(g).filter(({ u }) => u.build <= 0);
  const best = [...open].sort((a, b) => (b.u.last?.profit ?? 0) - (a.u.last?.profit ?? 0))[0]?.u.id;
  const bare = open.find(({ u, c }) => !u.mgr && !c.ceo)?.u.id;
  const desk = mine(g).filter((c) => !c.ext && c.hq.site).sort((a, b) => b.units.length - a.units.length)[0]?.id;
  const air = open.find(({ u }) => u.kind === 'airline')?.u.id;
  const inn = open.filter(({ u }) => u.kind === 'hotel').sort((a, b) => (b.u.kind === 'hotel' ? b.u.cfg.star : 0) - (a.u.kind === 'hotel' ? a.u.cfg.star : 0))[0]?.u.id;
  const cabs = open.find(({ u }) => u.kind === 'taxi')?.u.id;
  const debt = mine(g).filter((c) => c.books.loans > 0).sort((a, b) => a.books.loans - b.books.loans)[0]?.id;
  const place = best ? `unit:${best}` : 'lens:free';
  const office = desk ? `hq:${desk}` : 'lens:office';
  const kind = ['coffee', 'hotel', 'taxi'].map((k) => ({ k, n: open.filter(({ u }) => u.kind === k).length })).sort((a, b) => b.n - a.n)[0].k;
  const go: Record<string, string> = {
    found: 'found:', open1: 'lens:free', open2: 'lens:free', run3: 'lens:free', five: 'lens:free', ten: 'lens:free', twenty: 'lens:free', forty: 'lens:free', areas: 'lens:free', allover: 'lens:free', round: place, green: place, three: place, star4: place, known: place, star45: place,
    mgr: bare ? `hire:${bare}` : place, serve: 'room:places', serve2: 'room:places', wk10: 'room:places', wk30: 'room:places', wk100: 'room:places', wk500: 'room:places', wk1m: 'room:places', serve3: 'room:places', happy: 'room:places', stock: 'room:market', div: 'room:market', 'ten%': 'room:market',
    save: 'room:home', own10: 'room:home', half: 'room:home', divs: 'room:market', clean: debt ? `loan:${debt}` : 'room:home', gifts: 'room:home:city', museum: 'room:home:things', name: office, lab: office, three_ceo: 'room:empire', every: 'room:deals', rivals: 'room:deals', lead: 'room:places',
    cabs: cabs ? `unit:${cabs}` : 'found:taxi', marble: inn ? `unit:${inn}` : 'found:hotel', fleet: air ? `unit:${air}` : 'found:airline', ocean: air ? `unit:${air}` : 'found:airline', camp: office, exec: office, boss: office, hq: 'lens:office', gift: 'room:home:city', arena: 'room:home:city', collect: 'room:home:things', home: 'room:home:homes', sky: 'room:home:homes',
    two: 'found:', 'three%': 'found:', four: 'found:', tree: 'room:empire', house: 'room:empire', take: 'room:deals', merge: 'room:deals:merge', ipo: 'room:deals:list', fly: air ? `unit:${air}` : 'found:airline',
    nice: 'room:home:things', homes3: 'room:home:homes', gain: 'room:market:mine', fund: 'room:market:fund', port5: 'room:market', portm: 'room:market', take3: 'room:deals', mail25: 'room:inbox', mail100: 'room:inbox', decade: 'room:papers', mil3: 'room:home', mil30: 'room:home',
    black: 'room:places', black52: 'room:places', serve100: 'room:places', serve300: 'room:places', wk20: 'room:places', wk60: 'room:places', wk200: 'room:places', three4: 'room:places', repay: debt ? `loan:${debt}` : 'room:bank', turf: `lens:${kind}`, turf5: `lens:${kind}`,
    areas4: 'lens:free', seven: 'lens:free', fifteen: 'lens:free', thirty: 'lens:free', mgr3: bare ? `hire:${bare}` : place, floors3: office, floor3: office, execs: office, labs3: office,
    cabs30: cabs ? `unit:${cabs}` : 'found:taxi', full: inn ? `unit:${inn}` : 'found:hotel', star4h: inn ? `unit:${inn}` : 'found:hotel', beds: inn ? `unit:${inn}` : 'found:hotel', fly3: air ? `unit:${air}` : 'found:airline',
    press: 'co:empire', merrick: 'co:merrick', city: 'lens:coffee', mil: 'room:home', ten_next: 'room:home', hundred: 'room:home', bil: 'room:ranks', tenbil: 'room:ranks', rich10: 'room:ranks', first: 'room:ranks',
  };
  const to = go[id];
  if (!to) return null;
  const co = to.startsWith('co:') ? g.cos[to.slice(3)] : null;
  return to.startsWith('co:') && (!co || co.dead) ? null : to;
}
