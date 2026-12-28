/** Letters: what people want from you, and what became of it. */
import { useEffect } from 'preact/hooks';
import { follow } from '../../app/go';
import { back, bump, now, room, useGame } from '../../app/state';
import { buzz } from '../../app/haptics';
import { sfx } from '../../audio/sound';
import { answer } from '../../sim/events';
import { dateOf, readLetter } from '../../sim/say';
import type { Msg } from '../../sim/types';
import { Btn, cx, Empty, Icon } from '../kit/base';
import { Face } from '../kit/face';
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
      <div class="pad">
        <article class="letter">
          <span class="t13">{dateOf(m.w).long}</span>
          <h2>{m.title}</h2>
          {m.body.split('\n').map((p) => <p key={p}>{p}</p>)}
          {m.done && <p class="reply"><Icon n="check" s={18} /><span>{m.by && <b>{m.by} decided: </b>}{m.done}</span></p>}
        </article>
        {open(m) && (
          <div class="stack g3 up">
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
