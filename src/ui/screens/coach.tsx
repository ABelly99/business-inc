/** Ruth on the screen: over the map, inside a location, and the first time in a room. */
import { useEffect, useRef } from 'preact/hooks';
import { city } from '../../app/city';
import { follow, lens, pickLens } from '../../app/go';
import { calm, run, settings, useGame } from '../../app/state';
import { sfx } from '../../audio/sound';
import { closeTip, endTour, isNew, lesson, MEET, met, type Say, type Spot, tip, word } from '../../sim/coach';
import { Btn, cx, Icon, IconBtn } from '../kit/base';
import { Face } from '../kit/face';

const RUTH = 4;
/** Lets one button on the screen glow. The names are in screens.css. */
export function usePoint(name?: string) {
  useEffect(() => {
    const el = document.getElementById('app');
    if (!el || !name) return;
    el.dataset.point = name;
    return () => {
      if (el.dataset.point === name) delete el.dataset.point;
    };
  }, [name]);
}
let seen = '';
let framed = '';
/** The card above the big button. */
export function Coach() {
  const g = useGame();
  const l = lesson(g);
  const say = l?.say.map;
  const t = !l && settings.value.tips ? tip(g) : null;
  const id = l?.id ?? t?.id ?? '';
  const sites = say?.sites?.join() ?? '';
  usePoint(say?.point);
  useEffect(() => {
    if (id && id !== seen) setTimeout(() => sfx('pop'), 260);
    seen = id;
  }, [id]);
  useEffect(() => {
    if (l?.id === 'pick') pickLens('marked');
    else if (lens.value === 'marked') pickLens('all');
  }, [l?.id]);
  useEffect(() => {
    if (!city || !sites) return;
    const list = sites.split(',');
    city.beckon(list);
    if (framed !== `${l?.id}${sites}`) city.overlook(list, 160, 240);
    framed = `${l?.id}${sites}`;
    return () => city?.beckon([]);
  }, [sites, l?.id]);
  if (say) {
    return (
      <div class="coach glass" key={id} role="status">
        <span class="bustbox"><Face f={RUTH} s={64} bust /></span>
        <div class="grow">
          <p class="t14 w6">{say.t}</p>
          {say.ok ? (
            <Btn size="small" onClick={() => run((gg) => endTour(gg), 'good')}>{say.ok}</Btn>
          ) : (
            <button type="button" class="t12 w7 dim skip" onClick={() => run((gg) => endTour(gg), 'close')}>I know the way</button>
          )}
        </div>
      </div>
    );
  }
  if (!t) return null;
  return (
    <div class="coach glass" key={id} role="status">
      <span class="bustbox"><Face f={RUTH} s={64} bust /></span>
      <div class="grow">
        <p class="t14 w6">{t.t}</p>
        <Btn size="small" onClick={() => { run((gg) => closeTip(gg, t.id), null); follow(t.go); }}>{t.ok}</Btn>
      </div>
      <IconBtn n="x" label="Not now" bare onClick={() => run((gg) => closeTip(gg, t.id), 'close')} />
    </div>
  );
}

/** Her sentence under the results of a week, for people who go from week to week and never look at the map. */
export function Word({ leave }: { leave: () => void }) {
  const g = useGame();
  const w = g.tut || settings.value.tips ? word(g) : null;
  if (!w) return null;
  const go = () => {
    if (!w.go) return run((gg) => endTour(gg), 'good');
    if (w.id) run((gg) => closeTip(gg, w.id), null);
    leave();
    follow(w.go);
  };
  return (
    <div class="advice word" role="status">
      <div class="grow">
        <p class="t14 w6">{w.t}</p>
        <div class="row">
          <Btn size="small" onClick={go}>{w.ok}</Btn>
          {w.go && <button type="button" class="t13 w7 dim skip" onClick={() => run((gg) => (w.id ? closeTip(gg, w.id) : endTour(gg)), 'close')}>{w.id ? 'Not now' : 'I know the way'}</button>}
        </div>
      </div>
      <span class="bustbox"><Face f={RUTH} s={64} bust /></span>
    </div>
  );
}

/** What Ruth has to say in this spot, or nothing. */
export function useLesson(spot: Spot): Say | undefined {
  const say = lesson(useGame())?.say[spot];
  usePoint(spot === 'map' ? undefined : say?.point);
  return say;
}
/** Her words at the top of a screen. */
export function Teach({ say, onClick }: { say: Say; onClick?: () => void }) {
  return (
    <button type="button" class="advice" onClick={onClick}>
      <b class="t15 grow">{say.t}</b>
      <span class="bustbox"><Face f={RUTH} s={64} bust /></span>
    </button>
  );
}
/** One explanation, the first time somebody opens a kind of room. */
export function Meet({ k }: { k: string }) {
  const g = useGame();
  const el = useRef<HTMLDivElement>(null);
  if (!isNew(g, k) || !settings.value.tips) return null;
  const shut = () => {
    const x = el.current;
    const end = () => run((gg) => met(gg, k), 'tap');
    if (!x || calm()) return end();
    x.style.height = `${x.offsetHeight}px`;
    x.animate([{ height: `${x.offsetHeight}px`, opacity: 1 }, { height: '0px', minHeight: '0px', paddingBlock: '0px', opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.3,0,.2,1)' }).onfinish = end;
  };
  return (
    <div class={cx('advice meet')} ref={el}>
      <div class="grow">
        <p class="t14 w6">{MEET[k]}</p>
        <button type="button" class="gold w7 t14 skip" onClick={shut}><Icon n="check" s={16} />Got it</button>
      </div>
      <span class="bustbox"><Face f={RUTH} s={64} bust /></span>
    </div>
  );
}
