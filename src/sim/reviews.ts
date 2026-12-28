/** What guests write. Built from the real ratings, so reading them helps. */
import { FIRST } from './data/people';
import { SEGS } from './data/offers';
import { clamp } from './rng';
import type { Industry, Unit } from './types';

export interface Review {
  name: string;
  who: string;
  face: number;
  stars: number;
  text: string;
  /** which of the four ratings it is about */
  about: number;
}
type Lines = [good: string[], bad: string[]];
const LINES: Record<Industry, [Lines, Lines, Lines, Lines]> = {
  coffee: [
    [['Two coffees and change from a ten. In this city!', 'Fair prices. I stopped making coffee at home.', 'Cheaper than the machine at my office, and it talks back less.'], ['My latte needs its own credit card.', 'Lovely cup. I will be back when I get a raise.', 'I counted the beans. Each one was expensive.']],
    [['The best flat white between here and the river.', 'I had one sip and called my sister.', 'Whoever pulls these shots should teach.', 'The croissant left evidence all over my coat. Worth it.'], ['It was hot and it was brown.', 'The coffee tastes like the idea of coffee.', 'I have had better from a gas station, and I said so.']],
    [['They remember my name and my terrible order.', 'Fast, friendly, and nobody asked for my life story.', 'Spilled mine at the door. They made a new one without a word.'], ['The queue reached the florist next door.', 'I ordered on Monday. I think it was Monday.', 'Three people behind the counter and nobody looked up.']],
    [['I came for ten minutes and wrote half a chapter.', 'The light at four in the afternoon is unreal here.', 'My plants at home are now jealous.'], ['The chairs want you to leave.', 'It feels like a waiting room with cake.', 'One lamp is flickering in Morse code. It says help.']],
  ],
  hotel: [
    [['Half the price of my last hotel, twice the towels.', 'Good value. We spent the difference on theatre tickets.', 'I checked the bill twice. It really was that little.'], ['For this money I expected to keep the bed.', 'Nice room. The minibar should come with a loan officer.', 'You pay for the address, and then you pay again.']],
    [['I slept through two alarms and a parade.', 'The bed is a serious piece of engineering.', 'Quiet as snow, eleven floors above Broadway.'], ['The wallpaper has seen things.', 'The tap sings at night. Always the same song.', 'My window looks at another window. We are friends now.']],
    [['The front desk found my passport before I knew it was gone.', 'They carried our bags and our toddler.', 'Somebody left a note and a cookie. I nearly cried.'], ['Check-in took longer than the flight.', 'I called for a pillow. It is still a dream.', 'One person at the desk, forty people in the lobby.']],
    [['Breakfast with a view and proper eggs.', 'We never left the building and regret nothing.', 'The pool at midnight. That is the review.'], ['A bed, a door, and that is the tour.', 'The gym is a ball. One ball.', 'For the stars on the sign I expected a bit more house.']],
  ],
  taxi: [
    [['Cheaper than parking, faster than swearing.', 'The fare was exactly what I expected. When does that happen?'], ['The meter was the only thing that moved quickly.', 'I could have bought the seat.', 'Four blocks, two sandwiches’ worth of money.']],
    [['Clean car, quiet ride, a charger for my phone.', 'It smelled of nothing. Highest praise.', 'So smooth that my coffee stayed in the cup.'], ['The suspension and I are no longer speaking.', 'A crisp from 2019 rode with us.', 'The window opens. It does not close.']],
    [['He knew a way around the marathon.', 'She got my grandmother to the door, not to the corner.', 'Good conversation, and even better silence.'], ['We took the scenic route. Both times.', 'He argued with the radio for forty minutes.', 'Brakes are a suggestion to this driver.']],
    [['Two minutes. I was still looking for my coat.', 'In the rain! At five! Within three minutes!'], ['“Four minutes away” for half an hour.', 'I walked. I arrived first.', 'The app says a car exists. I have doubts.']],
  ],
  airline: [
    [['I paid less for the flight than for the shoes I wore.', 'Honest fares. No fee for breathing.'], ['The fare changed while I was typing my name.', 'For this money I wanted to steer for a bit.']],
    [['Legroom! I crossed my legs just because I could.', 'The snack was a real sandwich, made by somebody who cares.', 'Clean cabin, soft light, slept until the bump.'], ['My knees know the person in 14C very well.', 'The table folds. So did I.', 'The seat was last cleaned in another decade.']],
    [['Left on time, landed early, no applause needed.', 'They called my name gently. I made it.'], ['We sat on the runway long enough to vote.', 'My bag had a longer holiday than I did.', 'Boarding by zone, by row, by luck.']],
    [['A flight whenever I need one. I have stopped planning.', 'Out in the morning, home for dinner.'], ['One flight on Tuesday. I am not a Tuesday person.', 'The only connection left at four in the morning.']],
  ],
};
const seeded = (n: number) => {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** The same three reviews for the whole week, new ones next week. */
export function reviews(u: Unit, week: number, n = 3): Review[] {
  if (!u.last || u.last.vol < 1) return [];
  let h = week * 977;
  for (let i = 0; i < u.id.length; i++) h = (h * 31 + u.id.charCodeAt(i)) | 0;
  const r = seeded(h);
  const segs = SEGS[u.kind];
  const order = [0, 1, 2, 3].sort((a, b) => Math.abs(u.r4[b] - 3) + r() * 0.9 - Math.abs(u.r4[a] - 3) - r() * 0.9);
  const out: Review[] = [];
  const total = u.last.seg.reduce((t, s) => t + s.n, 0) || 1;
  for (let i = 0; i < n; i++) {
    const about = order[i % 4];
    const v = u.r4[about] + (r() - 0.5) * 1.5;
    const good = v >= 3.2;
    const pool = LINES[u.kind][about][good ? 0 : 1];
    let x = r() * total;
    const seg = u.last.seg.find((s) => (x -= s.n) <= 0) ?? u.last.seg[0];
    const text = pool[Math.floor(r() * pool.length)];
    if (out.some((o) => o.text === text)) continue;
    out.push({ name: FIRST[Math.floor(r() * FIRST.length)], who: (segs.find((s) => s.id === seg?.id) ?? segs[0]).name.replace(/s$/, '').toLowerCase(), face: Math.floor(r() * 1e6), stars: good ? (v >= 3.9 ? 5 : 4) : clamp(Math.round(v), 1, 3), text, about });
  }
  return out;
}
