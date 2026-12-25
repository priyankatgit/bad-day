// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { DEFAULTS, parseSettings } from '../src/ui/settings';
import { createInput } from '../src/input';
import { createMenu } from '../src/ui/menu';
import { createGame } from '../src/sim/game';

test('bad saved settings fall back to defaults', () => {
  for (const raw of [null, '', '{broken', 'null', '[]', '7']) expect(parseSettings(raw)).toEqual(DEFAULTS);
  expect(parseSettings('{"volume":9,"blood":"lots","shake":false}')).toEqual({ ...DEFAULTS, volume: 1, shake: false });
  expect(parseSettings('{"sensitivity":0}').sensitivity).toBe(0.2);
});

test('full ammo is on unless the player turned it off', () => {
  expect(DEFAULTS.fullAmmo).toBe(true); expect(parseSettings('{"volume":0.5}').fullAmmo).toBe(true); expect(parseSettings('{"fullAmmo":"no"}').fullAmmo).toBe(true);
  expect(parseSettings('{"fullAmmo":false}').fullAmmo).toBe(false);
});
test('the pause menu has a full ammo switch, and the reload key is only listed without it', () => {
  const root = document.body.appendChild(document.createElement('div')), settings = { ...DEFAULTS }; let saved: boolean | null = null;
  const menu = createMenu(root, settings, { play() {}, retry() {}, change(s) { saved = s.fullAmmo; } });
  menu.show('start', createGame()); expect(root.textContent).not.toContain('Reload');
  menu.show('paused', createGame()); const box = root.querySelector<HTMLInputElement>('[name=fullAmmo]')!;
  expect(box.checked).toBe(true); box.click(); expect(saved).toBe(false); expect(settings.fullAmmo).toBe(false);
  menu.show('start', createGame()); expect(root.textContent).toContain('Reload');
});

let input: ReturnType<typeof createInput>;
beforeEach(() => { input?.dispose(); input = createInput(document.body); input.enabled = true; });
const key = (type: string, code: string) => window.dispatchEvent(new KeyboardEvent(type, { code }));

test('losing focus releases held keys and the trigger', () => {
  key('keydown', 'KeyW'); window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
  expect(input.read()).toMatchObject({ moveZ: 1, fire: true });
  window.dispatchEvent(new Event('blur'));
  expect(input.read()).toMatchObject({ moveZ: 0, fire: false });
});
test('a quick tap between frames is not lost', () => {
  key('keydown', 'KeyR'); key('keyup', 'KeyR');
  expect(input.read().reload).toBe(true); expect(input.read().reload).toBe(false);
  window.dispatchEvent(new MouseEvent('mousedown', { button: 0 })); window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
  expect(input.read().fire).toBe(true); expect(input.read().fire).toBe(false);
});
test('number keys and wheel choose guns', () => {
  key('keydown', 'Digit3'); expect(input.read().gun).toBe('sniper'); expect(input.read().gun).toBeNull();
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 })); expect(input.read('blackhole').gun).toBe('shotgun');
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 })); expect(input.read('shotgun').gun).toBe('blackhole');
  key('keydown', 'Digit8'); expect(input.read().gun).toBe('blackhole');
});
test('looking up and down stops before flipping over', () => {
  input.look(0, -99999, 1); expect(input.read().pitch).toBeLessThan(Math.PI / 2);
  input.look(0, 99999, 1); expect(input.read().pitch).toBeGreaterThan(-Math.PI / 2);
});
test('nothing is read while the game is not running', () => {
  input.enabled = false; key('keydown', 'KeyW'); expect(input.read().moveZ).toBe(0);
});
