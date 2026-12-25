export type Side = 'bridge' | 'north' | 'east' | 'west';
export interface WaveSpec { splitters: number; screamers: number; stalkers: number; interval: number; maxAlive: number; sides: Side[] }
export const WAVES: WaveSpec[] = [
  { splitters: 24, screamers: 0, stalkers: 0, interval: 0.7, maxAlive: 28, sides: ['bridge', 'north', 'north', 'east'] },
  { splitters: 46, screamers: 0, stalkers: 0, interval: 0.48, maxAlive: 32, sides: ['bridge', 'east', 'north'] },
  { splitters: 48, screamers: 6, stalkers: 0, interval: 0.5, maxAlive: 32, sides: ['bridge', 'west', 'north', 'west'] },
  { splitters: 44, screamers: 4, stalkers: 11, interval: 0.52, maxAlive: 32, sides: ['bridge', 'east', 'west'] },
  { splitters: 100, screamers: 8, stalkers: 18, interval: 0.33, maxAlive: 42, sides: ['bridge', 'north', 'east', 'west'] },
];
export const BREAK_SECONDS = 4;
export const LONG_KILL = { distance: 50, cooldown: 8 };
