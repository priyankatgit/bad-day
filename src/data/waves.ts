export type Side = 'bridge' | 'north' | 'east' | 'west';
export interface WaveSpec { splitters: number; screamers: number; stalkers: number; interval: number; maxAlive: number; sides: Side[] }
export const WAVES: WaveSpec[] = [
  { splitters: 16, screamers: 0, stalkers: 0, interval: 0.9, maxAlive: 25, sides: ['bridge', 'north', 'north', 'east'] },
  { splitters: 28, screamers: 0, stalkers: 0, interval: 0.7, maxAlive: 25, sides: ['bridge', 'east', 'north'] },
  { splitters: 30, screamers: 4, stalkers: 0, interval: 0.75, maxAlive: 25, sides: ['bridge', 'west', 'north', 'west'] },
  { splitters: 28, screamers: 3, stalkers: 7, interval: 0.8, maxAlive: 25, sides: ['bridge', 'east', 'west'] },
  { splitters: 60, screamers: 6, stalkers: 12, interval: 0.5, maxAlive: 40, sides: ['bridge', 'north', 'east', 'west'] },
];
export const BREAK_SECONDS = 4;
export const LONG_KILL = { distance: 50, cooldown: 8 };
