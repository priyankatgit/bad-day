export type CreatureKind = 'splitter' | 'splitterling' | 'screamer' | 'stalker';
export interface CreatureSpec {
  hp: number; speed: number; radius: number; height: number; weakRadius: number; weakHeight: number;
  damage: number; attackInterval: number; attackRange: number; splitsInto: number;
}
export const CREATURES: Record<CreatureKind, CreatureSpec> = {
  splitter: { hp: 48, speed: 4.6, radius: 0.6, height: 1.6, weakRadius: 0.25, weakHeight: 1.2, damage: 6, attackInterval: 1.1, attackRange: 1.6, splitsInto: 2 },
  splitterling: { hp: 12, speed: 5.6, radius: 0.3, height: 0.7, weakRadius: 0.12, weakHeight: 0.45, damage: 3, attackInterval: 1.1, attackRange: 1.2, splitsInto: 0 },
  screamer: { hp: 50, speed: 6, radius: 0.5, height: 2.4, weakRadius: 0.3, weakHeight: 1.95, damage: 0, attackInterval: 1, attackRange: 0, splitsInto: 0 },
  stalker: { hp: 110, speed: 14, radius: 0.5, height: 2.4, weakRadius: 0.24, weakHeight: 2, damage: 14, attackInterval: 1.4, attackRange: 1.8, splitsInto: 0 },
};
/** Health returned to the player for each kill: fighting back is how you survive. */
export const KILL_HEAL = 3;
/** Everything runs faster on the bridge, so far spawns arrive while the fight is still hot. */
export const BRIDGE_SPEED = 2.2;
export const SCREAM_SPEED = 1.4;
export const SCREAM_INTERVAL = 4;
/** Cosine of the half angle in which a stalker counts as seen. */
export const STALKER_VIEW = Math.cos(Math.PI / 4);
