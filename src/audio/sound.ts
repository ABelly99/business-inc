/** Every sound is made on the spot: no files to load, nothing borrowed. */
export type Sfx =
  | 'tap' | 'key' | 'tick' | 'open' | 'close' | 'sheet' | 'tab' | 'no' | 'good' | 'bad' | 'coin' | 'cash' | 'sign' | 'build' | 'level' | 'paper' | 'bell' | 'week' | 'pop' | 'star' | 'whoosh' | 'count' | 'mail' | 'boom';

let ctx: AudioContext | null = null;
let out: GainNode;
let fxBus: GainNode;
let muBus: GainNode;
let noise: AudioBuffer;
let room: ConvolverNode;
let fxVol = 0.8;
let muVol = 0.5;

function boot(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof AudioContext === 'undefined') return null;
  // play along with the music that is already on the phone
  const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (s) s.type = 'ambient';
  ctx = new AudioContext({ latencyHint: 'interactive' });
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -14;
  lim.ratio.value = 6;
  lim.release.value = 0.18;
  out = ctx.createGain();
  out.connect(lim).connect(ctx.destination);
  fxBus = ctx.createGain();
  muBus = ctx.createGain();
  fxBus.gain.value = fxVol;
  muBus.gain.value = muVol * 0.5;
  fxBus.connect(out);
  muBus.connect(out);
  const n = ctx.sampleRate;
  noise = ctx.createBuffer(1, n * 2, n);
  const d = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  // a small wooden room
  const ir = ctx.createBuffer(2, n * 0.9, n);
  for (let c = 0; c < 2; c++) {
    const x = ir.getChannelData(c);
    for (let i = 0; i < x.length; i++) x[i] = d[(i * (c + 1) + c * 991) % d.length] * (1 - i / x.length) ** 3.4;
  }
  room = ctx.createConvolver();
  room.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  room.connect(wet).connect(out);
  return ctx;
}
/** Phones only allow sound after the first touch. */
export function unlock() {
  const c = boot();
  if (c && c.state !== 'running') void c.resume();
}
export function volume(fx: number, music: number) {
  fxVol = fx;
  muVol = music;
  if (!ctx) return;
  fxBus.gain.setTargetAtTime(fx, ctx.currentTime, 0.03);
  muBus.gain.setTargetAtTime(music * 0.5, ctx.currentTime, 0.2);
  if (music > 0) startMusic();
  else stopMusic();
}
export function pause(p: boolean) {
  if (!ctx) return;
  if (p) void ctx.suspend();
  else void ctx.resume();
}

// ---------- building blocks ----------
interface Tone {
  f: number;
  /** end frequency */
  to?: number;
  t?: number;
  d: number;
  v: number;
  type?: OscillatorType;
  a?: number;
  wet?: number;
}
function tone(o: Tone) {
  if (!ctx) return;
  const t = ctx.currentTime + (o.t ?? 0);
  const s = ctx.createOscillator();
  const g = ctx.createGain();
  s.type = o.type ?? 'sine';
  s.frequency.setValueAtTime(o.f, t);
  if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.v, t + (o.a ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
  s.connect(g).connect(fxBus);
  if (o.wet) {
    const w = ctx.createGain();
    w.gain.value = o.wet * fxVol;
    g.connect(w).connect(room);
  }
  s.start(t);
  s.stop(t + o.d + 0.02);
}
interface Hiss {
  t?: number;
  d: number;
  v: number;
  f: number;
  to?: number;
  q?: number;
  type?: BiquadFilterType;
  a?: number;
}
function hiss(o: Hiss) {
  if (!ctx) return;
  const t = ctx.currentTime + (o.t ?? 0);
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.v, t + (o.a ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
  s.connect(f).connect(g).connect(fxBus);
  s.start(t, (t * 7.3) % 1.6);
  s.stop(t + o.d + 0.02);
}
/** A struck bell or glass: a few partials that are not quite in tune. */
function bell(f: number, t: number, d: number, v: number, wet = 0.4) {
  for (const [k, a, l] of [[1, 1, 1], [2.01, 0.45, 0.6], [2.98, 0.22, 0.42], [4.2, 0.1, 0.25]]) tone({ f: f * k, t, d: d * l, v: v * a, wet });
}
const note = (n: number) => 440 * 2 ** ((n - 69) / 12);

let lastTick = 0;
let run = 0;
let runAt = 0;
/** `x` shifts the pitch: 0..1 for sliders, a counter for coins in a row. */
export function sfx(name: Sfx, x = 0) {
  if (!ctx || fxVol <= 0 || ctx.state !== 'running') return;
  switch (name) {
    case 'tap':
      hiss({ d: 0.03, v: 0.8, f: 2600, q: 0.8, a: 0.001 });
      tone({ f: 640, to: 430, d: 0.05, v: 0.24, type: 'triangle', a: 0.002 });
      break;
    case 'key':
      // the low part is for headphones, the middle is what a phone can play
      hiss({ d: 0.045, v: 1.1, f: 1500, q: 0.7, a: 0.001 });
      tone({ f: 210, to: 120, d: 0.1, v: 0.4 });
      tone({ f: 560, to: 370, d: 0.09, v: 0.5, type: 'triangle', a: 0.002 });
      hiss({ t: 0.06, d: 0.03, v: 0.5, f: 3000, q: 1, a: 0.001 });
      break;
    case 'tick': {
      const n = performance.now();
      if (n - lastTick < 28) return;
      lastTick = n;
      tone({ f: 900 + x * 900, d: 0.026, v: 0.2, type: 'triangle', a: 0.001 });
      hiss({ d: 0.014, v: 0.36, f: 4200, q: 1.5, a: 0.001 });
      break;
    }
    case 'open':
      hiss({ d: 0.22, v: 0.3, f: 600, to: 2200, q: 0.7, a: 0.05 });
      tone({ f: 494, to: 740, d: 0.15, v: 0.12, type: 'triangle', a: 0.01 });
      break;
    case 'close':
      hiss({ d: 0.18, v: 0.26, f: 1800, to: 600, q: 0.7, a: 0.02 });
      tone({ f: 620, to: 430, d: 0.12, v: 0.1, type: 'triangle', a: 0.008 });
      break;
    case 'sheet':
      hiss({ d: 0.2, v: 0.3, f: 900, to: 2600, q: 0.5, a: 0.04 });
      break;
    case 'tab':
      hiss({ d: 0.03, v: 0.7, f: 2100, q: 0.9, a: 0.001 });
      tone({ f: 780, to: 700, d: 0.06, v: 0.16, type: 'triangle', a: 0.002 });
      break;
    case 'no':
      for (const [t, f] of [[0, 470], [0.1, 392]]) {
        tone({ f: f / 2, to: f / 2.6, t, d: 0.12, v: 0.2, type: 'triangle' });
        tone({ f, to: f * 0.8, t, d: 0.12, v: 0.26, type: 'triangle' });
      }
      break;
    case 'good':
      bell(note(76), 0, 0.5, 0.13);
      bell(note(81), 0.09, 0.7, 0.15);
      break;
    case 'bad':
      tone({ f: note(70), d: 0.34, v: 0.17, type: 'triangle', a: 0.01, wet: 0.3 });
      tone({ f: note(58), d: 0.34, v: 0.1, type: 'triangle', a: 0.01 });
      tone({ f: note(69), t: 0.17, d: 0.55, v: 0.17, type: 'triangle', a: 0.01, wet: 0.3 });
      tone({ f: note(57), t: 0.17, d: 0.55, v: 0.1, type: 'triangle', a: 0.01 });
      break;
    case 'coin': {
      // coins in a row climb a scale, which is most of the fun
      const n = performance.now();
      run = n - runAt < 420 ? Math.min(run + 1, 14) : 0;
      runAt = n;
      const step = [0, 2, 4, 7, 9][run % 5] + 12 * Math.floor(run / 5);
      bell(note(79 + (x ? Math.round(x) : step)), 0, 0.3, 0.17, 0.3);
      hiss({ d: 0.024, v: 0.3, f: 6500, q: 2, a: 0.001 });
      break;
    }
    case 'cash':
      hiss({ d: 0.05, v: 0.3, f: 1500, q: 0.6 });
      tone({ f: 150, to: 90, d: 0.12, v: 0.35 });
      bell(note(86), 0.075, 0.9, 0.17, 0.5);
      bell(note(91), 0.085, 1.1, 0.14, 0.5);
      for (let i = 0; i < 5; i++) hiss({ t: 0.1 + i * 0.034, d: 0.02, v: 0.09, f: 5200 + i * 400, q: 3 });
      break;
    case 'sign':
      // two strokes of a pen, then the stamp
      hiss({ d: 0.13, v: 0.4, f: 3400, to: 5200, q: 1.2, a: 0.02 });
      hiss({ t: 0.15, d: 0.2, v: 0.42, f: 4200, to: 2600, q: 1.2, a: 0.03 });
      tone({ f: 120, to: 62, t: 0.4, d: 0.2, v: 0.5 });
      tone({ f: 430, to: 210, t: 0.4, d: 0.11, v: 0.42, type: 'triangle', a: 0.002 });
      hiss({ t: 0.4, d: 0.09, v: 0.9, f: 900, q: 0.5, a: 0.001 });
      break;
    case 'build':
      for (const [t, f] of [[0, 520], [0.15, 560], [0.3, 500], [0.52, 600]]) {
        hiss({ t, d: 0.035, v: 0.32, f: 1900, q: 0.9 });
        tone({ f, to: f * 0.8, t, d: 0.06, v: 0.2, type: 'square' });
      }
      break;
    case 'pop':
      tone({ f: 420, to: 900, d: 0.085, v: 0.3 });
      break;
    case 'star':
      bell(note(84 + x * 2), 0, 0.45, 0.17);
      break;
    case 'count':
      tone({ f: 1250 + x * 700, d: 0.022, v: 0.13, type: 'triangle', a: 0.001 });
      break;
    case 'whoosh':
      hiss({ d: 0.55, v: 0.3, f: 400, to: 2000, q: 0.6, a: 0.25 });
      break;
    case 'mail':
      bell(note(83), 0, 0.3, 0.09);
      bell(note(88), 0.11, 0.45, 0.09);
      break;
    case 'paper':
      hiss({ d: 0.18, v: 0.19, f: 2500, to: 4200, q: 0.5, a: 0.03 });
      hiss({ t: 0.15, d: 0.28, v: 0.15, f: 3800, to: 1500, q: 0.5, a: 0.02 });
      break;
    case 'bell':
      for (const t of [0, 0.34, 0.68, 1.02]) {
        bell(note(74), t, 1.5, 0.17, 0.6);
        bell(note(81.2), t, 1.1, 0.08, 0.6);
      }
      break;
    case 'boom':
      // far away over the water: a thump, then the crackle
      tone({ f: 104 - x * 26, to: 40, d: 0.5, v: 0.42, a: 0.004, wet: 0.5 });
      hiss({ d: 0.4, v: 0.46, f: 900 - x * 260, to: 170, q: 0.4, type: 'lowpass', a: 0.003 });
      for (let i = 0; i < 7; i++) hiss({ t: 0.26 + i * 0.05 + ((i * 7 + x * 5) % 3) * 0.02, d: 0.02, v: 0.08, f: 3600 + i * 520, q: 3 });
      break;
    case 'week': {
      // sunset, night, morning: one breath
      hiss({ d: 1.7, v: 0.06, f: 380, to: 900, q: 0.4, a: 0.7 });
      const s = [62, 69, 74, 78];
      for (const [i, k] of s.entries()) tone({ f: note(k), t: i * 0.24, d: 1.1, v: 0.045, type: 'triangle', a: 0.06, wet: 0.5 });
      break;
    }
    case 'level': {
      const a = [67, 72, 76, 79, 84];
      a.forEach((k, i) => {
        tone({ f: note(k), t: i * 0.095, d: 0.5, v: 0.1, type: 'sawtooth', a: 0.012, wet: 0.3 });
        bell(note(k + 12), i * 0.095, 0.7, 0.08, 0.5);
      });
      for (const k of [60, 64, 67, 72, 76]) tone({ f: note(k), t: 0.5, d: 1.7, v: 0.055, type: 'sawtooth', a: 0.05, wet: 0.5 });
      bell(note(96), 0.52, 1.8, 0.1, 0.6);
      break;
    }
  }
}

// ---------- music: a slow trio that never plays the same bar twice ----------
const CHORDS: [number, number[]][] = [
  [50, [60, 64, 65, 69]], [43, [59, 64, 65, 69]], [48, [59, 62, 64, 67]], [45, [60, 64, 67, 71]],
  [50, [60, 65, 69, 72]], [43, [59, 63, 65, 69]], [52, [59, 62, 67, 71]], [45, [61, 64, 67, 71]],
  [53, [60, 64, 69, 72]], [46, [62, 65, 68, 72]], [48, [59, 64, 67, 71]], [45, [60, 64, 67, 72]],
];
let timer = 0;
let at = 0;
let step = 0;
let bar = 0;
let mr = 11;
const rnd = () => {
  mr = (mr * 48271) % 2147483647;
  return mr / 2147483647;
};
function key(f: number, t: number, d: number, v: number) {
  if (!ctx) return;
  // electric piano: one sine bends another
  const c = ctx.createOscillator();
  const m = ctx.createOscillator();
  const mg = ctx.createGain();
  const g = ctx.createGain();
  c.frequency.value = f;
  m.frequency.value = f * 2;
  mg.gain.setValueAtTime(f * 1.1 * (v * 9), t);
  mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5);
  m.connect(mg).connect(c.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  c.connect(g).connect(muBus);
  const w = ctx.createGain();
  w.gain.value = 0.35 * muVol;
  g.connect(w).connect(room);
  c.start(t);
  m.start(t);
  c.stop(t + d + 0.05);
  m.stop(t + d + 0.05);
}
function bass(f: number, t: number, d: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const l = ctx.createBiquadFilter();
  o.type = 'triangle';
  o.frequency.value = f;
  l.type = 'lowpass';
  l.frequency.value = 620;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.26, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(l).connect(g).connect(muBus);
  o.start(t);
  o.stop(t + d + 0.05);
}
function brush(t: number, v: number, f = 6200) {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const h = ctx.createBiquadFilter();
  h.type = 'bandpass';
  h.frequency.value = f;
  h.Q.value = 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  s.connect(h).connect(g).connect(muBus);
  s.start(t, rnd());
  s.stop(t + 0.14);
}
const EIGHTH = 60 / 74 / 2;
function schedule() {
  if (!ctx) return;
  while (at < ctx.currentTime + 0.35) {
    const swing = step % 2 ? EIGHTH * 0.28 : 0;
    const t = at + swing;
    const [root, ch] = CHORDS[bar % CHORDS.length];
    if (step === 0) {
      for (const [i, k] of ch.entries()) key(note(k), t + i * 0.012 + rnd() * 0.01, 2.6, 0.07 + rnd() * 0.016);
      bass(note(root - 12), t, 1.1);
    }
    if (step === 3 && rnd() < 0.5) for (const k of ch.slice(1)) key(note(k), t, 1.2, 0.042);
    if (step === 4) bass(note(root - 12 + (rnd() < 0.5 ? 7 : 0)), t, 0.8);
    if (step === 7 && rnd() < 0.45) bass(note(CHORDS[(bar + 1) % CHORDS.length][0] - 11), t, 0.34);
    // a few notes of melody, with plenty of silence
    if (bar % 4 !== 3 && rnd() < (step % 2 ? 0.16 : 0.24)) key(note(ch[Math.floor(rnd() * ch.length)] + 12), t, 1.6, 0.052 + rnd() * 0.024);
    brush(t, step % 4 === 2 ? 0.05 : 0.014 + rnd() * 0.008);
    if (step === 2 || step === 6) brush(t, 0.028, 2400);
    at += EIGHTH;
    if (++step === 8) {
      step = 0;
      bar++;
      if (bar % 24 === 0) mr = 11 + bar;
    }
  }
}
export function startMusic() {
  const c = boot();
  if (!c || timer || muVol <= 0) return;
  at = c.currentTime + 0.1;
  timer = window.setInterval(schedule, 90);
}
export function stopMusic() {
  clearInterval(timer);
  timer = 0;
}
