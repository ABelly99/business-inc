/**
 * Plays the first weeks with real taps, then opens every screen and looks for errors, cut-off content, small touch targets
 * and accessibility problems (axe). `npm run e2e`, with the largest text `TEXT=1.2 npm run e2e`, with full motion `MOTION=1 npm run e2e`
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { desk } from './phone.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const bad = [];
const step = async (name, f, page) => {
  try {
    await f();
    console.log(`ok   ${name}`);
  } catch (e) {
    mkdirSync('shots', { recursive: true });
    await page.screenshot({ path: `shots/fail-${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
    bad.push(`${name}: ${e.message.split('\n')[0]}`);
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
  }
};
const expect = (ok, what) => {
  if (!ok) throw new Error(what);
};

/** What is wrong with the screen on top? Runs in the page. */
const inspect = () => {
  const out = [];
  const top = [...document.querySelectorAll('.room, .sheet, .moment')].pop();
  if (!top) return ['nothing opened'];
  const label = (e) => `${e.tagName.toLowerCase()}${e.className?.baseVal ?? e.className ? `.${String(e.className?.baseVal ?? e.className).trim().split(/\s+/)[0]}` : ''} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 28)}"`;
  for (const e of [top, ...top.querySelectorAll('*')]) {
    if (e.closest('svg, .shelf, .side')) continue;
    const s = getComputedStyle(e);
    if (/auto|scroll/.test(s.overflowY) && !/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) {
      const edge = e.getBoundingClientRect().right;
      const who = [...e.querySelectorAll('*')].find((x) => x.getBoundingClientRect().right > edge + 1 && !x.closest('.tape'));
      if (who) out.push(`${label(who)} sticks out by ${Math.round(who.getBoundingClientRect().right - edge)} px`);
    }
    if (s.overflowY === 'hidden' && s.webkitLineClamp === 'none' && e.clientHeight > 20 && e.scrollHeight > e.clientHeight + 3 && !e.matches('.pic, .pic *, .tape, .tape *')) out.push(`${label(e)} is cut off (${e.clientHeight} of ${e.scrollHeight} px)`);
    if (e.matches('button, [role=slider], label.li') && !e.closest('.sr') && !e.matches('.veil')) {
      const r = e.getBoundingClientRect();
      if (r.width && (r.width < 24 || r.height < 24)) out.push(`${label(e)} is only ${Math.round(r.width)} × ${Math.round(r.height)} px`);
    }
  }
  return [...new Set(out)];
};

const d = await desk();
/** The first weeks of a career, only with taps. */
async function firstWeeks() {
  const p = await d.phone({ calm: !process.env.MOTION });
  const { page, wait } = p;
  const btn = (name) => page.getByRole('button', { name }).last();
  await step('a new career in six taps', async () => {
    await btn(/Start a new career/).click();
    await page.fill('input.field', 'Robin');
    await page.keyboard.press('Enter');
    await btn('Go on').click();
    await btn('Go on').click();
    await page.locator('button[aria-label="Another name"]').click();
    await page.locator('button:has-text("Found ")').last().click();
    await page.waitForSelector('.coach', { timeout: 20000 });
  }, page);
  await step('the first café, at the pin that Ruth points at', async () => {
    await page.waitForFunction(() => window.city.calls.size > 0 && !document.querySelector('.room'));
    await page.waitForFunction(() => !window.city.fly, null, { timeout: 15000 });
    await wait(300);
    const [, x, y] = await page.evaluate(() => [...window.city.calls].map((id) => [id, ...window.city.screenOf(id)])[0]);
    await page.touchscreen.tap(x, y - 28);
    await page.locator('#plan-it').click();
    await btn(/^Sign for/).click();
    await page.waitForFunction(() => Object.values(window.dev.state.now().cos).some((c) => c.units.length && c.log.some((l) => l.t === 'Founded by you')), null, { timeout: 15000 });
  }, page);
  await step('weeks until the doors open, ribbon and report', async () => {
    for (let i = 0; i < 9; i++) {
      await wait(700);
      if (await page.locator('.moment').count()) break;
      const next = page.locator('.sheet .next, .deck .next').last();
      if (await next.count()) await next.click().catch(() => {});
      await page.waitForFunction(() => !window.dev.play.busy.value, null, { timeout: 15000 });
      await wait(2100);
    }
    expect(await page.locator('.ribbon').count(), 'no ribbon to cut');
    await page.locator('.ribbon').click();
    // a new level or a newspaper may come first
    for (let i = 0; i < 20 && !(await page.locator('.sheet').count()); i++) {
      await wait(700);
      if (await page.locator('.perk:not(.on, .off)').count()) await page.locator('.perk').first().click();
      else if (await page.locator('.moment button:not(.perk)').count()) await page.locator('.moment button:not(.perk)').last().click().catch(() => {});
    }
    expect(/profit/i.test(await page.locator('.sheet').innerText()), 'no weekly report');
  }, page);
  await step('a closed page opens where you left', async () => {
    const week = await p.run('return state.now().week');
    await page.reload();
    await btn(/Continue/).click();
    await page.waitForSelector('.hud', { timeout: 20000 });
    expect((await p.run('return state.now().week')) === week, 'another week than before');
  }, page);
  await step('back closes one screen after the other and does not leave the game at once', async () => {
    await p.run(`state.closeSheets(); state.toMap(); await new Promise((r) => setTimeout(r, 300)); state.room('career'); state.sheet('lens')`);
    await wait(300);
    for (const left of [1, 0, 0]) {
      await page.evaluate(() => history.back());
      await wait(350);
      expect((await p.run('return state.layers.value.filter((l) => !l.out).length')) === left, `${left} screens expected`);
    }
  }, page);
  bad.push(...new Set(p.errors));
}

const rules = new Map();
let seen = 0;
/** Every third screen of the sample career. */
async function screens(part, of) {
  const p = await d.phone({ calm: true });
  const list = await p.sample();
  // the city is covered or irrelevant here, and drawing it without a graphics card is slow
  await p.run('map.city.stop(); map.city.start = () => {};');
  if (process.env.TEXT) await p.run(`state.setting('text', x)`, Number(process.env.TEXT));
  await p.page.addScriptTag({ content: axe });
  for (const [i, s] of list.entries()) {
    if (i % of !== part) continue;
    await p.open(s);
    await p.wait(420);
    for (const f of await p.page.evaluate(inspect)) bad.push(`${s.name}: ${f}`);
    const report = await p.page.evaluate(async () => {
      const r = await window.axe.run([...document.querySelectorAll('.room, .sheet, .moment')].pop(), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] });
      return r.violations.map((v) => [v.id, v.help, v.nodes.map((n) => `${n.html.slice(0, 90)} ${n.any[0]?.message?.slice(0, 130) ?? ''}`)]);
    });
    for (const [id, help, nodes] of report) {
      const r = rules.get(id) ?? { help, nodes: [], at: [] };
      r.nodes.push(...nodes);
      r.at.push(s.name);
      rules.set(id, r);
    }
    seen++;
  }
  for (const e of new Set(p.errors)) bad.push(e);
}
await Promise.all([firstWeeks(), screens(0, 3), screens(1, 3), screens(2, 3)]);
await d.close();
console.log(`${seen} screens opened`);
for (const [id, r] of rules) bad.push(`${id} (${r.help}), ${r.nodes.length} times, on ${r.at.slice(0, 5).join(', ')}:\n       ${[...new Set(r.nodes)].slice(0, 5).join('\n       ')}`);
if (bad.length) {
  console.log(`\n${bad.length} problems\n${bad.map((b) => `  ${b}`).join('\n')}`);
  process.exit(1);
}
console.log('No errors, nothing cut off, no accessibility problems.');
