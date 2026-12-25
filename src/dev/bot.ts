import { GUNS, type GunId } from '../data/guns';
import { CREATURES } from '../data/creatures';
import type { Creature, Game } from '../sim/game';
import { EYE } from '../sim/player';
import type { Input } from '../sim/types';

/** Takes turns with the big guns, as someone with eight of them would. */
const TOYS: GunId[] = ['rocket', 'lightning', 'plasma', 'railgun', 'blackhole'];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Plays like a decent person: limited turning speed, shaky aim, picks a sensible gun. Development only. */
export function createBot(skill = 1, toys = true) {
  let yaw = 0, pitch = 0, time = 0, target = 0;
  return (g: Game, dt: number): Input & { scope: boolean } => {
    time += dt; const p = g.player.pos, far = (c: Creature) => Math.hypot(c.pos.x - p.x, c.pos.z - p.z), all = g.creatures.filter(c => !c.falling && c.pos.y > -1.5).sort((a, b) => far(a) - far(b));
    const near = all[0], close = near ? far(near) : 99, scr = all.find(c => c.kind === 'screamer' && far(c) > 50), stalk = all.find(c => c.kind === 'stalker' && far(c) < 25);
    let t: Creature | undefined = close < 9 ? near : stalk ?? (scr && close > 16 ? scr : near); const kept = all.find(c => c.id === target); if (kept && t && Math.abs(far(kept) - far(t)) < 2.5) t = kept; target = t?.id ?? 0;
    const d = t ? far(t) : 99, toy = TOYS[Math.floor(time / 5) % TOYS.length], play = toys && t && d < 45 && d > (toy === 'rocket' || toy === 'blackhole' ? 6 : 2) && d < GUNS[toy].range * 0.9 && g.guns[toy].ammo > 0 && g.guns[toy].reloadLeft === 0, gun = !t ? g.current : play ? toy : d > 45 ? 'sniper' : (d < 9 || t.kind === 'stalker') && g.guns.shotgun.ammo > 0 ? 'shotgun' : g.guns.minigun.overheated ? 'shotgun' : 'minigun';
    let fire = false;
    if (t) {
      const h = CREATURES[t.kind].height * 0.55, wy = Math.atan2(-(t.pos.x - p.x), -(t.pos.z - p.z)) + Math.sin(time * 2.3) * 0.012 / skill, wp = Math.atan2(t.pos.y + h - p.y - EYE, d), max = 5.5 * skill * dt, ey = wrap(wy - yaw), ep = wp - pitch;
      yaw += Math.max(-max, Math.min(max, ey * Math.min(1, dt * 14))); pitch += Math.max(-max, Math.min(max, ep * Math.min(1, dt * 14)));
      fire = Math.abs(ey) < Math.max(0.006, 0.5 / d) && Math.abs(ep) < 0.12 && (g.current !== 'railgun' || d < 60) && d < GUNS[g.current].range && gun === g.current;
    }
    // Backs away from the crowd while circling the roof, as people do.
    const edge = Math.hypot(p.x, p.z) / 15; let mx = -p.x * edge ** 3 * 0.06 - p.z * 0.02, mz = -p.z * edge ** 3 * 0.06 + p.x * 0.02;
    for (const c of all) { const r = far(c); if (r > 9) break; const k = 1.6 / Math.max(0.5, r - 0.8); mx += (p.x - c.pos.x) / r * k; mz += (p.z - c.pos.z) / r * k; }
    const len = Math.hypot(mx, mz), go = len > 0.12 ? 1 / len : 0, s = Math.sin(yaw), k = Math.cos(yaw);
    return { moveX: (mx * k - mz * s) * go, moveZ: (-mx * s - mz * k) * go, yaw, pitch, fire, reload: !t, jump: false, sprint: close < 6, gun: gun === g.current ? null : gun, scope: g.current === 'sniper' && d > 45 };
  };
}
