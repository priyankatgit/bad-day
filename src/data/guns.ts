export type GunId = 'shotgun' | 'minigun' | 'sniper' | 'rocket' | 'lightning' | 'plasma' | 'railgun' | 'blackhole';
export interface GunSpec {
  name: string; ammoName: string; magazine: number; pellets: number; damage: number; spreadDeg: number;
  fireInterval: number; reloadTime: number; range: number; knockback: number;
  /** How many creatures one pellet can pass through, counting the last. */
  pierce: number;
  spinUp: number; heatPerShot: number; coolPerSecond: number;
  /** bullet arrives at once, shell flies there, arc jumps from body to body. */
  kind: 'bullet' | 'shell' | 'arc';
  /** Extra thickness of the shot, in metres. */
  girth: number;
  /** Goes through cover. */
  through: boolean;
  /** The spin-up is a charge, used up by each shot. */
  charge: boolean;
}
const plain = { spinUp: 0, heatPerShot: 0, coolPerSecond: 1, kind: 'bullet', girth: 0, through: false, charge: false, spreadDeg: 0, pellets: 1, pierce: 1 } as const;
export const GUNS: Record<GunId, GunSpec> = {
  shotgun: { ...plain, name: 'THE REPLY ALL', ammoName: 'BUCKSHOT', magazine: 6, pellets: 9, damage: 12, spreadDeg: 6.5, fireInterval: 0.7, reloadTime: 1.6, range: 40, knockback: 14, pierce: 2 },
  minigun: { ...plain, name: 'ANGER MANAGEMENT', ammoName: 'TRACER BELT', magazine: 200, damage: 16, spreadDeg: 1.1, fireInterval: 0.05, reloadTime: 2.4, range: 48, knockback: 1.6, spinUp: 0.45, heatPerShot: 0.0065, coolPerSecond: 0.4 },
  sniper: { ...plain, name: 'FINAL NOTICE', ammoName: 'ARMOUR-PIERCING', magazine: 5, damage: 150, fireInterval: 1.1, reloadTime: 2, range: 250, knockback: 16, pierce: 5 },
  rocket: { ...plain, name: "YOU'RE FIRED", ammoName: 'ROCKETS', magazine: 4, damage: 170, fireInterval: 0.75, reloadTime: 2.2, range: 150, knockback: 14, kind: 'shell' },
  lightning: { ...plain, name: 'CHAIN EMAIL', ammoName: 'LIVE CURRENT', magazine: 90, damage: 26, fireInterval: 0.1, reloadTime: 1.8, range: 28, knockback: 1, kind: 'arc' },
  plasma: { ...plain, name: 'BURNOUT', ammoName: 'PLASMA', magazine: 40, damage: 34, fireInterval: 0.15, reloadTime: 1.8, range: 80, knockback: 5, kind: 'shell', girth: 0.12 },
  railgun: { ...plain, name: 'FAST TRACK', ammoName: 'HYPERSPEED SLUG', magazine: 5, damage: 420, fireInterval: 0.85, reloadTime: 2, range: 250, knockback: 20, pierce: 99, spinUp: 0.6, girth: 0.35, through: true, charge: true },
  blackhole: { ...plain, name: 'TEAM BUILDING', ammoName: 'SINGULARITY', magazine: 2, damage: 150, fireInterval: 2.4, reloadTime: 3, range: 40, knockback: 13, kind: 'shell', girth: 1.1 },
};
export const GUN_ORDER: GunId[] = ['shotgun', 'minigun', 'sniper', 'rocket', 'lightning', 'plasma', 'railgun', 'blackhole'];
export const SWITCH_TIME = 0.25;

export interface ShellSpec { speed: number; seconds: number; /** Reach of the blast, in metres. */ blast: number; burn: number }
export const SHELLS: Partial<Record<GunId, ShellSpec>> = {
  rocket: { speed: 46, seconds: 3, blast: 5.5, burn: 0 }, plasma: { speed: 42, seconds: 1.9, blast: 1.8, burn: 3 }, blackhole: { speed: 19, seconds: 1.5, blast: 7.5, burn: 0 },
};
export const HOLE = { seconds: 3.4, reach: 13, core: 1.1, crush: 900, /** What it tears out of something too big to swallow, per second. */ tear: 110, height: 2.2, /** Never opens closer to the player than this. */ clear: 6.5 };
export const ARC = { cone: Math.cos(13 * Math.PI / 180), jump: 7, jumps: 6, fade: 0.8 };
export const BURN_DAMAGE = 14;
