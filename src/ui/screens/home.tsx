/** Your private life: what you are worth, where you live, what stands on the shelf, what you gave away. */
import { useState } from 'preact/hooks';
import { city } from '../../app/city';
import { back, room, run, sheet, toast, toMap, useGame } from '../../app/state';
import { GIFTS } from '../../city/gifts';
import { AREAS, SITE } from '../../city/grid';
import { homeShot } from '../../scenes/make';
import { buyHome, buyItem, give, moveHome, sellHome, sellItem } from '../../sim/actions';
import { HOME, HOMES, ITEM, ITEMS, PROJECT, PROJECTS } from '../../sim/data/life';
import { titleOf } from '../../sim/goals';
import { mine } from '../../sim/own';
import { dateOf, money, pct, weeks } from '../../sim/say';
import type { Game } from '../../sim/types';
import { homePrice, itemValue, livingCost, worthParts } from '../../sim/wealth';
import { ask } from '../kit/ask';
import { Btn, cx, Delta, H, Icon, KV, Li, Num, Seg } from '../kit/base';
import { Line, Parts } from '../kit/charts';
import { tints } from '../kit/face';
import { Move } from '../kit/firms';
import { Facts } from '../kit/parts';
import { Meet } from './coach';
import { Room, Sheet, type TabDef, useTab } from '../kit/shell';
import { Picture } from '../scene/scene';

export function HomeRoom() {
  const g = useGame();
  const tabs: TabDef[] = [
    { id: 'home', name: 'Home', icon: 'couch' },
    { id: 'homes', name: 'Move', icon: 'house-line' },
    { id: 'things', name: 'Collect', icon: 'gift' },
    { id: 'city', name: 'Give', icon: 'hand-heart' },
  ];
  const tab = useTab(tabs);
  const h = HOME[g.you.home];
  return (
    <Room tone="r-home" title={tab === 'home' ? h.name : { homes: 'Homes in New York', things: 'Things you own', city: 'Gifts to the city' }[tab]!} sub={tab === 'home' ? `${g.you.name}, ${titleOf(g.you.level).toLowerCase()}` : `${money(g.you.cash)} in your account`} tabs={tabs}>
      {tab === 'home' && <Mine g={g} />}
      {tab === 'homes' && <Homes g={g} />}
      {tab === 'things' && <Things g={g} />}
      {tab === 'city' && <Gifts g={g} />}
    </Room>
  );
}
const View = ({ g, id }: { g: Game; id: string }) => {
  const t = tints(g.you.face);
  return <Picture k={[id, g.you.items.join(), g.you.face].join()} make={() => homeShot(id, g.you.items, t.skin, t.hair)} />;
};

const SPANS = [{ id: 'y', name: '1 year', w: 52 }, { id: 't', name: '3 years', w: 156 }, { id: 'x', name: 'All', w: 0 }] as const;
function Mine({ g }: { g: Game }) {
  const [r, setR] = useState<(typeof SPANS)[number]['id']>('y');
  const p = worthParts(g);
  const w = SPANS.find((x) => x.id === r)!.w;
  const d = w ? [...g.you.worth.slice(-w), p.total] : [...g.you.worthL, p.total];
  const step = w ? 1 : 4;
  const was = d[0];
  const at = (i: number) => dateOf(Math.max(0, g.week - (d.length - 1 - i) * step)).short;
  const live = livingCost(g);
  const i = g.you.incomePrev;
  const left = i.pay + i.div - live;
  const last = Math.floor(g.you.cash / -left);
  // a company that could pay you, but nobody has asked it to
  const payer = mine(g).filter((c) => c.units.length && !c.ext && !c.salary).sort((a, b) => b.books.cash - a.books.cash)[0];
  return (
    <>
      <View g={g} id={g.you.home} />
      <Meet k="home" />
      <div class="pad">
        <div class="lead">
          <div class="grow">
            <span class="t13 dim w6">You are worth</span>
            <div class="t40 w8 num" style={{ lineHeight: 1.05 }}><Num v={p.total} /></div>
          </div>
          <span class="right t14">{was > 0 && <Move v={p.total / was - 1} />}<span class="t12 dim" style={{ display: 'block' }}>since {at(0)}</span></span>
        </div>
        <Line d={d} label="Your fortune" name={at} tone={p.total < was ? 'bad' : 'good'} ends={d.length > 1 ? [at(0), 'Today'] : undefined} />
        <Seg label="Time span" v={r} onPick={setR} items={SPANS} />
        <div class="panel">
          <Parts
            d={[{ name: 'Companies and shares', v: p.shares, c: 0 }, { name: 'Cash', v: p.cash, c: 3 }, { name: 'Index fund', v: p.fund, c: 2 }, { name: 'Homes', v: p.homes, c: 1 }, { name: 'Collection', v: p.items, c: 4 }]}
            total={<>{p.debt > 0 && <KV k="Mortgage" v={money(-p.debt)} />}<KV sum k="Together" v={money(p.total)} /></>}
          />
        </div>
        <H>Your account last week</H>
        <div class="panel">
          <KV k="Salaries after tax" v={money(i.pay)} />
          <KV k="Dividends" v={money(i.div)} />
          <KV k="Living in this home" v={money(-live)} />
          <KV sum k="Left over" v={<Delta v={left} zero="$0" />} />
        </div>
        {left < 0 && payer && (
          <Li onClick={() => room('hq', payer.id, 'money')}>
            <Icon n="hand-coins" s={26} class="gold" />
            <span class="grow"><b>Pay yourself a salary</b><span class="t13 dim" style={{ display: 'block' }}>{last < 1 ? 'Your account is empty. You live on noodles.' : `Your account lasts for ${weeks(last)} like this`}</span></span>
          </Li>
        )}
        <div class="two">
          <Btn kind="dark" icon="crown-simple" onClick={() => room('ranks')}>Rich list</Btn>
          <Btn kind="dark" icon="briefcase" onClick={() => room('market', undefined, 'mine')}>My shares</Btn>
        </div>
      </div>
    </>
  );
}

function Homes({ g }: { g: Game }) {
  const [at, setAt] = useState(() => HOMES.find((h) => !g.you.homes.includes(h.id))?.id ?? g.you.home);
  const h = HOME[at];
  const own = g.you.homes.includes(at);
  const here = g.you.home === at;
  const x = homePrice(g, at);
  const poor = !own && g.you.cash < x;
  return (
    <>
      <View g={g} id={at} />
      <div class="pad">
        <div class="shelf" role="radiogroup" aria-label="Homes">
          {HOMES.map((q) => (
            <button type="button" role="radio" aria-checked={q.id === at} key={q.id} class="card house" onClick={() => run(() => { setAt(q.id); }, 'tab')}>
              <b>{q.name}</b>
              <span class="t12 dim">{AREAS[SITE[q.site].area].name}</span>
              <span class={cx('t13 w7', g.you.homes.includes(q.id) ? 'good' : g.you.cash >= homePrice(g, q.id) ? 'gold' : 'dim3')}>{g.you.home === q.id ? 'You live here' : g.you.homes.includes(q.id) ? 'Yours' : money(homePrice(g, q.id))}</span>
            </button>
          ))}
        </div>
        <p class="t15">{h.note}</p>
        <Facts items={[['Price', x ? money(x) : 'rented'], ['Costs a week', money(own && !here ? h.run * 0.35 : h.run)], ['Room for', `${h.slots} things`]]} />
        {here ? (
          <p class="panel tight goodish row t14"><Icon n="house-line" s={22} class="good" /><span class="grow">You live here.</span></p>
        ) : own ? (
          <Btn wide size="big" icon="house-line" onClick={() => run((gg) => moveHome(gg, at), 'good') && toast(`Welcome to the ${h.name.toLowerCase()}`, 'good')}>Move in</Btn>
        ) : (
          <Btn
            wide size="big" icon="key" disabled={poor} sub={poor ? `${money(x - g.you.cash)} missing` : undefined} sound={null}
            onClick={() => ask({ tone: 'r-home', title: `Buy ${h.name}?`, body: `${money(x)} from your account, and ${money(h.run)} a week for keeping it.${g.you.home !== 'home0' ? ' Your old home stays yours until you sell it.' : ''}`, yes: 'Get the keys', icon: 'key', go: () => run((gg) => buyHome(gg, at), 'sign') && toast('The keys are yours', 'good') })}
          >
            {poor ? 'Too expensive for now' : `Buy for ${money(x)}`}
          </Btn>
        )}
        {own && at !== 'home0' && <Btn kind="quiet" size="small" onClick={() => ask({ tone: 'r-home', title: `Sell ${h.name}?`, body: `A buyer pays ${money(x * 0.96)}.`, yes: 'Sell', bad: true, go: () => run((gg) => sellHome(gg, at), 'cash') })}>Sell for {money(x * 0.96)}</Btn>}
        <div class="list">
          <Li onClick={() => room('bank', 'bank2', 'private')}><Icon n="bank" s={24} class="gold" /><span class="grow"><b>Mortgage</b><span class="t13 dim" style={{ display: 'block' }}>Kings County Savings lends up to 60 % of your homes</span></span></Li>
          <Li onClick={() => { toMap(); city?.flyTo(SITE[h.site].x, SITE[h.site].z, 3, 1.1); }}><Icon n="map-trifold" s={24} class="gold" /><span class="grow"><b>Show it on the map</b><span class="t13 dim" style={{ display: 'block' }}>{AREAS[SITE[h.site].area].name}</span></span></Li>
        </div>
      </div>
    </>
  );
}

function Things({ g }: { g: Game }) {
  const slots = HOME[g.you.home].slots;
  const have = g.you.items.length;
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">At home</span>
          <div class="t24 w8">{have} of {slots} places taken</div>
        </div>
        <span class="pips wide" aria-hidden="true">{Array.from({ length: slots }, (_, i) => <i key={i} class={i < have ? 'on' : ''} />)}</span>
      </div>
      <div class="picks">
        {ITEMS.map((i) => {
          const own = g.you.items.includes(i.id);
          return (
            <button type="button" key={i.id} class={cx('thing', own && 'own')} onClick={() => sheet('item', i.id)}>
              <span class="art" style={lit(i.id)} />
              <b>{i.name}</b>
              <span class={cx('t13 w7', own ? 'good' : g.you.cash >= i.price ? 'gold' : 'dim3')}>{own ? 'Yours' : money(i.price)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
/** The thing under a lamp, so that black lacquer is visible on a dark card. */
function lit(id: string) {
  return { backgroundImage: `url(./art/item-${id}.webp), radial-gradient(closest-side, var(--lamp), transparent)` };
}
/** One thing to look at, buy or sell. */
export function ItemSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const i = ITEM[id];
  if (!i) return null;
  const own = g.you.items.includes(id);
  const full = g.you.items.length >= HOME[g.you.home].slots;
  const poor = g.you.cash < i.price;
  const got = itemValue(g, id) * 0.92;
  return (
    <Sheet
      tone="r-home" title={i.name} sub={own ? `Worth ${money(itemValue(g, id))} today` : money(i.price)}
      foot={
        own ? (id === 'dog' ? <Btn wide size="big" icon="heart" onClick={() => run(() => { toast('Good dog.', 'good'); }, 'pop')}>Scratch behind the ears</Btn> : <Btn wide kind="dark" onClick={() => { if (run((gg) => sellItem(gg, id), 'cash')) back(); }}>Sell for {money(got)}</Btn>)
          : <Btn wide size="big" icon="gift" disabled={poor || full} sub={full ? 'Your home is full' : poor ? `${money(i.price - g.you.cash)} missing` : undefined} sound={null} onClick={() => { if (run((gg) => buyItem(gg, id), 'cash')) { back(); toast(`${i.name}: delivered`, 'good'); } }}>Buy for {money(i.price)}</Btn>
      }
    >
      <div class="showcase" style={lit(id)} />
      <p class="t17">{i.note}</p>
      {i.price >= 2000 && <p class="t14 dim row"><Icon n={i.drift > 0 ? 'trend-up' : i.drift < 0 ? 'trend-down' : 'scales'} s={18} class={i.drift > 0 ? 'good' : 'dim3'} />{i.drift > 0 ? `Gains about ${pct(i.drift)} of its value every year` : i.drift < 0 ? `Loses about ${pct(-i.drift)} of its value every year` : 'Keeps its value'}</p>}
    </Sheet>
  );
}

function Gifts({ g }: { g: Game }) {
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">You gave New York</span>
          <div class="t40 w8 num" style={{ lineHeight: 1.05 }}>{money(g.you.gave)}</div>
        </div>
        <Icon n="hand-heart" s={54} class="gold" />
      </div>
      <p class="t14 dim">What you give stays on the map for good. The streets around it get busier, and people think better of your companies.</p>
      {PROJECTS.map((p) => {
        const done = g.projects.includes(p.id);
        return (
          <button type="button" class="gift" key={p.id} onClick={() => sheet('gift', p.id)}>
            <span class="art" style={{ backgroundImage: `url(./art/gift-${p.id}.webp)` }} />
            <span class="cap">
              <span class="grow"><b class="t17">{p.name}</b><span class="t13 dim">{p.gives}</span></span>
              <b class={cx('num', done ? 'good' : g.you.cash >= p.price ? 'gold' : 'dim3')}>{done ? <Icon n="check-circle" s={24} /> : money(p.price)}</b>
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function GiftSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const p = PROJECT[id];
  if (!p) return null;
  const done = g.projects.includes(id);
  const poor = g.you.cash < p.price;
  const at = GIFTS[id];
  const show = () => { toMap(); city?.flyTo(at.x - 6, at.z - 6, 5.2, 1.3); };
  return (
    <Sheet
      tone="r-home" title={p.name} sub={done ? 'A gift from you' : money(p.price)}
      foot={done ? <Btn wide size="big" icon="map-trifold" onClick={show}>Show it on the map</Btn> : (
        <Btn wide size="big" icon="hand-heart" disabled={poor} sub={poor ? `${money(p.price - g.you.cash)} missing` : undefined} sound={null} onClick={() => { if (run((gg) => give(gg, id), 'cash')) { show(); setTimeout(() => city?.celebrate(id), 1300); toast(`${p.name}: the city says thank you`, 'good'); } }}>Give {money(p.price)}</Btn>
      )}
    >
      <div class="showcase wide" style={{ backgroundImage: `url(./art/gift-${id}.webp)` }} />
      <p class="t17">{p.note}</p>
      <p class="panel tight row t14"><Icon n="users-three" s={22} class="gold" /><span class="grow">{p.gives}</span></p>
    </Sheet>
  );
}
