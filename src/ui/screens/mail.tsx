/** Letters: what people want from you, and what became of it. */
import { useEffect, useRef } from 'preact/hooks';
import { city } from '../../app/city';
import { follow } from '../../app/go';
import { back, bump, now, room, useGame } from '../../app/state';
import { buzz } from '../../app/haptics';
import { sfx } from '../../audio/sound';
import { SITES } from '../../city/grid';
import { answer } from '../../sim/events';
import { dateOf, readLetter } from '../../sim/say';
import type { Game, Msg } from '../../sim/types';
import { Btn, cx, Empty, Icon } from '../kit/base';
import { Face } from '../kit/face';
import { Signature } from '../kit/pen';
import { Room } from '../kit/shell';

const open = (m: Msg) => !!m.opts && !m.done;
export function InboxRoom() {
  const g = useGame();
  // the newest letter first, but those that wait the longest come before everything else
  const all = g.inbox;
  const ask = all.filter(open).reverse();
  const rest = all.filter((m) => !open(m));
  const Row = (m: Msg) => (
    <button type="button" key={m.id} class={cx('li mail', !m.read && 'new')} onClick={() => room('letter', m.id)}>
      <Face f={m.face} s={42} />
      <span class="grow">
        <span class="row between t12 dim"><span class="cut">{m.by ? `${m.by} answered` : m.from}</span><span style={{ flex: 'none' }}>{g.week === m.w ? 'This week' : `${dateOf(m.w).month.slice(0, 3)}, week ${dateOf(m.w).nth}`}</span></span>
        <b class="cut" style={{ display: 'block' }}>{m.title}</b>
        <span class="t13 dim cut" style={{ display: 'block' }}>{m.done ?? m.body}</span>
      </span>
    </button>
  );
  return (
    <Room tone="r-city" title="Letters" sub={ask.length ? `${ask.length} ${ask.length === 1 ? 'person waits' : 'people wait'} for an answer` : 'Nobody is waiting'}>
      <div class="pad">
        {!all.length && <Empty icon="envelope-simple" title="An empty desk">Enjoy it. It will not stay like this.</Empty>}
        {ask.length > 0 && <><h2 class="h">Waiting for you</h2><div class="list">{ask.map(Row)}</div></>}
        {rest.length > 0 && <><h2 class="h">{ask.length ? 'Everything else' : 'Received'}</h2><div class="list">{rest.slice(0, 40).map(Row)}</div></>}
      </div>
    </Room>
  );
}
/** Post from people who mean you, and not your company. */
const KIN = new Set(['cousin', 'friend', 'lunch', 'gala']);
const OFFICE: [RegExp, string][] = [[/Bank/, 'bank1'], [/Exchange|Shareholders/, 'nyx'], [/Sterling/, 'ib']];
/** The address a letter comes from. The stamp shows it, the colour of the envelope follows from it. */
function sender(g: Game, m: Msg): { site: string; kind: 'place' | 'office' | 'friend' } {
  const [what, which] = (m.go ?? '').split(':');
  const units = Object.values(g.cos).flatMap((c) => c.units);
  const u = units.find((x) => x.id === (m.d?.u ?? (what === 'unit' ? which : '')));
  const c = g.cos[String(m.d?.c ?? which)];
  const desk = OFFICE.find(([like]) => like.test(m.from))?.[1];
  // everybody else lives somewhere in the city, always in the same street
  const street = SITES[[...m.from].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 120].id;
  if (KIN.has(m.ev ?? '') || m.from === 'Ruth') return { site: street, kind: 'friend' };
  if (desk) return { site: desk, kind: 'office' };
  if (u) return { site: u.site, kind: 'place' };
  return { site: c?.hq.site || c?.units[0]?.site || street, kind: 'office' };
}
/** A stamp with a view of the sender's address, and the postmark of the week. */
function Postage({ site, m }: { site: string; m: Msg }) {
  const el = useRef<HTMLSpanElement>(null);
  const d = dateOf(m.w);
  useEffect(() => {
    // the picture is taken when the letter has stopped moving
    const t = setTimeout(() => {
      const pic = city?.photo(site, 204, 252, 1.9);
      if (pic) el.current?.replaceChildren(pic);
    }, 420);
    return () => clearTimeout(t);
  }, [m.id]);
  return (
    <span class="postage" aria-hidden="true">
      <span class="view" ref={el} />
      <b>78¢</b>
      <svg class="mark" viewBox="0 0 126 60" width="126" height="60" aria-hidden="true">
        <path id="round-mark" d="M75 30a21 21 0 0 1 42 0" fill="none" />
        <g fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="96" cy="30" r="28" />
          <circle cx="96" cy="30" r="17.5" />
          {[12, 24, 36, 48].map((y) => <path key={y} d={`M2 ${y}q8-6 16 0t16 0 16 0 16 0`} />)}
        </g>
        <g fill="currentColor" text-anchor="middle" font-size="8.5">
          <text class="ring" font-size="7"><textPath href="#round-mark" startOffset="50%">NEW YORK</textPath></text>
          <text x="96" y="28.5">{d.month.slice(0, 3).toUpperCase()}</text>
          <text x="96" y="38">{d.year}</text>
        </g>
      </svg>
    </span>
  );
}
const GO: Record<string, string> = { unit: 'Go there', hq: 'Go to the head office', lab: 'Visit the lab', money: 'Look at the books', career: 'See your career', co: 'Look at the company', market: 'Go to the exchange' };
export function LetterRoom({ id = '' }: { id?: string }) {
  const g = useGame();
  const m = g.inbox.find((x) => x.id === id);
  useEffect(() => {
    if (m && !m.read && !open(m)) {
      readLetter(now(), id);
      bump();
    }
  }, [id]);
  if (!m) return <Room tone="r-city" title="Letter"><Empty icon="envelope-simple-open" title="This letter is gone" /></Room>;
  const left = (m.due ?? 0) - g.week;
  const pick = (i: number) => {
    const g0 = now();
    const t = answer(g0, m.id, i);
    sfx(t ? 'sign' : 'no');
    buzz('key');
    bump();
  };
  const next = g.inbox.find((x) => open(x) && x.id !== id);
  const by = sender(g, m);
  return (
    <Room
      tone="r-city" title={m.from} sub={m.role} left={<Face f={m.face} s={42} />}
      foot={
        open(m) ? undefined : (
          <div class={m.go && next ? 'two' : ''}>
            {m.go && <Btn wide kind={next ? 'dark' : 'accent'} onClick={() => { back(); follow(m.go!); }}>{GO[m.go.split(':')[0]] ?? 'Have a look'}</Btn>}
            {next ? <Btn wide icon="envelope-simple" onClick={() => { back(); room('letter', next.id); }}>Next letter</Btn> : !m.go && <Btn wide kind="dark" onClick={back}>Put it away</Btn>}
          </div>
        )
      }
    >
      <div class="pad desk">
        <div class={cx('mailed', by.kind)} key={m.id}>
          <article class="letter">
            <header>
              <span class="t13">{dateOf(m.w).long}</span>
              <Postage site={by.site} m={m} />
            </header>
            <h2>{m.title}</h2>
            {m.body.split('\n').map((p) => <p key={p}>{p}</p>)}
            <Signature name={m.from} />
          </article>
          <svg class="pocket" viewBox="0 0 380 100" preserveAspectRatio="none" aria-hidden="true">
            <path class="side" d="M0 0 194 58 0 100z" />
            <path class="side" d="M380 0 186 58 380 100z" />
            <path class="low" d="M0 100 172 45q18-10 36 0l172 55z" />
          </svg>
        </div>
        {m.done && <p class="slip" role="status"><Icon n="check" s={20} /><span>{m.by && <b>{m.by} decided: </b>}{m.done}</span></p>}
        {open(m) && (
          <div class="stack g3 up answers">
            {m.opts!.map((o, i) => (
              <button type="button" class="pick answer" key={o.label} onClick={() => pick(i)}>
                <span class="grow"><b class="t15">{o.label}</b>{o.hint && <span class="t13 dim" style={{ display: 'block' }}>{o.hint}</span>}</span>
                <Icon n="caret-right" s={16} class="gold" />
              </button>
            ))}
            {m.due != null && <p class="t13 dim3 center">{left > 0 ? `You have ${left} ${left === 1 ? 'week' : 'weeks'} to think.` : 'Decide before the week ends.'}</p>}
          </div>
        )}
      </div>
    </Room>
  );
}
