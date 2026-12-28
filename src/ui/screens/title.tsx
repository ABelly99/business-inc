/** Title, saved careers and the three questions before a new career starts. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { buzz } from '../../app/haptics';
import { begin, erase, resume } from '../../app/play';
import * as saves from '../../app/saves';
import { back, room, sheet, toast, toMap } from '../../app/state';
import { city } from '../../app/city';
import { sfx } from '../../audio/sound';
import { inkOn } from '../../city/atlas';
import type { Glyph } from '../../data/glyphs';
import { LOGO_GLYPHS } from '../../data/glyphs';
import { STARTS } from '../../sim/data/life';
import { dateOf, money } from '../../sim/say';
import { titleOf } from '../../sim/goals';
import { Btn, cx, H, hex, Icon, IconBtn, Li, Logo } from '../kit/base';
import { Dial } from '../kit/slider';
import { Face } from '../kit/face';
import { Room, Sheet } from '../kit/shell';
import { Shopfront } from '../kit/shopfront';
import { Install } from './settings';

export const COLORS = [0xb5432f, 0xd9722e, 0xe3a93c, 0xf0c419, 0x7c8c3a, 0x2f7a55, 0x1f6f6c, 0x2a6fa8, 0x27406b, 0x5b4a8a, 0x9a3b63, 0xd46a78, 0x6b4632, 0x23262c, 0x7a828a, 0xe9e0cf];

export function Title() {
  const [list, set] = useState<(saves.Meta | null)[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void saves.metas().then(set);
  }, []);
  const last = list?.filter((m): m is saves.Meta => !!m).sort((a, b) => b.at - a.at)[0];
  const free = [1, 2, 3].find((s) => !list?.[s - 1]);
  return (
    <div class="title fade-in">
      <div>
        <h1>
          Business
          <br />
          Inc.
          <small>Start with one café. End with your name on the skyline.</small>
        </h1>
      </div>
      <div class="stack g3 up r-city">
        {list && !last && <Install first />}
        {last && (
          <Btn
            size="big" wide kind="brass" icon="play" disabled={busy}
            sub={`${last.name}, ${dateOf(last.week).short}, worth ${money(last.worth)}`}
            onClick={async () => {
              setBusy(true);
              if (!(await resume(last.slot))) toast('This career could not be read', 'bad');
              setBusy(false);
            }}
          >
            Continue
          </Btn>
        )}
        {list && (
          <Btn size="big" wide kind={last ? 'dark' : 'brass'} icon="signature" onClick={() => (free ? room('new', String(free)) : sheet('slots'))}>
            Start a new career
          </Btn>
        )}
        <div class="two">
          <Btn kind="dark" icon="floppy-disk" onClick={() => sheet('slots')}>Careers</Btn>
          <Btn kind="dark" icon="gear-six" onClick={() => room('settings')}>Settings</Btn>
        </div>
      </div>
    </div>
  );
}

export function SlotsSheet() {
  const [list, set] = useState<(saves.Meta | null)[]>([]);
  const [ask, setAsk] = useState(0);
  const read = () => void saves.metas().then(set);
  useEffect(read, []);
  return (
    <Sheet tone="r-city" title="Careers" sub="Three places to save. The game saves by itself.">
      <div class="list">
        {[1, 2, 3].map((s) => {
          const m = list[s - 1];
          if (!m) return (
            <Li key={s} onClick={() => { void saves.settle(); back(); room('new', String(s)); }}>
              <span class="ib bare"><Icon n="plus" s={24} class="dim3" /></span>
              <span class="grow dim">Free place</span>
            </Li>
          );
          return (
            <div class="li" key={s}>
              <button type="button" class="row grow" style={{ gap: '12px' }} onClick={async () => { if (await resume(s)) toMap(); else toast('This career could not be read', 'bad'); }}>
                <Face f={m.face} s={44} />
                <span class="grow">
                  <b class="cut" style={{ display: 'block' }}>{m.name}</b>
                  <span class="t13 dim">{dateOf(m.week).short}, {titleOf(m.level)}, {money(m.worth)}</span>
                </span>
                {m.brand && <Logo c={m.brand} s={30} />}
              </button>
              <IconBtn n="trash" label={`Delete ${m.name}`} bare onClick={() => setAsk(ask === s ? 0 : s)} />
            </div>
          );
        })}
      </div>
      {ask > 0 && (
        <div class="panel badish stack g3">
          <b>Delete this career for good?</b>
          <div class="two">
            <Btn kind="dark" onClick={() => setAsk(0)}>Keep it</Btn>
            <Btn kind="red" icon="trash" onClick={async () => { await erase(ask); setAsk(0); read(); sfx('close'); }}>Delete</Btn>
          </div>
        </div>
      )}
    </Sheet>
  );
}

const IDEAS = ['Lamplight Coffee', 'Odd Monday', 'Copper Cat', 'Slow Tuesday', 'North Window', 'Tin Roof Coffee', 'Good Stairs', 'Paper Boat', 'Left Lane Coffee', 'Seven Spoons', 'Quiet Kettle', 'Warm Corner', 'Small Thunder', 'Blue Ladder'];
/** Choose name, colour and symbol. Used when founding and when rebranding. */
export function SignMaker({ look, set }: { look: { name: string; color: number; glyph: Glyph }; set: (l: { name: string; color: number; glyph: Glyph }) => void }) {
  return (
    <div class="stack g3">
      <Shopfront look={look} />
      <div class="row">
        <input class="field grow" aria-label="Company name" placeholder="Name" maxLength={22} value={look.name} onInput={(e) => set({ ...look, name: (e.target as HTMLInputElement).value })} autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="done" onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
        <IconBtn n="dice-five" label="Another name" onClick={() => { sfx('pop'); set({ ...look, name: IDEAS[(IDEAS.indexOf(look.name) + 1 + Math.floor(Math.random() * 5)) % IDEAS.length] }); }} />
      </div>
      <div class="swatches" role="radiogroup" aria-label="Colour">
        {COLORS.map((c) => (
          <button type="button" key={c} role="radio" aria-checked={c === look.color} aria-label={`Colour ${hex(c)}`} style={{ background: hex(c), color: inkOn(c) }} onClick={() => { sfx('tab'); buzz('tap'); set({ ...look, color: c }); }}>
            {c === look.color && <Icon n="check" s={18} />}
          </button>
        ))}
      </div>
      <div class="glyphs" role="radiogroup" aria-label="Symbol">
        {LOGO_GLYPHS.map((n) => (
          <button type="button" key={n} role="radio" aria-checked={n === look.glyph} aria-label={n.replace(/-/g, ' ')} onClick={() => { sfx('tab'); buzz('tap'); set({ ...look, glyph: n }); }}>
            <Icon n={n} s={25} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** what the cheaper corners cost with furniture, machine and deposit */
const FIRST = 115e3;
export function NewGameRoom({ id }: { id?: string }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 9000) + 100);
  const [face, setFace] = useState(seed);
  const [start, setStart] = useState('barista');
  const [look, setLook] = useState<{ name: string; color: number; glyph: Glyph }>({ name: '', color: COLORS[0], glyph: 'coffee' });
  const [part, setPart] = useState(STARTS[0].stake);
  const [busy, setBusy] = useState(false);
  const s = STARTS.find((x) => x.id === start) ?? STARTS[0];
  const x = Math.round((s.cash * part) / 1000) * 1000;
  const faces = useMemo(() => Array.from({ length: 8 }, (_, i) => seed + i * 131), [seed]);
  const ok = step === 0 ? name.trim().length > 0 : step === 2 ? look.name.trim().length > 1 : true;
  const go = () => {
    if (step < 2) {
      sfx('open');
      setStep(step + 1);
      return;
    }
    setBusy(true);
    // give the button one frame to show that it was pressed: building the city's economy takes a moment
    setTimeout(() => {
      const err = begin({ name, face, start, seed: Math.floor(Math.random() * 2 ** 31) }, look, x, Number(id ?? 1));
      setBusy(false);
      if (err) {
        toast(err, 'bad');
        return;
      }
      back();
      sfx('sign');
      city?.intro();
    }, 60);
  };
  return (
    <Room
      tone="r-home"
      title={['Who are you?', 'Where do you come from?', 'Your first company'][step]}
      sub={<span class="steps" style={{ width: '96px', margin: '6px auto 0' }}>{[0, 1, 2].map((i) => <i key={i} class={i <= step ? 'on' : ''} />)}</span>}
      left={step > 0 ? <IconBtn n="caret-left" label="Back" onClick={() => { sfx('close'); setStep(step - 1); }} /> : undefined}
      foot={<Btn size="big" wide disabled={!ok || busy} icon={step === 2 ? 'signature' : undefined} sound={step === 2 ? null : 'key'} onClick={go}>{busy ? 'The city wakes up' : step === 2 ? `Found ${look.name.trim() || 'the company'}` : 'Go on'}</Btn>}
    >
      <div class="pad up" key={step}>
        {step === 0 && (
          <>
            <input class="field" aria-label="Your name" placeholder="Your name" maxLength={18} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="done" onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
            <H side={<button type="button" class="row gold w7" style={{ minHeight: '32px' }} onClick={() => { sfx('pop'); setSeed(seed + 1048); setFace(seed + 1048); }}><Icon n="shuffle" s={17} />Others</button>}>Your portrait</H>
            <div class="faces" role="radiogroup" aria-label="Portrait">
              {faces.map((f, i) => (
                <button type="button" key={f} role="radio" aria-checked={f === face} aria-label={`Portrait ${i + 1}`} onClick={() => { sfx('tab'); buzz('tap'); setFace(f); }}>
                  <Face f={f} s={88} />
                </button>
              ))}
            </div>
            <p class="t13 dim3">Everything stays on this phone. Nothing is sent anywhere.</p>
          </>
        )}
        {step === 1 && (
          <div class="stack" role="radiogroup" aria-label="Start">
            {STARTS.map((q) => (
              <button type="button" key={q.id} role="radio" aria-checked={q.id === start} class="pick" onClick={() => { sfx('tab'); buzz('tap'); setStart(q.id); setPart(q.stake); }}>
                <Icon n={q.icon} s={32} class={q.id === start ? 'gold' : 'dim3'} />
                <span class="grow">
                  <span class="row between"><b class="t17">{q.name}</b><b class="num gold">{money(q.cash)}</b></span>
                  <span class="t14 dim" style={{ display: 'block' }}>{q.note}</span>
                  <span class={cx('t12 w7', q.id === 'barista' ? 'good' : 'dim3')}>{q.level}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        {step === 2 && (
          <>
            <SignMaker look={look} set={setLook} />
            <div class="panel">
              <Dial
                name="Money for the company" value={money(x)} label="Money for the company" text={money(x)}
                v={part} min={0.3} max={1} step={0.01} onInput={setPart}
                note={x < FIRST ? <span class="warn">A first café costs about {money(FIRST)}. This is not enough to open one.</span> : `${money(s.cash - x)} stays in your own pocket. The company pays for its cafés, you pay for your life.`}
              />
            </div>
          </>
        )}
      </div>
    </Room>
  );
}
