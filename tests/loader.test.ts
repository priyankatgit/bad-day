// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createLoader, lineAt } from '../src/pwa/loader';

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
