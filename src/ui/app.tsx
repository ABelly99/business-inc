/** The frame around everything: the city canvas, the layers above it, sound and saving. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { pause, unlock, volume } from '../audio/sound';
import { CityView } from '../city/view';
import { SITE } from '../city/grid';
import { city, setCity } from '../app/city';
import { lens, pickLens, visit } from '../app/go';
import { setHaptics } from '../app/haptics';
import { busy, moments } from '../app/play';
import * as saves from '../app/saves';
import { back, calm, layers, now, onLayers, playing, settings, top } from '../app/state';
import { mine } from '../sim/own';
import { Here, Toasts } from './kit/shell';
import { ROOMS, SHEETS } from './screens/list';
import { Hud } from './screens/map';
import { Moments, Wins } from './screens/moments';
import { Title } from './screens/title';

const FONT = "'BI Grotesk', system-ui, sans-serif";

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(0);
  const [fail, setFail] = useState('');
  const s = settings.value;
  const isOn = playing.value;

  useEffect(() => {
    const el = canvas.current;
    const app = document.getElementById('app');
    if (!el || !app) return;
    let v: CityView;
    try {
      v = new CityView(el, FONT);
    } catch {
      setFail('This phone cannot show 3D graphics in the browser. Please update the browser and try again.');
      return;
    }
    setCity(v);
    if (__DEV__) (window as unknown as { city: CityView }).city = v;
    const size = () => v.resize(app.clientWidth, app.clientHeight, Math.min(3, devicePixelRatio || 1));
    size();
    const ro = new ResizeObserver(size);
    ro.observe(app);
    v.reduced = calm();
    v.cam.x = 60;
    v.cam.z = 420;
    v.cam.zoom = 2.1;
    v.hold = 0.735;
    void document.fonts.load(`700 16px ${FONT}`).catch(() => {}).then(() => v.load((p) => setReady(Math.max(0.05, p * 0.98)))).then(() => {
      setReady(1);
      v.start();
      v.flyTo(210, 300, 1.7, 26);
    });
    v.onTap = (site) => {
      unlock();
      if (!playing.value || busy.value) return;
      if (site) visit(site);
      else if (top()?.k === 'site') back();
    };
    const vis = () => {
      if (document.hidden) {
        saves.quick();
        void saves.flush();
        v.stop();
        pause(true);
      } else {
        v.start();
        pause(false);
      }
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', () => saves.quick());
    const first = () => {
      unlock();
      volume(settings.value.sound, settings.value.music);
    };
    // iPhones count a touch only when the finger leaves the glass
    for (const e of ['pointerdown', 'pointerup', 'touchend']) window.addEventListener(e, first, { passive: true });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && back());
    // no zooming or rubber bands of the page itself
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    onLayers(() => {
      const t = top();
      // a room covers the city completely, so there is no need to draw it
      const covered = layers.value.some((l) => l.kind === 'room' && !l.out);
      if (covered) setTimeout(() => layers.value.some((l) => l.kind === 'room' && !l.out) && v.stop(), 320);
      else if (!document.hidden) v.start();
      const site = t?.k === 'site' && t.id && SITE[t.id] ? t.id : null;
      if (site) {
        v.setInset(app.clientHeight * 0.42);
        v.focusSite(site, 4.6);
      } else if (!t || t.kind === 'sheet') {
        v.setInset(0);
        v.focusSite(null);
      }
    });
    return () => {
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  useEffect(() => {
    volume(s.sound, s.music);
    setHaptics(s.haptics);
    document.documentElement.style.setProperty('--scale', String(s.text));
    document.getElementById('app')?.classList.toggle('calm', calm());
    if (city) city.reduced = calm();
  }, [s]);
  useEffect(() => {
    if (!city || !isOn) return;
    // from the evening of the title to the morning of the game
    city.hold = null;
    city.newDay();
    // unless a place is already open or Ruth is pointing somewhere, they have the camera then
    if (layers.value.length || city.calls.size) return;
    // home is where your best place is
    const best = mine(now()).flatMap((c) => c.units).sort((a, b) => (b.last?.rev ?? 0) - (a.last?.rev ?? 0))[0];
    const at = best && SITE[best.site];
    if (at) city.flyTo(at.x, at.z, 2.9, 1.6);
    else city.flyTo(150, 40, 2.4, 1.6);
  }, [isOn]);
  useEffect(() => {
    if (city && !isOn && ready >= 1) {
      city.hold = 0.735;
      city.setFilter(() => false);
    } else pickLens(lens.value);
  }, [isOn, ready]);

  return (
    <>
      <canvas id="city" ref={canvas} aria-label="Map of New York" />
      {fail && <div class="boot"><p style={{ maxWidth: '18em', textAlign: 'center' }}>{fail}</p></div>}
      {!fail && ready < 1 && (
        <div class="boot" role="status" style={{ background: 'var(--ink-900)', zIndex: 30 }}>
          <span>Business Inc.</span>
          <div><i style={{ width: `${Math.round(8 + ready * 92)}%` }} /></div>
        </div>
      )}
      {ready >= 1 && !isOn && <Title />}
      {isOn && <Hud />}
      {layers.value.map((l, i) => {
        const C = (l.kind === 'room' ? ROOMS : SHEETS)[l.k];
        return C ? (
          <Here.Provider value={l} key={l.key}>
            <div style={{ position: 'absolute', inset: 0, zIndex: 10 + i, pointerEvents: l.k === 'site' || l.out ? 'none' : undefined }}>
              <C id={l.id} arg={l.arg} />
            </div>
          </Here.Provider>
        ) : null;
      })}
      {isOn && moments.value.length > 0 && <Moments />}
      {isOn && <Wins />}
      <Toasts />
    </>
  );
}
