export type Side = 'bridge' | 'north' | 'east' | 'west';
export interface WaveSpec { splitters: number; screamers: number; stalkers: number; interval: number; maxAlive: number; sides: Side[] }
export const WAVES: WaveSpec[] = [
  { splitters: 14, screamers: 0, stalkers: 0, interval: 1, maxAlive: 25, sides: ['bridge', 'bridge', 'north'] },
  { splitters: 24, screamers: 0, stalkers: 0, interval: 0.7, maxAlive: 25, sides: ['bridge', 'east'] },
  { splitters: 24, screamers: 3, stalkers: 0, interval: 0.7, maxAlive: 25, sides: ['bridge', 'west', 'north'] },
  { splitters: 22, screamers: 3, stalkers: 5, interval: 0.7, maxAlive: 25, sides: ['bridge', 'east', 'west'] },
  { splitters: 44, screamers: 5, stalkers: 8, interval: 0.4, maxAlive: 40, sides: ['bridge', 'bridge', 'north', 'east', 'west'] },
];
export const BREAK_SECONDS = 4;
export const LONG_KILL = { distance: 50, cooldown: 8 };
