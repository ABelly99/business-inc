/**
 * Looks for raw colours, font sizes and corner radii outside `src/ui/tokens.css`.
 * Prints file, line and a hint, and ends with an error when something is found. `npm run tokens`
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : join(dir, f.name)));
/** The tokens themselves, and pictures that are drawn in code. */
const SKIP = /tokens\.css$|fonts\.css$|kit\/(face|shopfront)\.tsx$/;
const found = [];
const add = (file, line, what, hint) => found.push(`${file}:${line}  ${what}  -> ${hint}`);

/** One declaration of a style sheet. */
function css(file, line, prop, value) {
  if (/#[0-9a-f]{3,8}\b/i.test(value) || (/\b(rgb|hsl|oklch|oklab)a?\(/.test(value) && !/color-mix/.test(value))) add(file, line, `${prop}: ${value.slice(0, 80)}`, 'use a colour or a shadow from tokens.css');
  // the size of the page itself follows the setting for larger text
  if (prop === 'font-size' && /\d(px|rem|em)\b/.test(value) && !value.includes('--scale')) add(file, line, `${prop}: ${value}`, 'use --t-11 to --t-40');
  if (/^border(-\w+)*-radius$/.test(prop)) for (const r of value.replace(/var\([^)]*\)/g, '').match(/[\d.]+px/g) ?? []) if (Number.parseFloat(r) > 3) add(file, line, `${prop}: ${value}`, 'use --r-chip, --r-btn, --r-panel or --r-sheet');
}
for (const file of files('src/ui')) {
  if (SKIP.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  const at = (i) => text.slice(0, i).split('\n').length;
  if (file.endsWith('.css')) {
    const bare = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    for (const m of bare.matchAll(/([\w-]+)\s*:\s*([^;{}]+)[;}]/g)) css(file, at(m.index), m[1], m[2].trim());
  } else if (file.endsWith('.tsx')) {
    for (const m of text.matchAll(/['"`]#[0-9a-fA-F]{3,8}['"`]|\brgba?\(\s*\d/g)) add(file, at(m.index), m[0], 'use var(--…) from tokens.css');
    for (const m of text.matchAll(/(fontSize|borderRadius): ['"`]([\d.]+)(px|rem)['"`]/g)) if (m[1] === 'fontSize' || Number(m[2]) > 3) add(file, at(m.index), m[0], 'use a token');
  }
}
if (found.length) {
  console.log(found.join('\n'));
  console.log(`\n${found.length} raw values`);
  process.exit(1);
}
console.log('Every colour, font size and radius comes from the tokens.');
