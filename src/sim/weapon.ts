import type { GunSpec } from '../data/guns';
import type { Vec3 } from './types';

/** reloadLeft 0 means not reloading. Spin and heat run 0 to 1. */
export interface Weapon { ammo: number; cooldown: number; reloadLeft: number; spin: number; heat: number; overheated: boolean }
export type WeaponEvent = 'fired' | 'reloadStart' | 'reloadEnd' | 'overheated';

export const createWeapon = (spec: GunSpec): Weapon => ({ ammo: spec.magazine, cooldown: 0, reloadLeft: 0, spin: 0, heat: 0, overheated: false });

/** With `endless` the gun never runs dry, reloads or jams from heat. It only waits for its own pump, bolt or spin. */
export function stepWeapon(w: Weapon, spec: GunSpec, fire: boolean, reload: boolean, dt: number, endless = false): WeaponEvent[] {
  const events: WeaponEvent[] = [];
  if (endless) { w.ammo = spec.magazine; w.reloadLeft = 0; w.overheated = false; reload = false; }
  if (w.cooldown > 0) w.cooldown -= dt;
  if (w.reloadLeft > 0) {
    w.reloadLeft = Math.max(0, w.reloadLeft - dt);
    if (w.reloadLeft < 1e-9) { w.reloadLeft = 0; w.ammo = spec.magazine; events.push('reloadEnd'); }
  } else if (w.ammo === 0 || (reload && w.ammo < spec.magazine)) {
    w.reloadLeft = spec.reloadTime; events.push('reloadStart');
  }
  const trigger = fire && w.reloadLeft === 0 && !w.overheated;
  if (spec.spinUp > 0) w.spin = Math.max(0, Math.min(1, w.spin + (trigger ? dt / spec.spinUp : -dt / 0.8)));
  const ready = spec.spinUp === 0 || w.spin >= 1;
  if (trigger && ready && w.ammo > 0 && w.cooldown <= 1e-9) {
    if (!endless) w.ammo--;
    if (spec.charge) w.spin = 0;
    w.cooldown += spec.fireInterval; events.push('fired');
    w.heat += spec.heatPerShot;
    if (w.heat >= 1) { w.heat = 1; if (!endless) { w.overheated = true; events.push('overheated'); } }
  } else if (!trigger || !ready) {
    w.cooldown = Math.max(0, w.cooldown);
    w.heat = Math.max(0, w.heat - spec.coolPerSecond * dt);
    if (w.heat < 0.25) w.overheated = false;
  }
  return events;
}

export function pelletDirections(aim: Vec3, spec: GunSpec, rng: () => number): Vec3[] {
  const flat = Math.hypot(aim.x, aim.z);
  const right = flat > 1e-6 ? { x: -aim.z / flat, y: 0, z: aim.x / flat } : { x: 1, y: 0, z: 0 };
  const up = { x: right.y * aim.z - right.z * aim.y, y: right.z * aim.x - right.x * aim.z, z: right.x * aim.y - right.y * aim.x };
  return Array.from({ length: spec.pellets }, () => {
    const angle = Math.sqrt(rng()) * spec.spreadDeg * Math.PI / 180, turn = rng() * Math.PI * 2;
    const a = Math.sin(angle) * Math.cos(turn), b = Math.sin(angle) * Math.sin(turn), c = Math.cos(angle);
    return { x: aim.x * c + right.x * a + up.x * b, y: aim.y * c + right.y * a + up.y * b, z: aim.z * c + right.z * a + up.z * b };
  });
}
