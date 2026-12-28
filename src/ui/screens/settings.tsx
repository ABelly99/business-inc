/** Sound, comfort, saved careers. */
import { useEffect, useState } from 'preact/hooks';
import { isIOS } from '../../app/haptics';
import { alone, install, offer } from '../../app/install';
import { leave } from '../../app/play';
import * as saves from '../../app/saves';
import { playing, type Settings, setting, settings, sheet, slot, toast } from '../../app/state';
import { now } from '../../app/state';
import { sfx } from '../../audio/sound';
import { dateOf } from '../../sim/say';
import { pack, unpack } from '../../sim/save';
import { Btn, H, Icon, Li, Seg, Switch } from '../kit/base';
import { Dial } from '../kit/slider';
import { Room } from '../kit/shell';

const level = (v: number) => (v === 0 ? 'Off' : `${Math.round(v * 100)}\u00a0%`);
/** How to put the game on the home screen, for phones that show it in a browser. */
export function Install({ first }: { first?: boolean }) {
  if (alone()) return null;
  return (
    <div class="panel stitch install">
      <Icon n={isIOS ? 'export' : 'device-mobile'} s={28} class="gold" />
      <div class="stack g2">
        <b class="t15">{first ? 'Home screen first' : 'Put it on your home screen'}</b>
        <p class="t13 dim">
          {isIOS
            ? `Tap Share in Safari, then “Add to Home Screen”. The game opens without the browser bars and works offline. ${first ? 'It keeps its own careers, so start yours there.' : 'It keeps its own careers there: take this one along with “Keep a copy”.'}`
            : `${offer.value ? 'It' : 'Open the menu of your browser and choose “Install” or “Add to Home screen”. The game then'} opens without browser bars and works offline.`}
        </p>
        {offer.value && <Btn size="small" icon="download-simple" onClick={() => void install()}>Install</Btn>}
      </div>
    </div>
  );
}
/** The people whose typefaces, icons and tools are in here. */
function Licences() {
  const [text, setText] = useState('');
  const read = () => void fetch('./licences.txt').then((r) => r.text()).then(setText).catch(() => toast('No connection', 'bad'));
  if (text) return <pre class="licences">{text}</pre>;
  return <Btn size="small" kind="dark" onClick={read}>Typefaces, icons, licences</Btn>;
}
export function SettingsRoom() {
  const s = settings.value;
  const on = playing.value;
  const [far, setFar] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setFar).catch(() => {});
  }, []);
  const flip = <K extends keyof Settings>(k: K, name: string, note: string, v: Settings[K]) => (
    <div class="li">
      <span class="grow"><b>{name}</b><span class="t13 dim" style={{ display: 'block' }}>{note}</span></span>
      <Switch on={!!v} label={name} onFlip={(x) => setting(k, x as Settings[K])} />
    </div>
  );
  const give = async () => {
    const g = now();
    const name = `${g.you.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'career'}-${dateOf(g.week).short.replace(' ', '-').toLowerCase()}.txt`;
    const file = new File([pack(g)], name, { type: 'text/plain' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Business Inc. career' });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const take = async (f: File | undefined) => {
    if (!f) return;
    const g = unpack(await f.text());
    if (!g) {
      toast('This file is not a career of Business Inc.', 'bad');
      sfx('no');
      return;
    }
    const list = await saves.metas();
    const free = [1, 2, 3].find((k) => !list[k - 1]);
    if (!free) {
      toast('All three places are taken. Delete a career first.', 'bad');
      return;
    }
    await saves.save(g, free);
    toast(`${g.you.name} is back, in place ${free}`, 'good');
    sfx('good');
    sheet('slots');
  };
  return (
    <Room tone="r-city" title="Settings">
      <div class="pad">
        <div class="panel stack">
          <Dial name="Sounds" value={level(s.sound)} label="Sounds" v={s.sound} min={0} max={1} step={0.05} onInput={(v) => setting('sound', v)} onDone={() => sfx('coin')} />
          <Dial name="Music" value={level(s.music)} label="Music" v={s.music} min={0} max={1} step={0.05} onInput={(v) => setting('music', v)} />
        </div>
        <div class="list">
          {flip('haptics', 'Taps in the hand', isIOS ? 'Small ticks when you press' : 'Short vibration when you press', s.haptics)}
          {flip('calm', 'Calm motion', 'No flights over the city, no confetti', s.calm)}
          {flip('tips', 'Advice from Ruth', 'She speaks up when something new is possible', s.tips)}
        </div>
        <H>Size of the text</H>
        <Seg label="Size of the text" v={s.text} onPick={(v) => setting('text', v)} items={[{ id: 0.94, name: 'Small' }, { id: 1, name: 'Normal' }, { id: 1.1, name: 'Large' }, { id: 1.2, name: 'Very large' }]} />
        <H>Careers</H>
        <div class="list">
          {on && (
            <div class="li"><Icon n="floppy-disk" s={22} class="good" /><span class="grow"><b>Saved in place {slot.value}</b><span class="t13 dim" style={{ display: 'block' }}>After every change, always two copies{far ? '. The browser will not clear them.' : ''}</span></span></div>
          )}
          <Li onClick={() => sheet('slots')}><Icon n="user" s={22} class="gold" /><b class="grow">All careers</b></Li>
          {on && <Li onClick={() => void give()}><Icon n="export" s={22} class="gold" /><span class="grow"><b>Keep a copy</b><span class="t13 dim" style={{ display: 'block' }}>Send this career to yourself as a file</span></span></Li>}
          <label class="li"><Icon n="download-simple" s={22} class="gold" /><span class="grow"><b>Open a copy</b><span class="t13 dim" style={{ display: 'block' }}>Load a career from a file</span></span><Icon n="caret-right" s={16} class="go" /><input type="file" accept=".txt,text/plain" class="sr" onChange={(e) => { void take((e.target as HTMLInputElement).files?.[0]); (e.target as HTMLInputElement).value = ''; }} /></label>
        </div>
        <Install />
        {on && <Btn wide kind="dark" icon="door-open" onClick={() => void leave()}>Back to the title</Btn>}
        <p class="t13 dim3 center">Business Inc. {__VERSION__}. No ads, no account, nothing leaves this phone.</p>
        <Licences />
      </div>
    </Room>
  );
}
