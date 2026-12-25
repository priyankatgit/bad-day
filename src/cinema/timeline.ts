export type ShotId = 'earth' | 'planets' | 'milkyway' | 'galaxies' | 'fleet' | 'crew' | 'wormhole' | 'arrival' | 'white' | 'attack' | 'hero';
export const SHOTS: { id: ShotId; seconds: number }[] = [
  { id: 'earth', seconds: 9.5 }, { id: 'planets', seconds: 11 }, { id: 'milkyway', seconds: 8.5 }, { id: 'galaxies', seconds: 13 }, { id: 'fleet', seconds: 11 },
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
export const LABELS: { at: number; seconds: number; title: string; sub: string; big?: boolean }[] = [
  { at: on('earth', 2), seconds: 5, title: 'EARTH', sub: 'An ordinary day.' },
  { at: on('milkyway', 2.6), seconds: 4.6, title: 'THE MILKY WAY', sub: 'Home. More than 100 billion stars.' },
  { at: on('galaxies', 0.4), seconds: 2.4, title: 'ANDROMEDA', sub: '2.5 million light-years' },
  { at: on('galaxies', 3.5), seconds: 2.3, title: 'WHIRLPOOL', sub: '31 million light-years' },
  { at: on('galaxies', 6.5), seconds: 2.2, title: 'SOMBRERO', sub: '28 million light-years' },
  { at: on('galaxies', 9.6), seconds: 3, title: 'CARTWHEEL', sub: '500 million light-years. Not empty.' },
  { at: on('crew', 9.2), seconds: 2.8, title: 'THEY FOUND US', sub: '' },
  { at: on('hero', 1.4), seconds: 3.2, title: 'EVERYONE RAN', sub: '' },
  { at: on('hero', 5), seconds: 2.8, title: 'ALMOST EVERYONE', sub: '' },
];

/** Beams that hit the city: seconds into the attack, and which way. Picture and sound share them. */
export const STRIKES = [2.3, 3.5, 4.5, 5.3, 6.4, 7.1, 7.9, 8.8, 9.5, 10.2, 11, 11.7];
export type Cue = 'awe' | 'climb' | 'pass' | 'swell' | 'journey' | 'dread' | 'blast' | 'jump' | 'inside' | 'charge' | 'eye' | 'rush' | 'enter' | 'drums' | 'burn' | 'silence' | 'drop' | 'war' | 'strike' | 'lone' | 'pump' | 'rise' | 'hit';
export const CUES: { at: number; cue: Cue }[] = ([
  { at: 0, cue: 'awe' }, { at: on('planets', 0), cue: 'climb' }, ...[1.4, 4.4, 6.4, 8, 9.1].map(t => ({ at: on('planets', t), cue: 'pass' as Cue })),
  { at: on('milkyway', 0), cue: 'swell' }, { at: on('galaxies', 0), cue: 'journey' }, ...[2.9, 6, 9].map(t => ({ at: on('galaxies', t), cue: 'pass' as Cue })),
  { at: on('fleet', 0), cue: 'dread' }, ...[0.2, 3.6, 7].map(t => ({ at: on('fleet', t), cue: 'blast' as Cue })), { at: on('fleet', 9.6), cue: 'jump' },
  { at: on('crew', 0), cue: 'inside' }, { at: on('crew', 2.6), cue: 'charge' }, { at: on('crew', 9.1), cue: 'eye' },
  { at: on('wormhole', 0), cue: 'rush' }, { at: on('wormhole', 4.4), cue: 'enter' }, { at: on('arrival', 0), cue: 'drums' }, { at: on('arrival', 4.6), cue: 'burn' },
  { at: on('white', 0), cue: 'silence' }, { at: on('attack', 0), cue: 'drop' }, { at: on('attack', 0.6), cue: 'war' }, ...STRIKES.map(t => ({ at: on('attack', t), cue: 'strike' as Cue })),
  { at: on('hero', 0), cue: 'lone' }, { at: on('hero', 4.4), cue: 'pump' }, { at: on('hero', 5), cue: 'rise' }, { at: on('hero', 9.4), cue: 'hit' },
] as { at: number; cue: Cue }[]).sort((a, b) => a.at - b.at);
