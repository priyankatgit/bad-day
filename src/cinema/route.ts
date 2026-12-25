import { Matrix4, Quaternion, Vector3 } from 'three';
import { SHOTS, startOf } from './timeline';

/** The flight through our solar system. Distances are squeezed; planet sizes keep their true order. */
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const BODIES = {
  earth: { at: V(0, 0, 0), r: 1 }, moon: { at: V(-1.95, 0.39, 3.35), r: 0.27 }, sun: { at: V(-120, 16.8, -70), r: 12 }, mercury: { at: V(-82, 9, -66), r: 0.4 }, venus: { at: V(-44, 3, -38), r: 0.95 }, mars: { at: V(12, -1, 32), r: 0.55 },
  jupiter: { at: V(25, 2, 86), r: 11.2 }, saturn: { at: V(-32, -6, 165), r: 9.4 }, uranus: { at: V(20, 6, 232), r: 4 }, neptune: { at: V(-13, -3, 288), r: 3.9 }, voyager: { at: V(1, 1, 336), r: 0.5 },
};
export type Body = keyof typeof BODIES;
/** Saturn leans by 27 degrees. Its rings lie flat across this direction. */
export const SATURN_UP = V(0.36, 0.89, -0.27).normalize();
export const sunward = (b: Body) => (b === 'sun' ? BODIES.earth.at : BODIES.sun.at).clone().sub(BODIES[b].at).normalize();

/** from and to: angle from the sunlit side (minus puts the light on the other side), angle above, distance in radii. look: where the lens points, in radii sideways and up from the centre. skim: fly low like a plane, looking ahead towards a body or along the way. sky: how far above the horizon the lens points. */
interface Stop { from: [number, number, number]; to: [number, number, number]; look: [number, number]; lookTo?: [number, number]; fov: [number, number]; roll: [number, number]; up?: Vector3; skim?: { sky: number; toward?: Body; start: number } }
const WAYS: Record<Body, Stop> = {
  // Sunrise over the dark side.
  earth: { from: [2.35, 0.16, 1.55], to: [1.85, 0.24, 2.05], look: [-0.55, 0.5], lookTo: [-0.2, 0.2], fov: [50, 46], roll: [0.22, 0.05] },
  // Low over the craters until Earth rises.
  moon: { from: [1.55, 0.7, 2.5], to: [-0.12, 1.24, 1.09], look: [0, 0], fov: [46, 44], roll: [0.05, 0.03], skim: { sky: 0.1, toward: 'earth', start: 0.14 } },
  sun: { from: [0.35, 0.1, 3], to: [0.8, 0.16, 1.5], look: [0, 0.1], lookTo: [-0.8, 0.72], fov: [52, 46], roll: [0, 0.16] },
  // A small dark ball crossing the giant Sun, then round to the burnt side.
  mercury: { from: [3.02, 0.03, 6], to: [1.22, 0.2, 1.7], look: [0, 0], lookTo: [0.2, 0.25], fov: [44, 48], roll: [0.12, -0.14] },
  // Bright cloud first, then its air alight along the dark edge.
  venus: { from: [-0.6, 0.2, 2.9], to: [-2.3, 0.1, 1.62], look: [0, 0], lookTo: [0.25, 0.45], fov: [46, 48], roll: [-0.12, 0.2] },
  mars: { from: [0.8, 0.45, 2.8], to: [1.27, -0.06, 1.1], look: [0, 0], fov: [46, 54], roll: [0.1, -0.08], skim: { sky: 0.12, start: 0.2 } },
  // Nothing but Jupiter, edge to edge.
  jupiter: { from: [-1.75, 0.22, 2.9], to: [-0.98, -0.3, 1.35], look: [0, 0.1], lookTo: [-0.05, -0.34], fov: [46, 52], roll: [0.16, -0.1] },
  // The whole ring first, then a hand's width above the ice, towards the light.
  saturn: { from: [0.55, 0.44, 3.9], to: [1.95, 0.036, 1.9], look: [0, 0], lookTo: [0.45, 0.16], fov: [46, 60], roll: [0.14, -0.03], up: SATURN_UP },
  uranus: { from: [0.2, 0.85, 3.6], to: [1.25, 0.15, 2], look: [0, 0], lookTo: [0.35, 0.2], fov: [46, 48], roll: [-0.4, 0.1] },
  // The last world: a thin blue edge, and the Sun already small.
  neptune: { from: [-1, 0.2, 2.9], to: [-2.42, 0.06, 1.75], look: [0, 0], lookTo: [0.35, 0.3], fov: [46, 48], roll: [0.1, -0.12] },
  // Close enough to read the golden record, with home behind it.
  voyager: { from: [2.15, 0.3, 2.3], to: [2.72, 0.16, 4.9], look: [0.1, 0], lookTo: [-0.5, 0.1], fov: [46, 42], roll: [0.22, -0.06] },
};
export const STOPS = Object.fromEntries((Object.keys(WAYS) as Body[]).map(id => [id, { ...WAYS[id], seconds: SHOTS.find(s => s.id === id)!.seconds, at: startOf(id) }])) as Record<Body, Stop & { seconds: number; at: number }>;
const ORDER = Object.keys(WAYS) as Body[];
/** How brightly a world is shown: only the one we visit is lit, and the next one fades up as we rush to it. */
export const lightOn = (b: Body, film: number) => Math.max(0, Math.min(1, (film - STOPS[b].at + 1.05) / 0.3, (STOPS[b].at + STOPS[b].seconds + (b === 'earth' ? 9 : 1.5) - film) / 0.6));

export interface Pose { pos: Vector3; turn: Quaternion; fov: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
const near = (id: Body, t: number): Pose => {
  const s = STOPS[id], b = BODIES[id], up = s.up ?? V(0, 1, 0), sun = sunward(id), flat = sun.clone().addScaledVector(up, -sun.dot(up)).normalize(), side = new Vector3().crossVectors(up, flat);
  // Quick arrival, then a long slow glide.
  const p = Math.max(-0.12, Math.min(1.1, t / s.seconds)), k = p < 0 ? p * 1.6 : 1 - (1 - Math.min(1, p)) ** (s.skim ? 1 : 1.6) + Math.max(0, p - 1) * 0.02;
  const a = mix(s.from[0], s.to[0], k), e = mix(s.from[1], s.to[1], k), d = mix(s.from[2], s.to[2], s.skim ? (p < 0 ? k : smooth(p / 0.44) * 0.96 + Math.min(1, p) * 0.04) : k) * b.r, out = flat.clone().multiplyScalar(Math.cos(a) * Math.cos(e)).addScaledVector(side, Math.sin(a) * Math.cos(e)).addScaledVector(up, Math.sin(e)), pos = b.at.clone().addScaledVector(out, d);
  const l = s.lookTo ?? s.look, right = new Vector3().crossVectors(up, out).normalize(), at = b.at.clone().addScaledVector(right, mix(s.look[0], l[0], k) * b.r).addScaledVector(up, mix(s.look[1], l[1], k) * b.r);
  const aim = at.sub(pos).normalize(), head = up.clone();
  if (s.skim) { const g = smooth((p - s.skim.start) / 0.34), dip = Math.acos(Math.min(1, b.r / d)), goal = s.skim.toward ? BODIES[s.skim.toward].at.clone().sub(pos).normalize() : new Vector3().crossVectors(up, out).multiplyScalar(Math.sign(s.to[0] - s.from[0])), along = goal.addScaledVector(out, -goal.dot(out)).normalize(); aim.lerp(along.addScaledVector(out, -Math.tan(dip - s.skim.sky)).normalize(), g).normalize(); head.lerp(out, g).normalize(); }
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), aim, head)).multiply(new Quaternion().setFromAxisAngle(V(0, 0, 1), mix(s.roll[0], s.roll[1], k)));
  return { pos, turn, fov: mix(s.fov[0], s.fov[1], k) };
};
const JOIN = 1.05;
/** Where the camera is at any second from Earth to Voyager. */
export function solarPose(time: number): Pose {
  let i = 0; while (i < ORDER.length - 1 && time >= STOPS[ORDER[i + 1]].at) i++;
  const id = ORDER[i], here = near(id, time - STOPS[id].at), late = i < ORDER.length - 1 && time > STOPS[ORDER[i + 1]].at - JOIN, early = i > 0 && time < STOPS[id].at + JOIN; if (!late && !early) return here;
  const other = near(ORDER[late ? i + 1 : i - 1], time - STOPS[ORDER[late ? i + 1 : i - 1]].at), join = STOPS[ORDER[late ? i + 1 : i]].at, k = smooth((time - join + JOIN) / (2 * JOIN)), [a, b] = late ? [here, other] : [other, here];
  // Turn first, then fly: the next world is in view and growing all the way.
  // The path leaves in a curve around the old world, never through it.
  const c = BODIES[ORDER[late ? i : i - 1]].at, va = a.pos.clone().sub(c), vb = b.pos.clone().sub(c), da = va.length(), db = vb.length(), swing = new Quaternion().slerp(new Quaternion().setFromUnitVectors(va.clone().normalize(), vb.clone().normalize()), k), pos = va.normalize().applyQuaternion(swing).multiplyScalar(mix(Math.exp(mix(Math.log(da), Math.log(db), k)), mix(da, db, k), k)).add(c), next = BODIES[ORDER[late ? i + 1 : i]], facing = (from: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, next.at, V(0, 1, 0))), ahead = facing(pos), framed = ahead.clone().multiply(facing(b.pos).invert()).multiply(b.turn), x = (time - join + JOIN) / (2 * JOIN);
  const turn = a.turn.clone().slerp(ahead, smooth(x / 0.4)).slerp(framed, smooth((x - 0.38) / 0.62));
  return { pos, turn, fov: mix(a.fov, b.fov, k) + Math.sin(k * Math.PI) * 14 };
}
