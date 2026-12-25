import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { BODIES, solarPose, STOPS, lightOn } from '../src/cinema/route';
import { startOf } from '../src/cinema/timeline';

const END = startOf('nebula');
test('the camera never flies through a planet, the Moon or the Sun', () => {
  for (let t = 0; t < END; t += 1 / 30) { const p = solarPose(t).pos; for (const [name, b] of Object.entries(BODIES)) if (name !== 'voyager') expect(p.distanceTo(b.at) / b.r, `${name} at ${t.toFixed(2)} s`).toBeGreaterThan(1.04); }
});
test('the camera moves in one unbroken line, with no jump and no sudden stop', () => {
  const step = (t: number) => solarPose(t + 1 / 60).pos.distanceTo(solarPose(t).pos);
  for (let t = 0; t < END - 0.05; t += 1 / 60) expect(Math.abs(step(t + 1 / 60) - step(t)), `at ${t.toFixed(2)} s`).toBeLessThan(0.45);
});
test('every stop comes close and keeps its planet in view', () => {
  for (const id of Object.keys(STOPS) as (keyof typeof STOPS)[]) {
    const b = BODIES[id], s = startOf(id), near = Math.min(...[0.4, 0.6, 0.8].map(k => solarPose(s + STOPS[id].seconds * k).pos.distanceTo(b.at) / b.r)); expect(near, id).toBeLessThan(id === 'voyager' ? 7 : 3);
    const o = solarPose(s + STOPS[id].seconds * 0.5), ahead = new Vector3(0, 0, -1).applyQuaternion(o.turn), to = b.at.clone().sub(o.pos), edge = Math.asin(Math.min(1, b.r / to.length())); expect(ahead.angleTo(to) - edge, id).toBeLessThan(0.3);
  }
});
/** Is any part of this world inside the picture? edge: how far in from the border it must reach. */
const inFrame = (t: number, edge = 0.94) => { const o = solarPose(t), back = o.turn.clone().invert(), h = Math.tan(o.fov * Math.PI / 360) * edge; return (Object.keys(BODIES) as (keyof typeof BODIES)[]).some(id => { const b = BODIES[id]; if (id !== 'sun' && lightOn(id, t) < 0.2) return false; const v = b.at.clone().sub(o.pos), d = v.length(); v.applyQuaternion(back).normalize(); const off = Math.acos(Math.max(-1, Math.min(1, -v.z))) - Math.asin(Math.min(1, b.r / d)); if (off <= 0) return true; if (off > 1.4) return false; const q = Math.atan2(v.y, v.x), r = Math.tan(off); return Math.abs(Math.sin(q) * r) < h && Math.abs(Math.cos(q) * r) < h * 1.78; }); };
test('no empty black: the picture is never without a world for more than a third of a second', () => {
  let empty = 0; for (let t = 0.5; t < END; t += 0.05) { empty = inFrame(t) ? 0 : empty + 0.05; expect(empty, `at ${t.toFixed(1)} s`).toBeLessThan(0.34); }
});
test('Earth rises over the Moon: hidden behind the ground at first, then clear of it, with the ground still in the picture', () => {
  const at = STOPS.moon.at, above = (t: number) => { const o = solarPose(t), out = o.pos.clone().sub(BODIES.moon.at), d = out.length(), to = BODIES.earth.at.clone().sub(o.pos); return Math.PI / 2 - out.angleTo(to) + Math.acos(BODIES.moon.r / d); };
  expect(above(at + 2)).toBeLessThan(0); expect(above(at + 5.3)).toBeGreaterThan(0.15);
});
test('the planets are not filmed the same way twice in a row', () => {
  const ids = (Object.keys(STOPS) as (keyof typeof STOPS)[]).filter(id => id !== 'voyager'), side = (id: keyof typeof STOPS) => STOPS[id].to[0];
  for (let i = 1; i < ids.length; i++) expect(Math.abs(side(ids[i]) - side(ids[i - 1])), `${ids[i - 1]} then ${ids[i]}`).toBeGreaterThan(0.35);
});
