/** What you see after a tap on an address that is not yours. */
import { back, room, sheet, useGame } from '../../app/state';
import { tenant } from '../../app/play';
import { AREAS, SITE } from '../../city/grid';
import type { Glyph } from '../../data/glyphs';
import { deal, rentFor } from '../../sim/actions';
import { landOf } from '../../sim/core';
import { HOME } from '../../sim/data/life';
import { WORDS } from '../../sim/data/offers';
import { crowd, menuSlots, score } from '../../sim/eval';
import { bossOf, live, mine, yours } from '../../sim/own';
import { holderName } from '../../sim/market';
import { avg } from '../../sim/core';
import { dateOf, money } from '../../sim/say';
import type { Game, Industry } from '../../sim/types';
import { homePrice } from '../../sim/wealth';
import { firmFor, glance } from '../../sim/plan';
import { Btn, cx, Icon, Li, Logo, Stars } from '../kit/base';
import { AreaTraits, aUnit, Facts, KIND_ICON, neighbours, Ratings, TONE } from '../kit/parts';
import { Sheet } from '../kit/shell';
import { lesson } from '../../sim/coach';
import { usePoint } from './coach';

const KIND: Record<string, Industry> = { shop: 'coffee', lot: 'hotel', garage: 'taxi', airport: 'airline' };
/** Who could walk in: a real number, so that a quiet corner of Times Square still beats a busy one in Harlem. */
const people = (id: string) => (Math.round(crowd(id) / 50) * 50).toLocaleString('en-US');
/** Numbers of rivals are only known after a walk through the area or with a good eye. */
export const seesNumbers = (g: Game, site: string) => g.you.perks.includes('numbers') || (g.flags[`eyes_${SITE[site].area}`] ?? -1) >= g.week;

export function SiteSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const s = SITE[id];
  const a = AREAS[s.area];
  const t = tenant(g, id);
  usePoint(s.kind === 'shop' && !t && lesson(g)?.id === 'pick' ? 'plan' : undefined);
  if (s.kind === 'airport') return <Airport />;
  if (s.kind === 'home') return <HomeSale id={id} />;
  if (t) {
    const { c, u } = t;
    const boss = bossOf(g, c.id);
    const tone = u ? TONE[u.kind] : 'r-hq';
    return (
      <Sheet
        clear tone={tone} title={c.name} left={<Logo c={c} s={48} />}
        sub={u ? `${aUnit(u.kind).replace(/^./, (x) => x.toUpperCase())}, ${s.name}` : `Head office, ${s.name}`}
        foot={<Btn wide icon="magnifying-glass" onClick={() => room('company', c.id)}>Look at the company</Btn>}
      >
        {c.ai && <p class="dim">{c.ai.tagline}</p>}
        {u && (
          <div class="panel">
            <div class="row between" style={{ marginBottom: '10px' }}>
              <Stars v={score(u)} s={19} />
              <span class="t13 dim">What guests say</span>
            </div>
            <Ratings kind={u.kind} v={u.r4} />
          </div>
        )}
        {u?.last && seesNumbers(g, id) ? (
          <Facts items={[[WORDS[u.kind].people, `${Math.round(u.last.vol).toLocaleString('en-US')} a week`], ['Earns', `${money(avg(u.hist.map((h) => h.p), 8))} a week`]]} />
        ) : (
          <p class="t13 dim3 row"><Icon n="eye-slash" s={16} />Walk through {a.name} to learn what they earn here.</p>
        )}
        <p class="t13 dim">{boss && boss !== c.id ? `Controlled by ${holderName(g, boss)}` : 'Many owners, nobody has the majority'}</p>
      </Sheet>
    );
  }
  if (s.kind === 'office') return <Office id={id} />;
  const kind = KIND[s.kind];
  const near = neighbours(g, id, kind);
  const look = glance(g, id, kind, firmFor(g, kind));
  const star = (g.flags[`mark_${id}`] ?? 0) > 0 && mine(g).every((c) => c.units.length < 3);
  const facts: [string, string][] = [];
  if (kind === 'hotel') facts.push(['Land', money(landOf(id))], ['Room for', `${s.size} rooms`], ['Travellers a week', people(id)]);
  else facts.push(['Rent a week', money(rentFor(g, id))], kind === 'coffee' ? ['Counter', `${menuSlots(s.size)} items`] : ['Room for', `${s.size} cars`], [kind === 'taxi' ? 'Rides a week' : 'People a week', people(id)]);
  return (
    <Sheet
      clear tone={TONE[kind]} title={s.name} sub={a.name} left={<span class="ib" style={{ width: '48px', height: '48px' }}><Icon n={KIND_ICON[kind]} s={26} class="gold" /></span>}
      foot={<Btn size="big" wide icon="key" id="plan-it" onClick={() => room('open', id)}>Plan a {aUnit(kind)}</Btn>}
    >
      {star && <p class="panel tight goodish row t14"><Icon n="star" s={18} class="gold" />Ruth marked this address for you.</p>}
      {deal(g, id) && <p class="panel tight goodish row t14"><Icon n="handshake" s={18} class="good" />Quick deal: 20 % less rent until {dateOf(g.flags[`deal_${id}`]).long}.</p>}
      <Facts items={facts} />
      <p class="dim t14">{a.blurb}</p>
      <AreaTraits site={id} />
      {near.length ? (
        <div class="row t13 dim">
          <span class="stackrow">{near.slice(0, 4).map(({ c, u }) => <Logo key={u.id} c={c} s={26} />)}</span>
          {near.length} {near.length === 1 ? WORDS[kind].unit : WORDS[kind].units} close enough to share the {WORDS[kind].people.toLowerCase()} with
        </div>
      ) : (
        <p class="t13 good row"><Icon n="check" s={16} />No {WORDS[kind].unit} close by. The corner would be yours.</p>
      )}
      <p class={cx('panel tight row t14', look.mood === 'good' && 'goodish')}>
        <Icon n={look.mood === 'good' ? 'trend-up' : look.mood === 'info' ? 'arrow-right' : 'trend-down'} s={20} class={look.mood === 'info' ? 'dim3' : look.mood} />
        <span class="grow">{look.t}</span>
      </p>
    </Sheet>
  );
}

function Office({ id }: { id: string }) {
  const g = useGame();
  const s = SITE[id];
  const own = mine(g).filter((c) => !c.ext);
  return (
    <Sheet clear tone="r-hq" title={s.name} sub={`Office space in ${AREAS[s.area].name}`} left={<span class="ib" style={{ width: '48px', height: '48px' }}><Icon n="building-office" s={26} class="gold" /></span>}>
      <Facts items={[['Rent', `${money(rentFor(g, id))} a week`], ['Room for', `${Math.round(s.size / 11) + 2} departments`], ['Moving in', money(18e3 + s.size * 420)]]} />
      <p class="dim t14">A head office is where people decide things for you: hiring, prices, advertising, new products and new locations.</p>
      <div class="list">
        {own.map((c) => (
          <Li key={c.id} onClick={() => sheet('move', id, c.id)}>
            <Logo c={c} s={38} />
            <span class="grow"><b class="cut" style={{ display: 'block' }}>{c.name}</b><span class="t13 dim">{c.hq.site ? `Now at ${SITE[c.hq.site].name}` : 'Works from the first location'}</span></span>
            <b class="t13 gold">{c.hq.site ? 'Move here' : 'Rent'}</b>
          </Li>
        ))}
      </div>
    </Sheet>
  );
}

function Airport() {
  const g = useGame();
  const air = live(g).filter((c) => c.sector === 'airline');
  return (
    <Sheet
      clear tone="r-airline" title="JFK International" sub="Sixty million travellers a year" left={<span class="ib" style={{ width: '48px', height: '48px' }}><Icon n="airplane-takeoff" s={26} class="gold" /></span>}
      foot={<Btn size="big" wide icon="airplane-tilt" onClick={() => room('open', 'jfk')}>Plan an airline</Btn>}
    >
      <p class="dim t14">Rent a gate, lease an aircraft and choose the cities. Your guests bring luggage: they need a ride, a bed and a coffee.</p>
      <Facts items={[['Licence', '$900k'], ['Gate', '$8,600 a week'], ['Start with about', '$2M']]} />
      <div class="list">
        {air.map((c) => (
          <Li key={c.id} onClick={() => room('company', c.id)}>
            <Logo c={c} s={36} />
            <span class="grow"><b class="cut" style={{ display: 'block' }}>{c.name}</b><span class="t13 dim">{c.units[0]?.kind === 'airline' ? `${c.units[0].cfg.planes.length} aircraft, ${Object.keys(c.units[0].cfg.routes).length} cities` : yours(g, c.id) ? 'Yours, still without an aircraft' : 'No aircraft at the moment'}</span></span>
          </Li>
        ))}
      </div>
    </Sheet>
  );
}

function HomeSale({ id }: { id: string }) {
  const g = useGame();
  const s = SITE[id];
  const h = HOME[id];
  const own = g.you.homes.includes(id);
  const x = homePrice(g, id);
  return (
    <Sheet
      clear tone="r-home" title={s.name} sub={AREAS[s.area].name} left={<span class="ib" style={{ width: '48px', height: '48px' }}><Icon n={'house-line' as Glyph} s={26} class="gold" /></span>}
      foot={<Btn size="big" wide icon="key" onClick={() => { back(); room('home', undefined, 'homes'); }}>{own ? 'Visit' : 'Look inside'}</Btn>}
    >
      <p class="dim">{h?.note ?? s.note}</p>
      <Facts items={[['Price', money(x)], ['Room for', `${h?.slots ?? 0} treasures`], [own ? 'Yours' : 'You have', own ? 'since you bought it' : money(g.you.cash)]]} />
    </Sheet>
  );
}
