export type GunId = 'shotgun' | 'minigun' | 'sniper';
export interface GunSpec {
  name: string; ammoName: string; magazine: number; pellets: number; damage: number; spreadDeg: number;
  fireInterval: number; reloadTime: number; range: number; knockback: number;
  /** How many creatures one pellet can pass through, counting the last. */
  pierce: number;
  spinUp: number; heatPerShot: number; coolPerSecond: number;
}
const plain = { spinUp: 0, heatPerShot: 0, coolPerSecond: 1 };
export const GUNS: Record<GunId, GunSpec> = {
  shotgun: { ...plain, name: 'THE REPLY ALL', ammoName: 'BUCKSHOT', magazine: 6, pellets: 9, damage: 12, spreadDeg: 6.5, fireInterval: 0.7, reloadTime: 1.6, range: 40, knockback: 14, pierce: 2 },
  minigun: { name: 'ANGER MANAGEMENT', ammoName: 'TRACER BELT', magazine: 200, pellets: 1, damage: 16, spreadDeg: 1.1, fireInterval: 0.05, reloadTime: 2.4, range: 48, knockback: 1.6, pierce: 1, spinUp: 0.45, heatPerShot: 0.0065, coolPerSecond: 0.4 },
  sniper: { ...plain, name: 'FINAL NOTICE', ammoName: 'ARMOUR-PIERCING', magazine: 5, pellets: 1, damage: 150, spreadDeg: 0, fireInterval: 1.1, reloadTime: 2, range: 250, knockback: 16, pierce: 5 },
};
export const GUN_ORDER: GunId[] = ['shotgun', 'minigun', 'sniper'];
export const SWITCH_TIME = 0.25;
