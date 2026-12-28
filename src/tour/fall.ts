import type { Beat, World } from './worlds';

/** The way down from black sky to the ground: height over the landing place and distance to it, in parts of where the fall begins, then in metres. */
const HIGH: [number, number][] = [[0, 1], [0.22, 0.55], [0.42, 0.24], [0.6, 0.075]], LOW: [number, number][] = [[0.75, 2100], [0.86, 430], [0.93, 95], [0.975, 16], [1, 0]];
const FAR: [number, number][] = [[0, 3.2], [0.22, 1.75], [0.42, 0.72], [0.6, 0.2]], NEAR: [number, number][] = [[0.75, 4200], [0.86, 560], [0.93, 60], [0.975, 6], [1, 0]];
/** A smooth line through points that never overshoots them. */
export function curve(k: readonly (readonly [number, number])[], t: number): number {
  const n = k.length; if (t <= k[0][0]) return k[0][1]; if (t >= k[n - 1][0]) return k[n - 1][1]; let i = 0; while (t > k[i + 1][0]) i++;
  const d = (j: number) => (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]), m = (j: number) => { if (j === 0) return d(0); if (j === n - 1) return d(n - 2); const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = k[i + 1][0] - k[i][0], s = (t - k[i][0]) / h, a = 1 - s; return a * a * (1 + 2 * s) * k[i][1] + s * s * (3 - 2 * s) * k[i + 1][1] + s * a * a * h * m(i) - s * s * a * h * m(i + 1);
}
const roads = new Map<World, { alt: [number, number][]; far: [number, number][] }>();
const road = (w: World) => { let r = roads.get(w); if (!r) { const f = w.entry.from * 1000, log = (l: [number, number][], k: number, add: number): [number, number][] => l.map(([t, v]) => [t, Math.log(v * k + add)]); r = { alt: [...log(HIGH, f, 12), ...log(LOW, 1, 12)], far: [...log(FAR, f, 30), ...log(NEAR, 1, 30)] }; roads.set(w, r); } return r; };
export const heightAt = (w: World, p: number): number => Math.max(0, Math.exp(curve(road(w).alt, p)) - 12);
export const farAt = (w: World, p: number): number => Math.max(0, Math.exp(curve(road(w).far, p)) - 30);
/** Where free flight ends and the visit begins, over the ground, in parts of the world's radius: high enough to see that it is round. */
export const edgeOf = (w: World): number => Math.max(0.36, w.entry.from / w.radius);
/** Height on the way between that edge (0) and the first air (1), so that the world grows evenly. alt: metres at the lower end. */
export const comeDown = (w: World, alt: number, k: number): number => { const e = k * k * k * (k * (6 * k - 15) + 10), top = edgeOf(w) * w.radius * 1000; return Math.exp(Math.log(top) * (1 - e) + Math.log(Math.max(alt, 1)) * e); };
/** Kilometres an hour, as the real probes had it: fast above the air, then eaten by it. Without air the engines do all the work. */
export function speedAt(w: World, p: number): number { const v = w.entry.speed, end = 3; const k: [number, number][] = w.air ? [[0, v], [0.2, v * 1.01], [0.45, v * 0.22], [0.62, Math.min(1500, v * 0.08)], [0.75, 420], [0.88, 90], [0.96, 14], [1, end]] : [[0, v], [0.35, v * 0.62], [0.62, v * 0.2], [0.8, 260], [0.92, 40], [1, end]]; return Math.exp(curve(k.map(([t, x]) => [t, Math.log(x)] as [number, number]), p)); }
/** How hard you are pressed into the seat, in times your weight on Earth. */
export function pressAt(w: World, p: number): number { const heat = w.entry.beats.find(b => b.kind === 'heat' || b.kind === 'engine'), bump = heat ? Math.exp(-(((p - (heat.from + heat.to) / 2) / (0.35 * (heat.to - heat.from))) ** 2)) * heat.power * (w.air ? Math.min(6.5, 2.2 + w.entry.speed / 16000) : 0.8) : 0; return bump + (w.g / 9.81) * Math.min(1, Math.max(0, (p - 0.3) * 2.5)); }

const say = (n: number) => n.toLocaleString('en-US');
/** How warm it is where you land, from the coldest to the warmest. */
export const warmth = (w: World): string => (w.temp[0] === w.temp[1] ? '' : `${say(w.temp[0])} to `) + `${say(w.temp[1])} °C`;
/** The dial for heat on the way down: the shield while the air burns round it, else what waits below. heat: 0 to 1. The shield is set so that Mars gives the 1,300 °C that were really expected there. */
export const heatDial = (w: World, heat: number): [string, string] => (heat > 0.06 ? ['Heat shield', `${say(Math.round(heat * 173.4) * 10)} °C`] : [w.ground ? 'On the ground' : 'At the cloud tops', warmth(w)]);
/** Air pressure at a height over the ground, in bar. The air cools as it gets thinner, down to 7 tenths of the warmth below, and stays so from there. The scale heights are those of the NASA fact sheets; only Titan's look needs a deeper air than its 21 km. */
export function barsOver(w: World, alt: number): number {
  if (!w.air) return w.bar; const H = w.id === 'titan' ? 21000 : w.air.h, n = 5.5, top = 0.3 * n * H, h = Math.max(alt, 0);
  return w.bar * (h < top ? (1 - h / (n * H)) ** n : 0.7 ** n * Math.exp(-(h - top) / (0.7 * H)));
}
export interface Stick { x: number; y: number }
export interface Fall { /** 0 at the black sky, 1 on the ground. */ p: number; /** The ship, seen from the middle of the ring: 1 is the ring's edge. */ x: number; y: number; vx: number; vy: number; /** Where the ring stands, beside the straight way down. */ ringX: number; ringY: number; /** Seconds since the hand last moved. */ idle: number; auto: boolean; /** 0 calm to 1 hard shaking. */ rough: number; /** How well you hold it: 1 always in the ring. */ care: number; beat: Beat | null; power: number; time: number; down: boolean }
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How strong a trouble is now. It comes and goes softly. */
export const powerOf = (b: Beat, p: number): number => b.power * smooth(b.from, b.from + (b.to - b.from) * 0.25, p) * smooth(b.to, b.to - (b.to - b.from) * 0.25, p);
/** How much a trouble throws the ship and moves the ring. */
const PUSH: Record<Beat['kind'], number> = { heat: 0.35, cloud: 0.4, gust: 1, thin: 0.55, crush: 0.3, haze: 0.3, silence: 0.08, ice: 0.3, ash: 0.6, bolt: 0.6, engine: 0.3 };
export function createFall(w: World, seed = 1) {
  const f: Fall = { p: 0, x: 0, y: 0, vx: 0, vy: 0, ringX: 0, ringY: 0, idle: 9, auto: true, rough: 0, care: 1, beat: null, power: 0, time: 0, down: false }, a = seed * 1.7, b = seed * 2.9; let gx = 0, gy = 0;
  return { f,
    /** hurry: 1 is real pace, more is faster. */
    step(dt: number, stick: Stick, hurry = 1): Fall {
      if (f.down) return f; dt = Math.min(dt, 0.05); f.time += dt; f.p = Math.min(1, f.p + dt * hurry / w.entry.seconds); const p = f.p, t = f.time; let best = 0; f.beat = null; let push = 0; for (const e of w.entry.beats) { const k = powerOf(e, p); push += k * PUSH[e.kind]; if (k > best) { best = k; f.beat = e; } } f.power = best; push = Math.min(1.3, push);
      // Near the ground the ring comes to rest over the landing place.
      const calm = smooth(0.95, 0.8, p), wide = (0.35 + 1.5 * push) * calm; f.ringX = wide * (Math.sin(t * 0.43 + a) * 0.8 + Math.sin(t * 0.97 + b) * 0.35); f.ringY = wide * 0.6 * (Math.sin(t * 0.51 + b) * 0.8 + Math.sin(t * 1.13 + a) * 0.3);
      const seat = Math.hypot(stick.x, stick.y); f.idle = seat > 0.04 ? 0 : f.idle + dt; f.auto = f.idle > 1.1;
      // Gusts push for a second or two, then let go.
      const w1 = Math.sin(t * 0.9 + a * 3) * Math.sin(t * 2.3 + b), w2 = Math.sin(t * 1.1 + b * 3) * Math.sin(t * 1.9 + a); gx += (w1 * push * 4.2 - gx) * Math.min(1, dt * 4); gy += (w2 * push * 2.6 - gy) * Math.min(1, dt * 4);
      const hand = calm * 0.85 + 0.15; let ax = stick.x * 7.5 * hand, ay = stick.y * 6 * hand; if (f.auto) { ax = -f.x * 11 - f.vx * 6; ay = -f.y * 11 - f.vy * 6; } f.vx += (ax + gx * (f.auto ? 0.4 : 1) - f.vx * 1.9) * dt; f.vy += (ay + gy * (f.auto ? 0.4 : 1) - f.vy * 1.9) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      // Far outside, the way down itself pulls you back: nobody is ever lost.
      const out = Math.hypot(f.x, f.y); if (out > 2.4) { const k = 2.4 / out; f.x *= k; f.y *= k; f.vx *= 0.9; f.vy *= 0.9; } const settle = smooth(0.9, 0.985, p); f.x *= 1 - settle * Math.min(1, dt * 5); f.y *= 1 - settle * Math.min(1, dt * 5);
      const off = smooth(0.75, 1.9, out); f.care += ((off > 0.02 ? 0 : 1) - f.care) * Math.min(1, dt * 0.15); f.rough += (Math.min(1, push * 0.42 + off * 0.6) * smooth(1, 0.93, p) - f.rough) * Math.min(1, dt * 3); if (p >= 1) { f.down = true; f.x = f.y = f.vx = f.vy = f.rough = 0; } return f;
    } };
}
