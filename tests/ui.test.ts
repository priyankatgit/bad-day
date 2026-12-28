// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest';
import { cleanName, DEFAULTS, escapeHtml, parseSettings } from '../src/ui/settings';
import { createHud } from '../src/ui/hud';
import { BOSS, createBoss } from '../src/sim/boss';
import { WAVES } from '../src/data/waves';
import { createInput } from '../src/input';
import { createMenu } from '../src/ui/menu';
import { phone } from '../src/pwa/phone';
import { createGame } from '../src/sim/game';
import { keepBest, loadBest } from '../src/ui/best';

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
test('overtime can be picked from the start and the pause menu, and its death screen tells how far you came', () => {
  const root = document.body.appendChild(document.createElement('div')); let went = '';
  const menu = createMenu(root, { ...DEFAULTS }, { play() {}, retry() {}, change() {}, chapter(c) { went = c; } }), g = createGame(Math.random, true);
  for (const screen of ['start', 'paused'] as const) { went = ''; menu.show(screen, createGame()); root.querySelector<HTMLElement>('[data-chapter=overtime]')!.click(); expect(went).toBe('overtime'); }
  g.wave = 8; menu.show('dead', g, '', null, null, 12); expect(root.textContent).toContain('wave 9'); expect(root.textContent).toContain('12'); expect(root.querySelector('button')!.textContent).toBe('Try again');
});
test('the best overtime wave is remembered, and broken saves count as none', () => {
  localStorage.clear(); expect(loadBest()).toBe(0); expect(keepBest(7)).toBe(7); expect(keepBest(3)).toBe(7); expect(loadBest()).toBe(7);
  for (const bad of ['x', '-4', '1.5', 'NaN', '{}']) { localStorage.setItem('bad-day-best', bad); expect(loadBest()).toBe(0); } localStorage.clear();
});

test('what ruined your day is kept short, loud and never empty', () => {
  expect(cleanName('  my   boss  ')).toBe('MY BOSS'); expect(cleanName('')).toBe('MONDAY'); expect(cleanName('   ')).toBe('MONDAY'); expect(cleanName('the printer on the third floor')).toHaveLength(18);
  expect(parseSettings('{"name":7}').name).toBe('MONDAY'); expect(parseSettings('{"name":" traffic "}').name).toBe('TRAFFIC'); expect(DEFAULTS.name).toBe('MONDAY');
});
test('a name can never run as code', () => { expect(escapeHtml('<img src=x onerror="a&b">')).toBe('&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;'); });
test('the menu asks what ruined your day, before you play and while paused', () => {
  const root = document.body.appendChild(document.createElement('div')), settings = { ...DEFAULTS, name: 'TRAFFIC' }; let saved = '';
  const menu = createMenu(root, settings, { play() {}, retry() {}, change(s) { saved = s.name; } });
  for (const screen of ['start', 'paused'] as const) { menu.show(screen, createGame()); const field = root.querySelector<HTMLInputElement>('input[name=name]')!; expect(field.value).toBe(settings.name); field.value = ' the  printer '; field.dispatchEvent(new Event('input')); expect(saved).toBe('THE PRINTER'); field.dispatchEvent(new Event('change')); expect(field.value).toBe('THE PRINTER'); }
});
test('the giant can be picked as a chapter', () => {
  const root = document.body.appendChild(document.createElement('div')); let went = ''; createMenu(root, { ...DEFAULTS }, { play() {}, retry() {}, change() {}, chapter(c) { went = c; } }).show('start', createGame()); root.querySelector<HTMLElement>('[data-chapter=giant]')!.click(); expect(went).toBe('giant');
});
const giantHud = (name: string) => {
  const root = document.body.appendChild(document.createElement('div')), hud = createHud(root, document.createElement('canvas')), g = createGame(); g.wave = WAVES.length - 1; g.queue = []; g.boss = createBoss(); hud.name = name;
  return { root, g, hud, show: (events: Parameters<typeof hud.update>[1] = []) => { hud.update(g, events, 0.016, { yaw: 0, scope: 0, range: 999, cinema: false }); return root.querySelector<HTMLElement>('.boss')!; } };
};
test('its name and how much of it is left are on the screen, and only while it is there', () => {
  const { g, show } = giantHud('MONDAY'); expect(show().hidden).toBe(true);
  g.boss!.phase = 'fight'; const bar = show(); expect(bar.hidden).toBe(false); expect(bar.textContent).toContain('MONDAY'); const wide = () => [...bar.querySelectorAll<HTMLElement>('i')].map(i => i.style.width); expect(wide()).toEqual(['100%', '100%', '100%']);
  g.boss!.eyes[0] = 0; g.boss!.eyes[1] = BOSS.eyeHp / 2; show(); expect(wide()).toEqual(['25%', '100%', '100%']); g.boss = null; expect(show().hidden).toBe(true);
});
test('an arrow shows where it is while you look the other way, and only then', () => {
  const { g, hud, root } = giantHud('MONDAY'), step = { type: 'bossStep', pos: { x: 0, y: 0, z: -200 }, step: 1 } as const, look = (yaw: number) => { hud.update(g, [step], 0.016, { yaw, scope: 0, range: 999, cinema: false }); return root.querySelectorAll('.look').length; };
  expect(look(0)).toBe(0); expect(look(0.5)).toBe(0); expect(look(Math.PI)).toBe(1);
});
test('the menu says when a new version is ready, how to keep the game, and stays quiet otherwise', () => {
  const root = document.createElement('div'), g = createGame(() => 0.5), menu = createMenu(root, { ...DEFAULTS }, { play() {}, retry() {}, change() {} }), foot = () => root.querySelector('footer')?.textContent ?? '', button = () => root.querySelector<HTMLButtonElement>('footer button'); let installed = 0, restarted = 0;
  const install = phone.install, restart = phone.restart; phone.install = () => { installed++; }; phone.restart = () => { restarted++; };
  phone.set({ version: '1.2.3', offline: false, update: false, canInstall: false, installed: false, apple: false }); menu.show('start', g); expect(foot()).toContain('1.2.3'); expect(button()).toBeNull();
  phone.set({ offline: true }); expect(foot()).toContain('without internet'); phone.set({ canInstall: true }); expect(button()!.textContent).toMatch(/install/i); button()!.click(); expect(installed).toBe(1);
  phone.set({ canInstall: false, apple: true }); expect(foot()).toContain('Add to Home Screen'); phone.set({ installed: true }); expect(foot()).not.toContain('Add to Home Screen');
  phone.set({ update: true }); expect(foot()).toMatch(/new version/i); button()!.click(); expect(restarted).toBe(1); expect(root.querySelector('button')!.textContent).toBe('Play');
  menu.hide(); phone.set({ update: false }); expect(root.innerHTML).toBe(''); phone.install = install; phone.restart = restart;
});
test('the eyes that are left are counted in good English', () => {
  const { g, show, root } = giantHud('MONDAY'); g.boss!.phase = 'fight'; show(); expect(root.textContent).toContain('6 eyes left');
  for (let i = 0; i < 5; i++) g.boss!.eyes[i] = 0; show(); expect(root.textContent).toContain('1 eye left'); g.boss!.eyes[5] = 0; show(); expect(root.textContent).toContain('No eyes left');
});
test('it says its name when it first looks at you, as plain text', () => {
  const { root, g, show } = giantHud('<B>BOSS</B>'); g.boss!.phase = 'fight'; show([{ type: 'bossAct', act: 0 }]); expect(root.querySelector('.big')!.textContent).toContain('<B>BOSS</B>'); expect(root.querySelector('.big b')).toBeNull(); expect(root.querySelector('.boss b b')).toBeNull();
});
test('the last wave starts in silence: no name before the giant is there', () => {
  const { root, g, show } = giantHud('MONDAY'); show([{ type: 'waveStart', wave: g.wave }]); expect(root.querySelector('.big')!.textContent).not.toContain('MONDAY'); expect(root.querySelector('.wave')!.textContent).not.toContain('0 left');
});
test('god mode shows endless life, and the number and bar come back without it', () => {
  const { g, root, show } = giantHud('MONDAY'), life = () => root.querySelector('.health b')!.textContent, bar = () => root.querySelector<HTMLElement>('.health .bar i')!.style.width;
  g.hurts = 0; g.player.hp = 20; show(); expect(life()).toBe('∞'); expect(bar()).toBe('100%'); expect(root.querySelector('.health')!.classList.contains('hurt')).toBe(false);
  g.hurts = 0.32; show(); expect(life()).toBe('20'); expect(bar()).toBe('20%'); expect(root.querySelector('.health')!.classList.contains('hurt')).toBe(true);
});
test('the pause screen has a switch for god mode, and it is on', () => {
  const root = document.body.appendChild(document.createElement('div')), settings = { ...DEFAULTS }; let saved: boolean | null = null; const menu = createMenu(root, settings, { play() {}, retry() {}, change(s) { saved = s.god; } });
  menu.show('paused', createGame()); const box = root.querySelector<HTMLInputElement>('[name=god]')!; expect(box.checked).toBe(true); box.click(); expect(saved).toBe(false);
});
