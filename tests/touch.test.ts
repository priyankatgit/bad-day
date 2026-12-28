// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createInput } from '../src/input';
import { assist } from '../src/sim/assist';
import { createTouch, flick, stickOf } from '../src/ui/touch';

let input: ReturnType<typeof createInput>, root: HTMLElement, looked: [number, number][], did: string[], touch: ReturnType<typeof createTouch>;
beforeEach(() => {
  document.body.innerHTML = ''; root = document.body.appendChild(document.createElement('div')); input = createInput(document.body); input.enabled = true; looked = []; did = [];
  touch = createTouch(root, input, { look: (x, y) => { looked.push([x, y]); }, pause: () => { did.push('pause'); }, skip: () => { did.push('skip'); }, about: () => { did.push('about'); } }); touch.show('roof', { sniper: false, reload: false });
});
afterEach(() => { input.dispose(); });
const send = (el: Element, type: string, id: number, x: number, y: number) => { const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.assign(e, { pointerId: id, pointerType: 'touch' }); el.dispatchEvent(e); };
const LEFT = 100, RIGHT = 900; Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });

test('a push of the stick is a direction and a strength, and a full push is a sprint', () => {
  expect(stickOf(0, 0, 50)).toEqual({ x: 0, z: 0, full: false }); expect(stickOf(3, 2, 50)).toEqual({ x: 0, z: 0, full: false });
  const half = stickOf(0, -30, 50); expect(half.z).toBeGreaterThan(0.3); expect(half.z).toBeLessThan(0.8); expect(half.full).toBe(false);
  const far = stickOf(120, -120, 50); expect(Math.hypot(far.x, far.z)).toBeCloseTo(1); expect(far.x).toBeGreaterThan(0); expect(far.z).toBeGreaterThan(0); expect(far.full).toBe(true);
});
test('the left thumb walks wherever it lands, and lets go when lifted', () => {
  send(root, 'pointerdown', 1, LEFT, 300); send(root, 'pointermove', 1, LEFT, 100); expect(input.read()).toMatchObject({ moveX: 0, moveZ: 1, sprint: true });
  send(root, 'pointerup', 1, LEFT, 100); expect(input.read()).toMatchObject({ moveX: 0, moveZ: 0, sprint: false });
});
test('both thumbs work at the same time: one walks while the other looks', () => {
  send(root, 'pointerdown', 1, LEFT, 300); send(root, 'pointermove', 1, LEFT + 200, 300); send(root, 'pointerdown', 2, RIGHT, 300); send(root, 'pointermove', 2, RIGHT + 12, 295);
  expect(looked).toEqual([[12, -5]]); expect(input.read().moveX).toBe(1); send(root, 'pointerup', 2, RIGHT, 300); expect(input.read().moveX).toBe(1);
});
test('the fire button shoots while held and steers at the same time', () => {
  const fire = root.querySelector('[data-key=Mouse0]')!; send(fire, 'pointerdown', 3, RIGHT, 500); expect(input.read().fire).toBe(true); send(fire, 'pointermove', 3, RIGHT - 9, 500); expect(looked).toEqual([[-9, 0]]); expect(input.read().fire).toBe(true);
  send(fire, 'pointercancel', 3, RIGHT, 500); expect(input.read().fire).toBe(false);
});
test('the scope stays on after one tap, and off after the next', () => {
  touch.show('roof', { sniper: true, reload: false }); const scope = root.querySelector('.scoped')!; const tap = () => { send(scope, 'pointerdown', 4, RIGHT, 400); send(scope, 'pointerup', 4, RIGHT, 400); };
  tap(); expect(input.scope).toBe(true); tap(); expect(input.scope).toBe(false); tap(); touch.show('roof', { sniper: false, reload: false }); expect(input.scope).toBe(false);
});
test('flying: a full push does not dive, up and down have their own buttons', () => {
  touch.show('sky', { sniper: false, reload: false }); send(root, 'pointerdown', 1, LEFT, 300); send(root, 'pointermove', 1, LEFT, 0); expect(input.read()).toMatchObject({ moveZ: 1, sprint: false, jump: false });
  send(root.querySelector('[data-key=Space]')!, 'pointerdown', 5, RIGHT, 200); expect(input.read().jump).toBe(true); send(root.querySelector('[data-key=ShiftLeft]')!, 'pointerdown', 6, RIGHT, 260); expect(input.read().sprint).toBe(true);
});
test('leaving the game lets go of everything, and pause and skip are buttons of their own', () => {
  send(root, 'pointerdown', 1, LEFT, 300); send(root, 'pointermove', 1, LEFT, 0); send(root.querySelector('[data-key=Mouse0]')!, 'pointerdown', 3, RIGHT, 500); touch.show('off', { sniper: false, reload: false }); expect(input.read()).toMatchObject({ moveZ: 0, fire: false }); expect(root.hidden).toBe(true);
  touch.show('film', { sniper: false, reload: false }); send(root, 'pointerdown', 7, RIGHT, 300); expect(did).toEqual([]); send(root.querySelector('.skip')!, 'pointerdown', 8, RIGHT, 40); expect(did).toEqual(['skip']); touch.show('roof', { sniper: false, reload: false }); send(root.querySelector('.pause')!, 'pointerdown', 9, RIGHT, 40); expect(did).toEqual(['skip', 'pause']);
});

const eye = { x: 0, y: 1.7, z: 0 }, at = (deg: number, d = 20) => ({ x: Math.sin(deg * Math.PI / 180) * d, y: 1.7, z: -Math.cos(deg * Math.PI / 180) * d });
test('the helping hand slows the view over a target and leans toward it only while shooting', () => {
  const calm = assist(0, 0, eye, [at(2)], false, 0.016); expect(calm.slow).toBeLessThan(0.8); expect(calm.yaw).toBe(0); expect(calm.pitch).toBe(0);
  const shooting = assist(0, 0, eye, [at(2)], true, 0.016); expect(shooting.yaw).toBeLessThan(0); expect(Math.abs(shooting.yaw)).toBeLessThan(2 * Math.PI / 180);
});
test('the helping hand never grabs something far from the aim, behind you, or past the target', () => {
  expect(assist(0, 0, eye, [at(25), at(180)], true, 0.016)).toEqual({ yaw: 0, pitch: 0, slow: 1 }); expect(assist(0, 0, eye, [], true, 0.016)).toEqual({ yaw: 0, pitch: 0, slow: 1 });
  let yaw = 0; for (let i = 0; i < 600; i++) yaw += assist(yaw, 0, eye, [at(4)], true, 0.016).yaw; expect(yaw).toBeCloseTo(-4 * Math.PI / 180, 2);
});
test('a thumb that slid far away still turns back at once', () => {
  send(root, 'pointerdown', 1, LEFT, 500); send(root, 'pointermove', 1, LEFT, 250); expect(input.read().moveZ).toBe(1); send(root, 'pointermove', 1, LEFT, 250 + 75); expect(input.read().moveZ).toBeLessThan(0);
});
test('a quick swipe turns further than a slow one, and a slow one stays exact', () => {
  expect(flick(4, 16)).toBe(1); expect(flick(30, 16)).toBeGreaterThan(1.4); expect(flick(300, 16)).toBeLessThanOrEqual(2.6); expect(flick(5, 0)).toBeGreaterThanOrEqual(1); expect(flick(0, 0)).toBe(1);
});
test('one button turns you right round', () => {
  const b = root.querySelector('.about')!; send(b, 'pointerdown', 4, LEFT, 200); expect(did).toEqual(['about']); expect(input.read()).toMatchObject({ moveZ: 0, fire: false });
});
