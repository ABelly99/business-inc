/** Results of the week: one number first, then who made it, then what to do about it. */
import { useMemo } from 'preact/hooks';
import { follow } from '../../app/go';
import { myUnits, unitOf } from '../../app/play';
import { back, calm, room, sheet, useGame } from '../../app/state';
import { SITE } from '../../city/grid';
import { goalBoard } from '../../sim/goals';
import { dateOf, money, waiting, weeks } from '../../sim/say';
import { between } from '../../sim/why';
import { Bar, Btn, cx, Delta, Icon, Logo, Num } from '../kit/base';
import { Spark } from '../kit/charts';
import { Face } from '../kit/face';
import { Sheet } from '../kit/shell';
import { stageOf } from '../kit/parts';
import { Word } from './coach';
import { NextWeek, SKY } from './map';
import { VowRow } from './year';

export function WeekSheet() {
  const g = useGame();
  const r = g.report;
  const d = dateOf(r?.w ?? g.week);
  // the two that are closest: what is almost done is worth another week
  const goals = goalBoard(g).filter((x) => x.tier !== 'dream' && x.at(g) < 1).sort((a, b) => b.at(g) - a.at(g)).slice(0, 2);
  const list = useMemo(() => {
    if (!r) return [];
    const by = [...r.units].map((u) => ({ ...u, d: u.profit - u.was }));
    const best = [...by].sort((a, b) => b.profit - a.profit)[0];
    const move = by.filter((u) => u !== best).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    return [best, ...move].filter(Boolean).slice(0, 4);
  }, [r]);
  if (!r) return null;
  const net = r.co.reduce((t, c) => t + c.net, 0);
  const was = r.co.reduce((t, c) => t + c.netWas, 0);
  const rev = r.co.reduce((t, c) => t + c.rev, 0);
  const wait = waiting(g).length;
  const hist = g.you.worth.slice(-20);
  // with one company the rows add up to the number at the top
  const firm = r.co.length === 1 ? g.cos[r.co[0].id] : null;
  const rest = firm && between(firm, r);
  const others = r.units.reduce((t, u) => t + u.profit, 0) - list.reduce((t, u) => t + u.profit, 0);
  const late = calm() ? 0 : 420;
  // nothing is open yet: the week belongs to the builders, not to a red number
  const soon = r.units.length ? undefined : myUnits(g).filter(({ u }) => u.build > 0).sort((a, b) => a.u.build - b.u.build)[0];
  return (
    <Sheet
      tone="r-city" label="Results of the week"
      foot={
        <div class="deck2">
          {wait > 0
            ? <Btn size="big" icon="envelope-simple" onClick={() => { back(); const m = waiting(g)[0]; room(wait === 1 ? 'letter' : 'inbox', wait === 1 ? m.id : undefined); }}>{wait === 1 ? 'Letter' : `${wait} letters`}</Btn>
            : <Btn size="big" kind="dark" icon="map-trifold" onClick={back}>City</Btn>}
          <NextWeek />
        </div>
      }
    >
      {soon ? (
        <>
          <div class="result">
            <div>
              <span class="t13 dim w6">{d.month} {d.year}, week {d.nth}</span>
              <div class="t40 w8">{weeks(soon.u.build)}</div>
              <span class="t14 dim">until {soon.u.kind === 'airline' ? 'the first flight' : 'the doors open'}</span>
            </div>
            <span class="right t13 dim">Paid this week<b class="t17 num" style={{ display: 'block', color: 'var(--text)' }}>{money(Math.max(0, -net), true)}</b></span>
          </div>
          <div class="stack g2">
            <Bar v={Math.max(0.06, 1 - soon.u.build / Math.max(1, soon.u.buildTotal))} />
            <span class="t14 dim">{stageOf(soon.u)}</span>
          </div>
        </>
      ) : <div class="result">
        <div>
          <span class="t13 dim w6">{d.month} {d.year}, week {d.nth}</span>
          <div class={cx('t40 w8 num', net < 0 ? 'bad' : '')}><Num v={net} from={0} f="full" ms={760} tick /></div>
          <span class="row t14" style={{ gap: '8px' }}><span class="dim">Profit after tax</span><Delta v={net - was} zero="like last week" /></span>
        </div>
        <span class="right t13 dim">Sales<b class="t17 num" style={{ display: 'block', color: 'var(--text)' }}><Num v={rev} from={0} ms={760} /></b></span>
      </div>}
      {r.sky && !soon && <p class="row t14 dim" style={{ gap: '9px', marginTop: '-4px' }}><Icon n={SKY[g.weather]} s={20} class="gold" />{r.sky}</p>}
      {r.co.length > 1 && (
        <div class="list">
          {r.co.slice().sort((a, b) => b.net - a.net).slice(0, 6).map((c) => g.cos[c.id] && (
            <button type="button" class="li slim" key={c.id} onClick={() => { back(); follow(g.cos[c.id].units.length ? `hq:${c.id}` : `co:${c.id}`); }}>
              <Logo c={g.cos[c.id]} s={28} />
              <span class="grow cut w6">{g.cos[c.id].name}</span>
              <span class="t13 dim num">{money(c.rev)}</span>
              <b class={cx('num t14', c.net < 0 && 'bad')} style={{ minWidth: '66px', textAlign: 'right' }}>{money(c.net)}</b>
            </button>
          ))}
        </div>
      )}
      {list.length > 0 && (
        <div class="list">
          {list.map((u, i) => {
            const x = unitOf(g, u.unit);
            if (!x) return null;
            return (
              <button type="button" class="li slim rise" style={{ animationDelay: `${late + i * 90}ms` }} key={u.unit} onClick={() => { back(); room('place', u.unit); }}>
                {i === 0 && list.length > 1 ? <span class="ib bare" style={{ width: '28px', height: '28px' }}><Icon n="trophy" s={21} class="gold" /></span> : <Logo c={x.c} s={28} />}
                <span class="grow" style={{ minWidth: 0 }}>
                  <span class="row between" style={{ gap: '8px' }}>
                    <span class="cut w6">{x.u.kind === 'airline' ? x.c.name : SITE[u.site].name}</span>
                    <span class="t13" style={{ flex: 'none' }}><Delta v={u.d} zero="" /></span>
                  </span>
                  {u.why && <span class="t12 dim" style={{ display: 'block' }}>{u.why}</span>}
                </span>
                <b class={cx('num t14', u.profit < 0 && 'bad')} style={{ minWidth: '66px', textAlign: 'right' }}>{money(u.profit)}</b>
              </button>
            );
          })}
          {firm && r.units.length > list.length && (
            <button type="button" class="li slim" onClick={() => { back(); room('places'); }}>
              <span class="ib bare" style={{ width: '28px', height: '28px' }}><Icon n="storefront" s={20} class="dim3" /></span>
              <span class="grow dim t14">{r.units.length - list.length} more {r.units.length - list.length === 1 ? 'place' : 'places'}</span>
              <b class={cx('num t14', others < 0 ? 'bad' : 'dim')}>{money(others)}</b>
            </button>
          )}
          {rest && firm && (
            <button type="button" class="li slim" onClick={() => { back(); follow(`money:${firm.id}`); }}>
              <span class="ib bare" style={{ width: '28px', height: '28px' }}><Icon n="receipt" s={20} class="dim3" /></span>
              <span class="grow dim t14">{rest.t}</span>
              <b class="num t14 dim">{rest.v > 0 ? '+' : ''}{money(rest.v)}</b>
            </button>
          )}
        </div>
      )}
      <Word leave={back} />
      {r.notes.length > 0 && (
        <div class="stack">
          {r.notes.slice(0, 4).map((n, i) => (
            <button type="button" class={cx('panel tight row rise', n.tone === 'bad' ? 'badish' : n.tone === 'good' ? 'goodish' : '')} style={{ animationDelay: `${late + 360 + i * 80}ms`, display: 'flex' }} key={n.t + i} onClick={() => { back(); if (n.go) follow(n.go); }}>
              <Icon n={n.go?.startsWith('mail') ? 'envelope-simple' : n.tone === 'bad' ? 'warning' : n.tone === 'good' ? 'confetti' : 'info'} s={20} class={n.tone === 'bad' ? 'bad' : n.tone === 'good' ? 'good' : 'gold'} />
              <span class="grow t14 w6">{n.t}</span>
              <Icon n="caret-right" s={14} class="dim3" />
            </button>
          ))}
        </div>
      )}
      <button type="button" class="panel row" style={{ display: 'flex', gap: '12px' }} onClick={() => { back(); room('home'); }}>
        <Face f={g.you.face} s={40} />
        <span class="grow">
          <span class="t13 dim">You are worth</span>
          <span class="row" style={{ gap: '8px' }}><b class="t17 num"><Num v={r.you.worth} from={r.you.was} ms={900} /></b><span class="t13"><Delta v={r.you.worth - r.you.was} zero="" /></span></span>
          {(r.you.pay > 0 || r.you.div > 0) && <span class="t12 dim">{[r.you.pay > 0 && `${money(r.you.pay)} salary`, r.you.div > 0 && `${money(r.you.div)} dividends`].filter(Boolean).join(', ')}</span>}
        </span>
        <Spark d={hist} w={92} h={34} />
      </button>
      {r.paper && (
        <button type="button" class="clip" onClick={() => { back(); room('papers'); }}>
          <span class="t11">The Empire Ledger</span>
          <b>{g.papers[g.papers.length - 1]?.items[0]?.t}</b>
          <Icon n="caret-right" s={14} />
        </button>
      )}
      {g.vows && (
        <button type="button" class="panel tight row" style={{ display: 'flex' }} onClick={() => sheet('vow')}>
          <Icon n="signature" s={20} class="gold" />
          <span class="grow t14 w6">What will you promise for {d.year}?</span>
          <Icon n="caret-right" s={14} class="dim3" />
        </button>
      )}
      <VowRow onClick={() => { back(); room('career'); }} />
      {goals.map((q) => (
        <button type="button" class="row" style={{ gap: '10px', width: '100%' }} key={q.id} onClick={() => { back(); room('career'); }}>
          <Icon n={q.icon} s={22} class="gold" />
          <span class="grow"><span class="row between t13"><b>{q.name}</b><span class="dim num">{Math.floor(q.at(g) * 100)} %</span></span><span style={{ display: 'block', marginTop: '4px' }}><Bar v={q.at(g)} thin /></span></span>
        </button>
      ))}
    </Sheet>
  );
}
