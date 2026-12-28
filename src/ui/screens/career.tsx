/** Level, goals and everything you have done so far. */
import { follow } from '../../app/go';
import { room, sheet, useGame } from '../../app/state';
import { whereTo } from '../../sim/coach';
import { GOAL, goalBoard, GOALS, levelXp, perksDue, titleOf } from '../../sim/goals';
import { PERK } from '../../sim/data/life';
import { WORDS } from '../../sim/data/offers';
import { dateOf, money, people, weeks } from '../../sim/say';
import type { Industry } from '../../sim/types';
import { vowNow } from '../../sim/year';
import { Btn, H, Icon, KV, Li, Ring } from '../kit/base';
import { Face } from '../kit/face';
import { Room } from '../kit/shell';
import { replay, VowRow } from './year';

const TIER = { now: 'Now', next: 'Next', dream: 'One day' };
export function CareerRoom() {
  const g = useGame();
  const l = g.you.level;
  const a = levelXp(l);
  const b = levelXp(l + 1);
  const due = perksDue(g);
  const list = goalBoard(g);
  const done = g.goals.filter((id) => GOAL[id]);
  const served = (Object.keys(g.stats.served) as Industry[]).filter((k) => g.stats.served[k] > 0);
  return (
    <Room tone="r-home" title="Career" sub={`${weeks(g.week)} in business`}>
      <div class="pad">
        <div class="row" style={{ gap: '18px', padding: '4px 2px 2px' }}>
          <Ring v={(g.you.xp - a) / (b - a)} s={104} w={7}><Face f={g.you.face} s={82} /></Ring>
          <div class="grow">
            <b class="t30 w8" style={{ display: 'block' }}>{titleOf(l)}</b>
            <span class="t15 dim">Level {l}</span>
            <span class="t13 dim3 num" style={{ display: 'block' }}>{Math.ceil(b - g.you.xp)} points to level {l + 1}</span>
          </div>
        </div>
        {due > 0 && <Btn wide size="big" icon="star" onClick={() => sheet('perk')}>{due > 1 ? `${due} new abilities to choose` : 'Choose a new ability'}</Btn>}
        {(g.vow || g.vows) && (
          <>
            <H>Your promise for {dateOf(g.week).year}</H>
            {g.vows ? <Btn wide icon="signature" onClick={() => sheet('vow')}>Choose a promise</Btn> : g.vow && (
              <div class="panel stack g2">
                <VowRow />
                <span class="t13 dim">{vowNow(g, g.vow)}{!g.vow.kept && `. It brings ${g.vow.xp} points.`}</span>
              </div>
            )}
          </>
        )}
        <H side={`${done.length} of ${GOALS.length} reached`}>Goals</H>
        <div class="stack">
          {list.map((q) => (
            <button type="button" class="ticketrow" key={q.id} disabled={!whereTo(g, q.id)} onClick={() => follow(whereTo(g, q.id) ?? '')}>
              <span class="stub"><Icon n={q.icon} s={28} /></span>
              <div class="grow">
                <span class="t12 w6">{TIER[q.tier]}</span>
                <b class="t17">{q.name}</b>
                {q.note && <span class="t13">{q.note}</span>}
                <span class="meter"><i style={{ width: `${Math.round(Math.min(1, q.at(g)) * 100)}%` }} /></span>
              </div>
              <span class="pts num">+{q.xp}{whereTo(g, q.id) && <Icon n="caret-right" s={15} />}</span>
            </button>
          ))}
          {!list.length && <p class="t15 dim">You have reached every goal there is. New York will need a new list.</p>}
        </div>
        {g.you.perks.length > 0 && (
          <>
            <H>What you have learned</H>
            <div class="list">{g.you.perks.map((id) => PERK[id] && <div class="li" key={id}><Icon n={PERK[id].icon} s={26} class="gold" /><span class="grow"><b>{PERK[id].name}</b><span class="t13 dim" style={{ display: 'block' }}>{PERK[id].note}</span></span></div>)}</div>
          </>
        )}
        {g.years.length > 0 && (
          <>
            <H>Your years</H>
            <div class="list">
              {g.years.map((y, i) => (
                <Li key={y.y} label={`Look back at ${y.y}`} onClick={() => replay(i)}>
                  <b class="t17 num">{y.y}</b>
                  <span class="grow t13 dim">Worth {money(y.worth[y.worth.length - 1])} at the end{y.vow && (y.vow.kept ? ', promise kept' : ', promise not kept')}</span>
                </Li>
              )).reverse()}
            </div>
          </>
        )}
        <H>In numbers</H>
        <div class="panel">
          {served.map((k) => <KV key={k} k={{ coffee: 'Coffees and snacks sold', hotel: 'Hotel nights', taxi: 'Taxi rides', airline: 'Passengers flown' }[k] ?? WORDS[k].units} v={people(g.stats.served[k])} />)}
          <KV k="Locations opened" v={g.stats.opened} />
          <KV k="People hired" v={people(g.stats.hires)} />
          {g.stats.bought > 0 && <KV k="Companies taken over" v={g.stats.bought} />}
          {g.stats.ipos > 0 && <KV k="Companies listed" v={g.stats.ipos} />}
          <KV k="Best week" v={money(g.stats.bestWeek)} />
          <KV k="Best place on the rich list" v={g.you.bestRank < 900 ? g.you.bestRank : 'not yet'} />
        </div>
        {done.length > 0 && (
          <>
            <H>Reached</H>
            <div class="stamps">{[...done].reverse().map((id) => <span key={id}><Icon n={GOAL[id].icon} s={20} />{GOAL[id].name}</span>)}</div>
          </>
        )}
        <Btn kind="dark" icon="crown-simple" onClick={() => room('ranks')}>The rich list</Btn>
      </div>
    </Room>
  );
}
