import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BAD_DAY, movedTo, NAME, SHORT } from '../src/brand';
import { FRONT, front } from '../src/tour/front';
import { PLACE } from '../src/tour/map';

const read = (f: string) => readFileSync(f, 'utf8');
test('the name is the same everywhere', () => {
  const page = read('index.html'), app = JSON.parse(read('public/app.webmanifest')) as { name: string; short_name: string }, readme = read('README.md');
  expect(page).toContain(`<title>${NAME}</title>`); expect(page).toContain(`apple-mobile-web-app-title" content="${SHORT}"`); expect(page).toContain(`og:title" content="${NAME}"`); expect(app.name).toBe(NAME); expect(app.short_name).toBe(SHORT); expect(SHORT.length).toBeLessThanOrEqual(14); expect(readme).toMatch(new RegExp(`<h1[^>]*>${NAME}</h1>`, 'i'));
  expect(page.match(/<h1 class="film">(.*?)<\/h1>/)![1].replace('</small>', ' ').replace(/<[^>]+>/g, '')).toBe(NAME);
});
test('the first screen says who made it, and only on the way to space', () => {
  const page = read('index.html'), by = page.match(/<small class="by">(.*?)<\/small>/)![1], css = read('src/ui/style.css'); expect(by.replace(/<svg.*?<\/svg>/, '♥')).toBe('Made with ♥ by Priyank, for everyone who looks up'); expect(by).toContain('aria-label="love"');
  expect(page.indexOf('class="by"')).toBeGreaterThan(page.indexOf('id="load"')); expect(css).toMatch(/#load \.by[^{]*\{ display: none; \}/); /* Where something went wrong its buttons stand there. */ expect(css).toMatch(/#load\.stuck \.by \{ display: none; \}/);
});
test('space comes first, and Bad Day is one small button', () => {
  const page = read('index.html'); expect(page).toContain(`location.hash === '${BAD_DAY}'`); const h = front(false); expect(h.match(/bad day/gi)).toHaveLength(1); expect(h.indexOf('data-to="launch"')).toBeGreaterThan(0); expect(h.indexOf('data-to="launch"')).toBeLessThan(h.indexOf('data-to="home"'));
  expect(read('README.md').search(/bad day/i)).toBeGreaterThan(read('README.md').indexOf('</h1>'));
});
test('every short cut on the front page leads to a real place', () => { expect(FRONT.length).toBe(8); for (const [id, name] of FRONT) { expect(PLACE[id]).toBeTruthy(); expect(name.length).toBeLessThanOrEqual(17); expect(front(true)).toContain(name); } expect(front(true)).not.toMatch(/[–—]/); });
test('an old address leads to the new one, and the new one stays where it is', () => {
  const at = (u: string) => { const { hostname, hash } = new URL(u); return movedTo({ hostname, hash }); };
  expect(at('https://bad-day-game.pages.dev/')).toBe('https://the-whole-universe.pages.dev/'); expect(at('https://bad-day-game.pages.dev/#tour')).toBe('https://the-whole-universe.pages.dev/'); expect(at('https://bad-day-game.pages.dev/#bad-day')).toBe('https://the-whole-universe.pages.dev/#bad-day');
  for (const u of ['https://the-whole-universe.pages.dev/', 'https://priyankatgit.github.io/the-whole-universe/', 'http://localhost:5173/', 'https://abc123.bad-day-game.pages.dev/']) expect(at(u)).toBeNull();
});
