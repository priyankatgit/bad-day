import { direction } from './air';
import { AU, LIGHT, PLACE, placeAt, type PlaceId } from './map';
import { FOUNTAINS } from './jets';
import { WORLDS, type WorldId } from './worlds';

const D = Math.PI / 180;
/** Where home stands in the sky of another world: degrees up, degrees round, and what to say about it. seen: how bright the dot is, 0 when no eye could find it. */
export interface Home { up: number; round: number; name: string; story: string; seen: number; /** How far our Moon stands beside it, in degrees. */ moon?: number }
/** Something in the sky with a story. wide: how wide it is, in degrees. */
export interface Sight { id: string; name: string; story: string; up: number; round: number; wide: number }

/** How far the Earth stands from the Sun in that sky, in degrees, and how far away it is, in kilometres. From the true places of both today. */
export function away(id: WorldId, day: Date): { angle: number; km: number } | null {
  const p = PLACE[id]; if (p.region !== 'home' || id === 'earth' || id === 'moon') return null; const from = (p.of ?? id) as PlaceId, a = placeAt(from, day), e = placeAt('earth', day), x = e[0] - a[0], y = e[1] - a[1], d = Math.hypot(x, y), r = Math.hypot(a[0], a[1]); return { angle: Math.acos(Math.max(-1, Math.min(1, -(x * a[0] + y * a[1]) / (d * r)))) / D, km: d * AU };
}
const clock = (day: Date, s: number) => { const t = new Date(day.getTime() - s * 1000); return `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}`; };
const told = (id: WorldId, day: Date, km: number, angle: number): string => {
  const s = km / LIGHT, m = Math.round(s / 60), ago = m < 90 ? `${m} minutes ago` : `${Math.floor(m / 60)} hours and ${m % 60} minutes ago`; if (WORLDS[id].light.top) return `Home is over there, behind the clouds. Its light set out ${ago}.`; return angle < 3.4 ? `Home, lost in the light of the Sun. What arrives now left at ${clock(day, s)}, ${ago}.` : `${id === 'mars' || id === 'mercury' ? 'That dot is home, the faint one beside it our Moon' : 'That dot is home'}. This light left there at ${clock(day, s)}, ${ago}.`;
};
const FARTHER: Partial<Record<WorldId, (day: Date) => { story: string; seen: number; name?: string }>> = {
  trappist: d => ({ name: 'The Sun', seen: 0.7, story: `Our Sun, one star of many. This light left it in ${Math.floor(d.getFullYear() + d.getMonth() / 12 - 40.7 + 0.5)}.` }), cancri: d => ({ name: 'The Sun', seen: 0, story: `Our Sun is over there. The light that arrives now left it in ${Math.floor(d.getFullYear() + d.getMonth() / 12 - 41 + 0.5)}.` }), wasp: () => ({ name: 'The Sun', seen: 0, story: 'Our Sun, too faint for any eye. Its light travelled 1,300 years to get here.' }),
  amber: () => ({ name: 'The Milky Way', seen: -1, story: 'That soft spot is our whole galaxy, as it was 2.5 million years ago, before there were people.' }), coral: () => ({ name: 'The Milky Way', seen: 0, story: 'Our galaxy is there, too faint to see. This light left it 31 million years ago.' }), mirror: () => ({ name: 'The Milky Way', seen: 0, story: 'Our galaxy is there, too faint to see. This light left it 28 million years ago.' }), ember: () => ({ name: 'The Milky Way', seen: 0, story: 'Home, 500 million years ago. Almost all life on Earth was still in the sea.' }),
};
/** At the right distance from the Sun there is a whole ring of places. The best one is over the ground, clear of other worlds, and in front of you. */
function spot(id: WorldId, angle: number): [number, number] {
  const w = WORLDS[id], sun = direction(w.light.up, w.light.round), v = direction(w.light.up + 90, w.light.round), u = v.clone().cross(sun); let best: [number, number] = [w.light.up, w.light.round], most = -1e9; const c = Math.cos(angle * D), s = Math.sin(angle * D);
  for (let k = 0; k < 144; k++) { const a = k * Math.PI / 72, p = sun.clone().multiplyScalar(c).addScaledVector(v, s * Math.cos(a)).addScaledVector(u, s * Math.sin(a)), up = Math.asin(Math.max(-1, Math.min(1, p.y))) / D, round = Math.atan2(p.x, -p.z) / D; let score = -Math.abs(up - 19) * 0.6 - Math.max(0, 9 - up) * 6 - Math.max(0, Math.abs(round - 50) - 60) * 0.25; /* The ship stands on the other side. */ for (const b of w.bodies) if (b.kind !== 'rings') { const clear = p.angleTo(direction(b.up, b.round)) / D - b.size / 2; score -= Math.max(0, 7 - clear) * 8; } if (score > most) { most = score; best = [up, round]; } }
  return best;
}
export function homeOf(id: WorldId, day: Date): Home | null {
  if (id === 'earth') return null; const w = WORLDS[id]; if (id === 'moon') { const b = w.bodies[0]; return { up: b.up, round: b.round, name: 'Home', seen: 0, story: 'That is home, with everyone you know. This light needed 1.3 seconds.' }; }
  const a = away(id, day); if (a) { const [up, round] = spot(id, a.angle); return { up, round, name: 'Home', story: told(id, day, a.km, a.angle), seen: w.light.top || a.angle < 3.4 ? 0 : Math.min(1.6, 1.5 / Math.max(0.6, a.km / AU) + 0.16), moon: 384400 / a.km / D }; } const f = FARTHER[id]!(day), [up, round] = spot(id, 62); return { up, round, name: f.name ?? 'Home', story: f.story, seen: f.seen };
}
const moons = (deg: number) => Math.round(deg / 0.52);
/** What hangs in the skies. Checked at NASA's pages; the sources are named in docs/design/space-tour.md. */
export const SIGHTS: Partial<Record<WorldId, Record<string, [string, string]>>> = {
  jupiter: { io: ['Io', 'Io, a moon of Jupiter with hundreds of volcanoes. You can go there.'] }, io: { jupiter: ['Jupiter', `Jupiter, ${moons(19.4)} times as wide as our Moon at home. It never sets here.`] }, europa: { jupiter: ['Jupiter', `Jupiter, ${moons(12.2)} times as wide as our Moon at home. It pulls at the ice you stand on.`] },
  saturn: { rings: ['The rings', 'Countless pieces of ice, some like dust, some as big as a house.'], moon: ['A moon', 'One of more than 270 moons of Saturn.'] }, enceladus: { saturn: ['Saturn', `Saturn, ${moons(29)} times as wide as our Moon at home. The ice from here feeds one of its rings.`] },
  neptune: { moon: ['Triton', 'Triton. It goes round Neptune the wrong way, so it was probably caught.'] }, pluto: { mercury: ['Charon', 'Charon, half as wide as Pluto. The two always show each other the same face.'] },
  trappist: { mars: ['A neighbour', 'Another planet of this red sun. Seven of them, all closer together than any of ours.'], venus: ['A neighbour', 'One more world of this sun. Some of the seven may have water. Nobody knows yet.'] },
  amber: { andromeda: ['Andromeda', 'Andromeda, about a trillion stars. One day it may meet our own galaxy.'] }, coral: { whirlpool: ['The Whirlpool', 'The Whirlpool. New stars are born all along its arms.'] }, mirror: { sombrero: ['The Sombrero', 'The Sombrero, seen almost from its edge. The dark line is dust.'] }, ember: { cartwheel: ['The Cartwheel', 'A smaller galaxy flew right through this one. The ring is the wave it left.'] },
};
function sunStory(id: WorldId): string {
  const w = WORLDS[id], k = w.light.size / 0.533, own = PLACE[id].region === 'home'; if (!own) return PLACE[id].group === 'galaxies' ? 'The sun of this world. Nobody at home has ever seen it. Imagined.' : `Not our Sun. From here it is ${k >= 10 ? Math.round(k) : k.toFixed(1)} times as wide as ours at home.`;
  return k > 1.2 ? `The same Sun as at home, ${k.toFixed(1)} times as wide from here.` : k > 0.9 ? 'The same Sun, as wide as at home. Without air there is no blue sky.' : k > 0.3 ? `The same Sun as at home, but only ${Math.round(k * 100)}% as wide.` : `The same Sun as at home. From here it is only ${k > 0.06 ? `a ${['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][Math.round(1 / k)] ?? 'small'} as wide` : 'the brightest star'}.`;
}
/** Everything worth resting your eyes on in this sky. Worlds under closed clouds have only the direction of home. */
export function sightsOf(id: WorldId, day: Date): Sight[] {
  const w = WORLDS[id], out: Sight[] = [], h = homeOf(id, day); for (const b of w.bodies) { const s = SIGHTS[id]?.[b.kind]; if (s) out.push({ id: b.kind, name: s[0], story: s[1], up: b.kind === 'rings' ? 50 : b.up, round: b.round, wide: b.kind === 'rings' ? 24 : Math.min(26, b.size) }); }
  { const f = FOUNTAINS[id]; if (f) out.push({ id: 'fountain', name: f.name, story: f.story, up: f.up, round: f.round, wide: f.wide }); }
  if (h) out.push({ id: 'home', name: h.name, story: h.story, up: h.up, round: h.round, wide: id === 'moon' ? w.bodies[0].size : 0 }); if (w.light.size && !w.light.top && w.light.up > 0 && id !== 'earth') out.push({ id: 'sun', name: PLACE[id].region === 'home' ? 'The Sun' : 'Its sun', story: sunStory(id), up: w.light.up, round: w.light.round, wide: Math.min(20, w.light.size) }); return out;
}
