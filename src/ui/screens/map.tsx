/** What lies over the city: company card, date, goals, the big button. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { sfx } from '../../audio/sound';
import type { Glyph } from '../../data/glyphs';
import { PHASE_NAMES, PHASE_NOTES } from '../../sim/economy';
import { aim, levelXp, titleOf } from '../../sim/goals';
import { cap } from '../../sim/market';
import { mine } from '../../sim/own';
import { dateOf, money, pct, waiting } from '../../sim/say';
import { worth } from '../../sim/wealth';
import type { Weather } from '../../sim/types';
import { city, type Lens, promising, troubled } from '../../app/city';
import { lens, pickLens } from '../../app/go';
import { buzz } from '../../app/haptics';
import { busy, focusOf, moments, myUnits, playWeek, rush, rushWeeks } from '../../app/play';
import { back, bump, layers, room, sheet, useGame } from '../../app/state';
import { Bar, Btn, cx, Delta, H, Icon, Li, Logo, Num, Ring } from '../kit/base';
import { Face } from '../kit/face';
import { Sheet } from '../kit/shell';
import { Line } from '../kit/charts';
import { Coach } from './coach';

export const SKY: Record<Weather, Glyph> = { clear: 'sun', cloud: 'cloud-sun', rain: 'cloud-rain', snow: 'cloud-snow' };
const SKY_NAME: Record<Weather, string> = { clear: 'Clear', cloud: 'Cloudy', rain: 'Rain', snow: 'Snow' };

export function Hud() {
  const g = useGame();
  const c = focusOf(g);
  const d = dateOf(g.week);
  const goal = aim(g);
  const open = layers.value.some((l) => !l.out && l.k !== 'site') || moments.value.length > 0;
  const covered = layers.value.some((l) => !l.out);
  const mail = g.inbox.filter((m) => !m.read || (m.opts && !m.done)).length;
  const wait = waiting(g).length;
  const op = c ? (c.wkOp[c.wkOp.length - 1] ?? 0) : 0;
  const perk = !!g.you.offer?.length;
  if (busy.value) return <Sweep />;
  return (
    <div class={cx('hud', open && 'off')} aria-hidden={open}>
      <button type="button" class="co glass" onClick={() => sheet('switch')} aria-label={c ? `${c.name}, ${money(c.books.cash)}. Change company` : 'Your account'}>
        {c ? <Logo c={c} s={44} /> : <Face f={g.you.face} s={44} />}
        <span class="grow">
          <b class="cut">{c?.name ?? g.you.name}</b>
          <strong class={c && c.books.cash < 0 ? 'bad' : ''}><Num v={c ? c.books.cash : g.you.cash} /></strong>
        </span>
        {!!op && <span class="t12 w6"><Delta v={op} /></span>}
      </button>
      <button type="button" class="day glass" onClick={() => sheet('economy')} aria-label={`${d.long}. ${SKY_NAME[g.weather]}. ${PHASE_NAMES[g.eco.phase]}`}>
        <Icon n={SKY[g.weather]} s={24} class="gold" />
        <span>
          <b>{d.month.slice(0, 3)} {d.year}</b>
          <span>Week {d.nth}</span>
        </span>
      </button>
      {goal && !covered && (
        <button type="button" class="goal glass" onClick={() => room('career')}>
          <Icon n={goal.icon} s={20} class="gold" />
          <b>{goal.name}</b>
          <Bar v={goal.at(g)} thin />
        </button>
      )}
      {!covered && (
        <div class="side">
          <button type="button" class="ib" id="hud-mail" aria-label={`Letters${mail ? `, ${mail} new` : ''}`} onClick={() => room('inbox')}>
            <Icon n="envelope-simple" s={24} />
            {mail > 0 && <span class="dot">{mail}</span>}
          </button>
          {perk && (
            <button type="button" class="ib" aria-label="Choose a new ability" onClick={() => sheet('perk')}>
              <Icon n="star-four" s={24} class="gold" />
              <span class="dot">1</span>
            </button>
          )}
        </div>
      )}
      {!covered && (
        <div class="low">
          {lens.value !== 'all' && (
            <button type="button" class="tidbit glass" onClick={() => { pickLens('all'); sfx('tab'); }}>
              {lens.value === 'marked' ? 'Show all addresses' : <>{LENSES.find((l) => l.id === lens.value)?.name}{['free', 'coffee', 'hotel', 'taxi'].includes(lens.value) && (promising.value > 0 ? <span class="row good" style={{ gap: '4px' }}><Icon n="trend-up" s={16} />pay off</span> : <span class="dim">none promising</span>)} <Icon n="x" s={14} /></>}
            </button>
          )}
          <Coach />
        </div>
      )}
      {!covered && (
        <div class="deck">
          <button type="button" class="side-btn" onClick={() => sheet('lens')}>
            <Icon n="map-trifold" s={25} />
            Map
          </button>
          <NextWeek wait={wait} />
          <button type="button" class="side-btn" id="hud-menu" onClick={() => sheet('menu')}>
            <Icon n="squares-four" s={25} />
            Office
          </button>
        </div>
      )}
    </div>
  );
}

/** Tap for one week, hold to let the weeks run. */
export function NextWeek({ wait = 0, label = 'Next week' }: { wait?: number; label?: string }) {
  const [held, setHeld] = useState(false);
  const t = useRef(0);
  const down = useRef(false);
  const ran = useRef(false);
  useEffect(() => () => clearTimeout(t.current), []);
  const stop = () => {
    clearTimeout(t.current);
    down.current = false;
    setHeld(false);
  };
  return (
    <button
      type="button"
      id="next"
      class={cx('next', held && 'held')}
      disabled={busy.value}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        buzz('key');
        down.current = true;
        ran.current = false;
        setHeld(true);
        window.addEventListener('pointerup', () => { down.current = false; }, { once: true });
        window.addEventListener('pointercancel', () => { down.current = false; }, { once: true });
        t.current = window.setTimeout(() => {
          if (!down.current) return;
          ran.current = true;
          setHeld(false);
          sfx('whoosh');
          void rushWeeks(() => down.current);
        }, 480);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onClick={() => {
        if (ran.current) return;
        sfx('key');
        void playWeek();
      }}
    >
      <Icon n={wait ? 'envelope-simple-open' : 'sun-horizon'} s={24} />
      <span>{label}{wait > 0 && <span class="t12 w6" style={{ display: 'block', opacity: 0.8, letterSpacing: 0 }}>{wait === 1 ? '1 letter waits' : `${wait} letters wait`}</span>}</span>
    </button>
  );
}
function Sweep() {
  const [d, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => Math.min(6, x + 1)), rush.value ? 100 : 290);
    return () => clearInterval(t);
  }, []);
  return (
    <div class="sweep" role="status">
      <b class="t17">{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d]}{rush.value > 1 && ` · ${rush.value} weeks`}</b>
      <ol>{[0, 1, 2, 3, 4, 5, 6].map((i) => <li key={i} class={i <= d ? 'on' : ''} />)}</ol>
    </div>
  );
}

const LENSES: { id: Lens; name: string; icon: Glyph }[] = [
  { id: 'all', name: 'Everything', icon: 'stack' }, { id: 'mine', name: 'My places', icon: 'crown-simple' }, { id: 'free', name: 'Free addresses', icon: 'key' },
  { id: 'rivals', name: 'Competitors', icon: 'binoculars' }, { id: 'coffee', name: 'Shops', icon: 'coffee' }, { id: 'hotel', name: 'Hotel lots', icon: 'bed' },
  { id: 'taxi', name: 'Garages', icon: 'taxi' }, { id: 'office', name: 'Offices', icon: 'building-office' },
];
export function LensSheet() {
  return (
    <Sheet tone="r-city" title="Show on the map" label="Map layers">
      <div class="tiles" role="radiogroup" aria-label="Map layers">
        {LENSES.map((l) => (
          <button type="button" key={l.id} role="radio" aria-checked={lens.value === l.id} class="tile lens" onClick={() => { pickLens(l.id); sfx('tab'); buzz('tap'); back(); }}>
            <Icon n={l.icon} s={28} />
            {l.name}
          </button>
        ))}
        <button type="button" class="tile" onClick={() => { back(); city?.flyTo(150, 40, 2.4); }}>
          <Icon n="crosshair" s={28} />
          Back to Midtown
        </button>
      </div>
    </Sheet>
  );
}

export function MenuSheet() {
  const g = useGame();
  const red = myUnits(g).filter(({ c, u }) => troubled(g, c, u)).length;
  const items: { k: string; name: string; icon: Glyph; dot?: number; id?: string }[] = [
    { k: 'places', name: 'My places', icon: 'storefront', dot: red },
    { k: 'empire', name: 'My companies', icon: 'tree-structure' },
    { k: 'market', name: 'Stock exchange', icon: 'chart-line-up' },
    { k: 'bank', name: 'Bank', icon: 'bank' },
    { k: 'home', name: 'Home', icon: 'house-line' },
    { k: 'career', name: 'Career', icon: 'trophy', dot: g.you.offer?.length ? 1 : 0 },
    { k: 'ranks', name: 'Rankings', icon: 'ranking' },
    { k: 'papers', name: 'Newspaper', icon: 'newspaper' },
    { k: 'settings', name: 'Settings', icon: 'gear-six' },
  ];
  const xp0 = levelXp(g.you.level);
  const xp1 = levelXp(g.you.level + 1);
  return (
    <Sheet tone="r-city" label="Office">
      <button type="button" class="panel" onClick={() => { back(); room('career'); }}>
        <div class="row" style={{ gap: '14px' }}>
          <Ring v={(g.you.xp - xp0) / (xp1 - xp0)} s={62} w={5}><Face f={g.you.face} s={48} /></Ring>
          <div class="grow">
            <b class="t17 w7">{g.you.name}</b>
            <div class="t13 dim">Level {g.you.level}, {titleOf(g.you.level)}</div>
          </div>
          <div class="right">
            <div class="t12 dim3 w6">Net worth</div>
            <b class="t20 w7 num">{money(worth(g))}</b>
          </div>
        </div>
      </button>
      <div class="tiles">
        {items.map((i) => (
          <button type="button" key={i.k} id={`menu-${i.k}`} class="tile" onClick={() => { back(); room(i.k); }}>
            <Icon n={i.icon} s={31} />
            {i.name}
            {!!i.dot && <span class="dot">{i.dot}</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Choose which company the corner of the map shows. */
export function SwitchSheet() {
  const g = useGame();
  const own = mine(g).sort((a, b) => cap(g, b) - cap(g, a));
  const f = focusOf(g);
  return (
    <Sheet tone="r-city" title="Your companies" sub="Every company has its own bank account. So do you.">
      <div class="list">
        {own.map((c) => (
          <Li key={c.id} onClick={() => { g.focus = c.id; bump(); back(); room(c.ext || (!c.units.length && c.sector !== 'holding') ? 'company' : 'hq', c.id); }}>
            <Logo c={c} s={42} />
            <span class="grow">
              <b class="cut" style={{ display: 'block' }}>{c.name}</b>
              <span class="t13 dim">{c.units.length ? `${c.units.length} ${c.units.length === 1 ? 'place' : 'places'}, worth ${money(cap(g, c))}` : `Worth ${money(cap(g, c))}`}</span>
            </span>
            <span class="right">
              <b class={cx('num', c.books.cash < 0 && 'bad')} style={{ display: 'block' }}>{money(c.books.cash)}</b>
              <span class="t12"><Delta v={c.wkOp[c.wkOp.length - 1] ?? 0} /></span>
            </span>
          </Li>
        ))}
        <Li onClick={() => { back(); room('home'); }}>
          <Face f={g.you.face} s={42} />
          <span class="grow">
            <b style={{ display: 'block' }}>{g.you.name}, private</b>
            <span class="t13 dim">Worth {money(worth(g))}</span>
          </span>
          <b class="num">{money(g.you.cash)}</b>
        </Li>
      </div>
      <Btn kind="dark" icon="plus" wide onClick={() => { back(); sheet('found'); }}>Start another company</Btn>
      {f && own.length > 1 && (
        <>
          <H>Shown on the map</H>
          <div class="row" style={{ flexWrap: 'wrap' }}>
            {own.map((c) => (
              <button type="button" key={c.id} aria-label={`Show ${c.name}`} aria-pressed={c.id === f.id} style={{ borderRadius: 'var(--r-panel)', padding: '3px', boxShadow: c.id === f.id ? '0 0 0 2px var(--accent)' : 'none' }} onClick={() => { g.focus = c.id; bump(); sfx('tab'); }}>
                <Logo c={c} s={40} />
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

export function EconomySheet() {
  const g = useGame();
  const e = g.eco;
  const d = dateOf(g.week);
  const buzzing = Object.entries(g.buzz).filter(([, b]) => b && b.until >= g.week);
  const feel = (v: number) => (v > 1.04 ? 'High' : v < 0.96 ? 'Low' : 'Usual');
  return (
    <Sheet tone="r-city" title={`${d.month} ${d.year}`} sub={`Week ${d.nth} of the month, week ${(g.week % 52) + 1} of the year`} left={<Icon n={SKY[g.weather]} s={34} class="gold" />}>
      <div class="panel stitch">
        <b class="t20 w7">{PHASE_NAMES[e.phase]}</b>
        <p class="dim t14" style={{ marginTop: '2px' }}>{PHASE_NOTES[e.phase]}</p>
      </div>
      <div class="list" style={{ padding: '4px 14px' }}>
        <div class="kv"><span class="dim">Weather next week</span><span class="w6">{SKY_NAME[g.nextWeather]}</span></div>
        <div class="kv"><span class="dim">Spending mood</span><span class="w6">{feel(e.conf)}</span></div>
        <div class="kv"><span class="dim">Visitors in the city</span><span class="w6">{feel(e.tour)}</span></div>
        <div class="kv"><span class="dim">Bank rate</span><span class="w6">{pct(e.rate, 1)}</span></div>
        <div class="kv"><span class="dim">Fuel price</span><span class="w6">{feel(e.fuel)}</span></div>
        <div class="kv"><span class="dim">Coffee beans</span><span class="w6">{feel(e.beans)}</span></div>
        <div class="kv"><span class="dim">Taxi permit</span><span class="w6">{money(e.permit)}</span></div>
      </div>
      {buzzing.length > 0 && (
        <>
          <H>On in the city</H>
          <div class="list">
            {buzzing.map(([id, b]) => (
              <Li key={id}>
                <Icon n="confetti" s={22} class="gold" />
                <span class="grow"><b>{b!.label}</b><span class="t13 dim" style={{ display: 'block' }}>Until {dateOf(b!.until).long}</span></span>
                <span class={cx('w7', b!.v > 0 ? 'good' : 'bad')}>{b!.v > 0 ? '+' : ''}{pct(b!.v)}</span>
              </Li>
            ))}
          </div>
        </>
      )}
      <H side="one share of the 500 largest firms">City index</H>
      <div class="panel"><Line d={e.fundPx.slice(-104)} label="City index" name={(i) => `${e.fundPx.slice(-104).length - 1 - i} weeks ago`} fmt={(v) => `$${v.toFixed(1)}`} ends={['Two years ago', 'Now']} /></div>
    </Sheet>
  );
}
