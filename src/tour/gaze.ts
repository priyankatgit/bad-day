import * as THREE from 'three';
import { direction } from './air';
import { sightsOf } from './home';
import { createLook, type Rest } from './look';
import type { World } from './worlds';

/** Something that stands on the ground and has a story. near: from how many metres it opens. */
export interface Find { id: string; name: string; story: string; at: { x: number; y: number; z: number }; near: number }
/** One thin ring on the glass. x and y: -1 to 1. wide: half its width, as a part of half the picture's height. held: 0 to 1, how far the ring has closed. */
export interface Halo { id: string; name: string; x: number; y: number; wide: number; held: number; open: boolean; /** Its name stands there from the start. */ called: boolean; /** Metres to walk, or 0. */ far: number }
interface Point { x: number; y: number; z: number }

/** Is the way from the eye to the sky free? It could be behind a hill, or behind the ship. */
export function free(eye: Point, d: Point, at: (x: number, z: number) => number, ship: Point | null, far = 9000): boolean {
  if (ship) { let a = 0, b = far; for (const [p, v, c, h] of [[eye.x, d.x, ship.x, 2.6], [eye.y, d.y, ship.y + 3, 2.1], [eye.z, d.z, ship.z, 8.6]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(p - c) > h) { a = 1; b = 0; } continue; } const s = (c - h - p) / v, e = (c + h - p) / v; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); } if (b > a && a < far) return false; }
  for (let t = 6; t < far * 0.97; t *= 1.45) if (at(eye.x + d.x * t, eye.z + d.z * t) > eye.y + d.y * t) return false; return true;
}
/** What there is to look at on this world, and what your eyes rest on now. */
export function createGaze(w: World, day: Date, at: (x: number, z: number) => number, finds: Find[] = []) {
  const sky = sightsOf(w.id, day).map(s => ({ ...s, d: direction(s.up, s.round) })), look = createLook(), spots: Halo[] = [], ahead = new THREE.Vector3(), v = new THREE.Vector3(), clear = new Map<string, boolean>(), told = new Set<string>(), rests: Rest[] = []; let checked = 1, asked = 0, story = '', fresh = '';
  return {
    spots, sky, finds, told, /** The story that is open now. */ get story() { return story; }, /** What has opened in this picture for the first time, or empty. */ get fresh() { return fresh; }, home: sky.find(s => s.id === 'home') ?? null, /** You want to know where home is: for a while it shows even through a hill or the ship. */ ask() { asked = 9; }, clear() { look.clear(); spots.length = 0; story = fresh = ''; },
    /** eye: where you stand in this world. The lens is always in the middle of its scene. */
    step(dt: number, cam: THREE.PerspectiveCamera, eye: Point, ship: Point | null) {
      cam.updateMatrixWorld(); cam.getWorldDirection(ahead); const again = (checked += dt) > 0.25, tan = Math.tan(cam.fov * Math.PI / 360); if (again) checked = 0; asked -= dt; spots.length = 0; rests.length = 0; fresh = '';
      const add = (id: string, name: string, wide: number, called: boolean, far: number, reach: boolean) => { if (again || !clear.has(id)) clear.set(id, free(eye, v, at, ship, far || 9000)); if (!clear.get(id) && !(asked > 0 && id === 'home')) return; const off = Math.acos(Math.max(-1, Math.min(1, v.dot(ahead)))) * 180 / Math.PI; if (off > 70) return; if (reach) rests.push({ id, off, wide }); v.multiplyScalar(50).project(cam); if (Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95) spots.push({ id, name, x: v.x, y: v.y, wide: Math.tan(wide * Math.PI / 360) / tan, held: 0, open: false, called, far }); };
      for (const s of sky) { v.copy(s.d); add(s.id, s.name, s.wide, s.id === 'home', 0, true); }
      for (const f of finds) { v.set(f.at.x - eye.x, f.at.y - eye.y, f.at.z - eye.z); const l = v.length(); v.divideScalar(l); add(f.id, f.name, 0, true, l, l < f.near); }
      look.step(dt, rests); for (const s of spots) { s.open = s.id === look.open; s.held = s.open ? 1 : s.id === look.on ? look.held : 0; }
      const o = look.open; story = o ? sky.find(s => s.id === o)?.story ?? finds.find(f => f.id === o)?.story ?? '' : ''; if (o && !told.has(o)) { told.add(o); fresh = o; }
    },
  };
}
export type Gaze = ReturnType<typeof createGaze>;
