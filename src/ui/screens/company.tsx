/** The page of any company: what it costs, who owns it, what it owns, and every way to get hold of it. */
import { useState } from 'preact/hooks';
import { cheer } from '../../app/play';
import { back, now, room, run, sheet, toast, useGame } from '../../app/state';
import { meet, spareOf, steer } from '../../sim/actions';
import { avg } from '../../sim/core';
import { floor, score } from '../../sim/eval';
import {
  affordable, askPrice, bidWait, canBid, cap, costOf, fair, merge, mergeBlock, mergePlan, moveStake, offerPrivate, onOffer, perShare, PRIVATE_SALE, propose, proposeChance, type Proposal, purse, sellPrivate, squeeze, tender, tenderVotes,
  trade, tradeQuote,
} from '../../sim/market';
import { childrenOf, interest, MARKET, mine, stake, votes, wouldLoop, YOU, yours } from '../../sim/own';
import { FIRM, TYCOON } from '../../sim/data/world';
import { WORDS } from '../../sim/data/offers';
import { dateOf, money, pct, weeks } from '../../sim/say';
import type { Company, Game, Industry } from '../../sim/types';
import { richList } from '../../sim/wealth';
import { ask } from '../kit/ask';
import { Bar, Btn, cx, Delta, Empty, H, Icon, KV, Li, Logo, Num, Seg, Stars } from '../kit/base';
import { Line } from '../kit/charts';
import { Face } from '../kit/face';
import { FirmRow, Move, Owner, ownerName, Owners, PayerPick, purses, quote, share, what, yearly } from '../kit/firms';
import { Facts } from '../kit/parts';
import { Room, Sheet } from '../kit/shell';
import { Dial } from '../kit/slider';
import { STANCES } from './hq';
import { look } from '../../app/go';

interface P {
  g: Game;
  c: Company;
}
/** You and the companies that you run, as far as they hold shares of this one. */
const pockets = (g: Game, c: Company) => Object.keys(c.holders).filter((h) => c.holders[h] >= 0.5 && (h === YOU || yours(g, h))).sort((a, b) => c.holders[b] - c.holders[a]);
/** Runs a deal and celebrates when it brings the majority. */
export function grab(id: string, f: (g: Game) => string | null, sound: 'cash' | 'sign' = 'cash'): boolean {
  const had = yours(now(), id);
  if (!run(f, sound)) return false;
  const c = now().cos[id];
  if (!had && yours(now(), id)) {
    cheer({ k: 'win', title: `${c.name} is yours`, text: c.ext ? `${FIRM[id]?.gives ?? 'It joins your group'}. That counts for every company you run.` : `You have the majority. ${c.ceo ? `${c.ceo.name} runs it for you.` : 'The keys are on your desk.'}` });
  }
  return true;
}

const RANGES = [{ id: 'q', name: '3 months', w: 13 }, { id: 'y', name: '1 year', w: 52 }, { id: 't', name: '3 years', w: 156 }, { id: 'x', name: 'All', w: 0 }] as const;
export function PriceChart({ c, one }: { c: Company; one?: boolean }) {
  const [r, set] = useState<(typeof RANGES)[number]['id']>('y');
  const g = useGame();
  const w = RANGES.find((x) => x.id === r)!.w;
  const listed = c.listed !== null && !one;
  const k = listed ? 1 : c.shares;
  const raw = w ? c.px.slice(-w) : [...c.pxl, c.price];
  const d = raw.map((x) => x * k);
  const step = w ? 1 : 4;
  const ch = d.length > 1 && d[0] > 0 ? d[d.length - 1] / d[0] - 1 : 0;
  const at = (i: number) => dateOf(g.week - (d.length - 1 - i) * step).short;
  return (
    <>
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">{listed ? `${c.tick}, a share` : 'Estimated value'}</span>
          <div class="t40 w8 num" style={{ lineHeight: 1.05 }}>{listed ? <Num v={c.price} f="cents" ms={400} /> : money(cap(g, c))}</div>
        </div>
        <span class="right t14"><Move v={ch} /><span class="t12 dim" style={{ display: 'block' }}>{RANGES.find((x) => x.id === r)!.name === 'All' ? 'since the start' : `in ${RANGES.find((x) => x.id === r)!.name}`}</span></span>
      </div>
      <div class="stack">
        <Line d={d} h={158} label={`Price of ${c.name}`} name={at} fmt={(v) => (listed ? quote(v) : money(v))} tone={ch < 0 ? 'bad' : 'good'} ends={d.length > 1 ? [at(0), 'Today'] : undefined} />
        <Seg label="Time span" v={r} onPick={set} items={RANGES} />
      </div>
    </>
  );
}

export function CompanyRoom({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  if (!c || c.dead) return <Room tone="r-market" title="Company"><Empty icon="buildings" title="This company is gone">{c && <p>{c.name} was merged into another one.</p>}</Empty></Room>;
  const own = yours(g, c.id);
  const have = pockets(g, c);
  const listed = c.listed !== null;
  const left = onOffer(c) >= 1;
  return (
    <Room
      tone="r-market" title={c.name} sub={`${what(c)}${listed ? `, ${c.tick}` : ', not listed'}`} left={<Logo c={c} s={44} />}
      foot={
        listed ? (
          <div class="two">
            <Btn size="big" icon="plus" disabled={!left} sub={left ? undefined : 'None for sale'} onClick={() => sheet('trade', c.id, 'buy')}>Buy</Btn>
            <Btn size="big" kind="dark" icon="minus" disabled={!have.length} onClick={() => sheet('trade', c.id, 'sell')}>Sell</Btn>
          </div>
        ) : own && !c.ext ? <Btn size="big" wide icon="building-office" onClick={() => room('hq', c.id)}>Head office</Btn> : undefined
      }
    >
      <div class="pad">
        <PriceChart c={c} />
        <Facts items={[['Worth', money(cap(g, c))], ['Profit a year', money(yearly(c))], ['Price', yearly(c) > 0 ? `${Math.round(cap(g, c) / yearly(c))}× profit` : 'no profit'], ['Dividend', pct(Math.max(0, (c.payout * yearly(c)) / cap(g, c)), 1)]]} />
        <Hold g={g} c={c} have={have} />
        <Deals g={g} c={c} />
        <About g={g} c={c} />
        <H side={`${Math.round(c.shares).toLocaleString('en-US')} shares`}>Owners</H>
        <Owners c={c} />
        <Kids g={g} c={c} />
      </div>
    </Room>
  );
}
/** What you have in it, and how far it is to the majority. */
function Hold({ g, c, have }: P & { have: string[] }) {
  const v = votes(g, YOU, c.id);
  if (!have.length) return null;
  const value = have.reduce((t, h) => t + stake(c, h) * cap(g, c), 0);
  const cost = have.reduce((t, h) => t + costOf(g, h, c.id), 0);
  const solo = have.length === 1;
  const part = interest(g, YOU, c.id);
  return (
    <div class="panel stitch stack">
      <div class="row between top">
        <div>
          <span class="t13 dim w6">{solo ? (have[0] === YOU ? 'You own' : `${g.cos[have[0]].name} owns`) : 'You and your companies own'}</span>
          <b class="t24 num" style={{ display: 'block', lineHeight: 1.15 }}>{share(v)}</b>
        </div>
        <div class="right">
          <b class="t17 num" style={{ display: 'block' }}>{money(value)}</b>
          <span class="t13">{Math.abs(value - cost) < 1 ? <span class="dim">as much as you paid</span> : <Delta v={value - cost} />}</span>
        </div>
      </div>
      <div>
        <Bar v={v} mark={0.5} tone={v > 0.5 ? 'good' : undefined} />
        <p class="t13 dim" style={{ marginTop: '6px' }}>{v > 0.5 ? 'More than half: you decide what happens here.' : `${pct(0.5 - v, 1)} more and one share, and you decide what happens here.`}{Math.abs(part - v) > 0.01 ? ` Of each dollar of profit, ${Math.round(part * 100)} cents are yours in the end.` : ''}</p>
      </div>
    </div>
  );
}
function Row({ icon, name, note, onClick, warm = true }: { icon: Parameters<typeof Icon>[0]['n']; name: string; note: string; onClick: () => void; warm?: boolean }) {
  return (
    <Li onClick={onClick}>
      <Icon n={icon} s={26} class={warm ? 'gold' : 'dim3'} />
      <span class="grow"><b>{name}</b><span class="t13 dim" style={{ display: 'block' }}>{note}</span></span>
    </Li>
  );
}
/** Everything that you can do with this company besides trading single shares. */
function Deals({ g, c }: P) {
  const own = yours(g, c.id);
  const have = pockets(g, c);
  const v = votes(g, YOU, c.id);
  const others = Object.keys(c.holders).filter((h) => !have.includes(h) && c.holders[h] >= 1).sort((a, b) => c.holders[b] - c.holders[a]);
  const wait = bidWait(g, c.id);
  const top = have.find((h) => stake(c, h) >= 0.9);
  const out = spareOf(c);
  const twins = mine(g).filter((x) => x.id !== c.id && !mergeBlock(g, x, c) && c.units.length > 0 && x.units.length > 0);
  const homes = mine(g).filter((x) => !x.ext && !wouldLoop(g, x.id, c.id));
  if (!own) {
    const private1 = others.filter((h) => h !== MARKET && stake(c, h) >= 0.02);
    return (
      <>
        <H>Get your hands on it</H>
        <div class="list">
          {others.length > 1 && <Row icon="crown-simple" name="Bid for the majority" note={wait ? `The owners need a break: ${weeks(wait)}` : 'One offer to every shareholder at once'} warm={!wait} onClick={() => sheet('bid', c.id)} />}
          {private1.map((h) => <Row key={h} icon="handshake" name={`Offer for the ${share(stake(c, h))} of ${ownerName(g, h)}`} note={`Worth about ${money(stake(c, h) * cap(g, c))}`} onClick={() => sheet('offer', c.id, h)} />)}
          {v >= 0.05 && <Row icon="megaphone" name="Speak up at the board" note={propWait(g, c) ? `Next meeting in ${weeks(propWait(g, c))}` : 'Large shareholders are heard. Sometimes.'} warm={!propWait(g, c)} onClick={() => sheet('propose', c.id)} />}
        </div>
      </>
    );
  }
  return (
    <>
      {c.ext && <Steer g={g} c={c} />}
      <H>{c.ext ? 'You are the boss here' : 'Your company'}</H>
      <div class="list">
        {c.sector === 'holding' && !c.ext && wards(g, c).length > 0 && <Row icon="tree-structure" name="Bring your companies under it" note={g.order.some((id) => (g.cos[id]?.holders[c.id] ?? 0) > 0) ? 'It collects their dividends for the next deal' : 'It owns nothing yet. That is its only job.'} warm onClick={() => sheet('under', c.id, 'take')} />}
        {out > 1000 && <Row icon="hand-arrow-up" name="Pay a special dividend" note={`Up to ${money(out)} can leave the company`} onClick={() => sheet('cash', c.id, 'out')} />}
        {c.listed === null && !c.ext && c.units.length > 0 && <Row icon="bell-ringing" name="Take it public" note="Sell a part of it on the exchange" onClick={() => room('deals', undefined, 'list')} />}
        {c.listed === null && <Row icon="chart-pie-slice" name="Sell a part of it" note="An investor pays cash, a little below the value" onClick={() => sheet('part', c.id)} />}
        {homes.length > 0 && have.length === 1 && <Row icon="tree-structure" name="Put it under another company" note="Give your group a shape: one company owns the other" onClick={() => sheet('under', c.id)} />}
        {twins.length > 0 && <Row icon="arrows-merge" name="Merge" note={`Join it with ${twins.length === 1 ? twins[0].name : 'one of your other companies'}`} onClick={() => sheet('merge', c.id)} />}
        {top && others.length > 0 && <Row icon="check-circle" name={`Buy the last ${share(1 - stake(c, top))}`} note={`${money((1 - stake(c, top)) * cap(g, c) * 1.05)}, and nobody else has a say`} onClick={() => ask({ tone: 'r-market', title: `Buy out everybody else?`, body: `${ownerName(g, top)} ${top === YOU ? 'pay' : 'pays'} ${money((1 - stake(c, top)) * cap(g, c) * 1.05)} for the last shares${c.listed !== null ? ', and the company leaves the exchange' : ''}.`, yes: 'Buy them all', icon: 'signature', go: () => run((gg) => squeeze(gg, top, c), 'sign') && toast(`${c.name} belongs to ${ownerName(g, top).toLowerCase() === 'you' ? 'you' : ownerName(g, top)} alone`, 'good') })} />}
        {others.filter((h) => h !== MARKET && stake(c, h) >= 0.02).map((h) => <Row key={h} icon="handshake" name={`Buy the ${share(stake(c, h))} of ${ownerName(g, h)}`} note={`Worth about ${money(stake(c, h) * cap(g, c))}`} onClick={() => sheet('offer', c.id, h)} />)}
      </div>
    </>
  );
}
function Steer({ g, c }: P) {
  const wait = Math.max(0, (g.flags[`steer_${c.id}`] ?? -99) + 26 - g.week);
  return (
    <>
      <H side={wait ? `next change in ${weeks(wait)}` : undefined}>Direction</H>
      <Seg label="Direction" accent v={c.stance} items={STANCES} onPick={(s) => run((gg) => steer(gg, c, s), null)} />
      <p class="t13 dim">{{ growth: 'Invests a lot. Less profit today, more of it every year.', balanced: 'Carries on the way it always did.', profit: 'Saves and pays out. More profit today, slower from here.' }[c.stance]}</p>
    </>
  );
}
function About({ g, c }: P) {
  const f = FIRM[c.id];
  const own = yours(g, c.id);
  const boss = c.ext ? g.people[f?.boss ?? ''] : c.ai ? g.people[c.ai.boss] : null;
  const text = f?.blurb ?? (c.ai?.tagline ? `“${c.ai.tagline}”` : null);
  const know = own || g.you.perks.includes('numbers');
  const x = fair(g, c);
  const gap = x / cap(g, c) - 1;
  if (!text && !(know && c.listed !== null) && !(c.units.length && !own)) return null;
  return (
    <>
      <H>About</H>
      {text && (
        <div class="panel row" style={{ gap: '12px' }}>
          {boss && <button type="button" aria-label={boss.name} onClick={() => sheet('tycoon', boss.id, c.id)}><Face f={boss.face} s={52} wear="suit" /></button>}
          <span class="grow t14"><span class="dim">{text}</span>{boss && <b class="t13" style={{ display: 'block', marginTop: '3px' }}>{boss.name}</b>}</span>
        </div>
      )}
      {f && (
        <div class={cx('panel tight row', own && 'goodish')}>
          <Icon n="gift" s={24} class={own ? 'good' : 'gold'} />
          <span class="grow t14"><b>{f.gives}</b><span class="dim t13" style={{ display: 'block' }}>{own ? 'Your companies profit from this now' : 'For every company you run, once this one is yours'}</span></span>
        </div>
      )}
      {know && c.listed !== null && (
        <div class="panel tight row">
          <Icon n="calculator" s={24} class={gap > 0.08 ? 'good' : gap < -0.08 ? 'warn' : 'dim3'} />
          <span class="grow t14"><b>By the numbers {quote(x / c.shares)} a share</b><span class="dim t13" style={{ display: 'block' }}>{gap > 0.08 ? `The exchange asks ${pct(1 - cap(g, c) / x)} less. That looks cheap.` : gap < -0.08 ? `The exchange asks ${pct(cap(g, c) / x - 1)} more. That is a lot of hope.` : 'The exchange sees it the same way.'}</span></span>
        </div>
      )}
      {c.units.length > 0 && !own && (
        <div class="list"><Li onClick={() => look('rivals')}>
          <Icon n="map-trifold" s={24} class="gold" />
          <span class="grow"><b>{c.units.length} {WORDS[c.sector as Industry]?.units ?? 'places'}</b><span class="t13 dim row" style={{ gap: '6px' }}>Guests give <Stars v={avg(c.units.filter((u) => u.last).map(score), 99) || 3} s={12} /></span></span>
          <span class="t13 dim">Map</span>
        </Li></div>
      )}
    </>
  );
}
function Kids({ g, c }: P) {
  const list = childrenOf(g, c.id).filter((x) => stake(x, c.id) > 0.001);
  if (!list.length) return null;
  return (
    <>
      <H side={money(list.reduce((t, x) => t + stake(x, c.id) * cap(g, x), 0))}>What it owns</H>
      <div class="list">{list.map((x) => <FirmRow key={x.id} c={x} right={<span class="right"><b class="num" style={{ display: 'block' }}>{share(stake(x, c.id))}</b><span class="t12 dim num">{money(stake(x, c.id) * cap(g, x))}</span></span>} />)}</div>
    </>
  );
}

// ---------- people ----------
const VIEWS = ['Crosses the street when you come', 'Keeps a distance', 'Has not made up their mind about you', 'Likes you', 'Would trust you with the keys'];
/** id = person, arg = the company this is about */
export function TycoonSheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const p = g.people[id];
  const c = g.cos[arg];
  if (!p) return null;
  const list = childrenOf(g, id).filter((x) => stake(x, id) > 0.001);
  const rich = richList(g);
  const at = rich.findIndex((r) => r.id === id);
  const mineToo = c ? yours(g, c.id) : false;
  return (
    <Sheet
      tone="r-market" title={p.name} sub={at >= 0 && at < 99 ? `Number ${at + 1} on the rich list, ${money(rich[at].worth)}` : undefined} left={<Face f={p.face} s={64} wear="suit" />}
      foot={
        <div class="two">
          <Btn kind={c?.holders[id] ? 'dark' : undefined} icon="fork-knife" disabled={g.you.time < 1} sub={g.you.time < 1 ? 'No time this week' : '1 hour'} onClick={() => run((gg) => { toast(meet(gg, 'owner', null, id), 'good'); }, 'good')}>Lunch</Btn>
          {c && c.holders[id] >= 1 && <Btn icon="handshake" sub={share(stake(c, id))} onClick={() => sheet('offer', c.id, id)}>{mineToo ? 'Buy them out' : 'Make an offer'}</Btn>}
        </div>
      }
    >
      <p class="t15">{p.line || TYCOON[id]?.line}</p>
      <div class="panel tight row"><Icon n={p.view > 0.2 ? 'smiley' : p.view < -0.2 ? 'smiley-sad' : 'smiley-meh'} s={26} class={p.view > 0.2 ? 'good' : p.view < -0.2 ? 'bad' : 'dim3'} /><span class="grow t14"><b>{VIEWS[Math.round((p.view + 1) * 2)]}</b><span class="t13 dim" style={{ display: 'block' }}>People who like you sell for less and vote with you</span></span></div>
      {list.length > 0 && <H>Owns</H>}
      {list.length > 0 && <div class="list">{list.map((x) => <FirmRow key={x.id} c={x} right={<b class="num">{share(stake(x, id))}</b>} />)}</div>}
    </Sheet>
  );
}

// ---------- trading ----------
/** id = company, arg = buy | sell */
export function TradeSheet({ id = '', arg = 'buy' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const buy = arg !== 'sell';
  const list = c ? (buy ? purses(g, id) : pockets(g, c)) : [];
  const [who, setWho] = useState(list[0] ?? YOU);
  const [x, setX] = useState<number | null>(null);
  if (!c || c.listed === null) return null;
  const max = buy ? affordable(g, who, c) : Math.floor(c.holders[who] ?? 0);
  const n = Math.min(max, x ?? (buy ? Math.max(1, Math.round(Math.min(max * 0.25, c.shares * 0.01))) : max));
  const q = tradeQuote(g, who, c, buy ? n : -n);
  const after = ((c.holders[who] ?? 0) + (buy ? n : -n)) / c.shares;
  const shift = q.after / c.price - 1;
  const cost = costOf(g, who, id);
  const gain = q.total - (cost * n) / Math.max(1, c.holders[who] ?? 1);
  return (
    <Sheet
      tone="r-market" title={`${buy ? 'Buy' : 'Sell'} ${c.name}`} sub={`${quote(c.price)} a share`} left={<Logo c={c} s={46} />}
      foot={
        <Btn
          size="big" wide icon={buy ? 'plus' : 'minus'} sound={null} disabled={n < 1}
          onClick={() => {
            if (!grab(id, (gg) => trade(gg, who, id, buy ? n : -n))) return;
            back();
            toast(buy ? `${ownerName(g, who)} ${who === YOU ? 'own' : 'owns'} ${share(stake(now().cos[id], who))} of ${c.name}` : `${money(q.total)} received`, 'good');
          }}
        >
          {n < 1 ? (buy ? 'Not enough cash' : 'Nothing to sell') : `${buy ? 'Buy' : 'Sell'} for ${money(q.total)}`}
        </Btn>
      }
    >
      {list.length > 1 && <PayerPick list={list} v={who} label={buy ? 'Who buys' : 'Who sells'} onPick={(w) => { setWho(w); setX(null); }} off={buy ? undefined : (h) => share(stake(c, h))} />}
      <div class="panel">
        <Dial name="Shares" value={n.toLocaleString('en-US')} label="Number of shares" text={`${n} shares`} v={n} min={0} max={Math.max(1, max)} step={1} log={buy} onInput={setX} />
        <div class="quick">{([[0.1, '10 %'], [0.25, '¼'], [0.5, '½'], [1, 'All']] as const).map(([f, t]) => <button type="button" key={t} class={n === Math.max(1, Math.round(max * f)) ? 'on' : ''} disabled={max < 1} onClick={() => run(() => { setX(Math.max(1, Math.round(max * f))); }, 'tick')}>{t}</button>)}</div>
      </div>
      <div>
        <KV k="Average price" v={quote(q.avg)} />
        <KV k="Fee" v={quote(q.fee)} />
        {!buy && <KV k="Compared with what was paid" v={`${gain >= 0 ? '+' : ''}${money(gain)}`} tone={gain >= 0 ? 'good' : 'bad'} />}
        <KV sum k={who === YOU ? 'You own after this' : `${g.cos[who]?.name} owns after this`} v={share(Math.max(0, after))} />
      </div>
      {Math.abs(shift) > 0.012 && <p class="panel tight warn row t14"><Icon n="info" s={20} class="warn" /><span class="grow">Such a large order moves the price to about {quote(q.after)}. Smaller steps over several weeks are cheaper.</span></p>}
    </Sheet>
  );
}

// ---------- takeovers ----------
/** Everybody gets the same offer. Counts only when it brings the majority. */
export function BidSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const list = c ? purses(g, id) : [];
  const [who, setWho] = useState(list.slice().sort((a, b) => +canBid(g, b) - +canBid(g, a) || purse(g, b) - purse(g, a))[0] ?? YOU);
  const [p, setP] = useState(0.25);
  if (!c || c.dead) return null;
  const vs = tenderVotes(g, who, c, p);
  const price = perShare(g, c) * (1 + p);
  const get = vs.reduce((t, v) => t + v.n * v.yes, 0);
  const cost = get * price * 1.01;
  const own = c.holders[who] ?? 0;
  const end = (own + get) / c.shares;
  const wait = bidWait(g, id);
  const poor = cost > purse(g, who);
  const no = !canBid(g, who);
  const thin = end <= 0.47;
  return (
    <Sheet
      tone="r-market" title={`Bid for ${c.name}`} sub={`${money(cap(g, c))} for the whole company`} left={<Logo c={c} s={46} />}
      foot={
        <Btn
          size="big" wide icon="envelope-simple" sound={null} disabled={!!wait || poor || no || thin}
          sub={wait ? `The owners need a break: ${weeks(wait)}` : no ? `${g.cos[who].name} needs a deal room` : poor && !thin ? `${ownerName(g, who)} ${who === YOU ? 'have' : 'has'} ${money(purse(g, who))}` : thin ? 'Too few would sell at this price' : undefined}
          onClick={() => {
            let msg = '';
            if (!grab(id, (gg) => { const r = tender(gg, who, id, p); msg = r.msg; return r.ok ? null : r.msg; }, 'sign')) return;
            back();
            toast(msg, 'good');
          }}
        >
          Offer {c.listed !== null ? `${quote(price)} a share` : money(price * c.shares)}
        </Btn>
      }
    >
      <PayerPick list={list} v={who} onPick={setWho} off={(w) => (canBid(g, w) ? null : 'No deal room')} />
      <div class="panel"><Dial name="On top of today’s price" value={`+${pct(p)}`} label="Premium" text={pct(p)} v={p} min={0} max={0.9} step={0.01} onInput={setP} /></div>
      <div class="list">
        {vs.map((v) => (
          <Li key={v.id}>
            <Owner id={v.id} s={34} />
            <span class="grow"><b class="cut" style={{ display: 'block' }}>{ownerName(g, v.id)}</b><span class="t13 dim num">{share(v.n / c.shares)}</span></span>
            <span class={cx('t14 w7 row', v.yes > 0.5 ? 'good' : v.yes > 0 ? 'warn' : 'dim')} style={{ gap: '5px' }}><Icon n={v.yes > 0 ? 'check' : 'x'} s={16} />{v.id === MARKET ? (v.yes > 0 ? `about ${pct(v.yes)} sell` : 'nobody sells') : v.yes ? 'will sell' : 'says no'}</span>
          </Li>
        ))}
      </div>
      <div class="stack g3">
        <div class="row between base"><span class="t14 dim">{who === YOU ? 'You would own' : `${g.cos[who].name} would own`}</span><b class={cx('t24 num', end > 0.5 && 'good')}>{share(end)}</b></div>
        <Bar v={end} mark={0.5} tone={end > 0.5 ? 'good' : 'warn'} />
        <KV sum k="Cost with fees" v={<span class={poor ? 'bad' : ''}>{money(cost)}</span>} />
      </div>
      <p class="t13 dim">The offer counts only if it brings more than half of the shares. If not, nobody pays anything, and the owners remember it.</p>
    </Sheet>
  );
}
/** Money for the shares of one owner. id = company, arg = owner */
export function OfferSheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const list = c ? purses(g, id) : [];
  const [who, setWho] = useState(list.slice().sort((a, b) => +canBid(g, b) - +canBid(g, a) || purse(g, b) - purse(g, a))[0] ?? YOU);
  const worth = c ? stake(c, arg) * cap(g, c) : 0;
  const [x, setX] = useState(() => worth);
  const [said, setSaid] = useState('');
  if (!c?.holders[arg]) return <Sheet tone="r-market" title="Too late"><p class="dim">These shares have changed hands.</p></Sheet>;
  const r = x / askPrice(g, who, c, arg);
  const word = r >= 0.995 ? 'will sign on the spot' : r > 0.93 ? 'may well say yes' : r > 0.86 ? 'would think about it' : r > 0.75 ? 'will not sell for this' : 'would be insulted';
  const wait = bidWait(g, id);
  const poor = x > purse(g, who);
  const no = !canBid(g, who);
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, worth))) - 2);
  return (
    <Sheet
      tone="r-market" title={ownerName(g, arg)} sub={`${share(stake(c, arg))} of ${c.name}, worth about ${money(worth)}`} left={<Owner id={arg} s={56} />}
      foot={
        <Btn
          size="big" wide icon="handshake" sound={null} disabled={!!wait || poor || no}
          sub={wait ? `Try again in ${weeks(wait)}` : no ? `${g.cos[who].name} needs a deal room` : poor ? `${ownerName(g, who)} ${who === YOU ? 'have' : 'has'} ${money(purse(g, who))}` : undefined}
          onClick={() => {
            let m = { ok: false, msg: '' };
            const ok = grab(id, (gg) => { m = offerPrivate(gg, who, id, arg, x); return null; }, 'sign');
            if (!ok) return;
            if (m.ok) { back(); toast(m.msg, 'good'); } else setSaid(m.msg);
          }}
        >
          Offer {money(x)}
        </Btn>
      }
    >
      <PayerPick list={list} v={who} onPick={setWho} off={(w) => (canBid(g, w) ? null : 'No deal room')} />
      <div class="panel"><Dial name="Your offer" value={money(x)} label="Your offer" text={money(x, true)} v={x} min={Math.round(worth * 0.6)} max={Math.round(worth * 2)} step={step} marks={[worth]} onInput={(v) => { setX(v); setSaid(''); }} note={<span class={r >= 0.93 ? 'good' : r > 0.86 ? 'warn' : ''}>{ownerName(g, arg).split(' ')[0]} {word}.</span>} /></div>
      {said && <p class="panel tight badish t14 row"><Owner id={arg} s={32} /><span class="grow">{said}</span></p>}
      <p class="t13 dim">{g.people[arg] ? `A lunch or two beforehand makes ${g.people[arg].name.split(' ')[0]} cheaper.` : 'Companies think it over, too. A deal room on a higher level brings the price down.'}</p>
      <KV sum k={who === YOU ? 'You would own' : `${g.cos[who]?.name} would own`} v={share((c.holders[arg] + (c.holders[who] ?? 0)) / c.shares)} />
    </Sheet>
  );
}

// ---------- the voice of a shareholder ----------
const propWait = (g: Game, c: Company) => Math.max(0, (g.flags[`prop_${c.id}`] ?? -99) + 13 - g.week);
const IDEAS: { id: Proposal; name: string; note: string; icon: Parameters<typeof Icon>[0]['n'] }[] = [
  { id: 'payout', name: 'Pay the owners more', note: 'The dividend grows by 15 points of the profit', icon: 'hand-coins' },
  { id: 'grow', name: 'Invest and grow', note: 'Less profit now, faster growth for years', icon: 'rocket-launch' },
  { id: 'lean', name: 'Save harder', note: 'More profit now, slower growth later', icon: 'scissors' },
];
export function ProposeSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  if (!c) return null;
  const who = pockets(g, c)[0] ?? YOU;
  const p = proposeChance(g, who, c);
  const wait = propWait(g, c);
  return (
    <Sheet tone="r-market" title="A word at the board meeting" sub={`${c.name}, where ${who === YOU ? 'you own' : `${g.cos[who].name} owns`} ${share(stake(c, who))}`} left={<Logo c={c} s={46} />}>
      <div class="panel row" style={{ gap: '14px' }}>
        <b class="t30 num">{pct(p)}</b>
        <span class="t14 dim grow">is your chance to be heard. More shares help, and so does a boss who likes you.</span>
      </div>
      <div class="stack">
        {IDEAS.map((i) => (
          <button
            type="button" class="pick answer" key={i.id} disabled={!!wait}
            onClick={() => {
              let ok = false;
              run((gg) => { ok = propose(gg, who, c, i.id); }, null);
              toast(ok ? 'They voted for your idea' : 'They nodded, and voted against it', ok ? 'good' : 'bad');
              run(() => null, ok ? 'good' : 'no');
              back();
            }}
          >
            <Icon n={i.icon} s={28} class="gold" />
            <span class="grow"><b>{i.name}</b><span class="t13 dim" style={{ display: 'block' }}>{i.note}</span></span>
          </button>
        ))}
      </div>
      {wait > 0 && <p class="t14 dim">The next meeting is in {weeks(wait)}.</p>}
    </Sheet>
  );
}

// ---------- shaping the group ----------
/** Sell a part of a company that is not listed. */
export function PartSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const list = c ? pockets(g, c) : [];
  const [who, setWho] = useState(list[0] ?? YOU);
  const [p, setP] = useState(0.2);
  if (!c) return null;
  const have = stake(c, who);
  const all = votes(g, YOU, id);
  const lose = all - have * p <= 0.5;
  const got = have * p * cap(g, c) * PRIVATE_SALE;
  const go = () => { if (run((gg) => { sellPrivate(gg, who, c, p); }, 'cash')) { back(); toast(`${money(got)} received`, 'good'); if (p >= 0.999) back(); } };
  return (
    <Sheet
      tone="r-market" title={`Sell a part of ${c.name}`} sub={`Worth about ${money(cap(g, c))}`} left={<Logo c={c} s={46} />}
      foot={<Btn size="big" wide icon="signature" sound={null} onClick={() => (lose ? ask({ tone: 'r-market', title: 'Give up control?', body: `After this sale you no longer have the majority. The new owners decide what happens at ${c.name}.`, yes: 'Sell anyway', bad: true, go }) : go())}>Sell for {money(got)}</Btn>}
    >
      {list.length > 1 && <PayerPick list={list} v={who} label="Who sells" onPick={setWho} off={(h) => share(stake(c, h))} />}
      <div class="panel"><Dial name="Part of the company" value={share(have * p)} label="Part to sell" text={pct(have * p, 1)} v={p} min={0.02} max={1} step={0.01} onInput={setP} note={`An investor pays ${pct(1 - PRIVATE_SALE)} less than the value, because shares of a private company are hard to sell again.`} /></div>
      <div class="row between base"><span class="t14 dim">You keep the say over</span><b class={cx('t24 num', lose ? 'bad' : 'good')}>{share(Math.max(0, all - have * p))}</b></div>
      <Bar v={all - have * p} mark={0.5} tone={lose ? 'bad' : 'good'} />
      {lose && <p class="panel tight badish row t14"><Icon n="warning" s={20} class="bad" /><span class="grow">Below one half you lose control. You keep your share of the profit.</span></p>}
    </Sheet>
  );
}
/** Choose which of your companies becomes the parent of this one. */
export function UnderSheet({ id = '', arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  if (!c) return null;
  if (arg === 'take') return <TakeSheet g={g} c={c} />;
  const from = pockets(g, c)[0] ?? YOU;
  const v = stake(c, from) * cap(g, c);
  const list = [...(from !== YOU ? [YOU] : []), ...mine(g).filter((x) => !x.ext && x.id !== from && !wouldLoop(g, x.id, id)).map((x) => x.id)];
  return (
    <Sheet tone="r-market" title={`Who should own ${c.name}?`} sub={`Today: ${ownerName(g, from)}, ${share(stake(c, from))}`} left={<Logo c={c} s={46} />}>
      <p class="t14 dim">A parent company collects the dividends of its daughters and can use them for the next deal. Control stays with you either way.</p>
      <div class="list">
        {list.map((to) => {
          const free = from === YOU && to !== YOU;
          const poor = !free && purse(g, to) < v;
          return (
            <Li key={to} go={!poor} onClick={poor ? undefined : () => { if (run((gg) => moveStake(gg, id, from, to), 'sign')) { back(); toast(`${c.name} now belongs to ${to === YOU ? 'you' : g.cos[to].name}`, 'good'); } }}>
              <Owner id={to} s={40} />
              <span class="grow"><b class="cut" style={{ display: 'block' }}>{ownerName(g, to)}</b><span class="t13 dim">{free ? 'No money moves' : poor ? `Costs ${money(v)}, has ${money(purse(g, to))}` : `Pays ${money(v)}`}</span></span>
            </Li>
          );
        })}
        <Li onClick={() => { back(); sheet('found', 'holding'); }}><Icon n="plus" s={26} class="gold" /><span class="grow"><b>Found a holding</b><span class="t13 dim" style={{ display: 'block' }}>A company whose only job is to own others</span></span></Li>
      </div>
    </Sheet>
  );
}
/** Companies of yours that could belong to this one and do not yet. */
const wards = (g: Game, c: Company) => mine(g).filter((x) => !x.ext && x.id !== c.id && !wouldLoop(g, c.id, x.id) && (pockets(g, x)[0] ?? YOU) !== c.id);
/** The same from above: which companies should this one own? */
function TakeSheet({ g, c }: P) {
  const list = wards(g, c);
  return (
    <Sheet tone="r-market" title={`What should ${c.name} own?`} sub={`${money(purse(g, c.id))} in the account`} left={<Logo c={c} s={46} />}>
      <p class="t14 dim">You stay in control of all of them, now through {c.name}. Their dividends go to it, and it can pay for the next deal.</p>
      {list.length > 0 ? (
        <div class="list">
          {list.map((x) => {
            const from = pockets(g, x)[0] ?? YOU;
            const v = stake(x, from) * cap(g, x);
            const free = from === YOU;
            const poor = !free && purse(g, c.id) < v;
            return (
              <Li key={x.id} go={!poor} onClick={poor ? undefined : () => { if (run((gg) => moveStake(gg, x.id, from, c.id), 'sign')) toast(`${x.name} now belongs to ${c.name}`, 'good'); }}>
                <Logo c={x} s={40} />
                <span class="grow"><b class="cut" style={{ display: 'block' }}>{x.name}</b><span class="t13 dim">{free ? `Your ${share(stake(x, from))}, no money moves` : `${share(stake(x, from))} from ${ownerName(g, from)}, ${poor ? `costs ${money(v)}` : `for ${money(v)}`}`}</span></span>
              </Li>
            );
          })}
        </div>
      ) : <p class="panel tight row t14"><Icon n="check-circle" s={20} class="good" /><span class="grow">Everything that you control hangs below it.</span></p>}
      <Btn wide icon="tree-structure" onClick={() => { back(); room('empire'); }}>See the family tree</Btn>
    </Sheet>
  );
}
/** Two of your companies in the same business become one. id = one of them */
export function MergeSheet({ id = '', arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const x = g.cos[id];
  const list = x ? mine(g).filter((y) => y.id !== id && y.sector === x.sector && !y.ext && y.units.length) : [];
  const [other, setOther] = useState(arg ?? list[0]?.id ?? '');
  const [keep, setKeep] = useState(() => (x && g.cos[other] && g.cos[other].units.length > x.units.length ? other : id));
  const y = g.cos[other];
  if (!x || !y) return <Sheet tone="r-hq" title="Nobody to merge with"><p class="dim">Buy the majority of another company in the same business first.</p></Sheet>;
  const a = keep === y.id ? y : x;
  const b = a === x ? y : x;
  const no = mergeBlock(g, a, b);
  const plan = mergePlan(g, a, b);
  const cash = a.books.cash + b.books.cash;
  const need = plan.cash + plan.rebrand;
  return (
    <Sheet
      tone="r-hq" title="Merge two companies" sub={`${x.units.length + y.units.length} places under one sign`}
      foot={
        <Btn
          size="big" wide icon="arrows-merge" sound={null} disabled={!!no || need > cash} sub={no ?? (need > cash ? `Together they have ${money(cash)}` : undefined)}
          onClick={() => { if (run((gg) => merge(gg, a, b), 'sign')) { back(); cheer({ k: 'merge', a: a.id, b: b.id }); } }}
        >
          Merge for {money(need)}
        </Btn>
      }
    >
      {list.length > 1 && <PayerPick label="Merge with" list={list.map((q) => q.id)} v={other} onPick={(q) => { setOther(q); setKeep(id); }} off={(q) => `${g.cos[q].units.length} places`} />}
      <H>Which name stays?</H>
      <div class="two">
        {[x, y].map((q) => (
          <button type="button" key={q.id} class="pick" style={{ flexDirection: 'column', textAlign: 'center', padding: '16px 8px' }} role="radio" aria-checked={a.id === q.id} onClick={() => run(() => { setKeep(q.id); }, 'tab')}>
            <Logo c={q} s={58} />
            <span><b class="cut" style={{ display: 'block' }}>{q.name}</b><span class="t13 dim">{q.units.length} places, {pct(q.brand)} know it</span></span>
          </button>
        ))}
      </div>
      <div>
        {plan.rebrand > 0 && <KV k={`New signs for ${b.units.length} places`} v={money(plan.rebrand)} />}
        {plan.cash > 0 && <KV k={`Paid to other owners of ${b.name}`} v={money(plan.cash)} />}
        {plan.shares > 0.5 && <KV k={`New shares of ${a.name} instead`} v={money(plan.shares * perShare(g, a))} />}
        <KV sum k="In cash" v={money(need)} />
      </div>
      <p class="t13 dim">Loans, people, licences and finished lab projects move along. Guests of {b.name} need a few weeks to get used to the new name{floor(b, 'exec') ? ', and its head office closes' : ''}.</p>
    </Sheet>
  );
}
