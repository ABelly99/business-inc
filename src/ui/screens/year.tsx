/** New Year's Eve: the night over the city, your best address, the year in numbers, and a promise for the next one. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { city } from '../../app/city';
import { lens, pickLens } from '../../app/go';
import { buzz } from '../../app/haptics';
import { cheer, myUnits, nextMoment } from '../../app/play';
import { back, calm, run, toMap, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import { AREAS, SITE } from '../../city/grid';
import { money, people } from '../../sim/say';
import type { Industry, Vow, VowKind, Year, YearPlace } from '../../sim/types';
import { picture, pledge, VOWS, vowAt, vowHint, vowNow, vowText } from '../../sim/year';
import { Bar, Btn, cx, Icon, IconBtn, Logo, Num, Stars } from '../kit/base';
import { Confetti } from '../kit/confetti';
import { Face } from '../kit/face';
import { Fireworks } from '../kit/fireworks';
import { Signature } from '../kit/pen';
import { Sheet } from '../kit/shell';

const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const FIRST = 2026;
const later = (f: () => void, ms: number) => {
  const t = setTimeout(f, calm() ? Math.min(ms, 40) : ms);
  return () => clearTimeout(t);
};

// ---------- a promise on paper ----------
/** The sheet with your signature. `old` shows one that was signed long ago. */
export function Deed({ v, y, name, stamp, old }: { v: Vow; y: number; name: string; stamp?: string; old?: boolean }) {
  return (
    <div class={cx('deed pledge', old && 'old')}>
      <p>In {y} I will</p>
      <h2>{vowText(v)}.</h2>
      <Signature name={name} rule />
      {stamp && <span class={cx('stamp', old && 'kept')}>{stamp}</span>}
    </div>
  );
}
/** Three ways to finish the sentence. The one you take gets your signature. */
function Choice({ y, onSigned, onNone }: { y: number; onSigned: () => void; onNone: () => void }) {
  const g = useGame();
  const [on, setOn] = useState<VowKind | null>(null);
  const take = (k: VowKind) => {
    if (on) return;
    setOn(k);
    sfx('paper');
    buzz('tap');
    setTimeout(() => {
      run((gg) => pledge(gg, k), null);
      onSigned();
    }, calm() ? 60 : 460);
  };
  return (
    <div class="vows">
      <h2 class="t30 w8">In {y} I will</h2>
      {(g.vows ?? []).map((v, i) => (
        <button type="button" key={v.k} class={cx('oath', on === v.k && 'on', !!on && on !== v.k && 'off')} style={{ animationDelay: `${200 + i * 110}ms` }} onClick={() => take(v.k)}>
          <Icon n={VOWS[v.k].icon} s={30} />
          <span><b>{vowText(v)}</b><small>{vowHint(g, v)}</small></span>
          <span class="num">+{v.xp}</span>
        </button>
      ))}
      <Btn kind="quiet" sound="close" onClick={onNone}>Promise nothing</Btn>
    </div>
  );
}
/** The pen moves, the seal comes down. */
function Signed({ y }: { y: number }) {
  const g = useGame();
  useEffect(() => {
    sfx('sign');
    return later(() => {
      sfx('key');
      buzz('big');
    }, 1140);
  }, []);
  return g.vow && <Deed v={g.vow} y={y} name={g.you.name} stamp="Signed" />;
}
/** The promise can still be made a few weeks into the year. */
export function VowSheet() {
  const g = useGame();
  const [done, setDone] = useState(false);
  const y = (g.years[g.years.length - 1]?.y ?? FIRST) + 1;
  return (
    <Sheet tone="r-home" label={`A promise for ${y}`} foot={done ? <Btn wide size="big" onClick={back}>Back to work</Btn> : undefined}>
      {done ? <Signed y={y} /> : <Choice y={y} onSigned={() => setDone(true)} onNone={() => { run((gg) => pledge(gg, null), null); back(); }} />}
    </Sheet>
  );
}
/** How far the promise of this year has come, for the report and the career room. */
export function VowRow({ onClick }: { onClick?: () => void }) {
  const g = useGame();
  const v = g.vow;
  if (!v) return null;
  const row = (
    <>
      <Icon n={VOWS[v.k].icon} s={22} class="gold" />
      <span class="grow">
        <span class="row between t13"><b>{v.kept ? 'Promise kept' : `I will ${vowText(v)}`}</b><span class="dim num">{Math.floor(vowAt(g, v) * 100)}{'\xa0'}%</span></span>
        <span style={{ display: 'block', marginTop: '4px' }}><Bar v={vowAt(g, v)} thin /></span>
      </span>
    </>
  );
  return onClick ? <button type="button" class="row" style={{ gap: '10px', width: '100%' }} onClick={onClick}>{row}</button> : <div class="row" style={{ gap: '10px' }}>{row}</div>;
}
/** The promise has come true, at once and not only at the end of the year. */
export function Kept({ v }: { v: Vow }) {
  const g = useGame();
  useEffect(() => later(() => {
    sfx('key');
    sfx('level');
    buzz('big');
  }, 620), []);
  return (
    <div class="moment r-home" role="dialog" aria-label="Promise kept">
      <div class="rays" aria-hidden="true" />
      <Confetti delay={700} n={110} />
      <div class="mid">
        <Deed v={v} y={(g.years[g.years.length - 1]?.y ?? FIRST) + 1} name={g.you.name} stamp="Kept" old />
        <h2 class="t24 w8" style={{ marginTop: '22px' }}>You kept your word</h2>
        <p class="t17 w7 gold num">+{v.xp} points</p>
      </div>
      <div class="ft"><Btn wide size="big" onClick={nextMoment}>Go on</Btn></div>
    </div>
  );
}

// ---------- the pages ----------
/** The line of your wealth from January to December, drawn from edge to edge. */
function Climb({ d }: { d: number[] }) {
  if (d.length < 2) return null;
  const lo = Math.min(...d);
  const hi = Math.max(...d);
  const at = d.map((v, i) => [(i / (d.length - 1)) * 100, 94 - (86 * (v - lo)) / Math.max(1, hi - lo)]);
  const p = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return (
    <div class="climb">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="hill" d={`${p}V100H0Z`} />
        <path class="ridge" d={p} pathLength={1} />
      </svg>
      <i style={{ top: `${at[at.length - 1][1]}%` }} />
    </div>
  );
}
function Eve({ y, now }: { y: Year; now: boolean }) {
  const n = y.y - FIRST;
  const a = y.worth[0];
  const b = y.worth[y.worth.length - 1];
  const more = b - a;
  return (
    <>
      <Fireworks />
      <div class="page">
        <p class="t17 w6">December 31</p>
        <h2 class="huge">{y.y}</h2>
        <p class="t17 w6">{NTH[n] ? `Your ${NTH[n]} year in business` : `Your year number ${n} in business`}</p>
        <Climb d={y.worth} />
        <div class="row between base">
          <span class="t15 dim">{now ? 'You are worth' : 'You were worth'}</span>
          <b class="t40 w8 num"><Num v={b} from={a} ms={1900} delay={500} tick /></b>
        </div>
        <p class="t15 dim right">
          {b >= a * 1.8 && a > 0 ? `${b >= a * 9.5 ? Math.round(b / a) : (b / a).toFixed(1).replace('.0', '')} times as much as in January` : more >= 0 ? `${money(more)} more than in January` : `${money(-more)} less than in January. The city is still there in the morning.`}
        </p>
      </div>
    </>
  );
}
const KIND: Record<Industry, string> = { coffee: 'Café', hotel: 'Hotel', taxi: 'Taxi garage', airline: 'Airline' };
const Rank = ({ p, n }: { p: YearPlace; n: number }) => (
  <div class="li slim">
    <b class="nth num">{n}</b>
    <Logo c={p} s={28} />
    <span class="grow cut w6">{SITE[p.site]?.name}</span>
    <b class={cx('num t14', p.profit < 0 && 'bad')}>{money(p.profit)}</b>
  </div>
);
function Best({ y }: { y: Year }) {
  const [p, ...rest] = y.places;
  const s = SITE[p.site];
  useEffect(() => {
    sfx('whoosh');
    return later(() => {
      city?.celebrate(p.site);
      sfx('good');
      buzz('good');
    }, 1700);
  }, []);
  return (
    <div class="page spread">
      <div class="over">
        <p class="t17 w6">{y.of > 1 ? 'Your address of the year' : 'Your address'}</p>
        <h2 class="t40 w8">{s?.name}</h2>
        <p class="t15 dim">{KIND[p.kind]} in {s ? AREAS[s.area].name : 'New York'}</p>
      </div>
      <div class="under">
        <div class="row" style={{ gap: '14px' }}>
          <span class="grow">
            <span class="t13 dim">{p.profit < 0 ? 'Lost' : 'Earned'} in {y.y}</span>
            <b class={cx('t40 w8 num', p.profit < 0 && 'bad')} style={{ display: 'block' }}><Num v={p.profit} from={0} ms={1400} delay={700} /></b>
          </span>
          <span style={{ display: 'grid', justifyItems: 'end', gap: '5px' }}>
            <Stars v={p.score} s={17} />
            {p.boss ? <span class="row t13" style={{ gap: '7px' }}>{p.boss.name}<Face f={p.boss.face} s={32} /></span> : <span class="t13 dim">Run by you</span>}
          </span>
        </div>
        {rest.length > 0 && <div class="list">{rest.map((q, i) => <Rank key={q.site} p={q} n={y.of > 4 && i === 2 ? y.of : i + 2} />)}</div>}
      </div>
    </div>
  );
}
const WHO: Record<Industry, string> = { coffee: 'guests in your cafés', hotel: 'nights in your hotels', taxi: 'rides in your cabs', airline: 'passengers on your aircraft' };
const ICON = { coffee: 'coffee', hotel: 'bed', taxi: 'taxi', airline: 'airplane-tilt' } as const;
function Sums({ y }: { y: Year }) {
  const kinds = (Object.keys(y.served) as Industry[]).sort((a, b) => (y.served[b] ?? 0) - (y.served[a] ?? 0));
  const small = ([[y.opened, 'new place', 'new places'], [y.hires, 'person hired', 'people hired'], [y.bought, 'company taken over', 'companies taken over'], [y.letters, 'letter answered', 'letters answered'], [y.goals, 'goal reached', 'goals reached']] as [number, string, string][]).filter(([n]) => n > 0);
  const [was, is] = y.rank;
  useEffect(() => {
    const off = Array.from({ length: 1 + kinds.length }, (_, i) => later(() => sfx('pop'), 500 + i * 170));
    return () => {
      for (const f of off) f();
    };
  }, []);
  return (
    <div class="page">
      <div class="under up">
        <div class="sum"><Icon n="coins" s={26} class="gold" /><p><b class={cx('num', y.earned < 0 && 'bad')}>{money(y.earned)}</b> {y.earned < 0 ? 'lost' : 'earned'} after tax</p></div>
        {kinds.map((k) => {
          const like = picture(k, y.served[k] ?? 0, y.y);
          return <div class="sum" key={k}><Icon n={ICON[k]} s={26} class="gold" /><p><b class="num">{people(y.served[k] ?? 0)}</b> {WHO[k]}{like && <small>{like}</small>}</p></div>;
        })}
        {small.length > 0 && <dl class="tally">{small.map(([n, one, many]) => <div key={one}><dt>{n === 1 ? one : many}</dt><dd class="num">{people(n)}</dd></div>)}</dl>}
        <p class="t15 w6 row" style={{ gap: '9px' }}><Icon n="ranking" s={22} class="gold" /><span>{is < was ? `Place ${is} on the rich list, up from ${was}` : is > was ? `Place ${is} on the rich list, down from ${was}` : `Place ${is} on the rich list, as a year ago`}</span></p>
      </div>
    </div>
  );
}
/** What became of the promise that you made a year ago. */
function Result({ y }: { y: Year }) {
  const g = useGame();
  const v = y.vow!;
  useEffect(() => later(() => {
    if (!v.kept) return;
    sfx('key');
    sfx('good');
    buzz('big');
  }, 620), []);
  return (
    <div class="page mid">
      {!!v.kept && <Confetti delay={650} n={70} />}
      <p class="t17 w6">You gave your word</p>
      <Deed v={v} y={y.y} name={g.you.name} stamp={v.kept ? 'Kept' : undefined} old />
      {v.kept ? <h2 class="t24 w8">And you kept it</h2> : (
        <div class="stack g2" style={{ width: 'min(300px, 100%)' }}>
          <h2 class="t24 w8">{vowAt(g, v) > 0.75 ? 'So close' : 'Not this time'}</h2>
          <Bar v={vowAt(g, v)} />
          <p class="t15 dim">{vowNow(g, v)}</p>
        </div>
      )}
    </div>
  );
}

type Page = 'eve' | 'best' | 'sums' | 'result' | 'vow';
/** The city plays along: night with snow, first light on one building, all your places in the morning. */
function scene(p: Page, y: Year, mine: string[]) {
  if (!city) return;
  // the city shows what is worth seeing in the space that the words leave
  const tall = (c: string) => document.querySelector(`.year .page .${c}`)?.clientHeight ?? 0;
  const high = tall('over') + 54;
  const low = tall('under') + 90;
  city.focusSite(null);
  if (p === 'eve') {
    city.sky = 'snow';
    city.setInset(0);
    city.setFilter(() => false);
    city.light(0.97, 1.5);
    city.flyTo(120, -120, 1.86, 1.5, () => city?.flyTo(330, 40, 1.8, 46));
  } else if (p === 'best') {
    const at = y.places[0].site;
    city.setFilter((q) => q.site === at);
    city.setInset(low - high);
    city.light(0.3, 2.6);
    city.focusSite(at, 4.4);
  } else if (p === 'sums') {
    city.setFilter((q) => !!q.mine);
    city.setInset(0);
    city.light(0.44, 1.6);
    if (mine.length) city.overlook(mine, 56, low - 30);
  } else {
    city.setFilter(() => false);
    city.setInset(0);
    city.light(0.36, 1.6);
    city.flyTo(300, 330, 1.85, 2.4, () => city?.flyTo(200, 200, 1.85, 40));
  }
}
export function YearEnd({ n }: { n: number }) {
  const g = useGame();
  const y = g.years[n];
  // the last year ends in a question, the ones before that only show what came of it
  const live = n === g.years.length - 1;
  // or is it only watched again?
  const now = live && g.week % 52 === 0;
  const pages = useMemo<Page[]>(() => (y ? ['eve', ...(y.places.length ? ['best' as const] : []), 'sums', ...(y.vow ? ['result' as const] : []), ...(live && (g.vows || g.vow) ? ['vow' as const] : [])] : []), []);
  const [i, setI] = useState(0);
  const page = pages[i];
  useEffect(() => {
    if (!y) return nextMoment();
    const c = city;
    const was = c && { x: c.cam.x, z: c.cam.z, zoom: c.cam.zoom };
    sfx('bell');
    return () => {
      if (!c || !was) return;
      c.sky = null;
      c.light(null, 1.2);
      c.setInset(0);
      c.focusSite(null);
      c.flyTo(was.x, was.z, was.zoom, 1.3);
      pickLens(lens.value);
    };
  }, []);
  useEffect(() => {
    if (y && page) scene(page, y, myUnits(g).map(({ u }) => u.site).filter((s) => s !== 'jfk'));
  }, [page]);
  if (!y || !page) return null;
  const go = () => (i < pages.length - 1 ? setI(i + 1) : nextMoment());
  const open = page === 'vow' && !!g.vows;
  const body: Record<Page, () => ComponentChildren> = {
    eve: () => <Eve y={y} now={now} />, best: () => <Best y={y} />, sums: () => <Sums y={y} />, result: () => <Result y={y} />,
    vow: () => (
      <div class="page mid">
        {g.vows ? <Choice y={y.y + 1} onSigned={() => {}} onNone={() => { run((gg) => pledge(gg, null), null); nextMoment(); }} /> : <Signed y={y.y + 1} />}
      </div>
    ),
  };
  return (
    <div class={cx('moment clear year r-home', `at-${page}`)} role="dialog" aria-label={`${y.y} in review`}>
      <div class="steps" aria-hidden="true">{pages.map((p, k) => <i key={p} class={k <= i ? 'on' : ''} />)}</div>
      <IconBtn n="x" label="Close" bare onClick={() => { sfx('close'); nextMoment(); }} />
      <div class="leaf" key={page}>{body[page]()}</div>
      {!open && <div class="ft"><Btn wide size="big" onClick={go}>{i < pages.length - 1 ? 'Go on' : now ? `Start ${y.y + 1}` : 'Back to the city'}</Btn></div>}
    </div>
  );
}
/** Opens the review of a past year from another screen. */
export function replay(n: number) {
  toMap();
  setTimeout(() => cheer({ k: 'year', n }), calm() ? 20 : 260);
}
