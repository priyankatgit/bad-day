import { GUN_ORDER, type GunId } from './data/guns';
import type { Input } from './sim/types';

const LIMIT = 85 * Math.PI / 180, TURN = 0.0021;

export function createInput(el: HTMLElement) {
  const held = new Set<string>(), tapped = new Set<string>();
  let yaw = 0, pitch = 0, gun: GunId | null = null, wheel = 0, sx = 0, sz = 0;
  const off = new AbortController(), on = { signal: off.signal };
  const press = (k: string) => { if (!self.enabled) return; if (!held.has(k)) tapped.add(k); held.add(k); };
  const clear = () => { held.clear(); tapped.clear(); gun = null; wheel = sx = sz = 0; };
  const digits: Record<string, GunId> = Object.fromEntries(GUN_ORDER.map((g, i) => [`Digit${i + 1}`, g]));
  window.addEventListener('keydown', e => { if (!self.enabled) return; if (e.code === 'Space') e.preventDefault(); if (!e.repeat && digits[e.code]) gun = digits[e.code]; press(e.code); }, on);
  window.addEventListener('keyup', e => held.delete(e.code), on);
  window.addEventListener('mousedown', e => press(`Mouse${e.button}`), on);
  window.addEventListener('mouseup', e => held.delete(`Mouse${e.button}`), on);
  window.addEventListener('wheel', e => { if (self.enabled) wheel = Math.sign(e.deltaY); }, { ...on, passive: true });
  window.addEventListener('blur', clear, on);
  el.addEventListener('contextmenu', e => e.preventDefault(), on);
  const down = (k: string) => held.has(k) || tapped.has(k);

  const self = {
    enabled: false,
    /** Mouse movement in pixels. */
    look(dx: number, dy: number, scale: number) { yaw -= dx * TURN * scale; pitch = Math.max(-LIMIT, Math.min(LIMIT, pitch - dy * TURN * scale)); },
    aim(y: number, p: number) { yaw = y; pitch = Math.max(-LIMIT, Math.min(LIMIT, p)); },
    /** For thumbs: a stick from -1 to 1, a button by the name of its key, a gun by touching it. */
    stick(x: number, z: number) { sx = x; sz = z; }, hold(key: string, on: boolean) { if (on) press(key); else held.delete(key); }, pick(g: GunId) { if (self.enabled) gun = g; },
    get yaw() { return yaw; }, get pitch() { return pitch; },
    get scope() { return self.enabled && held.has('Mouse2'); },
    read(current: GunId = 'shotgun'): Input {
      if (!gun && wheel) gun = GUN_ORDER[(GUN_ORDER.indexOf(current) + wheel + GUN_ORDER.length) % GUN_ORDER.length];
      const axis = (a: string, b: string) => (down(a) ? 1 : 0) - (down(b) ? 1 : 0);
      const out: Input = {
        moveX: axis('KeyD', 'KeyA') || axis('ArrowRight', 'ArrowLeft') || (self.enabled ? sx : 0), moveZ: axis('KeyW', 'KeyS') || axis('ArrowUp', 'ArrowDown') || (self.enabled ? sz : 0), yaw, pitch,
        fire: down('Mouse0'), reload: down('KeyR'), jump: down('Space'), sprint: down('ShiftLeft') || down('ShiftRight'), gun,
      };
      tapped.clear(); gun = null; wheel = 0;
      return out;
    },
    clear, dispose: () => off.abort(),
  };
  return self;
}
