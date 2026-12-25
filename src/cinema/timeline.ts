export type ShotId = 'earth' | 'moon' | 'sun' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'voyager' | 'nebula' | 'blackhole' | 'milkyway' | 'galaxies' | 'fleet' | 'crew' | 'wormhole' | 'arrival' | 'white' | 'attack' | 'hero';
/** Picture and music share one beat: every shot begins on it. */
export const BEAT = 0.5;
export const SHOTS: { id: ShotId; seconds: number }[] = [
  { id: 'earth', seconds: 9 }, { id: 'moon', seconds: 6.5 }, { id: 'sun', seconds: 8 }, { id: 'mercury', seconds: 5 }, { id: 'venus', seconds: 5 }, { id: 'mars', seconds: 5.5 }, { id: 'jupiter', seconds: 8.5 }, { id: 'saturn', seconds: 9 }, { id: 'uranus', seconds: 5 }, { id: 'neptune', seconds: 5.5 }, { id: 'voyager', seconds: 8.5 },
  { id: 'nebula', seconds: 8.5 }, { id: 'blackhole', seconds: 10.5 }, { id: 'milkyway', seconds: 8.5 }, { id: 'galaxies', seconds: 16.5 }, { id: 'fleet', seconds: 11 },
  { id: 'crew', seconds: 12.5 }, { id: 'wormhole', seconds: 10.5 }, { id: 'arrival', seconds: 7.5 }, { id: 'white', seconds: 4 }, { id: 'attack', seconds: 13.5 }, { id: 'hero', seconds: 10 },
];
export const TOTAL = SHOTS.reduce((n, s) => n + s.seconds, 0);
export const startOf = (id: ShotId): number => { let t = 0; for (const s of SHOTS) { if (s.id === id) return t; t += s.seconds; } return t; };
/** p runs 0 to 1 through the shot, t is seconds into it. */
export function shotAt(time: number): { id: ShotId; p: number; t: number; seconds: number } | null {
  let start = 0;
  for (const s of SHOTS) { if (time < start + s.seconds) { const t = Math.max(0, time - start); return { id: s.id, p: t / s.seconds, t, seconds: s.seconds }; } start += s.seconds; }
  return null;
}

const on = (id: ShotId, offset: number) => startOf(id) + offset;
/** Where the world slows down while the camera and music keep flowing. */
export const SLOW = ([['sun', 2.6, 6.8], ['saturn', 3.6, 7.8], ['voyager', 1.6, 7], ['blackhole', 3.4, 9], ['hero', 0.4, 4]] as const).map(([id, a, b]) => ({ at: on(id, a), until: on(id, b) }));
const RATE = 0.25, EDGE = 0.7;
/** World seconds passed at a film time. Each slow part eases in and out. */
export function slowed(time: number): number {
  let t = time;
  for (const { at, until } of SLOW) { const area = (x: number) => x <= 0 ? 0 : x < EDGE ? x * x / (2 * EDGE) : x - EDGE / 2, x = Math.min(time, until + EDGE) - at; t -= (1 - RATE) * Math.max(0, area(x) - area(Math.min(time, until + EDGE) - until)); }
  return t;
}

/** The film's clock follows what the ear hears. A small gap closes gently; after a stutter the picture catches up at once. */
export function keepTime(film: number, heard: number | null, real: number): number {
  if (heard === null) return Math.min(real, 0.1);
  const gap = heard - film - real; return Math.max(0, real + (Math.abs(gap) > 0.12 ? gap : Math.max(-0.004, Math.min(0.004, gap * 0.1))));
}

/** The great moments, shared by picture and sound. Seconds into their own shot. */
export const WAKE = 9, MOUTH = 4.5, PUMP = 4.5, LAND = 9.5, BOLTS = [6.25, 7], JOLTS = [0.5, 4.5, 8.5];
/** A clock ticks through the journey. When the world slows down, so does the clock. */
export const TICKS: number[] = (() => {
  const l: number[] = [], rate = (t: number) => (slowed(t + 0.05) - slowed(t - 0.05)) / 0.1;
  for (const [a, b] of [[on('mercury', 0), on('voyager', 1)], [on('blackhole', 0.5), on('blackhole', 9)], [on('galaxies', 0), on('galaxies', 16)]]) for (let t = a; t < b - 0.01;) { l.push(t); const r = rate(t + BEAT / 2); t += r > 0.8 ? BEAT : r > 0.5 ? BEAT * 2 : BEAT * 4; }
  return l;
})();
/** Everything stops dead here, so the next moment lands in silence. */
export const VOIDS = [on('blackhole', 10), on('galaxies', 16.1), on('crew', 8.4), on('wormhole', MOUTH - 0.2), on('white', 0), on('white', 3.75)];

// Moon counts and facts checked on NASA's pages, ESA's and Nature's on 26 December 2026. Moon counts change: check again before release.
const say = (id: ShotId, from: number, seconds: number, title: string, sub: string, fact?: string) => ({ at: on(id, from), seconds, title, sub, fact });
export const LABELS: { at: number; seconds: number; title: string; sub: string; fact?: string }[] = [
  say('earth', 2.4, 5.6, 'EARTH', 'An ordinary Monday.', 'That thin blue line is all the air we have.'),
  say('moon', 1.2, 4.6, 'THE MOON', 'Our only one.', 'It slips almost 4 centimetres further away every year.'),
  say('sun', 1.4, 5.6, 'THE SUN', 'One ordinary star.', 'It holds more than 99% of everything in our solar system.'),
  say('mercury', 0.8, 3.4, 'MERCURY', 'No moons. Almost no air.', '430 °C by day. -180 °C by night.'),
  say('venus', 0.8, 3.6, 'VENUS', 'Clouds of acid. Hot enough to melt lead.', 'One day here lasts longer than one year.'),
  say('mars', 0.9, 4, 'MARS', 'Two small moons. Thin, dusty air.', 'Home of the largest volcano in the solar system.'),
  say('jupiter', 1.4, 6.2, 'JUPITER', '115 moons. Made of gas, with no ground to stand on.', 'That red storm is wider than the whole Earth.'),
  say('saturn', 1.2, 6.8, 'SATURN', '274 moons. More than any other planet.', 'Its rings are ice and rock, and mostly only 10 metres thick.'),
  say('uranus', 0.8, 3.6, 'URANUS', '28 moons, and faint rings of its own.', 'It circles the Sun lying on its side.'),
  say('neptune', 0.8, 4, 'NEPTUNE', '16 moons.', 'The fastest winds of all: over 1,900 km an hour.'),
  say('voyager', 2, 5.2, 'VOYAGER 1', 'The farthest thing we have ever sent.', 'Its call home now takes a whole day to reach us.'),
  say('nebula', 1.6, 5.6, 'PILLARS OF CREATION', 'Gas and dust, 6,500 light-years away.', 'New stars are being born inside.'),
  say('blackhole', 2, 6.6, 'A BLACK HOLE', 'It hides at the heart of our galaxy, as heavy as 4 million Suns.', 'The arch is the back of its own disc. Gravity bends the light over.'),
  say('milkyway', 2.6, 5, 'THE MILKY WAY', 'Home. More than 100 billion stars.', 'Light needs about 100,000 years to cross it.'),
  say('galaxies', 0.7, 3.3, 'ANDROMEDA', '2.5 million light-years', 'It is moving towards us at 110 kilometres a second.'),
  say('galaxies', 4.6, 3.3, 'WHIRLPOOL', '31 million light-years', 'A smaller galaxy passing by helped shape its arms.'),
  say('galaxies', 8.6, 3.3, 'SOMBRERO', '30 million light-years', 'About 2,000 star clusters circle it. Ten times more than ours.'),
  say('galaxies', 12.5, 3.5, 'CARTWHEEL', '500 million light-years', 'Another galaxy punched through its heart. The ring is the ripple.'),
  say('crew', 9.2, 2.8, 'THEY FOUND US', ''), say('hero', 1.4, 3.2, 'EVERYONE RAN', ''), say('hero', 5, 2.8, 'ALMOST EVERYONE', ''),
];

/** Beams that hit the city: seconds into the attack, on the beat of the drums. Picture and sound share them. */
export const STRIKES = [2.25, 3.5, 4.5, 5.25, 6.5, 7, 8, 8.75, 9.5, 10.25, 11, 11.75];
/** Where on the screen each one lands, left to right. */
export const STRIKE_SIDE = [-0.42, 0.4, -0.25, 0.62, 0.28, -0.6, 0.45, -0.35, 0.3, -0.5, 0.55, -0.28];
export type Cue = 'awe' | 'moonrise' | 'sunfire' | 'tour' | 'giant' | 'pass' | 'slow' | 'nursery' | 'swell' | 'journey' | 'dread' | 'blast' | 'jump' | 'far' | 'abyss' | 'inside' | 'charge' | 'eye' | 'fall' | 'rush' | 'enter' | 'drums' | 'burn' | 'bolt' | 'silence' | 'void' | 'drop' | 'war' | 'strike' | 'lone' | 'pump' | 'rise' | 'hit';
const c = (id: ShotId, offset: number, cue: Cue) => ({ at: on(id, offset), cue });
export const CUES: { at: number; cue: Cue }[] = [
  c('earth', 0, 'awe'), c('moon', 0, 'moonrise'), c('sun', 0, 'sunfire'), c('mercury', 0, 'tour'), c('jupiter', 0.5, 'giant'), ...(['moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'voyager'] as ShotId[]).map(id => c(id, -0.5, 'pass')), ...SLOW.slice(0, 4).map(s => ({ at: s.at, cue: 'slow' as Cue })),
  c('voyager', 0, 'far'), c('nebula', 0, 'nursery'), c('blackhole', 0, 'abyss'), c('milkyway', 0, 'swell'), c('galaxies', 0, 'journey'), ...[3.5, 7.5, 11.5].map(t => c('galaxies', t, 'pass')), ...VOIDS.map(at => ({ at, cue: 'void' as Cue })),
  c('fleet', 0, 'dread'), ...JOLTS.map(t => c('fleet', t, 'blast')), c('fleet', 9.5, 'jump'), c('crew', 0, 'inside'), c('crew', 2.5, 'charge'), c('crew', WAKE, 'eye'), c('crew', 11, 'fall'),
  c('wormhole', 0, 'rush'), c('wormhole', MOUTH, 'enter'), c('arrival', 0, 'drums'), c('arrival', 3.9, 'burn'), ...BOLTS.map(t => c('arrival', t, 'bolt')), c('white', 0, 'silence'), c('attack', 0, 'drop'), c('attack', 0.5, 'war'), ...STRIKES.map(t => c('attack', t, 'strike')),
  c('hero', 0, 'lone'), c('hero', PUMP, 'pump'), c('hero', 5, 'rise'), c('hero', LAND, 'hit'),
].sort((a, b) => a.at - b.at);
