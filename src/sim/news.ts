/** Writes The Empire Ledger. */
import { avg } from './core';
import { SECTOR_NAMES } from './data/world';
import { PHASE_NAMES } from './economy';
import { cap } from './market';
import { live, yours } from './own';
import { pick } from './rng';
import { money, news, pct } from './say';
import { richList } from './wealth';
import type { Company, Game, Headline } from './types';

const once = (g: Game, id: string) => {
  if (g.flags[`hl_${id}`]) return false;
  g.flags[`hl_${id}`] = g.week || 1;
  return true;
};
/** Milestones of your own story. */
export function headlines(g: Game, own: Company[], was: number, now: number) {
  const n = own.reduce((t, c) => t + c.units.filter((u) => u.build <= 0).length, 0);
  const y = g.you.name;
  const big = [...own].sort((a, b) => avg(b.wkRev, 4) - avg(a.wkRev, 4))[0];
  if (!big) return;
  if (n >= 1 && once(g, 'first')) news(g, 'top', `${big.name} opens its doors`, `${y} cut the ribbon with a bread knife. The first guest asked for the bathroom.`, { co: big.id, big: true });
  if (n >= 5 && once(g, 'five')) news(g, 'top', `Five times ${y}`, `Nobody at City Hall had heard the name a year ago. Now it hangs over five doors.`, { co: big.id, big: true });
  if (n >= 10 && once(g, 'ten')) news(g, 'top', `${big.name} is everywhere`, `Ten addresses and counting. “We are not everywhere,” says ${y}. “Yet.”`, { co: big.id, big: true });
  if (n >= 25 && once(g, 'twentyfive')) news(g, 'top', 'Twenty-five doors', `If ${y} closed for a day, eleven streets would be dark.`, { co: big.id, big: true });
  for (const [v, t, b] of [
    [1e6, `${y} makes a first million`, 'On paper, says the owner. Paper is what we print on, say we.'],
    [1e7, `Ten million and a used coat`, `${y} is worth ten million dollars and still takes the subway.`],
    [1e8, `The hundred-million-dollar question`, `How much of the city does ${y} want? “How much is there?”`],
    [1e9, `New York has a new billionaire`, `${y} has reached three commas. Walter Merrick sent a note. It said “Hm.”`],
    [1e10, `Ten billion`, `${y} could buy the bridge now. The bridge is not for sale. Yet.`],
  ] as [number, string, string][]) if (was < v && now >= v && once(g, `w${v}`)) news(g, 'top', t, b, { big: true });
  if (g.you.rank <= 10 && once(g, 'rich10')) news(g, 'people', `A new name among the ten richest`, `${y} enters the list at number ${g.you.rank}.`, { big: true });
  if (g.you.rank === 1 && once(g, 'rich1')) news(g, 'top', `The richest person in New York`, `It is ${y}. The city is a little surprised and mostly not.`, { big: true });
}
const GOSSIP = [
  (n: string) => [`${n} seen in a queue`, 'For eleven minutes, like everybody else. Witnesses describe the mood as “fine”.'],
  (n: string) => [`${n} buys a second umbrella`, 'A spokesperson refused to say what happened to the first one.'],
  (n: string) => [`Is ${n} learning the trumpet?`, 'Neighbours hope that the answer is no.'],
  (n: string) => [`${n} loses at chess in the park`, 'To a nine-year-old. There will be a rematch.'],
  (n: string) => [`${n} gives a speech without slides`, 'Forty minutes, no charts, three standing ovations, one of them early.'],
  (n: string) => [`The strange breakfast of ${n}`, 'Two boiled eggs and the annual report of a competitor.'],
];
const CITY = [
  ['Pigeon rides the 6 train to 77th Street', 'It got off alone and seemed to know where it was going.'],
  ['Subway runs on time for a whole day', 'Officials are investigating.'],
  ['The best bench in the city', 'Our readers voted. It is by the reservoir, and it is taken.'],
  ['Lost trombone finds its owner', 'It had been sitting in a locker at Penn Station since spring.'],
  ['Elevator small talk reaches a new low', 'A study of nine towers finds that 81 % of it is about the elevator.'],
  ['Man returns library book after 61 years', '“It was good,” he says.'],
  ['Hot-dog stand celebrates its fiftieth birthday', 'The recipe is secret. The owner says that this is for the best.'],
  ['Rooftop bees make four hundred pounds of honey', 'It tastes of linden, clover and a little bit of taxi.'],
];
/** Compile an issue. Regular issues every fourth week, extra issues for big news. */
export function paper(g: Game): boolean {
  const fresh = g.news.filter((n) => n.w > g.week - 4);
  const extra = g.news.some((n) => n.w === g.week && n.big);
  if (g.week % 4 !== 0 && !extra) return false;
  const last = g.papers[g.papers.length - 1];
  const seen = new Set(last?.items.map((i) => i.t));
  const free = fresh.filter((n) => !seen.has(n.t));
  const items: Headline[] = [];
  const take = (ok: (n: Headline) => boolean, k = 1) => {
    for (const n of free.filter((x) => ok(x) && !items.includes(x)).slice(0, k)) items.push(n);
  };
  take((n) => !!n.big);
  take((n) => n.sec === 'top');
  if (!items.length) take((n) => !!n.co && yours(g, n.co));
  if (!items.length) take(() => true);
  take((n) => n.sec === 'business', 2);
  take((n) => n.sec === 'city', 2);
  take((n) => n.sec === 'people');
  // the exchange
  const l = live(g).filter((c) => c.listed !== null && c.px.length > 5);
  const move = (c: Company) => c.px[c.px.length - 1] / c.px[Math.max(0, c.px.length - 5)] - 1;
  const s = [...l].sort((a, b) => move(b) - move(a));
  if (s.length > 3) {
    const [up, down] = [s[0], s[s.length - 1]];
    items.push({
      sec: 'market', w: g.week, co: up.id, t: move(up) > 0.04 ? `${up.name} climbs ${pct(move(up))}` : `A quiet month on the exchange`,
      b: `${up.name} (${SECTOR_NAMES[up.sector]}) led the exchange over four weeks, ${down.name} came last with ${pct(move(down))}. The bank rate stands at ${(g.eco.rate * 100).toFixed(1)} %, the economy: ${PHASE_NAMES[g.eco.phase].toLowerCase()}.`,
    });
  }
  if (!items.some((i) => i.sec === 'people')) {
    const r = richList(g).filter((x) => !x.you).slice(0, 12);
    const [t, b] = pick(g, GOSSIP)(pick(g, r).name);
    items.push({ sec: 'people', w: g.week, t, b });
  }
  if (items.filter((i) => i.sec === 'city').length < 2) {
    const [t, b] = CITY[(Math.floor(g.week / 4) + g.seed) % CITY.length >>> 0] ?? CITY[0];
    items.push({ sec: 'city', w: g.week, t, b });
  }
  if (!items.length) return false;
  g.papers.push({ w: g.week, items: items.slice(0, 8) });
  if (g.papers.length > 14) g.papers.shift();
  return true;
}
export const biggest = (g: Game) => [...live(g)].sort((a, b) => cap(g, b) - cap(g, a));
export { money };
