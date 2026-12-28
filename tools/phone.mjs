/** Phones for the check scripts: starts the game on a free port and opens it in Chromium at phone size, as often as needed. */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createServer } from 'vite';

function playwright() {
  const from = [import.meta.url];
  try {
    from.push(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'));
  } catch {
    // no global packages to look in
  }
  for (const f of from) {
    try {
      return createRequire(f)('playwright');
    } catch {
      // try the next place
    }
  }
  console.error('Playwright is missing. Once: npm install --global playwright && npx playwright install chromium');
  process.exit(2);
}
export async function desk() {
  const { chromium } = playwright();
  const server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } });
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  return {
    phone: (o) => phone(browser, url, o),
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}
async function phone(browser, url, { dpr = 1, calm = false, height = 852 } = {}) {
  const context = await browser.newContext({ viewport: { width: 393, height }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, reducedMotion: calm ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text()))) errors.push(`${m.type()}: ${m.text().slice(0, 300)}`);
  });
  await page.goto(url);
  await page.waitForSelector('.title button', { timeout: 90000 });
  /** Runs code in the game. It sees `state`, `play`, `go`, `map` and the argument `x`. */
  const run = (code, x) =>
    page.evaluate(async ([c, arg]) => {
      while (!window.dev) await new Promise((r) => setTimeout(r, 40));
      const { state, play, go, map } = window.dev;
      return new Function('state', 'play', 'go', 'map', 'x', `return (async () => { ${c} })()`)(state, play, go, map, arg);
    }, [code, x]);
  return {
    page, errors, run,
    wait: (ms) => page.waitForTimeout(ms),
    /** Loads the sample career and returns every screen that there is to look at. */
    sample: () =>
      run(`
        const S = await import('/tools/sample.ts');
        const g = S.sample();
        state.setGame(g);
        state.bump();
        play.wins.value = [];
        play.moments.value = [];
        return S.stops(g);
      `),
    /** Opens one of these screens on the bare map. */
    open: (s) =>
      run(`
        state.closeSheets();
        state.toMap();
        // before the pause, so that the last moment is really gone and the next one starts on its first page
        play.wins.value = [];
        play.moments.value = [];
        await new Promise((r) => setTimeout(r, 250));
        if (x.kind === 'moment') {
          const y = state.now().years;
          play.cheer(x.k === 'kept' ? { k: 'kept', v: y[0].vow } : { k: 'year', n: y.length - 1 });
          for (let i = 0; i < Number(x.x ?? 0); i++) {
            const page = () => document.querySelectorAll('.year .steps .on').length;
            for (let t = 0; page() !== i + 1; t++) {
              if (t > 100) throw new Error('page ' + (i + 1) + ' of the year did not open');
              await new Promise((r) => setTimeout(r, 60));
            }
            document.querySelector('.year .ft .btn').click();
          }
        } else if (x.kind === 'room') state.room(x.k, x.id, x.x);
        else state.sheet(x.k, x.id, x.x);
      `, s),
  };
}
