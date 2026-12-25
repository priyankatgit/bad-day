import type { Input } from '../src/sim/types';
export const idle: Input = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0, fire: false, reload: false, jump: false, sprint: false, gun: null };
export const seeded = (seed = 1) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
