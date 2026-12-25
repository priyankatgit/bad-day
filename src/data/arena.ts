export const ROOF = 20;
export const BRIDGE = { halfWidth: 3.8, end: -150 };
export interface Cover { x: number; z: number; r: number; h: number }
/** Round obstacles, so creatures slide around them without pathfinding. */
export const COVER: Cover[] = [
  { x: -9, z: -7, r: 1.7, h: 3.2 },
  { x: 9, z: -6, r: 1.2, h: 1.2 },
  { x: -8, z: 9, r: 1.2, h: 1.2 },
  { x: 10, z: 9, r: 1.8, h: 3.4 },
];
