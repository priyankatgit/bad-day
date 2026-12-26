export type Side = 'bridge' | 'north' | 'east' | 'west';
export interface WaveSpec { splitters: number; screamers: number; stalkers: number; interval: number; maxAlive: number; sides: Side[]; /** The giant comes. */ boss?: boolean }
export const WAVES: WaveSpec[] = [
  { splitters: 24, screamers: 0, stalkers: 0, interval: 0.7, maxAlive: 28, sides: ['bridge', 'north', 'north', 'east'] },
  { splitters: 46, screamers: 0, stalkers: 0, interval: 0.48, maxAlive: 32, sides: ['bridge', 'east', 'north'] },
  { splitters: 48, screamers: 6, stalkers: 0, interval: 0.5, maxAlive: 32, sides: ['bridge', 'west', 'north', 'west'] },
  { splitters: 44, screamers: 4, stalkers: 11, interval: 0.52, maxAlive: 32, sides: ['bridge', 'east', 'west'] },
  { splitters: 100, screamers: 8, stalkers: 18, interval: 0.33, maxAlive: 42, sides: ['bridge', 'north', 'east', 'west'] },
  { splitters: 0, screamers: 0, stalkers: 0, interval: 1, maxAlive: 25, sides: ['north'], boss: true },
];
export const BREAK_SECONDS = 4;
export const LONG_KILL = { distance: 50, cooldown: 8 };
/** Overtime: no last wave. Every one is bigger than the one before, until the roof is as full as a computer can draw. */
export const overtimeWave = (n: number): WaveSpec => ({
  splitters: Math.min(150, 30 + 11 * n), screamers: Math.min(20, Math.floor(n * 1.2)), stalkers: Math.min(60, Math.floor(Math.max(0, n - 1) * 3.2)),
  interval: Math.max(0.2, 0.55 * 0.94 ** n), maxAlive: Math.min(42, 26 + 2 * n), sides: n < 2 ? ['bridge', 'north', 'bridge', 'east'] : ['bridge', 'north', 'east', 'west'],
});
