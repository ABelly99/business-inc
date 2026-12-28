/** Money of a company: results, books, loans, owners. And the bank. */
import { useState } from 'preact/hooks';
import { back, room, run, sheet, toast, useGame } from '../../app/state';
import { SITE } from '../../city/grid';
import { bankShot } from '../../scenes/make';
import { meet, mortgage, setPayout, setSalary, spareOf, special } from '../../sim/actions';
import { borrow, creditLeft, homesValue, LOANS, type LoanKind, mortgageLeft, mortgageRate, rateOf, repay } from '../../sim/bank';
import { addFlow, assets, avg, cashOf, equity, netOf, opOf } from '../../sim/core';
import { boardCap } from '../../sim/letters';
import { buyback, cap, inject, ipoBlock, issueShares, onOffer, perShare, tradeQuote } from '../../sim/market';
import { MARKET, mine, stake, YOU, yours } from '../../sim/own';
import { money, pct, weeks } from '../../sim/say';
import type { Company, Flow, Game } from '../../sim/types';
import { Btn, cx, Empty, H, Icon, Li, Logo, Num, Seg } from '../kit/base';
import { Bars, Spark } from '../kit/charts';
import { Face } from '../kit/face';
import { ownerName, Owner, PayerPick, purses, quarterName, quote, share } from '../kit/firms';
import { Facts } from '../kit/parts';
import { Room, Sheet, type TabDef, useTab } from '../kit/shell';
import { Dial } from '../kit/slider';
import { Picture } from '../scene/scene';

interface P {
  g: Game;
  c: Company;
}
const sofar = (c: Company): Flow => {
  const f = { ...c.qtd };
  addFlow(f, c.wk);
  return f;
};

// ---------- the money floor ----------
export function Money({ g, c }: P) {
  const op = c.wkOp[c.wkOp.length - 1] ?? 0;
  const own = c.holders[YOU] ? stake(c, YOU) : 0;
  const boss = Object.keys(c.holders).find((h) => g.cos[h] && yours(g, h));
  const out = spareOf(c);
  const top = boardCap(c);
  return (
    <div class="pad">
      <div class="lead">
        <div class="grow">
          <span class="t13 dim w6">Profit last week</span>
          <div class={cx('t30 w8 num', op < 0 && 'bad')}><Num v={op} /></div>
        </div>
        <Spark d={c.wkOp.slice(-52)} w={126} h={44} tone={avg(c.wkOp, 4) < 0 ? 'bad' : 'good'} />
      </div>
      <Facts items={[['Cash', <span class={c.books.cash < 0 ? 'bad' : ''}>{money(c.books.cash)}</span>], ['Loans', money(c.books.loans)], ['Worth', money(cap(g, c))]]} />
      <Quarters c={c} />
      <H>Between the company and you</H>
      <div class="panel">
        <Dial
          name="Your salary a week" value={money(c.salary)} label="Your salary" v={Math.min(c.salary, top)} min={0} max={top} step={50} text={money(c.salary, true)} onInput={(v) => run(() => setSalary(c, v), null)}
          note={c.salary ? `${money(c.salary * 0.75)} reach your private account after tax. The board allows ${money(top)}.` : `The board allows up to ${money(top)}. It rises with sales and profit.`}
        />
      </div>
      <div class="panel">
        <Dial
          name="Paid out every quarter" value={pct(c.payout)} label="Share of the profit that is paid out" v={c.payout} min={0} max={0.9} step={0.05} text={pct(c.payout)} onInput={(v) => run(() => setPayout(c, v), null)}
          note={c.ceo ? `${c.ceo.name.split(' ')[0]} reviews this every quarter.` : own > 0 ? `${share(own)} of every dividend is yours. The rest of the profit stays and pays for growth.` : boss ? `The dividend goes to ${g.cos[boss].name}.` : 'The rest of the profit stays and pays for growth.'}
        />
      </div>
      <div class="two">
        <Btn kind="dark" icon="hand-arrow-down" onClick={() => sheet('cash', c.id, 'in')}>Add money</Btn>
        <Btn kind="dark" icon="hand-arrow-up" disabled={out < 100} onClick={() => sheet('cash', c.id, 'out')}>Take money</Btn>
      </div>
      <Loans g={g} c={c} />
      <Listing g={g} c={c} />
      <H>The books</H>
      <Statements c={c} />
    </div>
  );
}
function Quarters({ c }: { c: Company }) {
  const [v, set] = useState<'p' | 'r'>('p');
  const q = [...c.quarters.slice(-7).map((x) => ({ n: x.q, f: x.f })), { n: (c.quarters[c.quarters.length - 1]?.q ?? 0) + 1, f: sofar(c) }];
  const d = q.map((x) => (v === 'p' ? netOf(x.f) : x.f.rev + x.f.extra));
  const now = q.length - 1;
  return (
    <div class="panel stack">
      <Seg label="What the bars show" v={v} onPick={set} items={[{ id: 'p', name: 'Profit' }, { id: 'r', name: 'Sales' }]} />
      <Bars d={d} label={v === 'p' ? 'Profit by quarter' : 'Sales by quarter'} name={(i) => (i === now ? 'so far this quarter' : quarterName(q[i].n))} short={(i) => (i === now ? 'Now' : quarterName(q[i].n, true))} />
    </div>
  );
}
type Row = [string, (x: { f: Flow; b: Company['books'] }) => number, ('sum' | 'sub')?];
const TABLES: Record<string, Row[]> = {
  res: [
    ['Sales', (x) => x.f.rev], ['Other income', (x) => x.f.extra], ['Goods', (x) => -x.f.goods], ['Wages', (x) => -x.f.wages], ['Rent', (x) => -x.f.rent], ['Advertising', (x) => -x.f.promo], ['Running costs', (x) => -x.f.other],
    ['Head office', (x) => -x.f.hq], ['Wear and tear', (x) => -x.f.dep], ['Interest', (x) => -x.f.interest], ['Tax', (x) => -x.f.tax], ['Profit of the business', (x) => opOf(x.f), 'sum'],
    ['Dividends received', (x) => x.f.divIn], ['Gains from selling', (x) => x.f.gain], ['Profit', (x) => netOf(x.f), 'sum'],
  ],
  bal: [
    ['Cash', (x) => x.b.cash], ['Fittings, buildings, vehicles', (x) => x.b.fixed], ['Land', (x) => x.b.land], ['Licences', (x) => x.b.permits], ['Shares in other companies', (x) => x.b.stakes], ['Deposits', (x) => x.b.deposits], ['Paid above book value', (x) => x.b.goodwill],
    ['Everything it has', (x) => assets(x.b), 'sum'], ['Loans', (x) => -x.b.loans], ['Tax still to pay', (x) => -x.b.tax], ['Belongs to the owners', (x) => equity(x.b), 'sum'], ['Paid in by owners', (x) => x.b.paid, 'sub'], ['Profits kept', (x) => x.b.kept, 'sub'],
  ],
  cash: [
    ['From the business', (x) => cashOf(x.f).ops], ['Bought and built', (x) => -x.f.capex], ['Sold', (x) => x.f.sold], ['Shares bought', (x) => -x.f.stakeOut], ['Shares sold', (x) => x.f.stakeIn], ['Borrowed', (x) => x.f.borrow], ['Paid back', (x) => -x.f.repay],
    ['Put in by owners', (x) => x.f.issue], ['Own shares bought back', (x) => -x.f.buyback], ['Dividends paid', (x) => -x.f.divOut],
    ['Change in cash', (x) => { const k = cashOf(x.f); return k.ops + k.inv + k.fin; }, 'sum'],
  ],
};
/** Results, balance and cash: this quarter next to the last one. */
export function Statements({ c }: { c: Company }) {
  const [v, set] = useState('res');
  const last = c.quarters[c.quarters.length - 1];
  const cols = [{ name: v === 'bal' ? 'Today' : 'So far', f: sofar(c), b: c.books }, ...(last ? [{ name: quarterName(last.q), f: last.f, b: last.b }] : [])];
  return (
    <div class="panel stack">
      <Seg label="Which table" v={v} onPick={set} items={[{ id: 'res', name: 'Results' }, { id: 'bal', name: 'Balance' }, { id: 'cash', name: 'Cash flow' }]} />
      <table class="stmt">
        <thead><tr><th scope="col"><span class="sr">Item</span></th>{cols.map((x) => <th scope="col" key={x.name}>{x.name}</th>)}</tr></thead>
        <tbody>
          {TABLES[v].map(([name, f, k]) => {
            const n = cols.map(f);
            if (!k && n.every((x) => Math.abs(x) < 0.5)) return null;
            if (name === 'Profit of the business' && cols.every((x) => Math.abs(x.f.divIn) + Math.abs(x.f.gain) < 0.5)) return null;
            return <tr key={name} class={k}><td>{name}</td>{n.map((x, i) => <td key={cols[i].name} class={k === 'sum' && x < 0 ? 'bad' : ''}>{money(x)}</td>)}</tr>;
          })}
        </tbody>
      </table>
    </div>
  );
}
function Loans({ g, c }: P) {
  const left = creditLeft(g, c);
  return (
    <>
      <H side={c.loans.length ? `${money((c.loans.reduce((t, l) => t + l.left * l.rate, 0)) / 52)} interest a week` : undefined}>Loans</H>
      <div class="list">
        {c.loans.map((l) => (
          <Li key={l.id} onClick={() => sheet('repay', c.id, l.id)}>
            <Icon n="bank" s={24} class={l.name === 'Emergency loan' ? 'bad' : 'dim3'} />
            <span class="grow"><b>{l.name}</b><span class="t13 dim num" style={{ display: 'block' }}>{pct(l.rate, 1)} a year, {weeks(l.weeks)} left</span></span>
            <b class="num">{money(l.left)}</b>
          </Li>
        ))}
        <Li onClick={() => sheet('loan', c.id)}>
          <Icon n="hand-coins" s={24} class="gold" />
          <span class="grow"><b>Ask for a loan</b><span class="t13 dim" style={{ display: 'block' }}>{left > 0 ? `The bank would go up to ${money(left)}` : 'Not much to hope for right now'}</span></span>
        </Li>
      </div>
    </>
  );
}
function Listing({ g, c }: P) {
  if (c.sector === 'holding' && c.listed === null && !c.units.length) return null;
  if (c.listed === null) {
    const no = ipoBlock(g, c);
    return (
      <>
        <H>Stock exchange</H>
        <div class="list">
          <Li onClick={() => room('deals', undefined, 'list')}>
            <Icon n="bell-ringing" s={24} class={no.length ? 'dim3' : 'gold'} />
            <span class="grow"><b>Take {c.name} public</b><span class="t13 dim" style={{ display: 'block' }}>{no.length ? no[0] : 'Everything is ready'}</span></span>
          </Li>
        </div>
      </>
    );
  }
  return (
    <>
      <H side={c.tick}>Stock exchange</H>
      <div class="list">
        <Li onClick={() => room('company', c.id)}>
          <Icon n="chart-line-up" s={24} class="gold" />
          <span class="grow"><b class="num">{quote(c.price)} a share</b><span class="t13 dim" style={{ display: 'block' }}>{share(stake(c, MARKET))} in public hands</span></span>
          <Spark d={c.px.slice(-52)} w={70} h={28} tone={c.px[0] > c.price ? 'bad' : 'good'} />
        </Li>
        <Li onClick={() => sheet('shares', c.id, 'issue')}><Icon n="stack-plus" s={24} class="dim3" /><span class="grow"><b>Issue new shares</b><span class="t13 dim" style={{ display: 'block' }}>Fresh money, smaller slices for everybody</span></span></Li>
        <Li onClick={() => sheet('shares', c.id, 'back')}><Icon n="recycle" s={24} class="dim3" /><span class="grow"><b>Buy back shares</b><span class="t13 dim" style={{ display: 'block' }}>Fewer slices, each one larger</span></span></Li>
      </div>
    </>
  );
}

// ---------- sheets ----------
/** id = company, arg = kind of loan and, after a colon, how much is needed */
export function LoanSheet({ id = '', arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const best = LOANS.reduce((a, b) => (c && creditLeft(g, c, b) > creditLeft(g, c, a) ? b : a), LOANS[1]);
  const [first, need] = (arg ?? '').split(':');
  const [kind, setKind] = useState<LoanKind['id']>((first as LoanKind['id']) || best.id);
  const [x, setX] = useState<number | null>(need ? Number(need) : null);
  if (!c) return null;
  const k = LOANS.find((l) => l.id === kind)!;
  const max = creditLeft(g, c, k);
  const v = Math.min(max, x ?? Math.round((max * 0.5) / 1000) * 1000);
  const r = rateOf(g, c, k);
  return (
    <Sheet
      tone="r-bank" title="A loan for the company" sub={`${c.name} has ${money(c.books.cash)}`} left={<Logo c={c} s={44} />}
      foot={<Btn size="big" wide icon="signature" disabled={v < 1000} sound={null} onClick={() => { if (run((gg) => borrow(gg, c, k, v), 'sign')) { back(); toast(`${money(v)} arrived at ${c.name}`, 'good'); } }}>{v < 1000 ? 'Nothing on offer' : `Borrow ${money(v)}`}</Btn>}
    >
      <Seg label="Kind of loan" accent v={kind} onPick={(n) => { setKind(n); setX(null); }} items={LOANS.map((l) => ({ id: l.id, name: l.name }))} />
      <p class="dim t14">{k.note}</p>
      {max >= 1000 ? (
        <>
          <div class="panel"><Dial name="Amount" value={money(v)} label="Amount" v={v} min={1000} max={max} step={1000} log text={money(v, true)} onInput={setX} note={`The bank would go up to ${money(max)}.`} /></div>
          <Facts items={[['Interest', `${pct(r, 1)} a year`], ['Every week', money(v / k.weeks + (v * r) / 52)], ['Paid off in', k.weeks === 52 ? '1 year' : `${k.weeks / 52} years`]]} />
          <p class="t13 dim">Interest over the whole time: about {money((v * r * (k.weeks + 1)) / 104)}. You can pay back earlier at no cost.</p>
        </>
      ) : <p class="panel tight row t14"><Icon n="info" s={20} class="gold" /><span class="grow">{k.id === 'prop' ? 'This loan needs land or a hotel as security.' : 'Pay back something first, or show a few good weeks.'}</span></p>}
    </Sheet>
  );
}
/** id = company, arg = loan */
export function RepaySheet({ id = '', arg = '' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const l = c?.loans.find((q) => q.id === arg);
  const [x, setX] = useState<number | null>(null);
  if (!c || !l) return <Sheet tone="r-bank" title="Paid back"><p class="dim">This loan is history.</p></Sheet>;
  const max = Math.max(0, Math.min(l.left, c.books.cash));
  const v = Math.min(max, x ?? max);
  return (
    <Sheet
      tone="r-bank" title={l.name} sub={`${pct(l.rate, 1)} a year, ${weeks(l.weeks)} left`} left={<Logo c={c} s={44} />}
      foot={<Btn size="big" wide icon="check-circle" disabled={v < 1} onClick={() => { if (run((gg) => repay(gg, c, l.id, v), 'cash') && v >= l.left - 1) { back(); toast(`${l.name} paid back`, 'good'); } else if (v < 1) back(); }}>{v < 1 ? 'No cash to spare' : `Pay back ${money(v)}`}</Btn>}
    >
      <Facts items={[['Still open', money(l.left)], ['Interest a week', money((l.left * l.rate) / 52)], ['Cash', money(c.books.cash)]]} />
      {max > 0 && <div class="panel"><Dial name="Pay back now" value={money(v)} label="Pay back now" v={v} min={0} max={max} step={Math.max(1, Math.round(max / 200))} onInput={setX} text={money(v, true)} note={v >= l.left - 1 ? 'That is all of it.' : `${money(l.left - v)} would stay open.`} /></div>}
    </Sheet>
  );
}
/** Money between owners and company. id = company, arg = in | out */
export function CashSheet({ id = '', arg = 'in' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const list = c ? purses(g, c.id) : [YOU];
  const boss = c ? Object.keys(c.holders).filter((h) => list.includes(h)).sort((a, b) => c.holders[b] - c.holders[a])[0] : undefined;
  const [who, setWho] = useState(boss ?? YOU);
  const [x, setX] = useState<number | null>(null);
  if (!c) return null;
  if (arg === 'out') {
    const max = spareOf(c);
    const v = Math.min(max, x ?? Math.round(max * 0.5));
    return (
      <Sheet
        tone="r-bank" title="Special dividend" sub={`${c.name} has ${money(c.books.cash)}`} left={<Logo c={c} s={44} />}
        foot={<Btn size="big" wide icon="hand-coins" disabled={v < 1} sound={null} onClick={() => { if (run((gg) => special(gg, c, v), 'cash')) { back(); toast(`${money(v)} paid to the owners`, 'good'); } }}>Pay out {money(v)}</Btn>}
      >
        <div class="panel"><Dial name="Pay out" value={money(v)} label="Pay out" v={v} min={0} max={Math.max(1, max)} step={Math.max(1, Math.round(max / 200))} log={max > 2e5} onInput={setX} text={money(v, true)} note={`The company keeps ${money(c.books.cash - v)}. It should not go below ${money(c.books.cash - max)}.`} /></div>
        <div class="list">
          {Object.keys(c.holders).filter((h) => stake(c, h) > 0.0004).sort((a, b) => c.holders[b] - c.holders[a]).map((h) => (
            <Li key={h}><Owner id={h} s={34} /><b class="grow cut">{ownerName(g, h)}</b><b class="num good">+{money(v * stake(c, h) * (h === YOU && g.you.perks.includes('dividend') ? 1.1 : 1))}</b></Li>
          ))}
        </div>
      </Sheet>
    );
  }
  const max = who === YOU ? g.you.cash : Math.max(0, g.cos[who]?.books.cash ?? 0);
  const v = Math.min(max, x ?? Math.round(max * 0.25));
  const n = stake(c, who) > 0.9999 ? 0 : v / perShare(g, c);
  const after = ((c.holders[who] ?? 0) + n) / (c.shares + n);
  return (
    <Sheet
      tone="r-bank" title={`Money for ${c.name}`} sub={`It has ${money(c.books.cash)}`} left={<Logo c={c} s={44} />}
      foot={<Btn size="big" wide icon="hand-arrow-down" disabled={v < 1} sound={null} onClick={() => { if (run((gg) => inject(gg, who, c, v), 'cash')) { back(); toast(`${money(v)} arrived at ${c.name}`, 'good'); } }}>Put in {money(v)}</Btn>}
    >
      {list.length > 1 && <PayerPick list={list} v={who} onPick={(w) => { setWho(w); setX(null); }} />}
      <div class="panel"><Dial name="Put in" value={money(v)} label="Put in" v={v} min={0} max={Math.max(1, max)} step={Math.max(1, Math.round(max / 200))} log={max > 2e5} onInput={setX} text={money(v, true)} note={`${ownerName(g, who)} ${who === YOU ? 'keep' : 'keeps'} ${money(max - v)}.`} /></div>
      {n > 0 && <p class="t14 dim">New shares are issued for this. {ownerName(g, who)} would own <b style={{ color: 'var(--text)' }}>{share(after)}</b> instead of {share(stake(c, who))}.</p>}
    </Sheet>
  );
}
/** New shares or a buyback of a listed company that you control. id = company, arg = issue | back */
export function SharesSheet({ id = '', arg = 'issue' }: { id?: string; arg?: string }) {
  const g = useGame();
  const c = g.cos[id];
  const [p, setP] = useState(0.05);
  if (!c || c.listed === null) return null;
  const left = <Logo c={c} s={44} />;
  if (arg === 'issue') {
    const n = Math.floor(c.shares * p);
    const got = n * c.price * (0.965 - p * 0.5) * 0.98;
    return (
      <Sheet tone="r-market" title="Issue new shares" sub={`${c.name}, ${quote(c.price)} a share`} left={left}
        foot={<Btn size="big" wide icon="stack-plus" sound={null} onClick={() => { if (run((gg) => { issueShares(gg, c, p); }, 'cash')) { back(); toast(`${c.name} has fresh money`, 'good'); } }}>Raise about {money(got)}</Btn>}
      >
        <div class="panel"><Dial name="New shares" value={pct(p)} label="New shares" v={p} min={0.01} max={0.25} step={0.01} onInput={setP} text={pct(p)} note="Buyers expect a small discount, and the price dips when many new shares arrive." /></div>
        {c.holders[YOU] > 0 && <p class="t14 dim">Your part goes from {share(stake(c, YOU))} to <b style={{ color: 'var(--text)' }}>{share(c.holders[YOU] / (c.shares + n))}</b>.</p>}
      </Sheet>
    );
  }
  const max = onOffer(c) / c.shares;
  const n = Math.min(onOffer(c), Math.floor(c.shares * Math.min(p, max)));
  const q = tradeQuote(g, c.id, c, n);
  const poor = q.total > c.books.cash;
  return (
    <Sheet tone="r-market" title="Buy back shares" sub={`${c.name} has ${money(c.books.cash)}`} left={left}
      foot={<Btn size="big" wide icon="recycle" disabled={poor || n < 1} sound={null} onClick={() => { if (run((gg) => buyback(gg, c, n), 'cash')) { back(); toast('The bought shares are gone for good', 'good'); } }}>{poor ? 'Not enough cash' : `Spend ${money(q.total)}`}</Btn>}
    >
      <div class="panel"><Dial name="Shares to buy" value={pct(p, 1)} label="Shares to buy" v={Math.min(p, max)} min={0.005} max={Math.max(0.01, Math.min(0.3, max))} step={0.005} onInput={setP} text={pct(p, 1)} note={`Average price ${quote(q.avg)}. These shares disappear, so every other share is a larger piece.`} /></div>
      {c.holders[YOU] > 0 && <p class="t14 dim">Your part goes from {share(stake(c, YOU))} to <b style={{ color: 'var(--text)' }}>{share(c.holders[YOU] / (c.shares - n))}</b>.</p>}
    </Sheet>
  );
}

// ---------- the bank ----------
export function BankRoom({ arg }: { id?: string; arg?: string }) {
  const g = useGame();
  const tabs: TabDef[] = [{ id: 'loans', name: 'For companies', icon: 'briefcase' }, { id: 'private', name: 'For you', icon: 'house-line' }];
  const tab = useTab(tabs);
  const own = mine(g).filter((c) => !c.ext).sort((a, b) => cap(g, b) - cap(g, a));
  const [at, setAt] = useState(arg ?? own.find((c) => c.id === g.focus)?.id ?? own[0]?.id ?? '');
  const c = g.cos[at] ?? own[0];
  const one = tab === 'loans';
  return (
    <Room tone="r-bank" title={one ? SITE.bank1.name : SITE.bank2.name} sub={one ? 'Money for companies' : 'Savings and mortgages'} tabs={tabs}>
      <Picture k={one ? 'b1' : 'b2'} make={() => bankShot(one ? 'bank1' : 'bank2', 0.7)} />
      {one ? (c ? <Counter g={g} c={c} own={own} onPick={setAt} /> : <Empty icon="briefcase" title="No company, no company loan">Found one first. The banker will remember your name.</Empty>) : <Mortgage g={g} />}
    </Room>
  );
}
function Counter({ g, c, own, onPick }: P & { own: Company[]; onPick: (id: string) => void }) {
  const max = Math.max(...LOANS.map((k) => creditLeft(g, c, k)));
  const word = c.books.cash < 0 ? `${c.name} is below zero. Let us fix that today.` : max < 2e3 ? 'I have gone as far as I can. Pay something back, or bring me better numbers.' : c.trust > 0.65 ? `${c.name} always pays on time. Tell me what you need.` : c.trust < 0.35 ? 'I will be careful with you for a while. You know why.' : `I can go up to ${money(max)} for ${c.name}.`;
  return (
    <>
      <div class="advice"><p class="t15">{word}</p><span class="bustbox"><Face f={29} bust /></span></div>
      <div class="pad">
        {own.length > 1 && <PayerPick label="For which company" list={own.map((x) => x.id)} v={c.id} onPick={onPick} />}
        <H side={`${c.name} has ${money(c.books.cash)}`}>New loan</H>
        <div class="list">
          {LOANS.map((k) => {
            const x = creditLeft(g, c, k);
            return (
              <Li key={k.id} onClick={() => sheet('loan', c.id, k.id)}>
                <Icon n={k.id === 'work' ? 'coins' : k.id === 'grow' ? 'storefront' : 'buildings'} s={26} class={x >= 1000 ? 'gold' : 'dim3'} />
                <span class="grow"><b>{k.name}</b><span class="t13 dim" style={{ display: 'block' }}>{k.note}</span></span>
                <span class="right" style={{ flex: 'none' }}><b class="num">{x >= 1000 ? money(x) : k.id === 'prop' && !c.books.land ? 'Needs land' : 'Not now'}</b><span class="t12 dim num" style={{ display: 'block' }}>{pct(rateOf(g, c, k), 1)}</span></span>
              </Li>
            );
          })}
        </div>
        {c.loans.length > 0 && (
          <>
            <H side={`${money(c.books.loans)} in all`}>Running</H>
            <div class="list">
              {c.loans.map((l) => (
                <Li key={l.id} onClick={() => sheet('repay', c.id, l.id)}>
                  <span class="grow"><b>{l.name}</b><span class="t13 dim num" style={{ display: 'block' }}>{pct(l.rate, 1)}, {weeks(l.weeks)} left, {money(l.pay + (l.left * l.rate) / 52)} a week</span></span>
                  <b class="num">{money(l.left)}</b>
                </Li>
              ))}
            </div>
          </>
        )}
        <H side={<Trust v={c.trust} />}>Trust</H>
        <p class="t13 dim">Loans that are paid back on time build trust. It brings lower rates and larger sums.</p>
        <Btn kind="dark" icon="fork-knife" disabled={g.you.time < 1} onClick={() => run((gg) => { toast(meet(gg, 'bank', c), 'good'); }, 'good')}>Lunch with the banker, 1 hour</Btn>
      </div>
    </>
  );
}
const Trust = ({ v }: { v: number }) => <span class="pips wide" role="img" aria-label={`${Math.round(v * 5)} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} class={v * 5 >= i - 0.5 ? 'on' : ''} />)}</span>;
function Mortgage({ g }: { g: Game }) {
  const value = homesValue(g);
  const top = g.you.debt + mortgageLeft(g);
  const [x, setX] = useState<number | null>(null);
  const v = Math.min(Math.max(top, g.you.debt), x ?? g.you.debt);
  const d = v - g.you.debt;
  return (
    <>
      <div class="advice"><p class="t15">{g.you.debt > 0 ? `You owe us ${money(g.you.debt)}. No hurry, the interest is ${pct(mortgageRate(g), 1)}.` : value > 0 ? 'Your homes are worth something. We lend up to 60 % of it.' : 'Buy a home and we will happily lend you most of its price again.'}</p><span class="bustbox"><Face f={611} bust /></span></div>
      <div class="pad">
        <Facts items={[['Your homes', money(value)], ['You owe', money(g.you.debt)], ['Your account', money(g.you.cash)]]} />
        {top > 0 && (
          <div class="panel stack g3">
            <Dial name="Mortgage" value={money(v)} label="Mortgage" v={v} min={0} max={Math.max(top, g.you.debt)} step={1000} onInput={setX} text={money(v, true)} note={`${pct(mortgageRate(g), 1)} a year, that is ${money((v * mortgageRate(g)) / 52)} a week.`} />
            {Math.abs(d) >= 1000 && <Btn wide icon={d > 0 ? 'hand-arrow-down' : 'check-circle'} disabled={d < 0 && g.you.cash < 1000} onClick={() => { if (run((gg) => mortgage(gg, d), 'cash')) setX(null); }}>{d > 0 ? `Borrow ${money(d)}` : `Pay back ${money(Math.min(-d, g.you.cash))}`}</Btn>}
          </div>
        )}
        {!top && <Btn icon="house-line" onClick={() => room('home', undefined, 'homes')}>Look at homes</Btn>}
        <H>Money that works while you sleep</H>
        <div class="list">
          <Li onClick={() => room('market', undefined, 'fund')}><Icon n="chart-pie-slice" s={26} class="gold" /><span class="grow"><b>City index fund</b><span class="t13 dim" style={{ display: 'block' }}>A little of the 500 largest companies</span></span></Li>
        </div>
      </div>
    </>
  );
}
