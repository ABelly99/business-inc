/** Things that happen. Every letter with buttons is a small decision with a price on each side. */
import { AREAS, SITE } from '../city/grid';
import { avg, book, exitValue, closeUnit, uid } from './core';
import { CITY, PLANE } from './data/offers';
import { carsOf } from './eval';
import { TRAITS } from './data/people';
import { FIELD_NAMES, FIELDS, fullName, makePerson, overall } from './people';
import { bossOf, live, mine, stake, YOU, yours } from './own';
import { emergency } from './bank';
import { cap, checkControl, fair, inject, perShare, transfer } from './market';
import { mail, money, news } from './say';
import { byWeight, chance, clamp, pick, ri, rnd, rr } from './rng';
import type { Company, Game, Msg, Person, Unit } from './types';

type D = Record<string, string | number>;
interface Ev {
  id: string;
  /** relative frequency */
  w: number;
  /** weeks before it can come back */
  rest: number;
  make: (g: Game) => (Partial<Msg> & { title: string; body: string; d?: D }) | null;
  /** returns the sentence that tells what happened */
  pick?: (g: Game, d: D, i: number, m: Msg) => string;
  /** option when nobody answers in time */
  def?: number;
  /** an everyday matter: the option a good manager would take */
  mgr?: number;
  /** a matter for the head of the company: the option a good chief executive would take */
  ceo?: number;
}

// ---------- helpers ----------
const units = (g: Game, kind?: Unit['kind'], min = 4): Unit[] => mine(g).flatMap((c) => c.units).filter((u) => u.build <= 0 && u.hist.length >= min && (!kind || u.kind === kind));
const one = (g: Game, kind?: Unit['kind'], ok: (u: Unit) => boolean = () => true, min = 4) => {
  const a = units(g, kind, min).filter(ok);
  return a.length ? pick(g, a) : null;
};
const find = (g: Game, d: D): { c: Company; u: Unit } | null => {
  for (const c of live(g)) {
    const u = c.units.find((x) => x.id === d.u);
    if (u) return { c, u };
  }
  return null;
};
const where = (u: Unit) => `${SITE[u.site].name}, ${AREAS[SITE[u.site].area].name}`;
const fx = (g: Game, u: Unit, k: string, v: number, weeks: number, label: string) => {
  u.fx = u.fx.filter((f) => f.label !== label);
  u.fx.push({ k, v, until: g.week + weeks, label });
};
const size = (u: Unit) => Math.max(600, avg(u.hist.map((h) => h.r), 6));
const r100 = (x: number) => Math.max(100, Math.round(x / 100) * 100);
const pay = (c: Company, x: number) => book.expense(c, 'other', x);
const rep = (c: Company, v: number) => {
  c.rep = clamp(c.rep + v, 0, 1);
};
const main = (g: Game): Company | null => mine(g).filter((c) => c.units.length).sort((a, b) => avg(b.wkRev, 4) - avg(a.wkRev, 4))[0] ?? null;
const gone = 'By the time you answered, it was over.';
const guard = (f: (g: Game, x: { c: Company; u: Unit }, i: number, d: D) => string) => (g: Game, d: D, i: number) => {
  const x = find(g, d);
  return x ? f(g, x, i, d) : gone;
};
const coOf = (g: Game, d: D) => (g.cos[d.c as string] && !g.cos[d.c as string].dead ? g.cos[d.c as string] : null);

export const EVENTS: Ev[] = [
  // ---------- cafés ----------
  {
    id: 'influencer', w: 1.2, rest: 14, mgr: 0,
    make: (g) => {
      const u = one(g, 'coffee');
      if (!u) return null;
      const n = fullName(g);
      return { from: n, role: 'Films food for 400,000 followers', face: ri(g, 0, 1e6), title: 'Free coffee for a video?', body: `“I would love to film at ${where(u)}. I drink for free, you get famous. Deal?”`, d: { u: u.id }, opts: [{ label: 'Full menu on the house', hint: '$400, but it had better be good' }, { label: 'Pay like everybody', hint: 'Nothing happens, probably' }] };
    },
    pick: guard((g, { c, u }, i) => {
      if (i) return 'You kept the line fair. The regulars nodded.';
      pay(c, 400);
      if (u.r4[1] + u.r4[2] > 6.2 || chance(g, 0.4)) {
        fx(g, u, 'aw', 0.22, 8, 'Famous video');
        return 'The video got two million views. There is a queue around the corner.';
      }
      fx(g, u, 'aw', 0.08, 4, 'Famous video');
      fx(g, u, 'service', -0.2, 4, 'Mean comments');
      return 'The video is called “I waited 14 minutes for this”. People do know the place now.';
    }),
    def: 1,
  },
  {
    id: 'machine', w: 1.3, rest: 16, mgr: 0,
    make: (g) => {
      const u = one(g, 'coffee', (x) => x.cond < 0.92);
      if (!u) return null;
      const x = r100(1200 + size(u) * 0.12);
      return { from: u.mgr?.name ?? 'The morning shift', role: where(u), face: u.mgr?.face ?? 11, title: 'The espresso machine is steaming from the wrong side', body: 'It still makes coffee, but it also makes noises. The technician can come today.', d: { u: u.id, x }, opts: [{ label: `Repair it today for ${money(x)}`, hint: 'Good as new' }, { label: 'Tape and hope', hint: 'Free, worse coffee for five weeks' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.cond = Math.min(1, u.cond + 0.12);
        return 'Fixed before the lunch rush.';
      }
      fx(g, u, 'product', -0.5, 5, 'Tired machine');
      return 'The tape holds. The crema does not.';
    }),
    def: 1,
  },
  {
    id: 'inspect', w: 1, rest: 26, mgr: 0,
    make: (g) => {
      const u = one(g, undefined, (x) => x.kind === 'coffee' || x.kind === 'hotel');
      if (!u) return null;
      const x = r100(size(u) * 0.09);
      return { from: 'City health department', role: 'Inspection', face: 31, title: 'An inspector comes on Thursday', body: `The visit at ${where(u)} is announced, which is kind. A deep clean would cost ${money(x)}.`, d: { u: u.id, x }, opts: [{ label: `Deep clean, ${money(x)}`, hint: 'A safe grade' }, { label: 'We are clean enough', hint: `Works more often in tidy places (${Math.round(u.cond * 100)} % condition)` }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.cond = Math.min(1, u.cond + 0.15);
        fx(g, u, 'aw', 0.05, 10, 'Grade A in the window');
        return 'Grade A. The sign hangs in the window, slightly crooked with pride.';
      }
      if (rnd(g) < u.cond) return 'The inspector found nothing and stayed for a snack.';
      const f = r100((d.x as number) * 2.6);
      pay(c, f);
      fx(g, u, 'service', -0.35, 6, 'Grade C in the window');
      return `Grade C and a fine of ${money(f)}. The sign must hang where everybody sees it.`;
    }),
    def: 1,
  },
  {
    id: 'beans', w: 0.9, rest: 40, ceo: 0,
    make: (g) => {
      const c = mine(g).find((x) => x.sector === 'coffee' && x.units.filter((u) => u.build <= 0).length > 0);
      if (!c || g.eco.beans > 1.25) return null;
      const w = avg(c.wkRev, 4) * 0.22;
      return { from: 'Bean importer', role: 'Red Hook warehouse', face: 52, title: 'Frost in the mountains', body: 'Half the harvest is gone and prices will jump. I can lock today’s price for you if you pay a deposit now.', d: { c: c.id, x: r100(w * 1.6) }, opts: [{ label: `Lock the price for ${money(r100(w * 1.6))}`, hint: 'Beans stay cheap for you for 16 weeks' }, { label: 'Take the risk', hint: 'Prices will rise for everybody' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      g.eco.beans = clamp(g.eco.beans + rr(g, 0.18, 0.4), 0.7, 1.55);
      if (!i && c) {
        pay(c, d.x as number);
        for (const u of c.units) if (u.kind === 'coffee') fx(g, u, 'goods', 0.09, 16, 'Locked bean price');
        return 'Prices jumped the next morning. Yours did not.';
      }
      return 'Prices jumped the next morning. At least they jumped for your rivals too.';
    },
    def: 1,
  },
  {
    id: 'wedding', w: 0.8, rest: 30, mgr: 1,
    make: (g) => {
      const u = one(g, 'coffee', (x) => x.r4[2] > 3.2);
      if (!u) return null;
      return { from: fullName(g), role: 'Regular, table four', face: ri(g, 0, 1e6), title: 'Can we get married here?', body: `“We met in your queue at ${where(u)}. Sixty people, one Saturday, we bring the band.”`, d: { u: u.id, x: r100(size(u) * 0.2 + 1800) }, opts: [{ label: 'Close for the day', hint: 'They pay, regulars find a locked door' }, { label: 'Give them a corner', hint: 'No money, a lot of love' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        book.income(c, 'extra', d.x as number);
        return `They paid ${money(d.x as number)} and left confetti in the grinder.`;
      }
      fx(g, u, 'service', 0.3, 10, 'Wedding stories');
      rep(c, 0.03);
      return 'Somebody cried into the croissants. The whole block tells the story.';
    }),
    def: 1,
  },
  {
    id: 'laptop', w: 0.9, rest: 40, mgr: 1,
    make: (g) => {
      const u = one(g, 'coffee', (x) => (AREAS[SITE[x.site].area].student ?? 0) > 0.3);
      if (!u) return null;
      return { from: u.mgr?.name ?? 'The afternoon shift', role: where(u), face: u.mgr?.face ?? 14, title: 'Eleven laptops, eleven small coffees', body: 'They have been here since nine. New guests look in, see no free seat and leave.', d: { u: u.id }, opts: [{ label: 'No laptops at lunch', hint: 'More seats, fewer friends' }, { label: 'Let them stay', hint: 'They bring everybody they know' }] };
    },
    pick: guard((g, { u }, i) => {
      if (!i) {
        fx(g, u, 'service', 0.25, 12, 'Free tables at lunch');
        fx(g, u, 'mood', -0.2, 12, 'Laptop ban');
        return 'Tables turn faster. Somebody wrote a poem about it on the mirror.';
      }
      fx(g, u, 'aw', 0.09, 12, 'Everybody works here');
      return 'By Friday there were fourteen laptops and a waiting list.';
    }),
    def: 1,
  },
  // ---------- hotels ----------
  {
    id: 'star', w: 1.1, rest: 26, mgr: 1,
    make: (g) => {
      const u = one(g, 'hotel', (x) => x.kind === 'hotel' && x.cfg.star >= 3);
      if (!u) return null;
      const x = r100(size(u) * 0.25);
      return { from: 'A very quiet agent', role: 'Will not say for whom', face: 61, title: 'Somebody famous needs a whole floor', body: 'Three nights, no photos, forty white towels and one ferret. Other guests on that floor would have to move.', d: { u: u.id, x }, opts: [{ label: `Yes, for ${money(x)}`, hint: 'Good money, annoyed guests' }, { label: 'Only like everybody else', hint: 'No money, no ferret' }, { label: 'Yes, and call a photographer', hint: 'Everybody will know. Everybody.' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i === 1) return 'They went to a rival. The ferret bit a doorman.';
      book.income(c, 'extra', d.x as number);
      if (!i) {
        fx(g, u, 'service', -0.2, 4, 'Moved guests');
        return `${money(d.x as number)} in an envelope, and a ferret-shaped hole in a pillow.`;
      }
      fx(g, u, 'aw', 0.25, 10, 'Photos in every paper');
      rep(c, -0.06);
      return 'The photos went around the world. The agent will never call again.';
    }),
    def: 1,
  },
  {
    id: 'bugs', w: 0.8, rest: 40, mgr: 0,
    make: (g) => {
      const u = one(g, 'hotel', (x) => x.cond < 0.95);
      if (u?.kind !== 'hotel') return null;
      const x = r100(u.cfg.rooms * 130);
      return { from: u.mgr?.name ?? 'Housekeeping', role: where(u), face: u.mgr?.face ?? 21, title: 'A guest found something small with six legs', body: 'So far it is one room and one guest. The guest is typing.', d: { u: u.id, x }, opts: [{ label: `Treat every room, ${money(x)}`, hint: 'Nobody will ever hear of it' }, { label: 'Move the guest, say sorry', hint: 'Even chance that it goes away' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        return 'Every mattress was turned. The guest changed the review to four stars.';
      }
      if (chance(g, 0.5)) return 'It was a beetle. An innocent beetle.';
      fx(g, u, 'product', -0.7, 9, 'Six-legged rumour');
      return 'It was not one room. The review has a photo.';
    }),
    def: 1,
  },
  {
    id: 'congress', w: 1, rest: 20, mgr: 0,
    make: (g) => {
      const u = one(g, 'hotel');
      if (u?.kind !== 'hotel') return null;
      return { from: 'Association of Dentists', role: 'Annual congress', face: 45, title: 'Two hundred dentists need beds', body: `They would fill ${where(u)} for a week at two thirds of your usual rate.`, d: { u: u.id }, opts: [{ label: 'Take the group', hint: 'Full house, fewer regular guests' }, { label: 'Offer the normal rate', hint: 'They may say no' }] };
    },
    pick: guard((g, { c, u }, i) => {
      if (u.kind !== 'hotel') return gone;
      const free = 1 - clamp(u.last?.util ?? 0.7, 0, 1);
      if (!i) {
        const x = r100(u.cfg.rooms * 7 * free * u.cfg.rate * 0.62);
        book.income(c, 'extra', x);
        return `The empty rooms earned ${money(x)}. The minibar is out of sugar-free gum.`;
      }
      if (chance(g, 0.4)) {
        const x = r100(u.cfg.rooms * 7 * free * u.cfg.rate * 0.95);
        book.income(c, 'extra', x);
        return `They grumbled and paid ${money(x)}.`;
      }
      return 'They will meet in Newark. Poor dentists.';
    }),
    def: 1,
  },
  {
    id: 'critic', w: 1, rest: 30, mgr: 0,
    make: (g) => {
      const u = one(g, undefined, (x) => x.kind === 'hotel' || x.kind === 'coffee', 10);
      if (!u) return null;
      return { from: u.mgr?.name ?? 'Your team', role: where(u), face: u.mgr?.face ?? 5, title: 'We think the critic of the Ledger is here', body: 'Grey coat, small notebook, orders everything twice. What do we do?', d: { u: u.id }, opts: [{ label: 'Treat them like everybody', hint: 'Your real quality decides' }, { label: `Spoil them for ${money(r100(size(u) * 0.08))}`, hint: 'Better odds, unless they notice' }] };
    },
    pick: guard((g, { c, u }, i) => {
      const q = (u.r4[1] + u.r4[2] + u.r4[3]) / 3;
      let p = clamp((q - 2.4) / 2, 0.05, 0.95);
      if (i) {
        pay(c, r100(size(u) * 0.08));
        if (chance(g, 0.2)) {
          fx(g, u, 'aw', 0.06, 6, 'Awkward review');
          fx(g, u, 'service', -0.25, 6, 'Awkward review');
          return '“I have never been hugged by so many waiters.” Two stars.';
        }
        p += 0.2;
      }
      if (rnd(g) < p) {
        fx(g, u, 'aw', 0.2, 12, 'Glowing review');
        news(g, 'city', `“I went back twice”: ${c.name}`, `Our critic spent a week at ${where(u)} and has run out of complaints.`, { co: c.id });
        return 'Half a page and the headline “I went back twice”.';
      }
      fx(g, u, 'aw', -0.08, 8, 'Cold review');
      return '“Perfectly fine” is what the critic wrote. It hurts more than a bad review.';
    }),
    def: 0,
  },
  // ---------- taxis ----------
  {
    id: 'strike', w: 1.1, rest: 30, mgr: 1,
    make: (g) => {
      const u = one(g, 'taxi', (x) => x.kind === 'taxi' && (x.cfg.split < 0.42 || x.staff.morale < 0.55));
      if (u?.kind !== 'taxi') return null;
      return { from: 'Your drivers', role: where(u), face: 72, title: 'We would like to talk about the split', body: `“${Math.round(u.cfg.split * 100)} % of the fare does not pay the rent. Give us four points more, or the cars stay in the yard on Friday.”`, d: { u: u.id }, opts: [{ label: 'Agree to four points', hint: 'Dearer every week, happy drivers' }, { label: `One-off bonus of ${money(carsOf(u) * 420)}`, hint: 'Peace for now' }, { label: 'Let them strike', hint: 'A lost week, maybe two' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i) => {
      if (u.kind !== 'taxi') return gone;
      if (!i) {
        u.cfg.split = Math.min(0.6, u.cfg.split + 0.04);
        u.staff.morale = Math.min(1, u.staff.morale + 0.2);
        return 'Handshakes all round. Somebody washed all the cars.';
      }
      if (i === 1) {
        pay(c, carsOf(u) * 420);
        u.staff.morale = Math.min(1, u.staff.morale + 0.12);
        return 'The bonus was spent by Sunday. The question will come back.';
      }
      const x = r100(size(u) * rr(g, 0.8, 1.7));
      pay(c, x);
      u.staff.morale = Math.max(0, u.staff.morale - 0.15);
      return `The yard was full and the streets were empty. It cost you about ${money(x)}.`;
    }),
    def: 2,
  },
  {
    id: 'bag', w: 0.9, rest: 50, mgr: 0,
    make: (g) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      return { from: 'Night driver', role: where(u), face: 81, title: 'There is $38,000 on my back seat', body: '“In a gym bag. No name. I drove straight to the garage. What do we do, boss?”', d: { u: u.id }, opts: [{ label: 'Find the owner', hint: 'The right thing' }, { label: 'Call the newspaper first', hint: 'Then find the owner' }] };
    },
    pick: guard((g, { c, u }, i) => {
      rep(c, 0.05);
      if (!i) {
        fx(g, u, 'service', 0.35, 14, 'Honest drivers');
        return 'It was a retired teacher’s savings. She bakes for the garage every week now.';
      }
      fx(g, u, 'aw', 0.18, 8, 'Honest-driver headline');
      news(g, 'city', 'Honest cabbie returns $38,000', `The driver works for ${c.name}, whose phone has not stopped ringing.`, { co: c.id });
      return 'Front page, bottom left. The owner cried, the camera zoomed.';
    }),
    def: 0,
  },
  {
    id: 'permits', w: 0.9, rest: 26, ceo: 0,
    make: (g) => {
      const u = one(g, 'taxi', (x) => x.kind === 'taxi' && carsOf(x) + 3 <= SITE[x.site].size);
      if (!u) return null;
      const x = Math.round((g.eco.permit * 3 * 0.78) / 500) * 500;
      return { from: 'City auction house', role: 'Retired cabbie’s estate', face: 41, title: 'Three taxi licences, quick sale', body: `The market price is ${money(g.eco.permit)} each. The family wants it over with.`, d: { u: u.id, x }, opts: [{ label: `Take all three for ${money(x)}`, hint: 'Three used cars come with them' }, { label: 'Not now' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || u.kind !== 'taxi') return 'Somebody else took them within the hour.';
      if (c.books.cash < (d.x as number)) return 'The account could not cover it. Somebody else took them.';
      book.buy(c, 'permits', d.x as number);
      u.cfg.fleet.used = (u.cfg.fleet.used ?? 0) + 3;
      u.spent += d.x as number;
      return 'Three licences, three cars and a box of lucky dice.';
    }),
    def: 1,
  },
  {
    id: 'dashcam', w: 0.8, rest: 40, mgr: 0,
    make: (g) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      const bad = u.staff.skill < 0.45;
      return { from: 'Accounts', role: 'Watching the internet', face: 17, title: bad ? 'A dash camera caught one of ours' : 'A dash camera caught one of ours being lovely', body: bad ? 'Eleven seconds, one red light, a lot of language. Half a million views by noon.' : 'The driver got out in the rain to carry an old man’s shopping up four floors. Half a million views by noon.', d: { u: u.id, bad: bad ? 1 : 0, x: r100(size(u) * 0.12) }, opts: bad ? [{ label: `Training for everybody, ${money(r100(size(u) * 0.12))}`, hint: 'Better drivers' }, { label: 'Apologise and move on', hint: 'It will fade' }] : [{ label: `Put it on every bus stop, ${money(r100(size(u) * 0.12))}`, hint: 'More people know you' }, { label: 'Give the driver a week off', hint: 'The team loves it' }], tone: bad ? 'bad' : 'good' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (d.bad) {
        if (!i) {
          pay(c, d.x as number);
          u.staff.skill = Math.min(1, u.staff.skill + 0.12);
          return 'Two days of training and one very quiet driver.';
        }
        fx(g, u, 'service', -0.4, 7, 'Red-light video');
        return 'It fades, but slowly. Teenagers wave at your cars and shout the line.';
      }
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.2, 10, 'The umbrella driver');
        return 'The poster is just an umbrella and your phone number.';
      }
      u.staff.morale = Math.min(1, u.staff.morale + 0.25);
      return 'The driver spent the week off carrying shopping, obviously.';
    }),
    def: 1,
  },
  // ---------- airline ----------
  {
    id: 'storm', w: 1.3, rest: 14, mgr: 0,
    make: (g) => {
      const u = one(g, 'airline', (x) => (x.last?.vol ?? 0) > 100);
      if (!u || (g.weather !== 'snow' && g.weather !== 'rain')) return null;
      const n = Math.max(60, Math.round((u.last?.vol ?? 400) * 0.06));
      return { from: 'Operations desk', role: 'JFK, Terminal 4', face: 66, title: `${n} people are sleeping on the terminal floor`, body: 'The storm closed both runways. By law we owe them nothing. By look on their faces we owe them everything.', d: { u: u.id, x: r100(n * 145) }, opts: [{ label: `Hotels and dinner, ${money(r100(n * 145))}`, hint: 'They will remember' }, { label: 'Vouchers for a sandwich', hint: 'They will remember that too' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'service', 0.35, 10, 'Kind in the storm');
        rep(c, 0.03);
        return 'A pilot played the piano in the hotel lobby. Somebody filmed it.';
      }
      fx(g, u, 'service', -0.4, 8, 'Night on the floor');
      return 'The sandwich was cheese. The photo of it is everywhere.';
    }),
    def: 1,
  },
  {
    id: 'subsidy', w: 1, rest: 30, ceo: 0,
    make: (g) => {
      const u = one(g, 'airline');
      if (u?.kind !== 'airline') return null;
      const r = Object.keys(u.cfg.routes);
      if (!r.length) return null;
      const city = pick(g, r);
      const x = r100(9e3 + CITY[city].dem * 6);
      return { from: `Mayor of ${CITY[city].name}`, role: CITY[city].country, face: 88, title: 'Our city would like more of you', body: `“Tourists spend three hundred dollars a day here. We will pay you ${money(x)} if you promise to keep flying for a year.”`, d: { u: u.id, x, city }, opts: [{ label: 'Promise it', hint: 'Money now, the route must stay' }, { label: 'Stay free', hint: 'No strings' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || u.kind !== 'airline') return 'The mayor sends a fruit basket anyway.';
      book.income(c, 'extra', d.x as number);
      const r = u.cfg.routes[d.city as string];
      if (r) r.aw = Math.min(1, r.aw + 0.15);
      return `A brass band at the gate and ${money(d.x as number)} on the account.`;
    }),
    def: 1,
  },
  {
    id: 'hedge', w: 0.9, rest: 40, ceo: 1,
    make: (g) => {
      const c = mine(g).find((x) => (x.sector === 'airline' || x.sector === 'taxi') && x.units.some((u) => u.build <= 0));
      if (!c) return null;
      const w = avg(c.wkRev, 4) * 0.2;
      return { from: 'Hudson Commercial Bank', role: 'Commodities desk', face: 25, title: 'Tankers are queueing', body: `Fuel stands at ${Math.round(g.eco.fuel * 100)} % of normal and our people expect more. You could buy ahead.`, d: { c: c.id, x: r100(w * 1.2) }, opts: [{ label: `Buy ahead for ${money(r100(w * 1.2))}`, hint: 'Energy 9 % cheaper for 20 weeks' }, { label: 'Buy as we go' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      g.eco.fuel = clamp(g.eco.fuel + rr(g, -0.1, 0.35), 0.6, 1.7);
      if (i || !c) return g.eco.fuel > 1.1 ? 'Fuel went up. You pay what everybody pays.' : 'Fuel hardly moved. Good that you kept the money.';
      pay(c, d.x as number);
      for (const u of c.units) fx(g, u, 'goods', 0.09, 20, 'Fuel bought ahead');
      return 'Your tanks are full. Now you hope that everybody else’s are not.';
    },
    def: 1,
  },
  {
    id: 'pilots', w: 0.9, rest: 40, mgr: 0,
    make: (g) => {
      const u = one(g, 'airline', (x) => x.staff.morale < 0.75);
      if (!u) return null;
      return { from: 'Pilots’ association', role: 'Very straight handwriting', face: 90, title: 'Rest hours', body: '“Two nights at home a week. It is not about the money, although it is also about the money.”', d: { u: u.id, x: r100(size(u) * 0.06) }, opts: [{ label: `New roster and ${money(r100(size(u) * 0.06))}`, hint: 'Better morale and punctuality' }, { label: 'Not this year', hint: 'Expect delays' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.staff.morale = Math.min(1, u.staff.morale + 0.25);
        fx(g, u, 'service', 0.2, 16, 'Rested crews');
        return 'The next landing got applause. From the crew.';
      }
      fx(g, u, 'service', -0.35, 9, 'Work to rule');
      return 'Every checklist is now read twice, slowly.';
    }),
    def: 1,
  },
  // ---------- any location ----------
  {
    id: 'film', w: 1, rest: 26, mgr: 0,
    make: (g) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      const x = r100(size(u) * 0.35 + 1500);
      return { from: 'Location scout', role: 'A film with a dog in it', face: 33, title: 'We want to film at your place', body: `Two days at ${where(u)}. We pay ${money(x)}, move the furniture and probably move it back.`, d: { u: u.id, x }, opts: [{ label: 'Roll the cameras', hint: 'Money, some wear' }, { label: 'Only with our logo in the shot', hint: 'Half the money, more fame' }, { label: 'No thanks' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i === 2) return 'They filmed at a rival. The dog was very good.';
      const x = r100((d.x as number) * (i ? 0.5 : 1));
      book.income(c, 'extra', x);
      u.cond = Math.max(0.3, u.cond - 0.05);
      if (i) fx(g, u, 'aw', 0.13, 10, 'Seen in a film');
      return i ? 'Your logo is on screen for nine seconds. The dog looks at it.' : `${money(x)} for two days. One chair now has a story.`;
    }),
    def: 2,
  },
  {
    id: 'landlord', w: 1.1, rest: 20, ceo: 0,
    make: (g) => {
      const u = one(g, undefined, (x) => (x.kind === 'coffee' || x.kind === 'taxi') && x.hist.length > 20);
      if (!u) return null;
      const x = r100(u.rent * 9);
      return { from: fullName(g), role: `Landlord, ${where(u)}`, face: ri(g, 0, 1e6), title: 'My roof needs money', body: `“Pay me ${money(x)} today and your rent falls by 12 % for good. My brother says I am too kind.”`, d: { u: u.id, x }, opts: [{ label: `Pay ${money(x)}`, hint: `Saves ${money(u.rent * 0.12)} every week` }, { label: 'Keep the lease as it is' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || c.books.cash < (d.x as number)) return 'The roof got a tarpaulin instead.';
      pay(c, d.x as number);
      u.rent *= 0.88;
      return 'New roof, new lease. You shook hands on it twice.';
    }),
    def: 1,
  },
  {
    id: 'offer', w: 1, rest: 26, ceo: 1,
    make: (g) => {
      const all = units(g, undefined, 16).filter((u) => u.kind !== 'airline');
      if (all.length < 2) return null;
      const u = pick(g, all);
      const c = g.cos[u.co];
      const buyers = live(g).filter((x) => x.ai && x.sector === u.kind && !yours(g, x.id));
      if (!buyers.length || c.units.length < 2) return null;
      const b = pick(g, buyers);
      const x = Math.round((exitValue(g, c, u).got * rr(g, 1.12, 1.55)) / 1000) * 1000;
      if (b.books.cash < x * 1.1) return null;
      return { from: g.people[b.ai?.boss ?? '']?.name ?? b.name, role: b.name, face: g.people[b.ai?.boss ?? '']?.face ?? 1, title: `An offer for ${SITE[u.site].name}`, body: `“I like that corner. I like it ${money(x)} much. It leaves on Friday, the offer and me.” It earned ${money(avg(u.hist.map((h) => h.p), 6))} a week lately.`, d: { u: u.id, b: b.id, x }, opts: [{ label: `Sell for ${money(x)}`, hint: `Closing it would bring ${money(exitValue(g, c, u).got)}` }, { label: 'It is not for sale' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      const b = g.cos[d.b as string];
      if (i || !b || b.dead) return 'You kept the corner. The rival opened across the street, out of spite.';
      const x = d.x as number;
      const v = exitValue(g, c, u);
      closeUnit(g, c, u);
      // the buyer pays more than the pieces are worth
      book.income(c, 'extra', Math.max(0, x - v.got));
      b.books.cash -= x;
      b.books.fixed += x * 0.5;
      b.books.goodwill += x * 0.5;
      u.co = b.id;
      u.mgr = null;
      u.auto = false;
      u.book = x * 0.5;
      u.aw *= 0.85;
      b.units.push(u);
      g.stats.closed++;
      return `${b.name} paid ${money(x)}. The team waved until the corner.`;
    }),
    def: 1,
  },
  {
    id: 'neighbour', w: 0.8, rest: 30, mgr: 0,
    make: (g) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      return { from: 'Block association', role: AREAS[SITE[u.site].area].name, face: 19, title: 'It is about the noise', body: `The people above ${where(u)} have made a chart of when your deliveries arrive. It is a very good chart.`, d: { u: u.id, x: r100(size(u) * 0.07) }, opts: [{ label: `Quiet doors and flowers, ${money(r100(size(u) * 0.07))}`, hint: 'Friends upstairs' }, { label: 'Deliver an hour later', hint: 'Free, mornings get harder' }, { label: 'Send them earplugs', hint: 'Funny once' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.07, 16, 'Friends upstairs');
        return 'They changed the chart to green.';
      }
      if (i === 1) {
        fx(g, u, 'service', -0.12, 8, 'Late deliveries');
        return 'The mornings are a little wild, but quiet.';
      }
      fx(g, u, 'aw', -0.06, 10, 'Angry neighbours');
      return 'They were not amused. They made a new chart, with your photo.';
    }),
    def: 1,
  },
  {
    id: 'talent', w: 1, rest: 18,
    make: (g) => {
      const u = one(g, undefined, (x) => !x.mgr);
      const r = live(g).filter((c) => c.ai && c.sector === u?.kind);
      if (!u || !r.length) return null;
      const p = makePerson(g, 'manager', rr(g, 5, 7));
      const x = r100(p.pay * 4);
      const top = [...FIELDS].sort((a, b) => p.sk[b] - p.sk[a])[0];
      return { from: p.name, role: `Works for ${pick(g, r).name}`, face: p.face, title: 'I would rather work for you', body: `“I have watched ${where(u)} grow. My notice period costs ${money(x)}, and I am worth it.”`, d: { u: u.id, x, sk: FIELDS.map((f) => p.sk[f]).join(), trait: p.trait, face: p.face, name: p.name, pay: p.pay }, opts: [{ label: `Hire for ${money(x)}`, hint: `${money(p.pay)} a week. Skill ${overall(p.sk).toFixed(1)} of 10, strongest in ${FIELD_NAMES[top].toLowerCase()}. ${TRAITS[p.trait].name}: ${TRAITS[p.trait].note.toLowerCase()}.` }, { label: 'Not now' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return 'They nodded and went back to the competition, thinking.';
      if (u.mgr) return 'You had already hired somebody else for the place.';
      pay(c, d.x as number);
      const p = makePerson(g, 'manager', 6);
      const sk = String(d.sk).split(',').map(Number);
      if (sk.length === FIELDS.length) Object.assign(p, { trait: d.trait, sk: Object.fromEntries(FIELDS.map((f, k) => [f, sk[k]])) });
      Object.assign(p, { name: d.name, face: d.face, pay: d.pay, seen: true, since: g.week, mood: 0.85 });
      u.mgr = p;
      u.auto = true;
      g.stats.hires++;
      return `${p.name} started on Monday with a list of eleven things to change.`;
    }),
    def: 1,
  },
  {
    id: 'reward', w: 0.8, rest: 30, ceo: 0,
    make: (g) => {
      const c = main(g);
      if (!c || c.units.length < 3) return null;
      const n = c.units.reduce((t, u) => t + u.staff.n, 0);
      return { from: 'Everybody', role: c.name, face: 12, title: 'It has been a good year. Party?', body: `${n} people work for ${c.name} now. Some of them have never met.`, d: { c: c.id, x: r100(n * 75) }, opts: [{ label: `A proper party, ${money(r100(n * 75))}`, hint: 'Morale up everywhere' }, { label: 'Pizza in the back room', hint: 'A little morale' }, { label: 'A kind e-mail', hint: 'Hm' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) pay(c, d.x as number);
      if (i === 1) pay(c, (d.x as number) * 0.15);
      for (const u of c.units) u.staff.morale = clamp(u.staff.morale + [0.2, 0.06, -0.03][i], 0, 1);
      return ['Somebody from accounts can dance. Nobody knew.', 'The pizza was cold and the mood was warm.', 'The e-mail was opened by nine people.'][i];
    },
    def: 2,
  },
  {
    id: 'interview', w: 1, rest: 18,
    make: (g) => {
      const c = main(g);
      if (!c || g.week < 12) return null;
      return { from: 'The Empire Ledger', role: 'Business desk', face: 28, title: 'Five questions about you', body: 'How do you want the city to see you? You know they will only print one sentence.', d: { c: c.id }, opts: [{ label: '“It is all about the team”', hint: 'Morale up' }, { label: '“We are only getting started”', hint: 'Your name gets known' }, { label: '“Watch the numbers”', hint: 'Shareholders and banks listen' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) for (const u of c.units) u.staff.morale = clamp(u.staff.morale + 0.12, 0, 1);
      if (i === 1) c.brand = clamp(c.brand + 0.035, 0, 1);
      if (i === 2) {
        c.trust = clamp(c.trust + 0.06, 0, 1);
        c.mood = clamp(c.mood + 0.05, -0.7, 0.7);
      }
      news(g, 'people', `${g.you.name}: ${['“It is all about the team”', '“We are only getting started”', '“Watch the numbers”'][i]}`, `A short talk with the owner of ${c.name}.`, { co: c.id });
      return ['The cutting hangs in every staff room.', 'Strangers quote it back to you on the subway.', 'Your banker framed it.'][i];
    },
    def: 0,
  },
  {
    id: 'school', w: 0.8, rest: 40,
    make: (g) => {
      const c = main(g);
      if (!c) return null;
      const x = r100(clamp(avg(c.wkRev, 6) * 0.05, 500, 60e3));
      return { from: 'Public School 117', role: 'Class 4b', face: 3, title: 'Dear boss, our roof leaks on the hamster', body: 'There are thirty drawings attached. The hamster is called Dividend.', d: { c: c.id, x }, opts: [{ label: `Send ${money(x)}`, hint: 'A good name in the city' }, { label: 'Send free breakfast for a week', hint: 'Cheaper, still kind' }, { label: 'Wish them luck' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (i === 2) return 'The hamster has moved to the staff room.';
      pay(c, (d.x as number) * (i ? 0.25 : 1));
      rep(c, i ? 0.03 : 0.08);
      c.brand = clamp(c.brand + (i ? 0.008 : 0.02), 0, 1);
      g.you.gave += (d.x as number) * (i ? 0.25 : 1);
      return i ? 'Thirty children and one hamster say thank you.' : 'The roof has your logo on the inside, painted by class 4b.';
    },
    def: 2,
  },
  {
    id: 'war', w: 1, rest: 26, mgr: 1,
    make: (g) => {
      const u = one(g, undefined, (x) => (x.kind === 'coffee' || x.kind === 'taxi') && x.hist.length > 10);
      const r = u ? live(g).filter((c) => c.ai && c.sector === u.kind && c.units.some((v) => Math.hypot(SITE[v.site].x - SITE[u.site].x, SITE[v.site].z - SITE[u.site].z) < 130)) : [];
      if (!u || !r.length) return null;
      const b = pick(g, r);
      return { from: g.people[b.ai?.boss ?? '']?.name ?? b.name, role: b.name, face: g.people[b.ai?.boss ?? '']?.face ?? 9, title: 'A friendly word about prices', body: `“You are close to one of mine at ${where(u)}. For the next weeks I sell everything at half price there. Nothing personal. It is a little personal.”`, d: { u: u.id, b: b.id, x: r100(size(u) * 0.3) }, opts: [{ label: `Fight back with ${money(r100(size(u) * 0.3))} of vouchers`, hint: 'Hold your guests' }, { label: 'Be better, not cheaper', hint: 'Works when your ratings are high' }, { label: 'Wait it out', hint: 'Fewer guests for a while' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.1, 6, 'Voucher battle');
        return 'Two weeks of madness. The neighbourhood has never eaten so cheaply.';
      }
      if (i === 1 && (u.r4[1] + u.r4[2]) / 2 > 3.4) {
        fx(g, u, 'service', 0.2, 8, 'Proud team');
        return 'People tried the other place once and came back.';
      }
      fx(g, u, 'aw', -0.14, 6, 'Price war next door');
      return 'The queue next door is long. Yours will come back, slowly.';
    }),
    def: 2,
  },
  {
    id: 'bulk', w: 0.9, rest: 20, ceo: 0,
    make: (g) => {
      const c = main(g);
      if (!c || c.units.filter((u) => u.build <= 0).length < 2) return null;
      const x = r100(avg(c.wk.goods ? [c.wk.goods] : c.units.map((u) => u.last?.cost.goods ?? 0), 99) * c.units.length * 1.1);
      if (x < 1500) return null;
      return { from: 'Wholesaler', role: 'Hunts Point market', face: 57, title: 'My warehouse is too full', body: 'Pay up front for a pile of stock and I cut your prices until spring. Or summer. I have a lot of stock.', d: { c: c.id, x }, opts: [{ label: `Buy the pile, ${money(x)}`, hint: 'Goods 8 % cheaper for 18 weeks' }, { label: 'No room for it' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c || i) return 'He sold it to somebody with a bigger cellar.';
      pay(c, d.x as number);
      for (const u of c.units) fx(g, u, 'goods', 0.08, 18, 'Stock bought in bulk');
      return 'You own nine thousand paper cups and a good price.';
    },
    def: 1,
  },
  // ---------- you ----------
  {
    id: 'friend', w: 0.9, rest: 50,
    make: (g) => {
      if (g.you.cash < 25e3 || g.week < 14) return null;
      const n = fullName(g);
      const x = Math.round(clamp(g.you.cash * rr(g, 0.05, 0.12), 3e3, 400e3) / 1000) * 1000;
      return { from: n, role: 'You shared a flat once', face: ri(g, 0, 1e6), title: 'Do you remember the bakery idea?', body: `“I found a shop. I need ${money(x)} and somebody who believes in sourdough.”`, d: { n, x }, opts: [{ label: `Lend ${money(x)}`, hint: 'May come back double, or not at all' }, { label: 'Wish them well' }] };
    },
    pick: (g, d, i) => {
      if (i || g.you.cash < (d.x as number)) return 'They understood. You think.';
      g.you.cash -= d.x as number;
      g.flags.friend = g.week + ri(g, 20, 45);
      g.flags.friendX = d.x as number;
      return `You transferred ${money(d.x as number)} and got a loaf by courier.`;
    },
    def: 1,
  },
  {
    id: 'gala', w: 0.8, rest: 30,
    make: (g) => {
      if (g.you.cash < 60e3) return null;
      const x = Math.round(clamp(g.you.cash * 0.02, 2e3, 250e3) / 500) * 500;
      return { from: 'Museum gala', role: 'Black tie, small food', face: 38, title: 'A seat at the long table', body: `Everybody who owns something will be there. A ticket costs ${money(x)}.`, d: { x }, opts: [{ label: 'Buy a ticket and talk to everybody', hint: 'Owners like you better' }, { label: 'Send the ticket money without going', hint: 'A good name' }, { label: 'Stay at home' }] };
    },
    pick: (g, d, i) => {
      if (i === 2 || g.you.cash < (d.x as number)) return 'You had soup and went to bed at nine. Lovely.';
      g.you.cash -= d.x as number;
      g.you.gave += d.x as number;
      if (!i) {
        const p = Object.values(g.people);
        for (let k = 0; k < 4; k++) {
          const q = pick(g, p);
          q.view = clamp(q.view + 0.16, -1, 1);
        }
        return 'You met four owners and one of them laughed at your joke.';
      }
      const c = main(g);
      if (c) rep(c, 0.05);
      return 'Your name is on the wall, next to the coats.';
    },
    def: 2,
  },
  {
    id: 'lunch', w: 1, rest: 16,
    make: (g) => {
      if (g.week < 20) return null;
      const p = pick(g, Object.values(g.people));
      const own = live(g).filter((c) => (c.holders[p.id] ?? 0) > 0)[0];
      if (!own) return null;
      return { from: p.name, role: `Owns ${Math.round(stake(own, p.id) * 100)} % of ${own.name}`, face: p.face, title: 'Lunch?', body: `“I read about you in the Ledger. ${p.line.replace(/\.$/, '')}, they say about me. Let us compare notes.”`, d: { p: p.id }, opts: [{ label: 'Go and listen', hint: 'Costs an hour, warms the owner up' }, { label: 'Send your regrets' }] };
    },
    pick: (g, d, i) => {
      const p = g.people[d.p as string];
      if (!p || i) return 'Another time, perhaps.';
      g.you.time = Math.max(0, g.you.time - 1);
      p.view = clamp(p.view + 0.3, -1, 1);
      return `${p.name} talked for two hours and paid the bill. That one likes you now.`;
    },
    def: 1,
  },
  {
    id: 'hot', w: 0.7, rest: 60,
    make: (g) => {
      const l = live(g).filter((c) => c.listed !== null && c.ext);
      if (g.you.cash < 40e3 || !l.length) return null;
      const c = pick(g, l);
      return { from: 'Unknown number', role: 'No name', face: 99, title: `${c.name} will jump on Monday`, body: '“I work there. You did not hear it from me. Buy today and thank me later.”', d: { c: c.id, x: Math.round(clamp(g.you.cash * 0.2, 5e3, 2e6) / 1000) * 1000 }, opts: [{ label: 'Hang up', hint: 'Clean hands' }, { label: 'Tell the exchange', hint: 'They remember who helps' }, { label: 'Buy on the tip', hint: 'Quick money, or a letter from a judge' }] };
    },
    pick: (g, d, i) => {
      if (!i) return 'You hung up. The share did jump. You slept well anyway.';
      if (i === 1) {
        g.flags.xp = (g.flags.xp ?? 0) + 60;
        const c = main(g);
        if (c) c.trust = clamp(c.trust + 0.08, 0, 1);
        return 'The exchange sent a thank-you letter. Your banker heard about it.';
      }
      const x = Math.min(d.x as number, g.you.cash);
      if (chance(g, 0.55)) {
        g.you.cash += x * 0.35;
        g.you.income.other += x * 0.35;
        return `It jumped. You made ${money(x * 0.35)} and now you check who is standing behind you.`;
      }
      const f = Math.min(g.you.cash, x * 0.9);
      g.you.cash -= f;
      const c = main(g);
      if (c) {
        rep(c, -0.12);
        c.trust = clamp(c.trust - 0.12, 0, 1);
      }
      news(g, 'people', `Fine for ${g.you.name}`, 'A share tip, a phone record and a very patient investigator.', { big: true });
      return `The investigator was very polite. The fine was ${money(f)}.`;
    },
    def: 0,
  },
  {
    id: 'auction', w: 0.7, rest: 40,
    make: (g) => {
      const can: [string, string, number][] = [['painting', 'a large blue painting', 640e3], ['roadster', 'a 1962 roadster', 185e3], ['dino', 'a small dinosaur', 2.4e6], ['piano', 'a baby grand piano', 48e3]];
      const x = can.filter(([id, , p]) => !g.you.items.includes(id) && g.you.cash > p * 1.2);
      if (!x.length) return null;
      const [id, n, p] = pick(g, x);
      const price = Math.round((p * rr(g, 0.55, 0.8)) / 1000) * 1000;
      return { from: 'Auction house', role: 'Lot 214', face: 47, title: `Nobody has bid on ${n}`, body: `The room is asleep. The auctioneer looks at you. ${money(price)}, and it is yours; shops ask ${money(p)}.`, d: { id, x: price }, opts: [{ label: `Raise your hand, ${money(price)}` }, { label: 'Scratch your ear carefully' }] };
    },
    pick: (g, d, i) => {
      if (i || g.you.cash < (d.x as number) || g.you.items.includes(d.id as string)) return 'It went to a man on the phone.';
      g.you.cash -= d.x as number;
      g.you.items.push(d.id as string);
      g.flags[`item_${d.id}`] = g.week;
      return 'Sold! You will find it at home. It is bigger than you thought.';
    },
    def: 1,
  },
  {
    id: 'board', w: 1.2, rest: 26,
    make: (g) => {
      const c = mine(g).find((x) => x.listed !== null && x.salary > boardCap(x) * 1.15);
      if (!c) return null;
      return { from: 'Shareholders’ meeting', role: c.name, face: 55, title: 'About your salary', body: `The board thinks ${money(boardCap(c))} a week would be fair. You take ${money(c.salary)}.`, d: { c: c.id }, opts: [{ label: 'Come down to the board’s number', hint: 'Shareholders relax' }, { label: 'I am worth it', hint: 'The share price suffers' }], tone: 'bad' };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) {
        c.salary = boardCap(c);
        c.mood = clamp(c.mood + 0.04, -0.7, 0.7);
        return 'Applause. Somebody even brought cake.';
      }
      c.mood = clamp(c.mood - 0.12, -0.7, 0.7);
      return 'Two hundred folding chairs scraped at once.';
    },
    def: 1,
  },
  {
    id: 'hostile', w: 1.1, rest: 60,
    make: (g) => {
      const c = mine(g).find((x) => x.listed !== null && stake(x, YOU) < 0.62);
      const b = c ? live(g).filter((x) => !yours(g, x.id) && x.ext && x.listed !== null && cap(g, x) > cap(g, c) * 1.6) : [];
      if (!c || !b.length) return null;
      const h = pick(g, b);
      const p = perShare(g, c) * rr(g, 1.28, 1.6);
      const n = c.holders[YOU] ?? 0;
      return { from: h.name, role: 'Takeover offer', face: g.people[bossOf(g, h.id) ?? '']?.face ?? 44, title: `${h.name} wants ${c.name}`, body: `They offer ${money(p, true)} per share, ${Math.round((p / perShare(g, c) - 1) * 100)} % above the market. Your own shares would bring ${money(n * p)}.`, d: { c: c.id, b: h.id, p: Math.round(p * 100) / 100 }, opts: [{ label: `Sell your shares for ${money(n * p)}`, hint: 'The company leaves your hands' }, { label: 'Fight it', hint: 'Costs the company lawyers, holds if you own enough' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      const b = g.cos[d.b as string];
      if (!c || !b) return gone;
      if (i) {
        const x = Math.min(Math.max(0, c.books.cash) * 0.3, fair(g, c) * 0.006);
        pay(c, x);
        c.mood = clamp(c.mood + 0.05, -0.7, 0.7);
        return `Lawyers cost ${money(x)}, and the offer was withdrawn on a Sunday night. Buy more shares if you want to sleep better.`;
      }
      const n = c.holders[YOU] ?? 0;
      const short = n * (d.p as number) - Math.max(0, b.books.cash);
      if (short > 0) {
        b.loans.push({ id: uid(g, 'l'), name: 'Takeover loan', left: short, rate: g.eco.rate + 0.02, weeks: 520, pay: short / 520 });
        book.borrow(b, short);
      }
      transfer(g, c, YOU, b.id, n, d.p as number);
      checkControl(g, c);
      news(g, 'top', `${b.name} swallows ${c.name}`, `${g.you.name} sold every share and was seen buying ice cream.`, { co: c.id, big: true });
      return 'Signed, sealed, very well paid.';
    },
    def: 1,
  },
  {
    id: 'spare', w: 0.7, rest: 30, ceo: 0,
    make: (g) => {
      const c = main(g);
      if (!c?.hq.site) return null;
      return { from: 'Office manager', role: `Head office, ${c.name}`, face: 23, title: 'Two camps in the kitchen', body: 'Half of the office wants a coffee machine with a touch screen. The other half has started a petition for silence.', d: { c: c.id }, opts: [{ label: 'The good machine, $6,500', hint: 'Everybody works a bit better' }, { label: 'A kettle', hint: 'Peace through boredom' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c || i) return 'The kettle is loved by nobody and hated by nobody.';
      pay(c, 6500);
      for (const r in c.hq.exec) {
        const p = c.hq.exec[r as 'coo'];
        if (p) p.mood = clamp(p.mood + 0.12, 0, 1);
      }
      return 'The touch screen says “Hello, boss”. Nobody admits who taught it that.';
    },
    def: 1,
  },
  {
    id: 'plane', w: 0.7, rest: 60, ceo: 0,
    make: (g) => {
      const u = one(g, 'airline', (x) => x.kind === 'airline' && x.cfg.planes.length > 1);
      if (u?.kind !== 'airline') return null;
      const t = pick(g, u.cfg.planes).t;
      const x = r100(PLANE[t].lease * 3);
      return { from: 'Paint shop', role: 'Hangar 7', face: 63, title: 'We could paint a whale on it', body: `A ${PLANE[t].name} with a whale from nose to tail. Children will wave. Costs ${money(x)}.`, d: { u: u.id, x }, opts: [{ label: 'Paint the whale' }, { label: 'Keep it plain' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return 'The painter drew a very small whale under the wing anyway.';
      pay(c, d.x as number);
      fx(g, u, 'aw', 0.16, 26, 'The whale plane');
      c.brand = clamp(c.brand + 0.02, 0, 1);
      return 'Plane spotters travel across the country to see it.';
    }),
    def: 1,
  },
  // ---------- letters that the simulation sends itself (never drawn at random) ----------
  {
    id: 'leaving', w: 0, rest: 0, make: () => null,
    pick: (g, d, i) => {
      const c = coOf(g, d);
      const u = c?.units.find((x) => x.id === d.u);
      const p = u ? u.mgr : c ? (d.r === 'ceo' ? c.ceo : (c.hq.exec[d.r as 'coo'] ?? null)) : null;
      if (!c || !p || p.id !== d.p) return 'They have already gone.';
      if (!i) {
        p.pay = Math.round((p.pay * 1.12) / 10) * 10;
        p.mood = Math.max(p.mood, 0.62);
        p.warn = 0;
        return `${p.name} stays for ${money(p.pay)} a week.`;
      }
      if (i === 1) {
        pay(c, p.pay * 5);
        p.mood = Math.max(p.mood, 0.56);
        p.warn = 0;
        return `${p.name} took the bonus and hung the coat back up.`;
      }
      p.warn = 1;
      return `${p.name} says thank you and starts to clear the desk.`;
    },
    def: 2,
  },
  {
    id: 'empty', w: 0, rest: 0, make: () => null,
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) {
        const x = emergency(g, c);
        return `The bank lends ${money(x)} at ${((g.eco.rate + 0.12) * 100).toFixed(1)} %. Expensive, but the lights stay on.`;
      }
      if (i === 1) {
        const x = Math.min(g.you.cash, Math.round(Math.max(0, -c.books.cash) * 1.5 + 5000));
        if (x < 500) return 'Your own account is empty too.';
        return inject(g, YOU, c, x) ?? `You put in ${money(x)} of your own.`;
      }
      return 'You will find a way. The bank keeps counting the weeks.';
    },
    def: 2,
  },
];
export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
/** What a board of a listed company finds fair for its head, per week. */
export const boardCap = (c: Company) => Math.round((1200 + avg(c.wkRev, 13) * 0.006 + Math.max(0, avg(c.wkOp, 13)) * 0.02) / 100) * 100;

/** Maybe send one or two letters this week. */
export function eventWeek(g: Game) {
  const busy = g.inbox.filter((m) => m.opts && !m.done).length;
  if (busy >= 4 || g.week < 4) return;
  const n = units(g, undefined, 1).length;
  if (!n) return;
  if (!chance(g, 0.3 + Math.min(0.32, n * 0.03))) return;
  const can = EVENTS.filter((e) => e.w > 0 && (g.flags[`ev_${e.id}`] ?? -999) + e.rest <= g.week);
  for (let k = 0; k < 6 && can.length; k++) {
    const e = byWeight(rnd(g), can, (q) => q.w);
    can.splice(can.indexOf(e), 1);
    const m = e.make(g);
    if (!m) continue;
    g.flags[`ev_${e.id}`] = g.week;
    const by = m.opts ? decider(g, e, m.d ?? {}) : null;
    const sent = mail(g, { ...m, ev: e.id, due: m.opts ? g.week + 2 : undefined });
    if (by) settle(g, e, sent, by);
    return;
  }
}
/** Everyday letters stay with the manager of the place, company letters with a hired chief executive. */
function decider(g: Game, e: Ev, d: D): Person | null {
  const x = find(g, d);
  const c = x?.c ?? coOf(g, d);
  if (!c || c.ext) return null;
  if (e.mgr !== undefined && x?.u.mgr && chance(g, 0.3 + 0.07 * overall(x.u.mgr.sk))) return x.u.mgr;
  return (e.mgr ?? e.ceo) !== undefined && c.ceo && chance(g, 0.5 + 0.05 * overall(c.ceo.sk)) ? c.ceo : null;
}
function settle(g: Game, e: Ev, m: Msg, p: Person) {
  const n = m.opts?.length ?? 1;
  const wise = e.mgr ?? e.ceo ?? 0;
  const i = chance(g, 0.5 + 0.05 * overall(p.sk)) ? wise : (wise + 1) % n;
  m.by = p.name;
  m.done = `${m.opts?.[i]?.label}. ${e.pick?.(g, m.d ?? {}, i, m) ?? ''}`;
  m.read = true;
}
/** Answer a letter. */
export function answer(g: Game, id: string, i: number): string | null {
  const m = g.inbox.find((x) => x.id === id);
  if (!m || m.done || !m.ev) return null;
  const e = EVENT[m.ev];
  m.done = e?.pick ? e.pick(g, m.d ?? {}, i, m) : 'Done.';
  m.read = true;
  g.flags.answered = (g.flags.answered ?? 0) + 1;
  return m.done;
}
/** Letters that nobody answered decide themselves. */
export function overdue(g: Game) {
  for (const m of g.inbox) {
    if (m.opts && !m.done && m.ev && EVENT[m.ev] && (m.due ?? 1e9) < g.week) {
      answer(g, m.id, EVENT[m.ev].def ?? m.opts.length - 1);
      m.read = false;
    }
  }
  // the friend with the bakery
  if (g.flags.friend && g.week >= g.flags.friend) {
    const x = g.flags.friendX ?? 0;
    delete g.flags.friend;
    const k = rnd(g);
    if (k < 0.5) {
      g.you.cash += x * 2;
      g.you.income.other += x * 2;
      mail(g, { from: 'The sourdough friend', role: 'Now with three ovens', face: 8, title: 'Look who can pay you back', body: `The bakery runs. ${money(x * 2)} is on your account, and there is a bun named after you.`, tone: 'good' });
    } else if (k < 0.75) {
      g.you.cash += x;
      g.you.income.other += x;
      mail(g, { from: 'The sourdough friend', role: 'One oven', face: 8, title: 'As promised', body: `Here are your ${money(x)}. It is not a goldmine, but it smells wonderful.` });
    } else mail(g, { from: 'The sourdough friend', role: 'No ovens', face: 8, title: 'I am so sorry', body: 'It turns out that people buy bread before nine and I get up at ten. The money is gone. I kept you a loaf.', tone: 'bad' });
  }
}
