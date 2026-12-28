// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createLoader, dots, lineAt } from '../src/pwa/loader';

/** Pictures come only when the test asks for them, with whatever time it says. */
let due: FrameRequestCallback[] = [];
const picture = (at: number) => { const now = due; due = []; for (const f of now) f(at); };
beforeEach(() => {
  due = []; vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => due.push(f));
  document.body.innerHTML = '<div id="load"><div class="box"><svg><path class="lid"/><ellipse class="slit"/></svg><div class="mag"></div><b class="count"></b><span class="line"></span><span class="size"></span><span class="help"></span></div></div>';
});
afterEach(() => vi.unstubAllGlobals());

test('a picture stamped a little before the download began does not stop the bar', async () => {
  const root = document.getElementById('load')!, l = createLoader(root), t = performance.now(); l.first(); l.progress(1, 2);
  picture(t - 12); expect(root.querySelector('.count')!.textContent).toBe('0%');
  l.progress(2, 2); let done = false; const full = l.full().then(() => { done = true; }); for (let i = 1; i < 400 && due.length; i++) picture(performance.now() + i * 50);
  await full; expect(done).toBe(true); expect(root.querySelector('.count')!.textContent).toBe('100%');
});
test('there is a line for every moment', () => { for (const p of [-0.01, 0, 0.5, 1]) expect(lineAt(p)).toBeTruthy(); });
test('space has its own opening: no monster, no city, no guns', () => {
  const root = document.getElementById('load')!; root.insertAdjacentHTML('afterbegin', '<div class="space"><svg class="stars"></svg><svg class="towns"></svg></div>'); const l = createLoader(root, true), said = new Set<string>();
  for (let p = 0; p <= 1; p += 0.01) said.add(lineAt(p, true)); expect(said.size).toBeGreaterThan(3); l.building(false); said.add(root.querySelector('.line')!.textContent!);
  for (const s of said) expect(s).not.toMatch(/city|ammo|waking|see you|name|sun$|helicopter/i); expect(root.style.getPropertyValue('--k')).toBe('1'); expect(root.querySelector('.stars')!.innerHTML).toContain('path');
});
test('the light grows with what has arrived', () => {
  const root = document.getElementById('load')!, l = createLoader(root, true), t = performance.now(); l.first(); l.progress(1, 2); for (let i = 1; i < 200 && due.length; i++) picture(t + i * 50); expect(Number(root.style.getPropertyValue('--k'))).toBeCloseTo(0.5, 2);
});
test('stars are always the same and stay in the picture', () => { const a = dots(3, 50, 1600, 900); expect(dots(3, 50, 1600, 900)).toBe(a); const n = a.match(/M/g)!; expect(n.length).toBe(50); for (const [, x, y] of a.matchAll(/M(\d+) (\d+)/g)) { expect(Number(x)).toBeLessThanOrEqual(1600); expect(Number(y)).toBeLessThanOrEqual(900); } });
test('the page knows before its first picture where it is going', () => { const page = readFileSync('index.html', 'utf8'), head = page.slice(0, page.indexOf('</head>')); expect(head).toMatch(/location\.hash\s*===\s*'#bad-day'/); expect(head).toContain('to-space'); expect(page).toMatch(/class="space"/); });
