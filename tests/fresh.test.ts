// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { askFresh, GUARD, isNewer, toFetch } from '../src/pwa/fresh';
import { looksLike, type Release } from '../src/pwa/store';

const release = (version: string, files: Record<string, [string, number]>): Release => ({ version, files: Object.entries(files).map(([url, [hash, size]]) => ({ url, hash, size })) });
const ONE = release('2.4.0-aa', { './': ['h1', 900], 'big.wav': ['w1', 3e6], 'a.js': ['a1', 5e5] }), TWO = { ...release('2.5.0-bb', { './': ['h2', 1000], 'big.wav': ['w1', 3e6], 'b.js': ['b1', 6e5] }), news: 'Calm music' };
const box = () => document.getElementById('fresh')!, buttons = () => [...box().querySelectorAll('button')], press = (key: string) => { const e = new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }); (document.activeElement ?? document.body).dispatchEvent(e); return e; };
beforeEach(() => { vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] }); document.body.innerHTML = '<button id="under">Launch</button>'; });
afterEach(() => vi.useRealTimers());

test('only what has changed has to be fetched', () => { expect(toFetch(TWO, ONE)).toBe(601000); expect(toFetch(TWO, null)).toBe(3601000); expect(toFetch(ONE, ONE)).toBe(0); });
test('it is about a different version, and never about the same one or about nothing', () => { expect(isNewer(TWO, ONE)).toBe(true); expect(isNewer(ONE, ONE)).toBe(false); expect(isNewer(null, ONE)).toBe(false); expect(isNewer(TWO, null)).toBe(false); });
test('the few words about what is new travel with the list of files, and nothing odd gets through', () => {
  expect(looksLike(TWO)?.news).toBe('Calm music'); expect(looksLike(ONE)?.news).toBeUndefined(); expect(looksLike({ ...TWO, news: 7 })?.news).toBeUndefined(); expect(looksLike({ ...TWO, news: '  a  b ' })?.news).toBe('a b'); expect(looksLike({ ...TWO, news: 'x'.repeat(400) })!.news!.length).toBeLessThanOrEqual(90);
});

test('it says what is new, how much it is, and offers two buttons', () => {
  void askFresh(document.body, { version: '2.5.0-bb', news: 'Calm <b>music</b>', bytes: 601000 }); expect(box().getAttribute('role')).toBe('dialog'); expect(box().getAttribute('aria-modal')).toBe('true');
  expect(buttons().map(b => b.textContent)).toEqual(['Update app', 'Close']); expect(box().textContent).toContain('Calm <b>music</b>'); expect(box().querySelector('b')).toBeNull(); expect(box().textContent).toContain('2.5.0'); expect(box().textContent).toContain('0.6 MB'); expect(box().textContent).not.toMatch(/[\u2013\u2014]|2\.5\.0-/);
  expect(document.activeElement).toBe(buttons()[0]);
});
test('without news or a size it leaves nothing empty', () => { void askFresh(document.body, { version: '2.5.0' }); expect(box().querySelector('p')).toBeNull(); expect(box().textContent).not.toContain('MB'); });
test('each button gives its answer once, and the window goes', async () => {
  for (const [i, say] of [[0, 'update'], [1, 'close']] as const) { const a = askFresh(document.body, { version: '2.5.0' }); vi.advanceTimersByTime(GUARD + 1); buttons()[i].click(); expect(await a).toBe(say); vi.advanceTimersByTime(1000); expect(box()).toBeNull(); }
});
test('a finger that was already on its way presses nothing', async () => { let said = ''; void askFresh(document.body, { version: '2.5.0' }).then(a => { said = a; }); buttons()[0].click(); await Promise.resolve(); expect(said).toBe(''); expect(box()).not.toBeNull(); });
test('Escape closes it, and no key reaches what lies under it', async () => {
  const under = vi.fn(); addEventListener('keydown', under); const a = askFresh(document.body, { version: '2.5.0' }); vi.advanceTimersByTime(GUARD + 1); press('ArrowUp'); press('m'); expect(under).not.toHaveBeenCalled(); press('Escape'); expect(await a).toBe('close'); removeEventListener('keydown', under);
});
test('Tab stays between the two buttons, and what was chosen before is chosen again', async () => {
  document.getElementById('under')!.focus(); const a = askFresh(document.body, { version: '2.5.0' }); press('Tab'); expect(document.activeElement).toBe(buttons()[1]); press('Tab'); expect(document.activeElement).toBe(buttons()[0]); vi.advanceTimersByTime(GUARD + 1); press('Escape'); await a; expect(document.activeElement?.id).toBe('under');
});
test('it is never there twice', () => { void askFresh(document.body, { version: '1' }); void askFresh(document.body, { version: '1' }); expect(document.querySelectorAll('#fresh').length).toBe(1); });
test('the news of this version fits into the window whole', async () => { const { readFileSync } = await import('node:fs'), { news } = JSON.parse(readFileSync('package.json', 'utf8')) as { news: string }; expect(looksLike({ ...ONE, news })?.news).toBe(news); });
