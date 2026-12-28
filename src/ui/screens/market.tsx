/** The stock exchange, your portfolio, the index fund, and the investment bank for the big deals. */
import { useState } from 'preact/hooks';
import { cheer } from '../../app/play';
import { back, room, run, sheet, toast, useGame } from '../../app/state';
import { dealShot, marketShot } from '../../scenes/make';
import { fund } from '../../sim/actions';
import { FIRM, SECTOR_NAMES } from '../../sim/data/world';
import { cap, costOf, ipo, ipoBlock, ipoDemand, type IpoResult, ipoSteps, ipoValue, mergeBlock, purse, stakeValue } from '../../sim/market';
import { childrenOf, live, MARKET, mine, stake, votes, YOU, yours } from '../../sim/own';
import { dateOf, money, pct } from '../../sim/say';
import type { Company, Game } from '../../sim/types';
import { fundValue } from '../../sim/wealth';
import { Bar, Btn, cx, Delta, Empty, H, Icon, Logo, Num, Ring, Seg } from '../kit/base';
import { Line, Spark } from '../kit/charts';
import { Face } from '../kit/face';
import { FirmRow, Move, moved, purses, quote, share, what, yearly } from '../kit/firms';
import { Facts } from '../kit/parts';
import { Meet } from './coach';
import { Room, Sheet, type TabDef, useTab } from '../kit/shell';
import { Dial } from '../kit/slider';
import { Picture } from '../scene/scene';

const index = (g: Game, w = 1) => {
  const p = g.eco.fundPx;
  return p.length > w ? p[p.length - 1] / p[p.length - 1 - w] - 1 : 0;
};
export function MarketRoom() {
  const g = useGame();
  const tabs: TabDef[] = [
    { id: 'market', name: 'Exchange', icon: 'chart-line-up' },
    { id: 'mine', name: 'My shares', icon: 'briefcase' },
    { id: 'fund', name: 'Index fund', icon: 'chart-pie-slice' },
  ];
  const tab = useTab(tabs);
  return (
    <Room tone="r-market" title={tab === 'mine' ? 'My shares' : tab === 'fund' ? 'City index fund' : 'The Stock Exchange'} sub={tab === 'market' ? dateOf(g.week).long : `${money(g.you.cash)} in your account`} tabs={tabs}>
      {tab === 'market' && <Floor g={g} />}
      {tab === 'mine' && <Mine g={g} />}
      {tab === 'fund' && <Fund g={g} />}
    </Room>
  );
}

const SORTS = [{ id: 'size', name: 'Largest' }, { id: 'week', name: 'Moving' }, { id: 'div', name: 'Dividend' }, { id: 'cheap', name: 'Cheapest' }] as const;
function Floor({ g }: { g: Game }) {
  const [by, setBy] = useState<(typeof SORTS)[number]['id']>('size');
  const list = live(g).filter((c) => c.listed !== null);
  const week = index(g);
  const rise = [...list].sort((a, b) => moved(b) - moved(a));
  const div = (c: Company) => Math.max(0, (c.payout * yearly(c)) / cap(g, c));
  const pe = (c: Company) => (yearly(c) > 0 ? cap(g, c) / yearly(c) : 999);
  const sorted = [...list].sort((a, b) => (by === 'size' ? cap(g, b) - cap(g, a) : by === 'week' ? Math.abs(moved(b)) - Math.abs(moved(a)) : by === 'div' ? div(b) - div(a) : pe(a) - pe(b)));
  const mood = Math.max(-1, Math.min(1, week * 30));
  return (
    <>
      <Picture k={`x${Math.round(mood * 2)}`} make={() => marketShot(mood)} />
      <div class="tape" aria-hidden="true">
        <div>{[0, 1].map((k) => <span key={k}>{list.slice(0, 16).map((c) => <span key={c.id}><b>{c.tick}</b> {c.price.toFixed(2)} <i class={moved(c) < 0 ? 'bad' : 'good'}>{moved(c) < 0 ? '−' : '+'}{Math.abs(moved(c) * 100).toFixed(1)}</i></span>)}</span>)}</div>
      </div>
      <Meet k="market" />
      <div class="pad">
        <div class="lead">
          <div class="grow">
            <span class="t13 dim w6">All companies together, this week</span>
            <div class={cx('t30 w8 num', week < 0 && 'bad')}>{week >= 0 ? '+' : ''}{pct(week, 1)}</div>
          </div>
          <Spark d={g.eco.fundPx.slice(-52)} w={126} h={46} tone={index(g, 52) < 0 ? 'bad' : 'good'} />
        </div>
        {list.length > 3 && (
          <div class="two">
            {[rise[0], rise[rise.length - 1]].map((c, i) => (
              <button type="button" class="panel tight row" key={c.id} onClick={() => room('company', c.id)}>
                <Logo c={c} s={34} />
                <span class="grow"><b class="t13" style={{ display: 'block', lineHeight: 1.2 }}>{c.name}</b><span class="t13"><Move v={moved(c)} /></span></span>
                <span class="sr">{i ? 'Loser of the week' : 'Winner of the week'}</span>
              </button>
            ))}
          </div>
        )}
        <Seg label="Order" v={by} onPick={setBy} items={SORTS} />
        <div class="list">
          {sorted.map((c) => (
            <FirmRow
              key={c.id} c={c} spark
              sub={<>{c.holders[YOU] ? <span class="gold w6">{share(stake(c, YOU))} yours, </span> : null}{by === 'div' ? `pays ${pct(div(c), 1)} a year` : by === 'cheap' ? (pe(c) < 900 ? `${Math.round(pe(c))} times its profit` : 'makes a loss') : `${SECTOR_NAMES[c.sector]}, ${money(cap(g, c))}`}</>}
              right={<span class="right" style={{ minWidth: '58px' }}><b class="num t14" style={{ display: 'block' }}>{quote(c.price)}</b><span class="t13"><Move v={moved(c)} /></span></span>}
            />
          ))}
        </div>
      </div>
    </>
  );
}

function Mine({ g }: { g: Game }) {
  const list = childrenOf(g, YOU).sort((a, b) => stakeValue(g, YOU, b.id) - stakeValue(g, YOU, a.id));
  const sum = list.reduce((t, c) => t + stakeValue(g, YOU, c.id), 0);
  const cost = list.reduce((t, c) => t + costOf(g, YOU, c.id), 0);
  const div = list.reduce((t, c) => t + stake(c, YOU) * Math.max(0, c.payout * yearly(c)), 0);
  const via = mine(g).filter((c) => childrenOf(g, c.id).length);
  if (!list.length) {
    return (
      <div class="pad">
        <Empty icon="briefcase" title="An empty drawer">
          <p>Every share is a piece of a company. It pays you a part of the profit, and with more than half of them the company does what you say.</p>
          <Btn icon="chart-pie-slice" kind="dark" onClick={() => room('market', undefined, 'fund')}>Start with the index fund</Btn>
        </Empty>
      </div>
    );
  }
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">Your companies and shares</span>
          <div class="t40 w8 num" style={{ lineHeight: 1.05 }}>{money(sum)}</div>
          <span class="t14"><Delta v={sum - cost} /> <span class="dim">since you bought</span></span>
        </div>
      </div>
      {div > 0 && <p class="panel tight row t14"><Icon n="coins" s={22} class="gold" /><span class="grow">About <b>{money(div)}</b> a year comes back as dividends.</span></p>}
      <div class="list">
        {list.map((c) => {
          const v = stakeValue(g, YOU, c.id);
          return <FirmRow key={c.id} c={c} spark={c.listed !== null} sub={`${share(stake(c, YOU))}${yours(g, c.id) ? ', you decide' : ''}`} right={<span class="right"><b class="num t14" style={{ display: 'block' }}>{money(v)}</b><span class="t13"><Delta v={v - costOf(g, YOU, c.id)} /></span></span>} />;
        })}
      </div>
      {via.map((p) => (
        <>
          <H side={money(childrenOf(g, p.id).reduce((t, c) => t + stakeValue(g, p.id, c.id), 0))}>Held by {p.name}</H>
          <div class="list">{childrenOf(g, p.id).map((c) => <FirmRow key={c.id} c={c} sub={share(stake(c, p.id))} right={<b class="num t14">{money(stakeValue(g, p.id, c.id))}</b>} />)}</div>
        </>
      ))}
      <Btn kind="dark" icon="tree-structure" onClick={() => room('empire')}>Who owns whom</Btn>
    </div>
  );
}

function Fund({ g }: { g: Game }) {
  const v = fundValue(g);
  const all = v + g.you.cash;
  const [x, setX] = useState<number | null>(null);
  const to = Math.min(all, x ?? v);
  const d = to - v;
  const px = g.eco.fundPx;
  const at = (i: number) => dateOf(g.week - (px.length - 1 - i)).short;
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">You have in the fund</span>
          <div class="t40 w8 num" style={{ lineHeight: 1.05 }}><Num v={v} /></div>
          <span class="t14">{g.you.fundCost > 0 ? <><Delta v={v - g.you.fundCost} /> <span class="dim">since you bought</span></> : <span class="dim">A little of the 500 largest companies</span>}</span>
        </div>
        <span class="right t14"><Move v={index(g, 52)} /><span class="t12 dim" style={{ display: 'block' }}>in one year</span></span>
      </div>
      <Line d={px} label="Index fund" name={at} fmt={(q) => q.toFixed(0)} tone={px[px.length - 1] < px[0] ? 'bad' : 'good'} ends={[at(0), 'Today']} />
      <div class="panel stack g3">
        <Dial name="Invested" value={money(to)} label="Invested in the fund" v={to} min={0} max={Math.max(1, all)} step={Math.max(1, Math.round(all / 400))} log={all > 5e5} onInput={setX} text={money(to, true)} note={`${money(all - to)} stays in your account.`} />
        <Btn wide icon={d < 0 ? 'hand-arrow-down' : 'chart-pie-slice'} sound={null} disabled={Math.abs(d) < 1} onClick={() => { if (run((gg) => fund(gg, d), 'cash')) setX(null); }}>{Math.abs(d) < 1 ? 'Move the slider' : d > 0 ? `Put in ${money(d)}` : `Take out ${money(-d)}`}</Btn>
      </div>
      <p class="t14 dim">The calm choice. It rises about 7 % in a normal year and falls hard in a bad one. No votes, no board meetings, no work.</p>
    </div>
  );
}

// ---------- the investment bank ----------
export function DealsRoom({ arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const own = mine(g).filter((c) => !c.ext && c.sector !== 'holding' && c.units.length > 0);
  const ready = own.filter((c) => !ipoBlock(g, c).length).length;
  const tabs: TabDef[] = [
    { id: 'buy', name: 'Buy', icon: 'handshake' },
    { id: 'list', name: 'Go public', icon: 'bell-ringing', dot: ready },
    { id: 'merge', name: 'Merge', icon: 'arrows-merge' },
  ];
  const tab = useTab(tabs);
  return (
    <Room tone="r-market" title="Sterling & Vale" sub="Investment bank, Midtown" tabs={tabs}>
      <Picture k="ib" make={dealShot} />
      <Meet k="deals" />
      {tab === 'buy' && <Targets g={g} />}
      {tab === 'list' && <Listings g={g} own={own} first={arg} />}
      {tab === 'merge' && <Mergers g={g} own={own} />}
    </Room>
  );
}
const Banker = ({ children }: { children: string }) => <div class="advice"><p class="t15">{children}</p><span class="bustbox"><Face f={418} bust wear="suit" /></span></div>;
/** Rough price of the missing part up to the majority. */
function wants(g: Game, c: Company): number {
  const miss = Math.max(0, 0.501 - votes(g, YOU, c.id));
  const free = stake(c, MARKET);
  const top = Math.max(0, ...Object.keys(c.holders).filter((h) => h !== MARKET && !(h === YOU || yours(g, h))).map((h) => stake(c, h)));
  return cap(g, c) * (free > miss ? miss * 1.28 : Math.max(top, miss) * 1.3);
}
function Targets({ g }: { g: Game }) {
  const best = Math.max(...purses(g).map((h) => purse(g, h)));
  const all = live(g).filter((c) => !yours(g, c.id)).map((c) => ({ c, x: wants(g, c) })).sort((a, b) => a.x - b.x);
  const near = all.filter((t) => t.x <= best).reverse().slice(0, 8);
  const far = all.filter((t) => t.x > best).slice(0, near.length ? 6 : 8);
  const row = ({ c, x }: { c: Company; x: number }) => (
    <FirmRow key={c.id} c={c} sub={FIRM[c.id] ? FIRM[c.id].gives : what(c)} right={<span class="right"><b class="num t14" style={{ display: 'block' }}>{money(x)}</b><span class="t12 dim">{c.listed !== null ? c.tick : 'private'}</span></span>} />
  );
  return (
    <>
      <Banker>{near.length ? `With ${money(best)} at hand there ${near.length === 1 ? 'is one company' : `are ${near.length} companies`} we could talk about.` : `Nobody sells for ${money(best)}. But let us look at what is worth saving for.`}</Banker>
      <div class="pad">
        {near.length > 0 && <><H side="for the majority, about">Within reach</H><div class="list">{near.map(row)}</div></>}
        {far.length > 0 && <><H side={near.length ? undefined : 'for the majority, about'}>{near.length ? 'A little later' : 'Worth saving for'}</H><div class="list">{far.map(row)}</div></>}
        <p class="t13 dim">You can bid with your own money. A company of yours can bid as soon as its head office has a deal room.</p>
      </div>
    </>
  );
}
function Listings({ g, own, first }: { g: Game; own: Company[]; first?: string }) {
  const open = own.filter((c) => c.listed === null).sort((a, b) => +(b.id === first) - +(a.id === first) || ipoBlock(g, a).length - ipoBlock(g, b).length || cap(g, b) - cap(g, a));
  const done = own.filter((c) => c.listed !== null);
  return (
    <>
      <Banker>{open.some((c) => !ipoBlock(g, c).length) ? 'Investors are asking about you. Shall we ring the bell?' : 'Going public means selling a piece of your company to thousands of people. It takes a little preparation.'}</Banker>
      <div class="pad">
        {!open.length && !done.length && <Empty icon="bell-ringing" title="Nothing to list yet">Open a few places first. The exchange likes companies that earn money.</Empty>}
        {open.map((c) => {
          const steps = ipoSteps(g, c);
          const ok = steps.filter((s) => s.ok).length;
          return (
            <div class="panel stack" key={c.id}>
              <div class="row" style={{ gap: '12px' }}>
                <Logo c={c} s={44} />
                <span class="grow"><b class="t17">{c.name}</b><span class="t13 dim" style={{ display: 'block' }}>Could be worth {money(ipoValue(g, c))} on the exchange</span></span>
                <Ring v={ok / steps.length} s={42} w={4}><b class="t12 num">{ok}/{steps.length}</b></Ring>
              </div>
              <ul class="checks">
                {steps.map((s) => <li key={s.name} class={s.ok ? 'ok' : ''}><span class="lamp">{s.ok && <Icon n="check" s={13} />}</span><span class="grow">{s.name}</span><span class="dim num">{s.now}</span></li>)}
              </ul>
              {ok === steps.length
                ? <Btn wide icon="bell-ringing" onClick={() => sheet('ipo', c.id)}>Plan the listing</Btn>
                : <Btn wide kind="dark" onClick={() => room('hq', c.id, steps[0].ok && steps[1].ok ? 'money' : steps[0].ok ? 'team' : 'office')}>Go to the head office</Btn>}
            </div>
          );
        })}
        {done.length > 0 && <><H>On the exchange</H><div class="list">{done.map((c) => <FirmRow key={c.id} c={c} spark right={<span class="right"><b class="num t14" style={{ display: 'block' }}>{quote(c.price)}</b><span class="t13"><Move v={moved(c, 52)} /></span></span>} />)}</div></>}
      </div>
    </>
  );
}
function Mergers({ g, own }: { g: Game; own: Company[] }) {
  const sets = [...new Set(own.map((c) => c.sector))].map((s) => own.filter((c) => c.sector === s)).filter((l) => l.length > 1 && l.some((a) => l.some((b) => a !== b && !mergeBlock(g, a, b))));
  const rivals = live(g).filter((c) => !yours(g, c.id) && own.some((o) => o.sector === c.sector)).sort((a, b) => cap(g, a) - cap(g, b));
  return (
    <>
      <Banker>{sets.length ? 'Two companies, one sign, one head office. I like it already.' : 'A merger needs two companies in the same business, both of them yours.'}</Banker>
      <div class="pad">
        {sets.map((l) => (
          <div class="panel stack" key={l[0].sector}>
            <div class="row"><span class="stackrow">{l.slice(0, 4).map((c) => <Logo key={c.id} c={c} s={40} />)}</span><span class="grow"><b>{l.map((c) => c.name).join(', ')}</b><span class="t13 dim" style={{ display: 'block' }}>{l.reduce((t, c) => t + c.units.length, 0)} places together</span></span></div>
            <Btn wide icon="arrows-merge" onClick={() => sheet('merge', l[0].id)}>Plan the merger</Btn>
          </div>
        ))}
        {rivals.length > 0 && <><H>Rivals you could buy first</H><div class="list">{rivals.map((c) => <FirmRow key={c.id} c={c} />)}</div></>}
        {!own.length && <Empty icon="arrows-merge" title="Nothing to merge yet">Found a company and grow it. Rivals notice.</Empty>}
      </div>
    </>
  );
}

/** The listing itself: how many shares, and at what price. id = company */
export function IpoSheet({ id = '' }: { id?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const [fresh, setFresh] = useState(0.2);
  const [old, setOld] = useState(0);
  const [askP, setAsk] = useState(1);
  if (!c || c.listed !== null) return null;
  const no = ipoBlock(g, c);
  const base = ipoValue(g, c);
  const plan = { fresh, old, ask: askP };
  const d = ipoDemand(g, c, plan);
  const part = Math.min(1, d);
  const whole = base * askP;
  const newMoney = ((whole * fresh) / (1 - fresh)) * part;
  const mySale = stake(c, YOU) * whole * old * part;
  const v = votes(g, YOU, id) * (1 - old * part) * (1 - fresh * part);
  const word = d < 0.5 ? 'Nobody would come' : d < 0.95 ? 'Too few buyers' : d < 1.2 ? 'Just enough buyers' : d < 1.6 ? 'More buyers than shares' : 'They would queue around the block';
  return (
    <Sheet
      tone="r-market" title={`${c.name} goes public`} sub={`The bank values it at ${money(base)}`} left={<Logo c={c} s={46} />}
      foot={
        <Btn
          size="big" wide icon="bell-ringing" sound={null} disabled={no.length > 0 || (fresh < 0.01 && old < 0.01)} sub={no[0]}
          onClick={() => {
            let r: IpoResult | null = null;
            if (!run((gg) => { r = ipo(gg, c, plan); return r.ok ? null : r.msg; }, 'sign')) return;
            back();
            const x = r as unknown as IpoResult;
            cheer({ k: 'bell', co: id, pop: x.close / x.open - 1 });
            toast(`${money(x.raised * 0.945)} for ${c.name}${mySale > 1 ? `, ${money(mySale * 0.945)} for you` : ''}`, 'good');
          }}
        >
          Go to the exchange
        </Btn>
      }
    >
      <div class="panel stack g3">
        <Dial name="Price of a share" value={quote(30 * askP)} label="Price of a share" text={quote(30 * askP)} v={askP} min={0.6} max={1.5} step={0.01} marks={[1]} onInput={setAsk} note="The mark is what the bank would ask. Lower prices jump on the first day, higher ones may flop." />
        <Dial name={`New shares, money for ${c.name}`} value={pct(fresh)} label="New shares" text={pct(fresh)} v={fresh} min={0} max={0.45} step={0.01} onInput={setFresh} />
        <Dial name="Existing shares that owners sell" value={pct(old)} label="Existing shares to sell" text={pct(old)} v={old} min={0} max={0.6} step={0.01} onInput={setOld} />
      </div>
      <div class="panel tight">
        <div class="row between"><span class="t14 w6">{word}</span><Icon n="users-three" s={20} class={d >= 0.95 ? 'good' : 'warn'} /></div>
        <div style={{ marginTop: '8px' }}><Bar v={d / 2.2} mark={1 / 2.2} tone={d >= 0.95 ? 'good' : 'warn'} /></div>
      </div>
      <Facts items={[[`${c.name.split(' ')[0]} gets`, money(newMoney * 0.945)], ['You get', money(mySale * 0.945)], ['You keep', <span class={v > 0.5 ? '' : 'bad'}>{share(v)}</span>]]} />
      {v <= 0.5 && <p class="panel tight badish row t14"><Icon n="warning" s={20} class="bad" /><span class="grow">Below one half others could outvote you. They could even sell the company over your head.</span></p>}
      <p class="t13 dim">The bank keeps 5.5 % of the money. A listed company pays its owners every quarter and shows its books to everybody.</p>
    </Sheet>
  );
}
