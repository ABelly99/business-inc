/** Who owns whom, drawn as a family tree, and the lists that everybody reads first. */
import { useState } from 'preact/hooks';
import { room, sheet, useGame } from '../../app/state';
import { avg } from '../../sim/core';
import { cap } from '../../sim/market';
import { childrenOf, live, mine, stake, YOU, yours } from '../../sim/own';
import { money } from '../../sim/say';
import type { Game } from '../../sim/types';
import { richList, worthParts } from '../../sim/wealth';
import { Bar, Btn, cx, Empty, H, Icon, Logo, Seg } from '../kit/base';
import { Face } from '../kit/face';
import { FirmRow, Move, moved, share, what, yearly } from '../kit/firms';
import { Facts } from '../kit/parts';
import { Meet } from './coach';
import { Room, type TabDef, useTab } from '../kit/shell';

/** Companies under one owner. Thick lines carry the majority, dotted ones only a say. */
function Branch({ g, holder, least, trail }: { g: Game; holder: string; least: number; trail: string[] }) {
  const kids = childrenOf(g, holder).filter((c) => stake(c, holder) >= least && !trail.includes(c.id));
  if (!kids.length || trail.length > 5) return null;
  return (
    <ul class="tree">
      {kids.map((c) => {
        const p = stake(c, holder);
        return (
          <li key={c.id} class={p > 0.5 ? 'own' : ''}>
            <button type="button" class="node" onClick={() => room('company', c.id)}>
              <Logo c={c} s={36} />
              <span class="grow">
                <b class="cut">{c.name}</b>
                <span class="t12 dim cut">{what(c)}</span>
              </span>
              <span class="right">
                <b class="num">{share(p)}</b>
                <span class="t12 dim num">{money(p * cap(g, c))}</span>
              </span>
            </button>
            <Branch g={g} holder={c.id} least={least} trail={[...trail, c.id]} />
          </li>
        );
      })}
    </ul>
  );
}
export function EmpireRoom() {
  const g = useGame();
  const [all, setAll] = useState<'mine' | 'city'>('mine');
  const own = mine(g);
  const parts = worthParts(g);
  const rich = richList(g).filter((r) => !r.you && childrenOf(g, r.id).length > 0);
  const run = own.filter((c) => !c.ext);
  return (
    <Room tone="r-hq" title="Who owns whom" sub={own.length ? `${own.length} ${own.length === 1 ? 'company does' : 'companies do'} what you say` : 'Nobody does what you say yet'}>
      <Meet k="empire" />
      <div class="pad">
        <Seg label="Whose companies" accent v={all} onPick={setAll} items={[{ id: 'mine', name: 'Yours' }, { id: 'city', name: 'All of New York' }]} />
        {all === 'mine' ? (
          <>
            {run.length > 0 && <Facts items={[['Places', run.reduce((t, c) => t + c.units.length, 0)], ['Sales a week', money(run.reduce((t, c) => t + avg(c.wkRev, 4), 0))], ['Profit a year', money(own.reduce((t, c) => t + yearly(c), 0))]]} />}
            <div>
              <div class="node root">
                <Face f={g.you.face} s={52} />
                <span class="grow"><b class="t17">{g.you.name}</b><span class="t13 dim">You, at the top</span></span>
                <span class="right"><b class="num">{money(parts.shares)}</b><span class="t12 dim">in companies</span></span>
              </div>
              <Branch g={g} holder={YOU} least={0} trail={[]} />
            </div>
            {!childrenOf(g, YOU).length && <Empty icon="tree-structure" title="A tree without branches">Found a company or buy shares. Everything that you own hangs below you here.</Empty>}
            <p class="legend"><span><i class="ln own" />more than half, you decide</span><span><i class="ln" />a part, you have a say</span></p>
            <div class="two">
              <Btn kind="dark" icon="plus" onClick={() => sheet('found', 'holding')}>Found a holding</Btn>
              <Btn kind="dark" icon="handshake" onClick={() => room('deals')}>Buy a company</Btn>
            </div>
          </>
        ) : (
          rich.map((r) => (
            <div key={r.id}>
              <button type="button" class="node root" onClick={() => sheet('tycoon', r.id, childrenOf(g, r.id)[0]?.id)}>
                <Face f={r.face} s={44} wear="suit" />
                <span class="grow"><b>{r.name}</b><span class="t12 dim cut">{r.line}</span></span>
                <b class="num t14">{money(r.worth)}</b>
              </button>
              <Branch g={g} holder={r.id} least={0.02} trail={[]} />
            </div>
          ))
        )}
      </div>
    </Room>
  );
}

/** The richest people and the largest companies. */
export function RanksRoom() {
  const g = useGame();
  const tabs: TabDef[] = [{ id: 'rich', name: 'People', icon: 'crown-simple' }, { id: 'firms', name: 'Companies', icon: 'buildings' }];
  const tab = useTab(tabs);
  const rich = richList(g);
  const at = rich.findIndex((r) => r.you);
  const me = rich[at];
  const next = rich[at - 1];
  const firms = live(g).sort((a, b) => cap(g, b) - cap(g, a));
  const first = firms.findIndex((c) => yours(g, c.id));
  return (
    <Room tone="r-home" title={tab === 'rich' ? 'The rich list' : 'Largest companies'} sub={tab === 'rich' ? 'As printed in The Empire Ledger' : `${firms.length} companies in the city`} tabs={tabs}>
      <div class="pad">
        {tab === 'rich' ? (
          <>
            <div class="panel stitch stack">
              <div class="row" style={{ gap: '14px' }}>
                <Face f={g.you.face} s={58} />
                <span class="grow"><span class="t13 dim w6">You are number</span><b class="t40 num" style={{ display: 'block', lineHeight: 1 }}>{at + 1}</b></span>
                <b class="t20 num">{money(me.worth)}</b>
              </div>
              {next && (
                <div>
                  <Bar v={Math.max(0.02, me.worth / next.worth)} />
                  <p class="t13 dim" style={{ marginTop: '6px' }}>{next.name} is {money(next.worth - me.worth)} ahead of you.</p>
                </div>
              )}
              {!next && <p class="t14 dim">Nobody in New York is richer. The Ledger has started to print your breakfast.</p>}
            </div>
            <ol class="list">
              {rich.map((r, i) => (
                <li key={r.id} class={cx('rank', r.you && 'me')}>
                  <button type="button" class="li" disabled={r.you} onClick={() => sheet('tycoon', r.id, childrenOf(g, r.id)[0]?.id)}>
                    <b class="nr num">{i + 1}</b>
                    <Face f={r.face} s={38} wear={r.you ? undefined : 'suit'} />
                    <span class="grow"><b class="cut" style={{ display: 'block' }}>{r.you ? `${r.name}, you` : r.name}</b>{r.line && <span class="t12 dim cut" style={{ display: 'block' }}>{r.line}</span>}</span>
                    <b class="num t14">{money(r.worth)}</b>
                  </button>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            {first >= 0 && <p class="panel tight row t14"><Icon n="flag" s={22} class="gold" /><span class="grow">Your largest company, {firms[first].name}, is <b>number {first + 1}</b>.</span></p>}
            <H side="value and change in a year">All companies</H>
            <ol class="list">
              {firms.map((c, i) => (
                <li key={c.id} class={cx('rank', yours(g, c.id) && 'me')}>
                  <b class="nr num">{i + 1}</b>
                  <FirmRow c={c} right={<span class="right"><b class="num t14" style={{ display: 'block' }}>{money(cap(g, c))}</b><span class="t12"><Move v={moved(c, 52)} /></span></span>} />
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </Room>
  );
}
