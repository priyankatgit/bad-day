import type { World, WorldId } from './worlds';

export type P3 = [number, number, number];
/** Something that falls. hold: how much air it catches (its shape times its size, m2). room: how much air it pushes aside (m3). drags: how much air has to move with it (m3). */
export interface Thing { mass: number; hold: number; room: number; drags: number }
/** The hammer David Scott dropped on the Moon in 1971. */
export const HAMMER: Thing = { mass: 1.32, hold: 0.021, room: 0.00045, drags: 0.0005 };
/** A long feather from a falcon's wing, a third of a gram. At home such a one sinks at half a metre a second. */
export const FEATHER: Thing = { mass: 0.0003, hold: 0.0192, room: 2.4e-7, drags: 0.0004 };
/** How the hands hold them: how high over the ground, how far in front, how far to each side, in metres. */
export const HELD = { high: 1.36, front: 0.66, apart: 0.44 } as const;
/** The way the wind blows on every world here. It is the way its dust flies. */
export const WINDWARD = { x: 0.8645, z: 0.5026 } as const;

/** What the gas weighs by the mole, in kilograms. Where nobody has measured it, air like ours. */
const MOLE: Partial<Record<WorldId, number>> = { venus: 0.04345, earth: 0.02896, mars: 0.0434, jupiter: 0.0023, saturn: 0.0022, titan: 0.0275, uranus: 0.00264, neptune: 0.0026, pluto: 0.028, cancri: 0.028, wasp: 0.0023 };
/** Measured near the ground, in metres a second: the Venera probes on Venus, Huygens on Titan. */
const WIND: Partial<Record<WorldId, number>> = { venus: 0.8, titan: 0.3 };
/** The air you stand in: kilograms a cubic metre, and metres a second. */
export function airOf(w: World): { rho: number; wind: number } {
  if (w.bar <= 0) return { rho: 0, wind: 0 }; const rho = w.bar * 1e5 * (MOLE[w.id] ?? 0.029) / (8.314 * ((w.temp[0] + w.temp[1]) / 2 + 273.15));
  return { rho, wind: WIND[w.id] ?? w.weather.wind * 3 };
}

/** One of the two, on its way down. rock, spin, lies: how it moves in the air, in radians, and 0 to 1 for how flat the air has laid it. All three stay 0 where there is no air. */
export interface Falling { p: P3; v: P3; /** Seconds until it touched the ground, or since it was let go. */ time: number; down: boolean; /** It lies still. */ rest: boolean; /** How fast it came down, m/s. */ hit: number; /** Over the edge: it falls into the clouds. */ lost: boolean; /** And away. */ gone: boolean; rock: number; spin: number; lies: number }
/** Lets both go in the same moment. Nothing decides here but weight and air. floor: how high the ground is; soft: 0 to 1, how little it throws back. */
export function createRace(w: World, a: P3, b: P3, floor: (x: number, z: number, feather: boolean) => number, soft = 0) {
  const g = w.g, { rho, wind } = airOf(w), W: P3 = [WINDWARD.x * wind, 0, WINDWARD.z * wind], H = 1 / 480;
  const one = (p: P3): Falling => ({ p: [...p], v: [0, 0, 0], time: 0, down: false, rest: false, hit: 0, lost: false, gone: false, rock: 0, spin: 0, lies: 0 }), hammer = one(a), feather = one(b), fresh = { hammer: false, feather: false }; let t = 0, left = 0, beat = 0; const ends = Math.min(a[1], b[1]) - HELD.high;
  const move = (o: Falling, q: Thing, light: boolean) => {
    if (o.rest || o.gone) return; const m = q.mass + rho * q.drags, k = 0.5 * rho * q.hold / m, G = g * (q.mass - rho * q.room) / m, rx = o.v[0] - W[0], ry = o.v[1], rz = o.v[2] - W[2], s = Math.hypot(rx, ry, rz), d = 1 + H * k * s, was = o.p[1];
    /* The faster it goes, the harder the air pushes back. Worked out so that it stays calm however thick the air is. */ o.v[0] = (o.v[0] + H * k * s * W[0]) / d; o.v[1] = (o.v[1] - H * G) / d; o.v[2] = (o.v[2] + H * k * s * W[2]) / d;
    if (light && rho > 0 && !o.down) { /* The air holds it, and it slides from side to side like a leaf. */ const held = Math.min(1, k * m * s * s / (q.mass * g)); beat += H * (1.4 + 4.2 * Math.min(1.2, Math.abs(o.v[1]))) * held; o.lies += (held - o.lies) * Math.min(1, H * 5 * held); o.rock = 0.62 * Math.sin(beat) * o.lies; o.spin += H * 0.7 * held; const side = 0.5 * Math.min(0.6, Math.abs(o.v[1])) * Math.cos(beat) * o.lies; o.p[0] += H * side * -WINDWARD.z; o.p[2] += H * side * WINDWARD.x; }
    for (let i = 0; i < 3; i++) o.p[i] += H * o.v[i]; const y = floor(o.p[0], o.p[2], light);
    if (o.p[1] <= y) { if (!o.down) { o.down = true; o.hit = o.v[1]; o.time = t + H * Math.min(1, Math.max(0, (was - y) / Math.max(1e-9, was - o.p[1]))); fresh[light ? 'feather' : 'hammer'] = true; } o.p[1] = y; /* A hammer jumps once more. A feather never does. */ const up = light ? 0 : -o.v[1] * 0.27 * (1 - soft); if (up > 0.07 + 0.02 * g) { o.v[1] = up; o.v[0] *= 0.6; o.v[2] *= 0.6; } else { o.rest = true; o.v[0] = o.v[1] = o.v[2] = 0; } } else if (!o.down) { o.time = t + H; if (y < -1e5) { if (o.p[1] < ends - 1) o.lost = true; if (o.p[1] < ends - 60) o.gone = true; } }
  };
  return { hammer, feather, /** Has it just touched the ground? Only for one step. */ fresh, get t() { return t; }, /** Both have landed, or are gone for good. */ get over() { return (hammer.down || hammer.gone) && (feather.down || feather.gone); }, get still() { return (hammer.rest || hammer.gone) && (feather.rest || feather.gone); },
    step(dt: number) { fresh.hammer = fresh.feather = false; left += dt; while (left >= H) { left -= H; move(hammer, HAMMER, false); move(feather, FEATHER, true); t += H; } } };
}
export type Race = ReturnType<typeof createRace>;

/** What you see happen, and why. The first when they are down, the second a little later. */
export const LINES: Record<WorldId, readonly [string, string]> = {
  moon: ['Together. There is no air here to hold the feather back.', 'David Scott did this on the Moon in 1971, with a falcon’s feather. It should still lie there.'],
  mercury: ['Together. Only air can tell a feather from a hammer, and here is none.', 'Galileo knew this four hundred years ago, and had no such place to try it.'],
  venus: ['The air is so thick that the feather almost floats. Even the hammer is a little slower.', 'It presses as hard as the sea at home, nine hundred metres down.'],
  earth: ['The air holds the feather, and lets the hammer through.', 'Without air both would land together, here too.'],
  mars: ['Nearly together. The air on Mars is so thin that a feather drops like a stone.', 'That is why landing here is so hard: a parachute has little to hold on to.'],
  jupiter: ['The hammer is down before you can blink. Everything weighs two and a half times as much here.', 'This gas is hydrogen, the lightest there is. It hardly holds the feather.'],
  io: ['Together, and slowly. Io pulls hardly harder than our Moon.', 'What a volcano throws up here flies for minutes, for no air holds it back.'],
  europa: ['Together, onto ice as hard as rock.', 'Under this ice there is probably more water than in all the seas at home.'],
  saturn: ['Such a giant, and yet the hammer falls hardly faster than at home.', 'Saturn is so light for its size that it would float on water.'],
  titan: ['Thick air, and hardly any weight: the feather almost hangs.', 'With wings on your arms you could fly here.'],
  enceladus: ['Together, and so slowly. You weigh less here than a bag of sugar at home.', 'Jump, and you are high above your ship.'],
  uranus: ['The hammer first. This gas is light, but the cold packs it close enough to hold a feather.', 'It falls about as fast here as at home, on a world four times as wide.'],
  neptune: ['The hammer first. The feather goes where the wind goes.', 'The winds of Neptune can be faster than sound is at home.'],
  pluto: ['Together. There is a trace of air here, too little for a feather to feel.', 'In its long winter much of that air may freeze to the ground.'],
  trappist: ['The hammer first, if there is air here. Nobody knows yet.', 'A hammer and a feather would tell us at once.'],
  cancri: ['The hammer first. A real one would melt here, and a real feather would be gone at once.', 'You weigh more than twice as much here as at home.'],
  wasp: ['Together. Up here there is hardly any gas left to hold the feather.', 'Farther down there is no ground at all, only gas that gets thicker.'],
  amber: ['The hammer first. In every galaxy it is the air that makes the feather slow.', 'Light needs millions of years from here to home. The rules are the same.'],
  coral: ['The hammer first, the feather late. It is the air again, and nothing else.', 'Other stars, another sky, and things fall just as they do at home.'],
  mirror: ['The hammer first. Look down, and it comes up to meet itself.', 'The feather lies where the sky begins.'],
  ember: ['The hammer first. The air here is thin, and still enough to hold a feather.', 'Wherever something has weight, it falls like this. Nobody has found an exception.'],
};
/** Says it at the right moment: when both are down, or, where the feather takes its time, soon after the hammer. */
export function createTeller(id: WorldId) { let since = -1, waited = 0; return { get done() { return since > 13.4; }, step(dt: number, hammer: boolean, both: boolean): string { if (hammer) waited += dt; if (since < 0 && (both || waited > 1.2)) since = 0; if (since < 0) return ''; since += dt; return since < 0.3 ? '' : since < 6.6 ? LINES[id][0] : since < 13.4 ? LINES[id][1] : ''; } }; }
/** The second time you see it slowly: how much slower, so that the hammer needs about four seconds everywhere. 1: it is slow enough by itself. */
export const slowness = (g: number): number => { const k = Math.sqrt(2 * HELD.high / g) / 4; return k > 0.7 ? 1 : k; };
export const FIRST = 'Drop hammer and feather', SLOWLY = 'Once more, slowly', AGAIN = 'Once more';
/** What the button says. runs: how often you have done it here. */
export const labelOf = (g: number, runs: number): string => (runs === 0 ? FIRST : runs % 2 && slowness(g) < 1 ? SLOWLY : AGAIN);
/** Seconds, so that anyone can compare them. A stone under one of them must not look like a difference. */
export function timesText(h: number, f: number): [string, string] { if (Math.abs(h - f) < 0.05) h = f = (h + f) / 2; const s = (x: number) => `${(Math.round(x * 10 + 1e-9) / 10).toFixed(1)} s`; return [s(h), s(f)]; }
export function dialsOf(r: Pick<Race, 'hammer' | 'feather'>): [string, string][] { const [h, f] = timesText(r.hammer.time, r.feather.time); return [['Hammer', h], ['Feather', r.feather.lost ? 'gone with the wind' : f]]; }

/** How far back the lens has to stand, so that all of you is in the picture, arms and all. */
export function framing(aspect: number): { away: number; fov: number } { const fov = aspect < 1 ? 52 : 40, k = 2 * Math.tan(fov * Math.PI / 360); return { fov, away: Math.max(2.36 / k, 1.86 / (k * aspect)) }; }
export interface Place { sun: { x: number; y: number; z: number }; /** Which way the wind blows, or null where it moves nothing. */ wind: { x: number; z: number } | null; ship: { x: number; z: number }; floor(x: number, z: number): number; /** Is there room for a circle this wide? */ free(x: number, z: number, r: number): boolean; away: number }
/** The lens backs out of your eyes, and you turn round to it, with the hammer and the feather in your hands. Gives which way you stand then, and where the lens is. Null: there is no room for it here. */
export function placeLens(me: { x: number; z: number; yaw: number }, o: Place): { yaw: number; eye: { x: number; z: number } } | null {
  const y0 = o.floor(me.x, me.z), sl = Math.hypot(o.sun.x, o.sun.z) || 1, low = Math.min(1, sl); let best: { yaw: number; eye: { x: number; z: number } } | null = null, most = -1e9;
  for (let i = 0; i < 24; i++) for (const side of [-0.62, -0.4, 0.4, 0.62]) {
    const to = me.yaw + Math.PI + i / 24 * Math.PI * 2, dx = Math.sin(to), dz = -Math.cos(to), eye = { x: me.x + dx * o.away, z: me.z + dz * o.away }, yaw = to + side, fx = Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = Math.sin(yaw), spot = (s: number) => o.floor(me.x + fx * HELD.front + rx * HELD.apart * s, me.z + fz * HELD.front + rz * HELD.apart * s);
    if (!o.free(eye.x, eye.z, 0.45) || !o.free(me.x + dx * o.away * 0.55, me.z + dz * o.away * 0.55, 0.3) || !o.free(me.x + fx * HELD.front, me.z + fz * HELD.front, 0.5)) continue; const h = spot(1), f = spot(-1), rise = o.floor(eye.x, eye.z) - y0; if (h < -1e5 || f < -1e5 || rise > 0.9) continue;
    const turned = Math.abs(Math.atan2(Math.sin(to - me.yaw - Math.PI), Math.cos(to - me.yaw - Math.PI))), lit = (dx * o.sun.x + dz * o.sun.z) / sl, sx = o.ship.x - eye.x, sz = o.ship.z - eye.z, sd = Math.hypot(sx, sz) || 1, off = Math.acos(Math.max(-1, Math.min(1, -(sx * dx + sz * dz) / sd))), seen = sd > o.away + 7 && sd < 60 && off > 0.12 && off < 0.5 ? 0.35 : 0;
    /* Straight back is best. Light from the side of the lens, level ground, the ship in the distance, and the wind from your right hand to your left. */
    const score = -0.42 * turned * turned - 13 * Math.abs(h - f) - 1.4 * Math.max(0, Math.abs(rise) - 0.25) - 0.75 * low * Math.abs(lit - 0.45) + seen + (o.wind ? 0.9 * -(o.wind.x * rx + o.wind.z * rz) - 0.8 * Math.max(0, o.wind.x * dx + o.wind.z * dz) + 0.35 * Math.min(0, o.wind.x * fx + o.wind.z * fz) : 0); if (score > most) { most = score; best = { yaw, eye }; }
  } return best;
}
