import type { GunId } from '../data/guns';
export interface Vec3 { x: number; y: number; z: number }
/** moveZ 1 is forward. Yaw 0 looks toward -Z, positive pitch looks up. */
export interface Input {
  moveX: number; moveZ: number; yaw: number; pitch: number;
  fire: boolean; reload: boolean; jump: boolean; sprint: boolean; gun: GunId | null;
}
export interface Player { pos: Vec3; velY: number; hp: number; sinceHit: number }
