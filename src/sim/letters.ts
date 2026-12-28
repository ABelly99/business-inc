/** The letters. Every one is a small decision with a price on each side; what a choice does stands next to what it says. */
import { AREAS, SITE } from '../city/grid';
import { emergency } from './bank';
import { avg, book, closeUnit, exitValue, uid } from './core';
import { CITY, PLANE } from './data/offers';
import { TRAITS } from './data/people';
import { carsOf } from './eval';
import { cap, checkControl, fair, inject, perShare, transfer } from './market';
import { bossOf, live, mine, stake, YOU, yours } from './own';
import { FIELD_NAMES, FIELDS, fullName, makePerson, overall } from './people';
import { byWeight, chance, clamp, pick, ri, rnd, rr } from './rng';
import { mail, money, news } from './say';
import type { Company, Game, Msg, Unit } from './types';

type D = Record<string, string | number>;
export interface Letter {
  id: string;
  /** relative frequency */
  w: number;
  /** weeks before it can come back */
  rest: number;
  /** `n` tells how often it has been sent before */
  make: (g: Game, n?: number) => (Partial<Msg> & { title: string; body: string; d?: D }) | null;
  /** returns the sentence that tells what happened; `d.v` is the wording that was sent */
  pick?: (g: Game, d: D, i: number, m: Msg) => string;
  /** option when nobody answers in time */
  def?: number;
  /** an everyday matter: the option a good manager would take */
  mgr?: number;
  /** a matter for the head of the company: the option a good chief executive would take */
  ceo?: number;
}

// ---------- helpers ----------
/** The rules of a letter stay the same, its words do not: each time it comes, the next wording is used. */
const turn = <T>(n: string | number | undefined, all: T[]): T => all[Number(n ?? 0) % all.length];
export const units = (g: Game, kind?: Unit['kind'], min = 4): Unit[] => mine(g).flatMap((c) => c.units).filter((u) => u.build <= 0 && u.hist.length >= min && (!kind || u.kind === kind));
const one = (g: Game, kind?: Unit['kind'], ok: (u: Unit) => boolean = () => true, min = 4) => {
  const a = units(g, kind, min).filter(ok);
  return a.length ? pick(g, a) : null;
};
export const find = (g: Game, d: D): { c: Company; u: Unit } | null => {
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
const known = (c: Company, v: number) => {
  c.brand = clamp(c.brand + v, 0, 1);
};
const cheer = (u: Unit, v: number) => {
  u.staff.morale = clamp(u.staff.morale + v, 0, 1);
};
const learn = (u: Unit, v: number) => {
  u.staff.skill = clamp(u.staff.skill + v, 0, 1);
};
const main = (g: Game): Company | null => mine(g).filter((c) => c.units.length).sort((a, b) => avg(b.wkRev, 4) - avg(a.wkRev, 4))[0] ?? null;
/** One of your companies that fits, the big ones more often. */
const firm = (g: Game, ok: (c: Company) => boolean = () => true): Company | null => {
  const all = mine(g).filter((c) => !c.ext && c.units.some((u) => u.build <= 0) && ok(c));
  return all.length ? byWeight(rnd(g), all, (c) => Math.sqrt(1 + avg(c.wkRev, 4))) : null;
};
const gone = 'By the time you answered, it was over.';
const guard = (f: (g: Game, x: { c: Company; u: Unit }, i: number, d: D) => string) => (g: Game, d: D, i: number) => {
  const x = find(g, d);
  return x ? f(g, x, i, d) : gone;
};
export const coOf = (g: Game, d: D) => (g.cos[d.c as string] && !g.cos[d.c as string].dead ? g.cos[d.c as string] : null);
/** Somebody of the place writes: its manager, or whoever is there. */
const team = (u: Unit, else_: string, face: number) => ({ from: u.mgr?.name ?? else_, role: where(u), face: u.mgr?.face ?? face });
/** What a board of a listed company finds fair for its head, per week. */
export const boardCap = (c: Company) => Math.round((1200 + avg(c.wkRev, 13) * 0.006 + Math.max(0, avg(c.wkOp, 13)) * 0.02) / 100) * 100;

export const LETTERS: Letter[] = [
  // ---------- cafés ----------
  {
    id: 'influencer', w: 1.2, rest: 20, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'coffee');
      if (!u) return null;
      const [role, title, body] = turn(n, [
        ['Films food for 400,000 followers', 'Free coffee for a video?', `“I would love to film at ${where(u)}. I drink for free, you get famous. Deal?”`],
        ['Day 211 of 365', 'I rate one café a day', `“Tomorrow it is ${where(u)}. I try everything, I film everything, and I have never paid for anything.”`],
        ['Speaks for a corgi', 'My dog has a million fans', `“Biscuit would like to be filmed at ${where(u)}. Biscuit eats for free, and so do I. Everybody looks at Biscuit first, and then at your sign.”`],
      ]);
      return { from: fullName(g), role, face: ri(g, 0, 1e6), title, body, d: { u: u.id }, opts: [{ label: 'Full menu on the house', hint: '$400, but it had better be good' }, { label: 'Pay like everybody', hint: 'Nothing happens, probably' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return turn(d.v, ['You kept the line fair. The regulars nodded.', 'Day 212 was at a rival. You slept well.', 'The corgi looked at you for a very long time.']);
      pay(c, 400);
      if (u.r4[1] + u.r4[2] > 6.2 || chance(g, 0.4)) {
        fx(g, u, 'aw', 0.22, 8, 'Famous video');
        return turn(d.v, ['The video got two million views. There is a queue around the corner.', 'Nine out of ten, and one point off because “I had to leave at some point”. People queue for the table in the picture.', 'Biscuit slept on the counter for an hour. Four million people watched.']);
      }
      fx(g, u, 'aw', 0.08, 4, 'Famous video');
      fx(g, u, 'service', -0.2, 4, 'Mean comments');
      return turn(d.v, ['The video is called “I waited 14 minutes for this”. People do know the place now.', 'Four out of ten. The explanation takes forty minutes, and people watch all of it.', 'Biscuit sneezed into the milk, live. It was very funny for everybody else.']);
    }),
    def: 1,
  },
  {
    id: 'machine', w: 1.3, rest: 18, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'coffee', (x) => x.cond < 0.92);
      if (!u) return null;
      const x = r100(1200 + size(u) * 0.12);
      const [title, body] = turn(n, [
        ['The espresso machine is steaming from the wrong side', 'It still makes coffee, but it also makes noises. The technician can come today.'],
        ['The grinder has started to scream', 'Guests think that it belongs to the music. It does not. Somebody could look at it today.'],
        ['The fridge has given up on cold', 'It hums, it glows, it does not cool. The milk has noticed. The repair would take an hour.'],
        ['There is a small lake behind the counter', 'It comes from the water filter, we think. We have put a rubber duck on it to keep the spirits up.'],
      ]);
      return { ...team(u, 'The morning shift', 11), title, body, d: { u: u.id, x }, opts: [{ label: `Repair it today for ${money(x)}`, hint: 'Good as new' }, { label: 'Tape and hope', hint: 'Free, worse coffee for five weeks' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.cond = Math.min(1, u.cond + 0.12);
        return turn(d.v, ['Fixed before the lunch rush.', 'A new burr, and silence. One guest asked for the old song.', 'Cold again. The milk has forgiven everybody.', 'Dry by noon. The duck has stayed.']);
      }
      fx(g, u, 'product', -0.5, 5, turn(d.v, ['Tired machine', 'Screaming grinder', 'Warm fridge', 'Lake behind the counter']));
      return turn(d.v, ['The tape holds. The crema does not.', 'They turned the music up. The coffee tastes a little of gravel.', 'The milk now lives in a box of ice, and somebody has to remember the ice.', 'The bucket is full twice a day, and the coffee tastes a little of bucket.']);
    }),
    def: 1,
  },
  {
    id: 'inspect', w: 1, rest: 22, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind === 'coffee' || x.kind === 'hotel');
      if (!u) return null;
      const x = r100(size(u) * 0.09);
      const [title, body] = turn(n, [
        ['An inspector comes on Thursday', `The visit at ${where(u)} is announced, which is kind. A deep clean would cost ${money(x)}.`],
        ['We are checking the whole street', `Every kitchen, house by house. ${where(u)} is fourth on the list. A deep clean would cost ${money(x)}.`],
        ['Somebody has complained about a smell', `We have to come by at ${where(u)}, whether it is true or not. Between us: it is usually the drains. Cleaning everything would cost ${money(x)}.`],
      ]);
      return { from: 'City health department', role: 'Inspection', face: 31, title, body, d: { u: u.id, x }, opts: [{ label: `Deep clean, ${money(x)}`, hint: 'A safe grade' }, { label: 'We are clean enough', hint: `Works more often in tidy places (${Math.round(u.cond * 100)} % condition)` }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.cond = Math.min(1, u.cond + 0.15);
        fx(g, u, 'aw', 0.05, 10, 'Grade A in the window');
        return turn(d.v, ['Grade A. The sign hangs in the window, slightly crooked with pride.', 'Grade A. The inspector ran a finger along the top of the fridge and looked almost disappointed.', 'It was the drains. Grade A, and the air is better than ever.']);
      }
      if (rnd(g) < u.cond) return turn(d.v, ['The inspector found nothing and stayed for a snack.', 'The inspector looked at the ceiling for a long time and then said “fine”.', 'It was the neighbour. You are in the clear.']);
      const f = r100((d.x as number) * 2.6);
      pay(c, f);
      fx(g, u, 'service', -0.35, 6, 'Grade C in the window');
      return turn(d.v, [`Grade C and a fine of ${money(f)}. The sign must hang where everybody sees it.`, `Grade C and a fine of ${money(f)}. It was the shelf that everybody had stopped seeing.`, `It was the drains. Grade C and a fine of ${money(f)}.`]);
    }),
    def: 1,
  },
  {
    id: 'beans', w: 0.9, rest: 36, ceo: 0,
    make: (g, n) => {
      const c = mine(g).find((x) => x.sector === 'coffee' && x.units.filter((u) => u.build <= 0).length > 0);
      if (!c || g.eco.beans > 1.25) return null;
      const x = r100(avg(c.wkRev, 4) * 0.35);
      const [title, body] = turn(n, [
        ['Frost in the mountains', 'Half the harvest is gone and prices will jump. I can lock today’s price for you if you pay a deposit now.'],
        ['Forty ships and nobody to unload them', 'The port is on strike. What lies in my warehouse today I can promise to you at today’s price, for a deposit.'],
        ['Everybody wants the same bags', 'One advert for one coffee machine, and now half the country buys my best beans. I would rather sell them to you. Today’s price, for a deposit.'],
      ]);
      return { from: 'Bean importer', role: 'Red Hook warehouse', face: 52, title, body, d: { c: c.id, x }, opts: [{ label: `Lock the price for ${money(x)}`, hint: 'Beans stay cheap for you for 16 weeks' }, { label: 'Take the risk', hint: 'Prices will rise for everybody' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      g.eco.beans = clamp(g.eco.beans + rr(g, 0.18, 0.4), 0.7, 1.55);
      if (!i && c) {
        pay(c, d.x as number);
        for (const u of c.units) if (u.kind === 'coffee') fx(g, u, 'goods', 0.09, 16, 'Locked bean price');
        return turn(d.v, ['Prices jumped the next morning. Yours did not.', 'Within a week the good beans were gone. You had yours.', 'The price climbed, your deal held. To everybody else you are “my favourite customer”.']);
      }
      return turn(d.v, ['Prices jumped the next morning. At least they jumped for your rivals too.', 'Within a week everybody paid more, and so did you. The ships are still waving.', 'The price climbed. There had been a warning, and you are reminded of it.']);
    },
    def: 1,
  },
  {
    id: 'wedding', w: 0.8, rest: 28, mgr: 1,
    make: (g, n) => {
      const u = one(g, 'coffee', (x) => x.r4[2] > 3.2);
      if (!u) return null;
      const [role, title, body] = turn(n, [
        ['Regular, table four', 'Can we get married here?', `“We met in your queue at ${where(u)}. Sixty people, one Saturday, we bring the band.”`],
        ['Regular, by the window', 'My grandmother turns one hundred', `“She drinks her coffee at ${where(u)} and does not want a restaurant. Fifty guests, four generations, one accordion.”`],
        ['Class of a long time ago', 'A goodbye party for our teacher', `“Thirty years at the school around the corner, and always the second table at ${where(u)}. We are sixty former pupils, and we owe somebody a party.”`],
      ]);
      return { from: fullName(g), role, face: ri(g, 0, 1e6), title, body, d: { u: u.id, x: r100(size(u) * 0.2 + 1800) }, opts: [{ label: 'Close for the day', hint: 'They pay, regulars find a locked door' }, { label: 'Give them a corner', hint: 'No money, a lot of love' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        const x = d.x as number;
        book.income(c, 'extra', x);
        fx(g, u, 'aw', -0.05, 3, 'Locked door on a Saturday');
        return turn(d.v, [`They paid ${money(x)} and left confetti in the grinder.`, `They paid ${money(x)}. The accordion is still in the cellar.`, `They paid ${money(x)} and sang the times tables.`]);
      }
      fx(g, u, 'service', 0.3, 10, turn(d.v, ['Wedding stories', 'One hundred candles', 'Goodbye party']));
      rep(c, 0.03);
      return turn(d.v, ['Somebody cried into the croissants. The whole block tells the story.', 'She danced with the whole shift. The photo hangs in half the kitchens of the block.', 'The teacher corrected the spelling on your menu board. Everybody clapped.']);
    }),
    def: 1,
  },
  {
    id: 'laptop', w: 0.9, rest: 32, mgr: 1,
    make: (g, n) => {
      const u = one(g, 'coffee', (x) => (AREAS[SITE[x.site].area].student ?? 0) > 0.3);
      if (!u) return null;
      const [title, body, no] = turn(n, [
        ['Eleven laptops, eleven small coffees', 'They have been here since nine. New guests look in, see no free seat and leave.', 'No laptops at lunch'],
        ['Nine students and one very large diagram', 'It needs three tables and one cup each. The lunch guests are standing.', 'No homework at lunch'],
        ['Somebody runs a company from table six', 'Two screens, a printer and, since today, a plant. Other people would like to sit down as well.', 'No offices at lunch'],
      ]);
      return { ...team(u, 'The afternoon shift', 14), title, body, d: { u: u.id }, opts: [{ label: no, hint: 'More seats, fewer friends' }, { label: 'Let them stay', hint: 'They bring everybody they know' }] };
    },
    pick: guard((g, { u }, i, d) => {
      if (!i) {
        fx(g, u, 'service', 0.25, 12, 'Free tables at lunch');
        fx(g, u, 'mood', -0.2, 12, 'Strict at lunch');
        return turn(d.v, ['Tables turn faster. Somebody wrote a poem about it on the mirror.', 'Lunch runs again. The diagram moved to the library, where it is cold.', 'The plant left last. Table six earns money again.']);
      }
      fx(g, u, 'aw', 0.09, 12, 'Everybody works here');
      return turn(d.v, ['By Friday there were fourteen laptops and a waiting list.', 'They all passed. Every one of them came back with three friends.', 'The company has grown to table seven. Its customers drink here too.']);
    }),
    def: 1,
  },
  // ---------- hotels ----------
  {
    id: 'star', w: 1.1, rest: 24, mgr: 1,
    make: (g, n) => {
      const u = one(g, 'hotel', (x) => x.kind === 'hotel' && x.cfg.star >= 3);
      if (!u) return null;
      const x = r100(size(u) * 0.25);
      const [from, role, title, body] = turn(n, [
        ['A very quiet agent', 'Will not say for whom', 'Somebody famous needs a whole floor', 'Three nights, no photos, forty white towels and one ferret. Other guests on that floor would have to move.'],
        ['A manager with two phones', 'Tour of thirty cities', 'A band would like to live with you', 'One week, black curtains, and the piano out of the bar and into the suite. Other guests on that floor would have to move.'],
        ['An embassy', 'Protocol', 'A head of state would like to sleep quietly', 'Two nights and eleven serious people with earpieces. Other guests on that floor would have to move.'],
      ]);
      return { from, role, face: 61, title, body, d: { u: u.id, x }, opts: [{ label: `Yes, for ${money(x)}`, hint: 'Good money, annoyed guests' }, { label: 'Only like everybody else', hint: 'No money, no trouble' }, { label: 'Yes, and call a photographer', hint: 'Everybody will know. Everybody.' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i === 1) return turn(d.v, ['They went to a rival. The ferret bit a doorman.', 'They went to a rival. The rival needs a new piano.', 'They slept at the embassy. The sofa bed there is said to be terrible.']);
      const x = d.x as number;
      book.income(c, 'extra', x);
      if (!i) {
        fx(g, u, 'service', -0.2, 4, 'Moved guests');
        return turn(d.v, [`${money(x)} in an envelope, and a ferret-shaped hole in a pillow.`, `${money(x)} in advance, and later a song about your elevator.`, `${money(x)} by bank transfer, to the minute. One of the serious people left a thank-you note.`]);
      }
      fx(g, u, 'aw', 0.25, 10, 'Photos in every paper');
      rep(c, -0.06);
      return turn(d.v, ['The photos went around the world. The agent will never call again.', 'Four hundred fans stood on the pavement. The band has written a second song about you, and it is not kind.', 'The picture with the slippers went around the world. The embassy would like a word.']);
    }),
    def: 1,
  },
  {
    id: 'bugs', w: 0.8, rest: 34, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'hotel', (x) => x.cond < 0.95);
      if (u?.kind !== 'hotel') return null;
      const x = r100(u.cfg.rooms * 130);
      const [title, body, yes, no] = turn(n, [
        ['A guest found something small with six legs', 'So far it is one room and one guest. The guest is typing.', 'Treat every room', 'Move the guest, say sorry'],
        ['There is a smell on the third floor', 'We have checked the usual things. It is not the usual things. One guest wears a peg on the nose.', 'Open up the walls', 'Air freshener and a smile'],
      ]);
      return { ...team(u, 'Housekeeping', 21), title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'Nobody will ever hear of it' }, { label: no, hint: 'Even chance that it goes away' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        return turn(d.v, ['Every mattress was turned. The guest changed the review to four stars.', 'It was a pipe, and it was older than the hotel. The guests never knew.']);
      }
      if (chance(g, 0.5)) return turn(d.v, ['It was a beetle. An innocent beetle.', 'It was a forgotten cheese. The owner came back for it.']);
      fx(g, u, 'product', -0.7, 9, turn(d.v, ['Six-legged rumour', 'Smell on the third floor']));
      return turn(d.v, ['It was not one room. The review has a photo.', 'It was the pipe. The review is called “A week with my nose”.']);
    }),
    def: 1,
  },
  {
    id: 'congress', w: 1, rest: 20, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'hotel');
      if (u?.kind !== 'hotel') return null;
      const [from, role, title, more] = turn(n, [
        ['Association of Dentists', 'Annual congress', 'Two hundred dentists need beds', ''],
        ['Youth music festival', 'Eleven to eighteen years', 'Nine school orchestras need beds', ' They promise to practise somewhere else.'],
        ['Convention of stage magicians', 'Members only', 'The magicians are in town', ' The rabbits sleep in the hats.'],
      ]);
      return { from, role, face: 45, title, body: `They would fill ${where(u)} for a week at two thirds of your usual rate.${more}`, d: { u: u.id }, opts: [{ label: 'Take the group', hint: 'Every empty room is paid, the others hear them' }, { label: 'Offer the normal rate', hint: 'They may say no' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (u.kind !== 'hotel') return gone;
      const free = 1 - clamp(u.last?.util ?? 0.7, 0, 1);
      if (!i) {
        const x = r100(u.cfg.rooms * 7 * free * u.cfg.rate * 0.62);
        book.income(c, 'extra', x);
        fx(g, u, 'service', -0.15, 2, turn(d.v, ['Full of dentists', 'Nine orchestras', 'Full of magicians']));
        return turn(d.v, [`The empty rooms earned ${money(x)}. The minibar is out of sugar-free gum.`, `The empty rooms earned ${money(x)}. Nobody practised somewhere else.`, `The empty rooms earned ${money(x)}. Two spoons and a lamp have disappeared.`]);
      }
      if (chance(g, 0.4)) {
        const x = r100(u.cfg.rooms * 7 * free * u.cfg.rate * 0.95);
        book.income(c, 'extra', x);
        return turn(d.v, [`They grumbled and paid ${money(x)}.`, `They passed a hat around and paid ${money(x)}.`, `They sighed, one of them waved a hand, and ${money(x)} was on your account.`]);
      }
      return turn(d.v, ['They will meet in Newark. Poor dentists.', 'They sleep in a school gym now. On a quiet night you can hear them.', 'They vanished.']);
    }),
    def: 1,
  },
  {
    id: 'longstay', w: 0.8, rest: 40, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'hotel');
      if (u?.kind !== 'hotel') return null;
      const x = r100(u.cfg.rate * 0.55 * 7 * 12);
      const [title, body, yes, no, hint] = turn(n, [
        ['One guest does not want to leave', 'Room 412 was booked for two nights, eleven weeks ago. The guest pays, writes a lot, and has put up shelves.', 'Three months in advance', 'Ask what the guest is writing', 'Could be a love letter, could be a complaint'],
        ['A guest has moved in with a piano', 'It came in parts, over nine weeks. Last night it was complete, and now everybody on the fourth floor knows it.', 'Three months in advance, and quiet after ten', 'Ask for a concert in the lobby', 'Could be wonderful, could be modern'],
      ]);
      return { ...team(u, 'Front desk', 29), title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'Safe money, no surprises' }, { label: no, hint }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        const x = d.x as number;
        book.income(c, 'extra', x);
        return turn(d.v, [`${money(x)} by cheque. The guest has asked for more shelves.`, `${money(x)}, and at five to ten the lid closes. You can set a clock by it.`]);
      }
      if (chance(g, 0.6)) {
        fx(g, u, 'aw', 0.16, 12, turn(d.v, ['The novel about the hotel', 'Concerts in the lobby']));
        return turn(d.v, ['It is a novel, and it plays in your lobby. It is selling rather well.', 'Every Thursday at eight. People now book a room because of it.']);
      }
      fx(g, u, 'service', -0.15, 8, turn(d.v, ['A list with 211 points', 'Difficult music']));
      return turn(d.v, ['It is a list. It has 211 points, and some of them are fair.', 'It was the difficult kind of music. The lobby emptied politely.']);
    }),
    def: 0,
  },
  {
    id: 'alarm', w: 0.8, rest: 36, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'hotel');
      if (u?.kind !== 'hotel') return null;
      const n0 = Math.max(12, Math.round(u.cfg.rooms * clamp(u.last?.util ?? 0.7, 0.2, 1) * 1.4));
      const x = r100(n0 * 26);
      const [title, body, yes, no] = turn(n, [
        ['Everybody stood in the street in bathrobes', `The fire alarm went off at ten past four. ${n0} guests, one piece of toast. Nobody is hurt, everybody is awake.`, 'Breakfast on the house', 'A letter under every door'],
        ['A choir is stuck in the elevator', `Between the second and the third floor. They have been singing for forty minutes, and ${n0} guests cannot get to their rooms.`, 'Champagne for the whole stairwell', 'A sign that says sorry'],
      ]);
      return { ...team(u, 'The night porter', 34), title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'They will laugh about it later' }, { label: no, hint: 'Free, and some will not laugh' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'service', 0.25, 8, turn(d.v, ['Breakfast in bathrobes', 'Encore on the stairs']));
        return turn(d.v, ['Strangers had breakfast together in bathrobes. Four of them have already booked again.', 'They came out to applause and gave an encore. Somebody filmed it.']);
      }
      fx(g, u, 'service', -0.25, 6, turn(d.v, ['Woken at four', 'Stuck in the elevator']));
      return turn(d.v, ['The letter was polite. So are the reviews, until the second paragraph.', 'They came out quietly. The review is written for four voices.']);
    }),
    def: 1,
  },
  {
    id: 'critic', w: 1, rest: 26, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind === 'hotel' || x.kind === 'coffee', 10);
      if (!u) return null;
      const x = r100(size(u) * 0.08);
      const [title, body] = turn(n, [
        ['We think the critic of the Ledger is here', 'Grey coat, small notebook, orders everything twice. What do we do?'],
        ['Somebody is taking photos of a spoon', 'From three sides, and there was a question about where the milk comes from. We think it is the critic of the Ledger.'],
        ['A guest has given the name of a dead poet', 'The critic of the Ledger does that, everybody in this city knows it. Today it is our turn.'],
      ]);
      return { ...team(u, 'Your team', 5), title, body, d: { u: u.id, x }, opts: [{ label: 'Treat them like everybody', hint: 'Your real quality decides' }, { label: `Spoil them for ${money(x)}`, hint: 'Better odds, unless they notice' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      const q = (u.r4[1] + u.r4[2] + u.r4[3]) / 3;
      let p = clamp((q - 2.4) / 2, 0.05, 0.95);
      if (i) {
        pay(c, (d.x as number) ?? r100(size(u) * 0.08));
        if (chance(g, 0.2)) {
          fx(g, u, 'aw', 0.06, 6, 'Awkward review');
          fx(g, u, 'service', -0.25, 6, 'Awkward review');
          return turn(d.v, ['“I have never been hugged by so many waiters.” Two stars.', '“They polished the spoon while I was holding it.” Two stars.', '“I was offered a cushion four times.” Two stars.']);
        }
        p += 0.2;
      }
      if (rnd(g) < p) {
        fx(g, u, 'aw', 0.2, 12, 'Glowing review');
        const head = turn(d.v, ['“I went back twice”', '“Even the spoon was perfect”', '“I would come back under my real name”']);
        news(g, 'city', `${head}: ${c.name}`, `Our critic spent a week at ${where(u)} and has run out of complaints.`, { co: c.id });
        return `Half a page and the headline ${head}.`;
      }
      fx(g, u, 'aw', -0.08, 8, 'Cold review');
      return turn(d.v, ['“Perfectly fine” is what the critic wrote. It hurts more than a bad review.', '“The spoon was clean” is the kindest sentence in it.', '“I have had longer evenings, but not many.” Ouch.']);
    }),
    def: 0,
  },
  // ---------- taxis ----------
  {
    id: 'strike', w: 1.1, rest: 26, mgr: 1,
    make: (g, n) => {
      const u = one(g, 'taxi', (x) => x.kind === 'taxi' && (x.cfg.split < 0.42 || x.staff.morale < 0.55));
      if (u?.kind !== 'taxi') return null;
      const s = `${Math.round(u.cfg.split * 100)} %`;
      const [title, body] = turn(n, [
        ['We would like to talk about the split', `“${s} of the fare does not pay the rent. Give us four points more, or the cars stay in the yard on Friday.”`],
        ['We have had a meeting', `“It was a short one. ${s} of the fare, and everything costs more than last year. Four points, or nobody turns a key on Friday.”`],
        ['The drivers have painted a banner', `“It says ${s} in small numbers and RENT in big letters. Four points more, boss, or it hangs over the yard on Friday and we sit under it.”`],
      ]);
      return { from: 'Your drivers', role: where(u), face: 72, title, body, d: { u: u.id }, opts: [{ label: 'Agree to four points', hint: 'Dearer every week, happy drivers' }, { label: `One-off bonus of ${money(carsOf(u) * 420)}`, hint: 'Peace for now' }, { label: 'Let them strike', hint: 'A lost week, maybe two' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (u.kind !== 'taxi') return gone;
      if (!i) {
        u.cfg.split = Math.min(0.6, u.cfg.split + 0.04);
        cheer(u, 0.2);
        return turn(d.v, ['Handshakes all round. Somebody washed all the cars.', 'They had brought a cake, in case you said yes.', 'The banner now says THANK YOU. They had to buy more paint.']);
      }
      if (i === 1) {
        pay(c, carsOf(u) * 420);
        cheer(u, 0.12);
        return turn(d.v, ['The bonus was spent by Sunday. The question will come back.', 'The envelopes went round the yard. The question has stayed in the yard.', 'The banner has been folded, very carefully, along the edges.']);
      }
      const x = r100(size(u) * rr(g, 0.8, 1.7));
      pay(c, x);
      cheer(u, -0.15);
      return `${turn(d.v, ['The yard was full and the streets were empty.', 'It was the quietest Friday the yard has ever had.', 'The banner was in the evening news. It looked good.'])} It cost you about ${money(x)}.`;
    }),
    def: 2,
  },
  {
    id: 'bag', w: 0.9, rest: 40, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      const [title, body] = turn(n, [
        ['There is $38,000 on my back seat', '“In a gym bag. No name. I drove straight to the garage. What do we do, boss?”'],
        ['Somebody has left a violin in my car', '“The label inside has a year on it that begins with 17. I have put the seat belt around it. What do we do, boss?”'],
        ['I have a wedding ring and no bride', '“It was under the seat, with two names and a date inside. The date is today. What do we do, boss?”'],
      ]);
      return { from: 'Night driver', role: where(u), face: 81, title, body, d: { u: u.id }, opts: [{ label: 'Find the owner', hint: 'The right thing' }, { label: 'Call the newspaper first', hint: 'Then find the owner' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      rep(c, 0.05);
      if (!i) {
        fx(g, u, 'service', 0.35, 14, 'Honest drivers');
        return turn(d.v, ['It was a retired teacher’s savings. She bakes for the garage every week now.', 'It belonged to the orchestra. The whole garage has tickets for life.', 'You found them eleven minutes before the yes. Your driver is in all the photos.']);
      }
      fx(g, u, 'aw', 0.18, 8, 'Honest-driver headline');
      news(g, 'city', turn(d.v, ['Honest cabbie returns $38,000', 'Old violin comes home by cab', 'Ring reaches the church by cab']), `The driver works for ${c.name}, whose phone has not stopped ringing.`, { co: c.id });
      return turn(d.v, ['Front page, bottom left. The owner cried, the camera zoomed.', 'The picture shows the violin in its seat belt. Everybody has seen it.', 'The reporter ran in behind the ring. It is a very lively picture.']);
    }),
    def: 0,
  },
  {
    id: 'permits', w: 0.9, rest: 26, ceo: 0,
    make: (g, n) => {
      const u = one(g, 'taxi', (x) => x.kind === 'taxi' && carsOf(x) + 3 <= SITE[x.site].size);
      if (!u) return null;
      const x = Math.round((g.eco.permit * 3 * 0.78) / 500) * 500;
      const price = `The market price is ${money(g.eco.permit)} each.`;
      const [from, role, title, body] = turn(n, [
        ['City auction house', 'Retired cabbie’s estate', 'Three taxi licences, quick sale', `${price} The family wants it over with.`],
        [fullName(g), 'Owner of three cabs', 'My knees would like to stop driving', `“Thirty-one years. Three licences, three cars, and one last coffee with whoever takes them.” ${price}`],
        ['City auction house', 'Lot 9, a small garage', 'A garage is closing down', `Three licences in one lot, because nobody has time to split them. ${price}`],
      ]);
      return { from, role, face: 41, title, body, d: { u: u.id, x }, opts: [{ label: `Take all three for ${money(x)}`, hint: 'Three used cars come with them' }, { label: 'Not now' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || u.kind !== 'taxi') return turn(d.v, ['Somebody else took them within the hour.', 'A younger driver took them. The knees are in Florida now.', 'The hammer fell for somebody else.']);
      if (c.books.cash < (d.x as number)) return 'The account could not cover it. Somebody else took them.';
      book.buy(c, 'permits', d.x as number);
      u.cfg.fleet.used = (u.cfg.fleet.used ?? 0) + 3;
      u.spent += d.x as number;
      return turn(d.v, ['Three licences, three cars and a box of lucky dice.', 'Three licences, three cars and a very long coffee.', 'Three licences, three cars and a calendar from 1998.']);
    }),
    def: 1,
  },
  {
    id: 'dashcam', w: 0.8, rest: 32, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      const bad = u.staff.skill < 0.45;
      const x = r100(size(u) * 0.12);
      const [title, body] = bad
        ? turn(n, [
            ['A dash camera caught one of ours', 'Eleven seconds, one red light, a lot of language. Half a million views by noon.'],
            ['One of our drivers has become a song', 'Somebody recorded the shouting at a crossing and put a beat under it. It is quite good. That is the problem.'],
          ])
        : turn(n, [
            ['A dash camera caught one of ours being lovely', 'The driver got out in the rain to carry an old man’s shopping up four floors. Half a million views by noon.'],
            ['A baby was born on our back seat', 'On the bridge, at rush hour. Mother and child are well. The driver is lying down.'],
          ]);
      return { from: 'Accounts', role: 'Watching the internet', face: 17, title, body, d: { u: u.id, bad: bad ? 1 : 0, x }, opts: bad ? [{ label: `Training for everybody, ${money(x)}`, hint: 'Better drivers' }, { label: 'Apologise and move on', hint: 'It will fade' }] : [{ label: `Put it on every bus stop, ${money(x)}`, hint: 'More people know you' }, { label: 'Give the driver a week off', hint: 'The team loves it' }], tone: bad ? 'bad' : 'good' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (d.bad) {
        if (!i) {
          pay(c, d.x as number);
          learn(u, 0.12);
          return turn(d.v, ['Two days of training and one very quiet driver.', 'Two days of training. The driver hums now.']);
        }
        fx(g, u, 'service', -0.4, 7, turn(d.v, ['Red-light video', 'The shouting song']));
        return turn(d.v, ['It fades, but slowly. Teenagers wave at your cars and shout the line.', 'It fades, but slowly. People at crossings sing it to your cars.']);
      }
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.2, 10, turn(d.v, ['The umbrella driver', 'Born in a cab']));
        return turn(d.v, ['The poster is just an umbrella and your phone number.', 'The poster is one very small sock and your phone number.']);
      }
      cheer(u, 0.25);
      return turn(d.v, ['The driver spent the week off carrying shopping, obviously.', 'The driver spent the week off visiting. The baby sleeps best in a moving car.']);
    }),
    def: 1,
  },
  {
    id: 'lane', w: 0.9, rest: 52, ceo: 0,
    make: (g, n) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      const x = r100(size(u) * 0.9);
      const [from, role, title, body] = turn(n, [
        ['Airport office', 'Ground transport', 'A place in the front row', `The first lane at the terminal is free for half a year. Long rides, heavy suitcases, good tips. It costs ${money(x)}, paid today.`],
        ['Association of theatres', 'Front of house', 'Two thousand people who all go home at once', `Eight shows a week, and at half past ten everybody wants a cab. The rank in front of our doors costs ${money(x)} for half a year.`],
      ]);
      return { from, role, face: 49, title, body, d: { u: u.id, x }, opts: [{ label: `Take the place for ${money(x)}`, hint: 'More people find your cars for 26 weeks' }, { label: 'Stay where we are' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return turn(d.v, ['A rival took the lane. You can see their lights from the bridge.', 'A rival stands there now and hums the songs.']);
      if (c.books.cash < (d.x as number)) return 'The account could not cover it. A rival took the place.';
      pay(c, d.x as number);
      fx(g, u, 'aw', 0.14, 26, turn(d.v, ['Front row at the airport', 'First in line at the theatres']));
      return turn(d.v, ['Your cars now stand where the tired people come out.', 'The curtain falls, and your doors open.']);
    }),
    def: 1,
  },
  {
    id: 'cat', w: 0.7, rest: 50, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'taxi');
      if (!u) return null;
      const x = r100(size(u) * 0.05);
      const [title, body, yes, no] = turn(n, [
        ['There are kittens in car 14', 'Five of them, on the back seat. The mother looks at us as if it were our fault. Nobody wants to start the engine.', 'Car 14 stays in the garage', 'Find them homes, with a photo in the paper'],
        ['A dog waits at the gate every evening', 'It gets into the first car, rides one round and gets out again. Nobody knows whose dog it is.', 'Give it a seat of its own', 'Look for the owner, with a photo in the paper'],
      ]);
      return { ...team(u, 'The night shift', 83), title, body, d: { u: u.id, x }, opts: [{ label: yes, hint: `Costs about ${money(x)} in rides, makes a very happy team` }, { label: no, hint: 'People like to read that' }], tone: 'good' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        cheer(u, 0.18);
        return turn(d.v, ['The drivers take turns with the milk. Car 14 has a name now.', 'It has a cap now. Guests ask for the car with the dog.']);
      }
      fx(g, u, 'aw', 0.1, 8, turn(d.v, ['Kittens in the paper', 'The dog that took cabs']));
      news(g, 'city', turn(d.v, ['Five kittens, one cab', 'Whose dog takes a cab every evening?']), `They live with ${c.name} at ${where(u)}, for now.`, { co: c.id });
      return turn(d.v, ['Four hundred people wanted five kittens. The mother has stayed with you.', 'It belonged to a retired driver. They ride together now.']);
    }),
    def: 0,
  },
  // ---------- airline ----------
  {
    id: 'storm', w: 1.3, rest: 14, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'airline', (x) => (x.last?.vol ?? 0) > 100);
      if (!u || (g.weather !== 'snow' && g.weather !== 'rain')) return null;
      const n0 = Math.max(60, Math.round((u.last?.vol ?? 400) * 0.06));
      const x = r100(n0 * 145);
      const [title, body] = turn(n, [
        [`${n0} people are sleeping on the terminal floor`, 'The storm closed both runways. By law we owe them nothing. By the look on their faces we owe them everything.'],
        ['The board has said “delayed” for nine hours', `Both runways are closed. ${n0} people are sitting on their suitcases, and a child is crying in a language that nobody here speaks.`],
      ]);
      return { from: 'Operations desk', role: 'JFK, Terminal 4', face: 66, title, body, d: { u: u.id, x }, opts: [{ label: `Hotels and dinner, ${money(x)}`, hint: 'They will remember' }, { label: 'Vouchers for a sandwich', hint: 'They will remember that too' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'service', 0.35, 10, 'Kind in the storm');
        rep(c, 0.03);
        return turn(d.v, ['A pilot played the piano in the hotel lobby. Somebody filmed it.', 'Hot soup and real beds. The child has a cuddly aircraft now.']);
      }
      fx(g, u, 'service', -0.4, 8, 'Night on the floor');
      return turn(d.v, ['The sandwich was cheese. The photo of it is everywhere.', 'The sandwich stand had closed at six. The vouchers are good for a year.']);
    }),
    def: 1,
  },
  {
    id: 'subsidy', w: 1, rest: 28, ceo: 0,
    make: (g, n) => {
      const u = one(g, 'airline');
      if (u?.kind !== 'airline') return null;
      const r = Object.keys(u.cfg.routes);
      if (!r.length) return null;
      const city = pick(g, r);
      const x = r100(9e3 + CITY[city].dem * 6);
      const [title, body] = turn(n, [
        ['Our city would like more of you', `“Tourists spend three hundred dollars a day here. We will pay you ${money(x)} if you promise to keep flying for a year.”`],
        ['We have built a terminal and it is very quiet', `“It has a fountain. We will pay you ${money(x)} if you promise to keep flying for a year. You may choose the music for the fountain.”`],
      ]);
      return { from: `Mayor of ${CITY[city].name}`, role: CITY[city].country, face: 88, title, body, d: { u: u.id, x, city }, opts: [{ label: 'Promise it', hint: 'Money now, and more people there know you' }, { label: 'Stay free', hint: 'No strings' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || u.kind !== 'airline') return turn(d.v, ['The mayor sends a fruit basket anyway.', 'The mayor sends a postcard of the fountain.']);
      book.income(c, 'extra', d.x as number);
      const r = u.cfg.routes[d.city as string];
      if (r) r.aw = Math.min(1, r.aw + 0.15);
      return turn(d.v, [`A brass band at the gate and ${money(d.x as number)} on the account.`, `The fountain plays your jingle, and ${money(d.x as number)} is on the account.`]);
    }),
    def: 1,
  },
  {
    id: 'hedge', w: 0.9, rest: 36, ceo: 1,
    make: (g, n) => {
      const c = mine(g).find((x) => (x.sector === 'airline' || x.sector === 'taxi') && x.units.some((u) => u.build <= 0));
      if (!c) return null;
      const x = r100(avg(c.wkRev, 4) * 0.24);
      const f = `Fuel stands at ${Math.round(g.eco.fuel * 100)} % of normal`;
      const [title, body] = turn(n, [
        ['Tankers are queueing', `${f} and our people expect more. You could buy ahead.`],
        ['A refinery is taking a long holiday', `${f}. A big refinery closes for repairs, and our people have started to whisper. You could buy ahead.`],
      ]);
      return { from: 'Hudson Commercial Bank', role: 'Commodities desk', face: 25, title, body, d: { c: c.id, x }, opts: [{ label: `Buy ahead for ${money(x)}`, hint: 'Energy 9 % cheaper for 20 weeks' }, { label: 'Buy as we go' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      g.eco.fuel = clamp(g.eco.fuel + rr(g, -0.1, 0.35), 0.6, 1.7);
      if (i || !c) return g.eco.fuel > 1.1 ? 'Fuel went up. You pay what everybody pays.' : 'Fuel hardly moved. Good that you kept the money.';
      pay(c, d.x as number);
      for (const u of c.units) fx(g, u, 'goods', 0.09, 20, 'Fuel bought ahead');
      return turn(d.v, ['Your tanks are full. Now you hope that everybody else’s are not.', 'Full to the lid. You have started to read news about refineries.']);
    },
    def: 1,
  },
  {
    id: 'pilots', w: 0.9, rest: 32, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'airline', (x) => x.staff.morale < 0.75);
      if (!u) return null;
      const x = r100(size(u) * 0.06);
      const [title, body] = turn(n, [
        ['Rest hours', '“Two nights at home a week. It is not about the money, although it is also about the money.”'],
        ['We have counted our nights', '“Eleven in hotels last month. The pillows know us by name. We would like two at home a week, and something for the trouble.”'],
      ]);
      return { from: 'Pilots’ association', role: 'Very straight handwriting', face: 90, title, body, d: { u: u.id, x }, opts: [{ label: `New roster and ${money(x)}`, hint: 'Better morale and punctuality' }, { label: 'Not this year', hint: 'Expect delays' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        cheer(u, 0.25);
        fx(g, u, 'service', 0.2, 16, 'Rested crews');
        return turn(d.v, ['The next landing got applause. From the crew.', 'Everybody slept. The next landing was so soft that nobody noticed it.']);
      }
      fx(g, u, 'service', -0.35, 9, 'Work to rule');
      return turn(d.v, ['Every checklist is now read twice, slowly.', 'Every checklist is now read aloud, with feeling, and then once more.']);
    }),
    def: 1,
  },
  {
    id: 'luggage', w: 1, rest: 22, mgr: 0,
    make: (g, n) => {
      const u = one(g, 'airline', (x) => (x.last?.vol ?? 0) > 100);
      if (!u) return null;
      const x = r100(size(u) * 0.05 + 3000);
      const [from, title, body, yes, no] = turn(n, [
        ['Baggage desk', 'Two hundred suitcases are in the wrong country', 'They are having a lovely time. Their owners are standing in front of us in yesterday’s clothes.', 'Fly them home tonight', 'Send them with the next empty flight'],
        ['Gate 12', 'We have sold eleven seats too many', 'The computer says that never everybody comes. Today everybody came.', 'Cash and dinner for those who wait', 'Draw lots at the gate'],
      ]);
      return { from, role: 'JFK, Terminal 4', face: 68, title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'Most people forgive that' }, { label: no, hint: 'Costs nothing but nerves' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'service', 0.15, 6, turn(d.v, ['Suitcases home by night', 'Kind to the eleven']));
        return turn(d.v, ['The last suitcase arrived at three. Its owner was waiting with a small flag.', 'Eleven people had dinner on you and flew at eight. Two of them are a couple now.']);
      }
      fx(g, u, 'service', -0.35, 7, turn(d.v, ['Lost suitcases', 'Lots at the gate']));
      return turn(d.v, ['Some of the suitcases have now seen more of the world than their owners.', 'A grandmother drew the short straw. There is a video.']);
    }),
    def: 1,
  },
  {
    id: 'microphone', w: 0.8, rest: 40, mgr: 1,
    make: (g, n) => {
      const u = one(g, 'airline');
      if (!u) return null;
      const [from, role, title, body, yes, no, hint] = turn(n, [
        [fullName(g), 'Seat 23A, on Friday', 'May I use the microphone?', '“I would like to ask the person in 23B a question at 35,000 feet, so that everybody hears it. It is a short question.”', 'Hand over the microphone', 'Champagne in the galley, $900', 'Quiet, and safe'],
        ['Cabin crew', 'Flight 118', 'One of us sings the safety announcement', 'To a well-known tune. People put their phones down and fasten their seat belts. The legal department has sent a question mark.', 'Let them all sing', 'A singing teacher for two, $900', 'Safe, and in tune'],
      ]);
      return { from, role, face: 92, title, body, d: { u: u.id }, opts: [{ label: yes, hint: 'Everybody will film it, whatever happens' }, { label: no, hint }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) {
        pay(c, 900);
        fx(g, u, 'service', 0.15, 8, turn(d.v, ['Champagne in the galley', 'Two voices, one seat belt']));
        return turn(d.v, ['The answer was yes. Only the crew knows who cried first.', 'Two voices, one seat belt. People clap before the take-off now.']);
      }
      if (chance(g, 0.72)) {
        fx(g, u, 'aw', 0.16, 8, turn(d.v, ['Yes at 35,000 feet', 'The singing crew']));
        return turn(d.v, ['The answer was yes. Two hundred people cried into their pretzels.', 'Three million people now know where your exits are.']);
      }
      fx(g, u, 'service', -0.2, 5, turn(d.v, ['A very quiet flight', 'Not everybody can sing']));
      return turn(d.v, ['The answer was no. There were five hours left.', 'On the second flight it was somebody else’s turn. One guest asked for a parachute.']);
    }),
    def: 1,
  },
  {
    id: 'plane', w: 0.7, rest: 60, ceo: 0,
    make: (g, n) => {
      const u = one(g, 'airline', (x) => x.kind === 'airline' && x.cfg.planes.length > 1);
      if (u?.kind !== 'airline') return null;
      const t = pick(g, u.cfg.planes).t;
      const x = r100(PLANE[t].lease * 3);
      const [from, role, title, body, yes] = turn(n, [
        ['Paint shop', 'Hangar 7', 'We could paint a whale on it', `A ${PLANE[t].name} with a whale from nose to tail. Children will wave. Costs ${money(x)}.`, 'Paint the whale'],
        ['Children’s hospital', 'Fourth floor', 'May we paint one of your aircraft?', `Forty children, one ${PLANE[t].name}, ladders and a great deal of paint. The hangar would cost ${money(x)}.`, 'Open the hangar'],
      ]);
      return { from, role, face: 63, title, body, d: { u: u.id, x }, opts: [{ label: yes, hint: 'People will want to fly with that one' }, { label: 'Keep it plain' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return turn(d.v, ['The painter drew a very small whale under the wing anyway.', 'They painted the hospital stairs instead. You walk up on a lion.']);
      pay(c, d.x as number);
      fx(g, u, 'aw', 0.16, 26, turn(d.v, ['The whale plane', 'The painted plane']));
      known(c, 0.02);
      return turn(d.v, ['Plane spotters travel across the country to see it.', 'It is blue and yellow and has a face. Everybody wants to fly with the face.']);
    }),
    def: 1,
  },
  // ---------- any location ----------
  {
    id: 'film', w: 1, rest: 24, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      const x = r100(size(u) * 0.35 + 1500);
      const [role, title, body] = turn(n, [
        ['A film with a dog in it', 'We want to film at your place', `Two days at ${where(u)}. We pay ${money(x)}, move the furniture and probably move it back.`],
        ['A series with a lot of rain', 'We need a place where two people break up', `Two days at ${where(u)}. We pay ${money(x)} and bring our own rain.`],
        ['A singer with a hat', 'Our music video needs a corner like yours', `One night at ${where(u)}, forty dancers, ${money(x)}. We are very quiet, apart from the music.`],
      ]);
      return { from: 'Location scout', role, face: 33, title, body, d: { u: u.id, x }, opts: [{ label: 'Roll the cameras', hint: 'Money, some wear' }, { label: 'Only with our logo in the shot', hint: 'Half the money, more fame' }, { label: 'No thanks' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i === 2) return turn(d.v, ['They filmed at a rival. The dog was very good.', 'They broke up at a rival. It was very moving.', 'They danced at a rival. The floor there has not recovered.']);
      const x = r100((d.x as number) * (i ? 0.5 : 1));
      book.income(c, 'extra', x);
      u.cond = Math.max(0.3, u.cond - 0.05);
      if (i) fx(g, u, 'aw', 0.13, 10, turn(d.v, ['Seen in a film', 'Seen in a series', 'Seen in a music video']));
      return i ? turn(d.v, ['Your logo is on screen for nine seconds. The dog looks at it.', 'In the saddest scene of the year your logo is in focus, and nobody else is.', 'The logo is behind the hat for most of it. People have started to look for it.']) : turn(d.v, [`${money(x)} for two days. One chair now has a story.`, `${money(x)} for two days. The floor is nearly dry.`, `${money(x)} for one night. The whole team knows the steps now.`]);
    }),
    def: 2,
  },
  {
    id: 'landlord', w: 1.1, rest: 26, ceo: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => (x.kind === 'coffee' || x.kind === 'taxi') && x.hist.length > 20);
      if (!u) return null;
      const x = r100(u.rent * 9);
      const [title, a, b] = turn(n, [
        ['My roof needs money', '', ' My brother says I am too kind.'],
        ['I am buying a boat', 'A small one. ', ' My sister says I have never been good at this.'],
        ['My daughter is getting married', 'In a castle, as it turns out. ', ' The castle wants its money by Friday.'],
        ['The bank and I have different opinions', 'They think that I owe them something this week. ', ' I will tell them that you are a saint.'],
      ]);
      return { from: fullName(g), role: `Landlord, ${where(u)}`, face: ri(g, 0, 1e6), title, body: `“${a}Pay me ${money(x)} today and your rent falls by 12 % for good.${b}”`, d: { u: u.id, x }, opts: [{ label: `Pay ${money(x)}`, hint: `Saves ${money(u.rent * 0.12)} every week` }, { label: 'Keep the lease as it is' }] };
    },
    pick: guard((_g, { c, u }, i, d) => {
      if (i || c.books.cash < (d.x as number)) return turn(d.v, ['The roof got a tarpaulin instead.', 'The landlord bought a kayak instead.', 'They married in the garden. Everybody says that it was nicer.', 'The landlord has sold the car. It was yellow, and it was loved.']);
      pay(c, d.x as number);
      u.rent *= 0.88;
      return turn(d.v, ['New roof, new lease. You shook hands on it twice.', 'The boat is called “Lease”. You have been invited.', 'It was a lovely wedding, and it is a lovely rent.', 'The bank is quiet, the rent is low, and you are a saint now.']);
    }),
    def: 1,
  },
  {
    id: 'offer', w: 1, rest: 26, ceo: 1,
    make: (g, n) => {
      const all = units(g, undefined, 16).filter((u) => u.kind !== 'airline');
      if (all.length < 2) return null;
      const u = pick(g, all);
      const c = g.cos[u.co];
      const buyers = live(g).filter((x) => x.ai && x.sector === u.kind && !yours(g, x.id));
      if (!buyers.length || c.units.length < 2) return null;
      const b = pick(g, buyers);
      const x = Math.round((exitValue(g, c, u).got * rr(g, 1.12, 1.55)) / 1000) * 1000;
      if (b.books.cash < x * 1.1) return null;
      const p = g.people[b.ai?.boss ?? ''];
      const [title, says] = turn(n, [
        [`An offer for ${SITE[u.site].name}`, `“I like that corner. I like it ${money(x)} much. The offer leaves on Friday, and so do I.”`],
        [`I walk past ${SITE[u.site].name} every morning`, `“And every morning it hurts that it is yours. ${money(x)} would make it stop.”`],
        [`What would make you leave ${SITE[u.site].name}?`, `“My people say that it is worth less than ${money(x)}. I have asked my people to be quiet.”`],
      ]);
      return { from: p?.name ?? b.name, role: b.name, face: p?.face ?? 1, title, body: `${says} The place earned ${money(avg(u.hist.map((h) => h.p), 6))} a week lately.`, d: { u: u.id, b: b.id, x }, opts: [{ label: `Sell for ${money(x)}`, hint: `Closing it would bring ${money(exitValue(g, c, u).got)}` }, { label: 'It is not for sale' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      const b = g.cos[d.b as string];
      if (i || !b || b.dead) return turn(d.v, ['You kept the corner. The rival still slows down when driving past.', 'It still hurts, every morning. You wave.', 'The rival’s people were right to be quiet.']);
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
      return `${b.name} paid ${money(x)}. ${turn(d.v, ['The team waved until the corner.', 'By Monday the sign had changed.', 'You took the first dollar bill from the wall with you.'])}`;
    }),
    def: 1,
  },
  {
    id: 'neighbour', w: 0.8, rest: 28, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      const x = r100(size(u) * 0.07);
      const [title, body, a, b, c] = turn(n, [
        ['It is about the noise', `The people above ${where(u)} have made a chart of when your deliveries arrive. It is a very good chart.`, 'Quiet doors and flowers', 'Deliver an hour later', 'Send them earplugs'],
        ['It is about your sign', `At ${where(u)} it shines into a bedroom on the second floor. The bedroom has started a petition.`, 'Softer light and flowers', 'Switch it off at ten', 'Send them a sleeping mask'],
        ['It is about the bins', `Somebody above ${where(u)} has photographed your bins every morning for a month. It is an exhibition now.`, 'A little house for the bins', 'Empty them at five in the morning', 'Buy one of the photos'],
      ]);
      return { from: 'Block association', role: AREAS[SITE[u.site].area].name, face: 19, title, body, d: { u: u.id, x }, opts: [{ label: `${a}, ${money(x)}`, hint: 'Friends upstairs' }, { label: b, hint: 'Free, a little harder for the team' }, { label: c, hint: 'Funny once' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.07, 16, 'Friends upstairs');
        return turn(d.v, ['They changed the chart to green.', 'The bedroom sends a thank-you card, written in the dark.', 'It has a green roof with bees on it. The block is proud of your bins.']);
      }
      if (i === 1) {
        fx(g, u, 'service', -0.12, 8, turn(d.v, ['Late deliveries', 'Dark after ten', 'Up at five']));
        return turn(d.v, ['The mornings are a little wild, but quiet.', 'The bedroom sleeps. Late guests walk past and wonder.', 'Nobody sees the bins any more. Somebody has to get up for it, though.']);
      }
      fx(g, u, 'aw', -0.06, 10, 'Angry neighbours');
      return turn(d.v, ['They were not amused. They made a new chart, with your photo.', 'They wore it in the photo for the petition. It has twice as many names now.', 'It hangs in your office. The block did not laugh.']);
    }),
    def: 1,
  },
  {
    id: 'talent', w: 1, rest: 20,
    make: (g, n) => {
      const u = one(g, undefined, (x) => !x.mgr);
      const r = live(g).filter((c) => c.ai && c.sector === u?.kind);
      if (!u || !r.length) return null;
      const p = makePerson(g, 'manager', rr(g, 5, 7));
      const x = r100(p.pay * 4);
      const top = [...FIELDS].sort((a, b) => p.sk[b] - p.sk[a])[0];
      const [title, body] = turn(n, [
        ['I would rather work for you', `“I have watched ${where(u)} grow. My notice period costs ${money(x)}, and I am worth it.”`],
        ['My boss counts the paper clips', `“Every evening. I could run ${where(u)} for you, and I would never count anything smaller than a chair. My notice period costs ${money(x)}.”`],
        ['I know what is wrong with your place', `“It is not much, but I see it every time I walk past ${where(u)}. My notice period costs ${money(x)}. The advice after that is free.”`],
      ]);
      return { from: p.name, role: `Works for ${pick(g, r).name}`, face: p.face, title, body, d: { u: u.id, x, sk: FIELDS.map((f) => p.sk[f]).join(), trait: p.trait, face: p.face, name: p.name, pay: p.pay }, opts: [{ label: `Hire for ${money(x)}`, hint: `${money(p.pay)} a week. Skill ${overall(p.sk).toFixed(1)} of 10, strongest in ${FIELD_NAMES[top].toLowerCase()}. ${TRAITS[p.trait].name}: ${TRAITS[p.trait].note.toLowerCase()}.` }, { label: 'Not now' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (i) return turn(d.v, ['They nodded and went back to the competition, thinking.', 'They went back to the paper clips.', 'They still look through your window every morning, and shake their head.']);
      if (u.mgr) return 'You had already hired somebody else for the place.';
      pay(c, d.x as number);
      const p = makePerson(g, 'manager', 6);
      const sk = String(d.sk).split(',').map(Number);
      if (sk.length === FIELDS.length) Object.assign(p, { trait: d.trait, sk: Object.fromEntries(FIELDS.map((f, k) => [f, sk[k]])) });
      Object.assign(p, { name: d.name, face: d.face, pay: d.pay, seen: true, since: g.week, mood: 0.85 });
      u.mgr = p;
      u.auto = true;
      g.stats.hires++;
      return `${p.name} started on Monday ${turn(d.v, ['with a list of eleven things to change.', 'and gave the whole team a box of paper clips each.', 'and moved one lamp. It is better already, and nobody can say why.'])}`;
    }),
    def: 1,
  },
  {
    id: 'marathon', w: 0.8, rest: 40, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      const x = r100(size(u) * 0.08 + 300);
      const [from, role, title, body, yes, no] = turn(n, [
        ['City run', 'Start and finish', 'Fifty thousand runners will pass your door', `On Sunday they run past ${where(u)}. The street is closed until four, and they will be thirsty.`, 'A table with water and your name', 'Close, and let the team run'],
        ['Block association', AREAS[SITE[u.site].area].name, 'There is a street festival on your block', `Saturday, food from twelve countries, one stage. Nobody can drive in, everybody can walk in, right past ${where(u)}.`, 'A stand with your name', 'Close, and let the team dance'],
      ]);
      return { from, role, face: 39, title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'Everybody sees it' }, { label: no, hint: 'Costs a day, makes a happy team' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.12, 8, turn(d.v, ['Water for the runners', 'The stand that sold out']));
        return turn(d.v, ['Eleven thousand cups. One of them went to the winner, and so did your name.', 'You ran out of everything at three. There is no better advert.']);
      }
      pay(c, r100(size(u) * 0.05));
      cheer(u, 0.2);
      return turn(d.v, ['They finished. Not fast, but together, and they still talk about it on Monday.', 'The team danced. It turns out that the quietest one is the best.']);
    }),
    def: 1,
  },
  {
    id: 'blackout', w: 0.9, rest: 36, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind === 'coffee' || x.kind === 'hotel');
      if (!u) return null;
      const x = r100(size(u) * 0.1 + 400);
      const [title, body, yes, no] = turn(n, [
        ['The whole street is dark', 'The power company says “soon”. It has said that since nine. The neighbours are standing in front of their doors.', 'Rent a generator', 'Candles'],
        ['There is no water on the whole block', 'A pipe from 1911 has retired. The street looks like a canal, and we are the only ones with a cellar full of bottles.', 'Bottles for everybody', 'Cold drinks only, until it runs again'],
      ]);
      return { ...team(u, 'Your team', 7), title, body, d: { u: u.id, x }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'The whole block will know your name' }, { label: no, hint: 'Half the trade, twice the mood' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.13, 8, turn(d.v, ['The only light on the block', 'Water for the whole block']));
        return turn(d.v, ['Everybody came in to charge a phone. Most of them had never been here before.', 'You carried nine hundred bottles. People you have never seen now greet you.']);
      }
      pay(c, r100(size(u) * 0.05));
      fx(g, u, 'service', 0.2, 8, turn(d.v, ['The evening with candles', 'The day without water']));
      return turn(d.v, ['Strangers talked to each other. Two of them asked when you will do it again.', 'Everybody sat on the kerb with a cold drink. It felt like a holiday.']);
    }),
    def: 1,
  },
  {
    id: 'sign', w: 0.7, rest: 44, mgr: 0,
    make: (g, n) => {
      const u = one(g, undefined, (x) => x.kind !== 'airline');
      if (!u) return null;
      const x = r100(size(u) * 0.06 + 600);
      const y = r100(x / 3);
      const [title, body, yes, no] = turn(n, [
        ['Somebody has stolen our sign', 'The big one. The four screws lie in a neat row. The night shift heard nothing but a polite “thank you”.', 'Order a new one', 'Print “Where is our sign?” in the paper'],
        ['Our sign has lost a letter', 'It still lights up, but now it says something else. Children take photos with it.', 'Order the letter', 'Leave it, and print the photos in the paper'],
      ]);
      return { ...team(u, 'The early shift', 6), title, body, d: { u: u.id, x, y }, opts: [{ label: `${yes}, ${money(x)}`, hint: 'By Friday everything is as it was' }, { label: `${no}, ${money(y)}`, hint: 'Some people like a riddle' }] };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        u.cond = Math.min(1, u.cond + 0.04);
        return turn(d.v, ['The new one is a little bigger. So are the screws.', 'The word is right again. The children are disappointed.']);
      }
      pay(c, d.y as number);
      if (chance(g, 0.6)) {
        fx(g, u, 'aw', 0.18, 8, turn(d.v, ['Where is our sign?', 'The wrong word']));
        return turn(d.v, ['Photos arrive from nine states. The sign is in all of them.', 'The wrong word is on T-shirts now. People travel for it.']);
      }
      fx(g, u, 'aw', -0.05, 4, turn(d.v, ['No sign', 'The wrong word']));
      return turn(d.v, ['Nobody had seen it. Nobody could find your door either.', 'People could not find you. They were looking for the right word.']);
    }),
    def: 0,
  },
  // ---------- the company ----------
  {
    id: 'reward', w: 0.8, rest: 28, ceo: 0,
    make: (g, n) => {
      const c = firm(g, (x) => x.units.length >= 3);
      if (!c) return null;
      const n0 = c.units.reduce((t, u) => t + u.staff.n, 0);
      const x = r100(n0 * 75);
      const [title, body, a, b] = turn(n, [
        ['Shall we have a party?', `${n0} people work for ${c.name} now. Some of them have never met.`, 'A proper party', 'Pizza in the back room'],
        ['We have founded a football team', `It has eleven players, and four of them can run. ${n0} people work for ${c.name} and would come and shout.`, 'Shirts, a coach and a bus', 'Shirts from the market'],
        ['The park is free on Friday', `${n0} people work for ${c.name}, and the weather is trying its best.`, 'Close early and invite the families', 'Sandwiches on the lawn'],
      ]);
      return { from: 'Everybody', role: c.name, face: 12, title, body, d: { c: c.id, x }, opts: [{ label: `${a}, ${money(x)}`, hint: 'Morale up everywhere' }, { label: `${b}, ${money(r100(x * 0.15))}`, hint: 'A little morale' }, { label: 'A kind e-mail', hint: 'Hm' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (i < 2) pay(c, i ? r100((d.x as number) * 0.15) : (d.x as number));
      for (const u of c.units) cheer(u, [0.2, 0.06, -0.03][i]);
      return turn(d.v, [
        ['Somebody from accounts can dance. Nobody knew.', 'The pizza was cold and the mood was warm.', 'The e-mail was opened by nine people.'],
        ['They lost nine to nil and have talked about nothing else since.', 'The shirts have a spelling mistake. Everybody wants one.', 'The e-mail said “Good luck”. They lost without shirts.'],
        ['Three children would like to work for you. One already gives orders.', 'The sandwiches were gone in four minutes.', 'The e-mail had a picture of a park in it.'],
      ])[i];
    },
    def: 2,
  },
  {
    id: 'interview', w: 1, rest: 24,
    make: (g, n) => {
      const c = g.week < 12 ? null : firm(g);
      if (!c) return null;
      const [title, body, ...says] = turn(n, [
        ['Five questions about you', 'How do you want the city to see you? You know that they will only print one sentence.', '“It is all about the team”', '“We are only getting started”', '“Watch the numbers”'],
        ['What would you do with one more hour a day?', 'It is for the weekend pages. You know that they will only print one sentence.', '“Spend it with my people”', '“Open another door”', '“Read the accounts again”'],
        ['What would you tell a beginner?', 'A page for young founders, with a photo. There is room for one sentence.', '“Hire people who are better than you”', '“Be impossible to walk past”', '“Count on Sunday, sleep on Monday”'],
        ['Your worst mistake, please', 'They ask everybody. Most people say “working too much”. They would like something true.', '“I said thank you too late”', '“I started too small”', '“I trusted a number I had not checked”'],
      ]);
      return { from: 'The Empire Ledger', role: 'Business desk', face: 28, title, body, d: { c: c.id }, opts: [{ label: says[0], hint: 'Morale up' }, { label: says[1], hint: 'Your name gets known' }, { label: says[2], hint: 'Shareholders and banks listen' }] };
    },
    pick: (g, d, i, m) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) for (const u of c.units) cheer(u, 0.12);
      if (i === 1) known(c, 0.035);
      if (i === 2) {
        c.trust = clamp(c.trust + 0.06, 0, 1);
        c.mood = clamp(c.mood + 0.05, -0.7, 0.7);
      }
      news(g, 'people', `${g.you.name}: ${m.opts?.[i]?.label ?? '“No comment”'}`, `A short talk with the owner of ${c.name}.`, { co: c.id });
      return turn(d.v, [
        ['The cutting hangs in every staff room.', 'Strangers quote it back to you on the subway.', 'Your banker framed it.'],
        ['Somebody has drawn a heart next to it in the staff room.', 'Three strangers have asked you which door.', 'Your banker read it twice and slept well.'],
        ['Everybody at work believes that you mean them. You do.', 'A school has painted it on a wall, with your name.', 'It hangs above a desk at the exchange.'],
        ['On Monday there was a card on your desk. It says thank you.', 'People do like a big plan with a small beginning.', 'The bank has invited you to say it again, to its own people.'],
      ])[i];
    },
    def: 0,
  },
  {
    id: 'school', w: 0.8, rest: 34,
    make: (g, n) => {
      const c = firm(g);
      if (!c) return null;
      const x = r100(clamp(avg(c.wkRev, 6) * 0.05, 500, 60e3));
      const [title, body] = turn(n, [
        ['Dear boss, our roof leaks on the hamster', 'There are thirty drawings attached. The hamster is called Dividend.'],
        ['Dear boss, we are building a rocket', 'It has to fly higher than the one of class 4a. We have a bottle and a lot of tape. The hamster is not allowed to go.'],
        ['Dear boss, our library has eleven books', 'Nine of them are about horses. We like horses, but still.'],
      ]);
      return { from: 'Public School 117', role: 'Class 4b', face: 3, title, body, d: { c: c.id, x }, opts: [{ label: `Send ${money(x)}`, hint: 'A good name in the city' }, { label: `Send free breakfast for a week, ${money(r100(x * 0.25))}`, hint: 'Cheaper, still kind' }, { label: 'Wish them luck' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (i === 2) return turn(d.v, ['The hamster has moved to the staff room.', 'The rocket fell over with great dignity.', 'They have started to write the twelfth book themselves. It is about you.']);
      const x = i ? r100((d.x as number) * 0.25) : (d.x as number);
      pay(c, x);
      rep(c, i ? 0.03 : 0.08);
      known(c, i ? 0.008 : 0.02);
      g.you.gave += x;
      return i ? turn(d.v, ['Thirty children and one hamster say thank you.', '“Nobody can build a rocket when hungry”, writes class 4b.', 'They read about horses and ate your rolls.']) : turn(d.v, ['The roof has your logo on the inside, painted by class 4b.', 'It flew over the gym. Your logo is on the half that came back.', 'There are nine hundred now. The first page of every one says thank you.']);
    },
    def: 2,
  },
  {
    id: 'war', w: 1, rest: 26, mgr: 1,
    make: (g, n) => {
      const u = one(g, undefined, (x) => (x.kind === 'coffee' || x.kind === 'taxi') && x.hist.length > 10);
      const r = u ? live(g).filter((c) => c.ai && c.sector === u.kind && c.units.some((v) => Math.hypot(SITE[v.site].x - SITE[u.site].x, SITE[v.site].z - SITE[u.site].z) < 130)) : [];
      if (!u || !r.length) return null;
      const b = pick(g, r);
      const p = g.people[b.ai?.boss ?? ''];
      const x = r100(size(u) * 0.3);
      const [title, body] = turn(n, [
        ['A friendly word about prices', `“You are close to one of mine at ${where(u)}. For the next weeks I sell everything at half price there. Nothing personal. It is a little personal.”`],
        ['I have hired somebody in a costume', `“It is a very big costume. For some weeks it will stand in front of ${where(u)} and point at my place. Half price there, by the way.”`],
        ['Have you seen my flyers?', `“They are being handed out in front of ${where(u)}. Half price with me, for some weeks. I chose the paper myself.”`],
      ]);
      return { from: p?.name ?? b.name, role: b.name, face: p?.face ?? 9, title, body, d: { u: u.id, b: b.id, x }, opts: [{ label: `Fight back with ${money(x)} of vouchers`, hint: 'Hold your guests' }, { label: 'Be better, not cheaper', hint: 'Works when your ratings are high' }, { label: 'Wait it out', hint: 'Fewer guests for a while' }], tone: 'bad' };
    },
    pick: guard((g, { c, u }, i, d) => {
      if (!i) {
        pay(c, d.x as number);
        fx(g, u, 'aw', 0.1, 6, 'Voucher battle');
        return turn(d.v, ['Two weeks of madness. The neighbourhood has never had it so cheap.', 'Your vouchers won. The costume is for sale.', 'Vouchers against flyers. The street looked like the morning after New Year.']);
      }
      if (i === 1 && (u.r4[1] + u.r4[2]) / 2 > 3.4) {
        fx(g, u, 'service', 0.2, 8, 'Proud team');
        return turn(d.v, ['People tried the other place once and came back.', 'People took a photo with the costume and then came in to you.', 'People wrote your name on the back of the flyers and passed them on.']);
      }
      fx(g, u, 'aw', -0.14, 6, 'Price war next door');
      return turn(d.v, ['The queue next door is long. Yours will come back, slowly.', 'The costume points well. In a few weeks it goes home.', 'It really was good paper. Your guests will come back, slowly.']);
    }),
    def: 2,
  },
  {
    id: 'bulk', w: 0.9, rest: 26, ceo: 0,
    make: (g, n) => {
      const c = firm(g, (x) => x.units.filter((u) => u.build <= 0).length > 1);
      if (!c) return null;
      const x = r100(avg(c.wk.goods ? [c.wk.goods] : c.units.map((u) => u.last?.cost.goods ?? 0), 99) * c.units.length * 1.1);
      if (x < 1500) return null;
      const [title, body] = turn(n, [
        ['My warehouse is too full', 'Pay up front for a pile of stock and I cut your prices for eighteen weeks. I have a lot of stock.'],
        ['I was wrong by one zero', 'I have ordered ten times too much of everything. Take a pile off me and I cut your prices for eighteen weeks. Please do not tell my brother.'],
        ['The truck is loaded and nobody wants it', 'A big customer has cancelled, and the engine is running. Take the load today and I cut your prices for eighteen weeks.'],
      ]);
      return { from: 'Wholesaler', role: 'Hunts Point market', face: 57, title, body, d: { c: c.id, x }, opts: [{ label: `Buy the pile, ${money(x)}`, hint: 'Goods 8 % cheaper for 18 weeks' }, { label: 'No room for it' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c || i) return turn(d.v, ['It went to somebody with a bigger cellar.', 'The zero has found another home.', 'The truck drove on. You could hear it for a long time.']);
      pay(c, d.x as number);
      for (const u of c.units) fx(g, u, 'goods', 0.08, 18, 'Stock bought in bulk');
      return turn(d.v, ['You own nine thousand paper cups and a good price.', 'You have napkins until the end of time, and a good price.', 'The pile is higher than the door. The price is not.']);
    },
    def: 1,
  },
  {
    id: 'copy', w: 0.8, rest: 52, ceo: 0,
    make: (g, n) => {
      const c = firm(g, (x) => x.units.length > 1);
      if (!c) return null;
      const x = r100(clamp(avg(c.wkRev, 4) * 0.12, 800, 250e3));
      const [role, title, body, no] = turn(n, [
        ['Just back from New Jersey', 'There is a firm that looks exactly like yours', `Same colours, same uniforms, and only one letter of “${c.name}” is different. The owner waved at me.`, 'Send flowers and a photographer'],
        ['Was on Canal Street', 'They sell T-shirts with your logo', 'Three for twenty dollars. They are well made. I thought you should hear it from a friend.', 'Buy one and wear it'],
      ]);
      return { from: fullName(g), role, face: ri(g, 0, 1e6), title, body, d: { c: c.id, x }, opts: [{ label: `A lawyer, ${money(x)}`, hint: 'Your name stays yours' }, { label: no, hint: 'Could be funny, could go wrong' }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) {
        pay(c, d.x as number);
        known(c, 0.02);
        return turn(d.v, ['The letter was four pages long. The firm is green now, and its name has something to do with the moon.', 'The stand sells hats now. Without you on them.']);
      }
      if (chance(g, 0.6)) {
        known(c, 0.045);
        news(g, 'city', turn(d.v, ['The original and the copy shake hands', 'The hottest T-shirt on Canal Street']), `The name on it is ${c.name}.`, { co: c.id });
        return turn(d.v, ['The two of you in front of that door: every paper printed it. The copy now sends you its guests.', 'You were photographed in it. Now people ask where they can get the real one.']);
      }
      known(c, -0.015);
      rep(c, -0.03);
      return turn(d.v, ['The owner kept the flowers, the photographer and your colours.', 'The colours run in the wash. People think that it is your fault.']);
    },
    def: 0,
  },
  {
    id: 'spare', w: 0.7, rest: 32, ceo: 0,
    make: (g, n) => {
      const c = firm(g, (x) => !!x.hq.site);
      if (!c) return null;
      const [title, body, yes, no, hint] = turn(n, [
        ['Two camps in the kitchen', 'Half of the office wants a coffee machine with a touch screen. The other half has started a petition for silence.', 'The good machine', 'A kettle', 'Peace through boredom'],
        ['The office chairs have started to sing', 'Every chair has its own note. In meetings it sounds like a small harbour.', 'New chairs', 'A can of oil', 'Cheap, for a while'],
        ['Somebody has brought a dog to the office', 'It is called Invoice. Half of the office has stopped working to look at it, the other half wants a rule.', 'A room for the dog', 'Dogs on Fridays only', 'Half a peace'],
      ]);
      return { from: 'Office manager', role: `Head office, ${c.name}`, face: 23, title, body, d: { c: c.id }, opts: [{ label: `${yes}, $6,500`, hint: 'Everybody at the head office is happier' }, { label: no, hint }] };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c || i) return turn(d.v, ['The kettle is loved by nobody and hated by nobody.', 'The oil helped. The carpet will never be the same.', 'On Fridays nobody gets anything done, but gladly.']);
      pay(c, 6500);
      for (const r in c.hq.exec) {
        const p = c.hq.exec[r as 'coo'];
        if (p) p.mood = clamp(p.mood + 0.12, 0, 1);
      }
      return turn(d.v, ['The touch screen says “Hello, boss”. Nobody admits who taught it that.', 'The chairs are silent. Two people miss the harbour.', 'Invoice now has a door with a name on it. It took you longer to get one.']);
    },
    def: 1,
  },
  // ---------- you ----------
  {
    id: 'cousin', w: 0.7, rest: 60,
    make: (g, n) => {
      const u = one(g);
      if (!u) return null;
      const [from, title, body, yes, a, no, b] = turn(n, [
        ['Your aunt', 'Your cousin needs a job', `“Such a clever child. Could start at ${where(u)} on Monday. I have already said yes for you.”`, 'Then Monday it is', 'Clever, or just in your aunt’s opinion', 'Recommend a rival', 'Your aunt will hear about it'],
        ['Your mother', 'I have been to one of your places', `“Two hours at ${where(u)}, dear, and nobody knew who I was. I have made a list.”`, 'Read the list to the team', 'It is a long list', 'Say thank you and lose it', 'She will ask'],
      ]);
      return { from, role: 'Family', face: 36, title, body, d: { u: u.id }, opts: [{ label: yes, hint: a }, { label: no, hint: b }] };
    },
    pick: guard((g, { u }, i, d) => {
      if (i) return turn(d.v, ['The rival sends greetings. The cousin runs their best place now.', 'She did ask.']);
      if (chance(g, 0.55)) {
        learn(u, 0.08);
        cheer(u, 0.08);
        return turn(d.v, ['The cousin has sorted the whole store room by how often things are needed. It works. You will never hear the end of it.', 'Eleven of the fourteen points were right. Nobody says so out loud.']);
      }
      learn(u, -0.04);
      cheer(u, 0.1);
      return turn(d.v, ['The cousin is very popular and very bad at the job. The team covers, and laughs a lot.', 'Point nine is printed on a mug now. The team likes her, and has changed nothing.']);
    }),
    def: 1,
  },
  {
    id: 'friend', w: 0.9, rest: 50,
    make: (g, n) => {
      if (g.you.cash < 25e3 || g.week < 14 || g.flags.friend) return null;
      const x = Math.round(clamp(g.you.cash * rr(g, 0.05, 0.12), 3e3, 400e3) / 1000) * 1000;
      const [title, body] = turn(n, [
        ['Do you remember the bakery idea?', `“I found a shop. I need ${money(x)} and somebody who believes in sourdough.”`],
        ['I had an idea in the shower', `“Umbrellas that come back when you lose them. I need ${money(x)} and somebody who does not laugh.”`],
        ['I am opening a cinema for dogs', `“It is a better idea than it sounds. I need ${money(x)}, and one seat in the first row is yours.”`],
      ]);
      return { from: fullName(g), role: 'You shared a flat once', face: ri(g, 0, 1e6), title, body, d: { x }, opts: [{ label: `Lend ${money(x)}`, hint: 'May come back double, or not at all' }, { label: 'Wish them well' }] };
    },
    pick: (g, d, i) => {
      if (i || g.you.cash < (d.x as number)) return 'They understood. You think.';
      g.you.cash -= d.x as number;
      g.flags.friend = g.week + ri(g, 20, 45);
      g.flags.friendX = d.x as number;
      g.flags.friendV = Number(d.v ?? 0);
      return `You transferred ${money(d.x as number)} and got ${turn(d.v, ['a loaf by courier.', 'a drawing of an umbrella.', 'a ticket for the first row.'])}`;
    },
    def: 1,
  },
  {
    id: 'gala', w: 0.8, rest: 28,
    make: (g, n) => {
      if (g.you.cash < 60e3) return null;
      const x = Math.round(clamp(g.you.cash * 0.02, 2e3, 250e3) / 500) * 500;
      const [from, role, title, body, yes, no] = turn(n, [
        ['Museum gala', 'Black tie, small food', 'A seat at the long table', `Everybody who owns something will be there. A ticket costs ${money(x)}.`, 'Buy a ticket and talk to everybody', 'Send the money without going'],
        ['Friends of the opera', 'Four hours, two intervals', 'An evening at the opera', `In the intervals everybody who owns something stands at the bar. A seat costs ${money(x)}.`, 'Buy a seat and stand at the bar', 'Pay for the seat and stay away'],
        ['Regatta committee', 'Rowing, hats and sandwiches', 'Nobody watches the boats', `Everybody who owns something will be on the lawn. A badge costs ${money(x)}.`, 'Buy a badge and a hat', 'Pay for a boat for the juniors'],
      ]);
      return { from, role, face: 38, title, body, d: { x }, opts: [{ label: yes, hint: 'Owners like you better' }, { label: no, hint: 'A good name' }, { label: 'Stay at home' }] };
    },
    pick: (g, d, i) => {
      if (i === 2 || g.you.cash < (d.x as number)) return turn(d.v, ['You had soup and went to bed at nine. Lovely.', 'You hummed something at home. It was also long.', 'You stayed dry.']);
      g.you.cash -= d.x as number;
      g.you.gave += d.x as number;
      if (!i) {
        const p = Object.values(g.people);
        for (let k = 0; k < 4; k++) {
          const q = pick(g, p);
          q.view = clamp(q.view + 0.16, -1, 1);
        }
        return turn(d.v, ['You met four owners and one of them laughed at your joke.', 'You slept through the second act, like the best owners of the city. Four of them greet you now.', 'Four owners now know you. One lent you a hat and wants it back, so you will meet again.']);
      }
      const c = main(g);
      if (c) rep(c, 0.05);
      return turn(d.v, ['Your name is on the wall, next to the coats.', 'Your name is in the programme, right under the tenor.', 'A very small boat has your name on it. It came fourth.']);
    },
    def: 2,
  },
  {
    id: 'lunch', w: 1, rest: 20,
    make: (g, n) => {
      if (g.week < 20) return null;
      const p = pick(g, Object.values(g.people));
      const own = live(g).filter((c) => (c.holders[p.id] ?? 0) > 0)[0];
      if (!own) return null;
      const line = p.line.replace(/\.$/, '');
      const [title, body, yes] = turn(n, [
        ['Lunch?', `“I read about you in the Ledger. ${line}, they say about me. Let us compare notes.”`, 'Go and listen'],
        ['I have a table and nobody to sit at it', `“${line}, they say about me. Come and see for yourself. It is the table by the window.”`, 'Sit down at the table'],
        ['One hour in the park', `“I think better when I walk, and I would like to think about you. ${line}, people say. Judge for yourself.”`, 'Put on good shoes and go'],
      ]);
      return { from: p.name, role: `Owns ${Math.round(stake(own, p.id) * 100)} % of ${own.name}`, face: p.face, title, body, d: { p: p.id }, opts: [{ label: yes, hint: 'Costs an hour, warms the owner up' }, { label: 'Send your regrets' }] };
    },
    pick: (g, d, i) => {
      const p = g.people[d.p as string];
      if (!p || i) return turn(d.v, ['Another time, perhaps.', 'The table stayed empty. You hear that the soup was good.', 'The walk was shorter without you.']);
      g.you.time = Math.max(0, g.you.time - 1);
      p.view = clamp(p.view + 0.3, -1, 1);
      return `${p.name} ${turn(d.v, ['talked for two hours and paid the bill. That one likes you now.', 'knows the name of every waiter, and now yours.', 'stopped twice to laugh. That is rare, you are told.'])}`;
    },
    def: 1,
  },
  {
    id: 'hot', w: 0.7, rest: 52,
    make: (g, n) => {
      const l = live(g).filter((c) => c.listed !== null && c.ext);
      if (g.you.cash < 40e3 || !l.length) return null;
      const c = pick(g, l);
      const [from, role, title, body, no] = turn(n, [
        ['Unknown number', 'No name', `${c.name} will jump on Monday`, '“I work there. You did not hear it from me. Buy today and thank me later.”', 'Hang up'],
        ['A napkin', 'Under your coffee cup', `Somebody has written “${c.name}, Monday” on it`, '“Big order. Buy today. Burn this.” It is a nice napkin, and nobody saw who left it.', 'Throw it away'],
      ]);
      return { from, role, face: 99, title, body, d: { c: c.id, x: Math.round(clamp(g.you.cash * 0.2, 5e3, 2e6) / 1000) * 1000 }, opts: [{ label: no, hint: 'Clean hands' }, { label: 'Tell the exchange', hint: 'They remember who helps' }, { label: 'Buy on the tip', hint: 'Quick money, or a letter from a judge' }] };
    },
    pick: (g, d, i) => {
      const t = coOf(g, d);
      const up = chance(g, 0.55);
      if (t) t.mood = clamp(t.mood + (up ? 0.12 : -0.06), -0.7, 0.7);
      if (!i) return up ? 'The tip was right, the share is moving. You sleep well anyway.' : 'The tip was wrong. You sleep very well.';
      const c = main(g);
      if (i === 1) {
        g.flags.xp = (g.flags.xp ?? 0) + 60;
        if (c) c.trust = clamp(c.trust + 0.08, 0, 1);
        return 'The exchange sent a thank-you letter. Your banker heard about it.';
      }
      const x = Math.min(d.x as number, g.you.cash);
      if (up) {
        g.you.cash += x * 0.35;
        g.you.income.other += x * 0.35;
        return `It jumped. You made ${money(x * 0.35)} and now you check who is standing behind you.`;
      }
      const f = Math.min(g.you.cash, x * 0.9);
      g.you.cash -= f;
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
    id: 'auction', w: 0.7, rest: 36,
    make: (g, n) => {
      const can: [string, string, number][] = [['painting', 'a large blue painting', 640e3], ['roadster', 'a 1962 roadster', 185e3], ['dino', 'a small dinosaur', 2.4e6], ['piano', 'a baby grand piano', 48e3]];
      const x = can.filter(([id, , p]) => !g.you.items.includes(id) && g.you.cash > p * 1.2);
      if (!x.length) return null;
      const [id, name, p] = pick(g, x);
      const price = Math.round((p * rr(g, 0.55, 0.8)) / 1000) * 1000;
      const [role, title, body] = turn(n, [
        ['Lot 214', `Nobody has bid on ${name}`, `The room is asleep. The auctioneer looks at you. ${money(price)}, and it is yours; shops ask ${money(p)}.`],
        ['Lot 88', 'It has one small scratch', `It is ${name}, and the scratch is on the side that nobody looks at. ${money(price)}, and it is yours; shops ask ${money(p)}.`],
        ['Lot 5', 'It has to be gone by Sunday', `Somebody is moving into a smaller flat and has ${name}. ${money(price)}, and it is yours; shops ask ${money(p)}.`],
      ]);
      return { from: 'Auction house', role, face: 47, title, body, d: { id, x: price }, opts: [{ label: `Raise your hand, ${money(price)}` }, { label: 'Scratch your ear carefully' }] };
    },
    pick: (g, d, i) => {
      if (i || g.you.cash < (d.x as number) || g.you.items.includes(d.id as string)) return turn(d.v, ['It went to a man on the phone.', 'It went to somebody who did not ask about the scratch.', 'It was gone by Saturday.']);
      g.you.cash -= d.x as number;
      g.you.items.push(d.id as string);
      g.flags[`item_${d.id}`] = g.week;
      return `Sold! You will find it at home. ${turn(d.v, ['It is bigger than you thought.', 'You look for the scratch every evening.', 'There is a very long ribbon around it.'])}`;
    },
    def: 1,
  },
  {
    id: 'board', w: 1.2, rest: 26,
    make: (g, n) => {
      const c = mine(g).find((x) => x.listed !== null && x.salary > boardCap(x) * 1.15);
      if (!c) return null;
      const [title, body] = turn(n, [
        ['About your salary', `The board thinks ${money(boardCap(c))} a week would be fair. You take ${money(c.salary)}.`],
        ['A question from row nine', `Row nine would like to know why you take ${money(c.salary)} a week when ${money(boardCap(c))} would be fair. Row nine has brought a chart.`],
      ]);
      return { from: 'Shareholders’ meeting', role: c.name, face: 55, title, body, d: { c: c.id }, opts: [{ label: 'Come down to the board’s number', hint: 'Shareholders relax' }, { label: 'I am worth it', hint: 'The share price suffers' }], tone: 'bad' };
    },
    pick: (g, d, i) => {
      const c = coOf(g, d);
      if (!c) return gone;
      if (!i) {
        c.salary = boardCap(c);
        c.mood = clamp(c.mood + 0.04, -0.7, 0.7);
        return turn(d.v, ['Applause. Somebody even brought cake.', 'Row nine stood up and clapped.']);
      }
      c.mood = clamp(c.mood - 0.12, -0.7, 0.7);
      return turn(d.v, ['Two hundred folding chairs scraped at once.', 'Row nine is working on a larger chart.']);
    },
    def: 1,
  },
  {
    id: 'hostile', w: 1.1, rest: 60,
    make: (g, n) => {
      const c = mine(g).find((x) => x.listed !== null && stake(x, YOU) < 0.62);
      const b = c ? live(g).filter((x) => !yours(g, x.id) && x.ext && x.listed !== null && cap(g, x) > cap(g, c) * 1.6) : [];
      if (!c || !b.length) return null;
      const h = pick(g, b);
      const p = perShare(g, c) * rr(g, 1.28, 1.6);
      const own = (c.holders[YOU] ?? 0) * p;
      const more = `${Math.round((p / perShare(g, c) - 1) * 100)} % above the market`;
      const [title, body] = turn(n, [
        [`${h.name} wants ${c.name}`, `They offer ${money(p, true)} per share, ${more}. Your own shares would bring ${money(own)}.`],
        [`${h.name} had breakfast with your shareholders`, `Over the eggs they offered ${money(p, true)} per share of ${c.name}, ${more}. Your own shares would bring ${money(own)}.`],
      ]);
      return { from: h.name, role: 'Takeover offer', face: g.people[bossOf(g, h.id) ?? '']?.face ?? 44, title, body, d: { c: c.id, b: h.id, p: Math.round(p * 100) / 100 }, opts: [{ label: `Sell your shares for ${money(own)}`, hint: 'The company leaves your hands' }, { label: 'Fight it', hint: 'Costs the company lawyers, holds if you own enough' }] };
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
        return `The bank lends ${money(x)} at ${((g.eco.rate + 0.12) * 100).toFixed(1)} %. Expensive, but the lights stay on.`;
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

/** What becomes of the money that you lent to a friend: doubled, returned, or gone. */
export function friendWrites(g: Game) {
  if (!g.flags.friend || g.week < g.flags.friend) return;
  const x = g.flags.friendX ?? 0;
  delete g.flags.friend;
  const [from, ...ends] = turn<[string, ...[string, string, string][]]>(g.flags.friendV, [
    [
      'The sourdough friend',
      ['Now with three ovens', 'Look who can pay you back', `The bakery runs. ${money(x * 2)} is on your account, and there is a bun named after you.`],
      ['One oven', 'As promised', `Here are your ${money(x)}. It is not a goldmine, but it smells wonderful.`],
      ['No ovens', 'I am so sorry', 'It turns out that people buy bread before nine and I get up at ten. The money is gone. I kept you a loaf.'],
    ],
    [
      'The umbrella friend',
      ['Patent number 1', 'They come back!', `Every single one. ${money(x * 2)} is on your account, and your umbrella is on its way to you, by itself.`],
      ['Slightly damp', 'Here is your money', `${money(x)}, as promised. The umbrellas do come back, but to the wrong people.`],
      ['Very wet', 'They did not come back', 'The umbrellas, I mean. Nor did the money. I kept one for you. Please hold on to it.'],
    ],
    [
      'The friend with the cinema',
      ['Sold out until May', 'Nobody barks during the film', `They watch. They really do. ${money(x * 2)} is on your account, and your seat is in the first row.`],
      ['Half full', 'The first year is over', `Here are your ${money(x)}. The dogs are happy. It is their people who are allergic.`],
      ['Looking for a carpet cleaner', 'It was the second film', 'It had a squirrel in it. We had eighty guests and one exit. The money is gone, and I am so sorry.'],
    ],
  ]);
  const k = rnd(g);
  const end = k < 0.5 ? 0 : k < 0.75 ? 1 : 2;
  const back = [2, 1, 0][end] * x;
  g.you.cash += back;
  g.you.income.other += back;
  const [role, title, body] = ends[end] as [string, string, string];
  mail(g, { from, role, face: 8, ev: 'friend', title, body, tone: (['good', undefined, 'bad'] as const)[end] });
}
