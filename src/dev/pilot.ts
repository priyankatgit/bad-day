import { FOES, type Flight, type FlightInput } from '../sim/flight';
import { SPACE_FOES, type Space } from '../sim/space';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Flies like a decent person: turns at a human pace, aims with a little wobble, climbs over what is in the way. Development only. */
export function createPilot(clear: (o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }) => number, skill = 1) {
  let yaw = 0, pitch = 0, time = 0, target = 0, side = 1;
  return (f: Flight, dt: number): FlightInput => {
    time += dt; const h = f.heli, p = h.pos, far = (c: Flight['foes'][number]) => Math.hypot(c.pos.x - p.x, c.pos.y - p.y, c.pos.z - p.z);
    let c = f.foes.find(x => x.id === target); if (!c || Math.random() < dt * 0.35) { c = [...f.foes].sort((a, b) => score(a) - score(b))[0]; target = c?.id ?? 0; side = Math.random() < 0.5 ? 1 : -1; }
    function score(x: Flight['foes'][number]) { return far(x) + Math.abs(wrap(Math.atan2(-(x.pos.x - p.x), -(x.pos.z - p.z)) - yaw)) * 45 + (x.kind === 'carrier' ? -20 : 0); }
    let wantYaw = yaw, wantPitch = 0, d = 99; if (c) { d = far(c); const lead = 0.12, x = c.pos.x + c.vel.x * lead - p.x, y = c.pos.y + c.vel.y * lead - p.y, z = c.pos.z + c.vel.z * lead - p.z; wantYaw = Math.atan2(-x, -z); wantPitch = Math.atan2(y, Math.hypot(x, z)); } else if (Math.hypot(p.x, p.z) > 120) wantYaw = Math.atan2(p.x, p.z);
    const rate = 1 - Math.exp(-dt * 5.5 * skill), top = 3 * dt; yaw += Math.max(-top, Math.min(top, wrap(wantYaw - yaw) * rate)) + Math.sin(time * 3.1) * 0.002; pitch += Math.max(-top, Math.min(top, (wantPitch - pitch) * rate)) + Math.cos(time * 2.7) * 0.0016;
    const s = Math.hypot(h.vel.x, h.vel.z) || 1, block = clear(p, { x: h.vel.x / s, y: 0, z: h.vel.z / s }) < 26 + s, off = c ? Math.hypot(wrap(wantYaw - yaw) * Math.cos(pitch), wantPitch - pitch) : 9, size = c ? (FOES[c.kind].radius + 1) / d : 0;
    return { moveX: Math.sin(time * 0.9) > 0 ? side : -side * 0.5, moveZ: block ? -0.6 : d > 55 ? 1 : d < 30 ? -0.4 : 0.35, lift: block || p.y < 30 ? 1 : p.y > 95 ? -0.6 : c && c.pos.y > p.y + 14 ? 0.6 : 0, yaw, pitch, guns: off < size + 0.03, rockets: f.foes.length > 1 && off < 0.5 };
  };
}

/** The same person in the stolen ship. */
export function createSpacePilot(skill = 1) {
  let yaw = 0, pitch = 0, time = 0, target = 0, side = 1, away = 0;
  return (s: Space, dt: number): FlightInput => {
    time += dt; away = Math.max(0, away - dt); const p = s.craft.pos, far = (c: Space['foes'][number]) => Math.hypot(c.pos.x - p.x, c.pos.y - p.y, c.pos.z - p.z), angle = (c: Space['foes'][number]) => Math.abs(wrap(Math.atan2(-(c.pos.x - p.x), -(c.pos.z - p.z)) - yaw));
    const worth = (c: Space['foes'][number]) => far(c) * (c.kind === 'darter' ? 1 : 0.6) + angle(c) * 120; let c = s.foes.find(x => x.id === target); if (!c || Math.random() < dt * 0.25) { c = [...s.foes].sort((a, b) => worth(a) - worth(b))[0]; if (c && c.id !== target) side = Math.random() < 0.5 ? 1 : -1; target = c?.id ?? 0; }
    let wantYaw = yaw, wantPitch = 0, d = 999; if (c) { d = far(c); const t = 0.1, x = c.pos.x + c.vel.x * t - p.x, y = c.pos.y + c.vel.y * t - p.y, z = c.pos.z + c.vel.z * t - p.z; wantYaw = Math.atan2(-x, -z); wantPitch = Math.atan2(y, Math.hypot(x, z)); if (c.kind !== 'darter' && d < 95) away = 2.2; if (away > 0) { wantYaw += Math.PI * 0.8 * side; wantPitch = 0.3; } } else wantYaw = Math.atan2(p.x, p.z + 600);
    const rate = 1 - Math.exp(-dt * 5 * skill), top = 2.8 * dt; yaw += Math.max(-top, Math.min(top, wrap(wantYaw - yaw) * rate)) + Math.sin(time * 3.1) * 0.0018; pitch += Math.max(-top, Math.min(top, (wantPitch - pitch) * rate)) + Math.cos(time * 2.7) * 0.0015;
    const off = c ? Math.hypot(wrap(wantYaw - yaw) * Math.cos(pitch), wantPitch - pitch) : 9, size = c ? (SPACE_FOES[c.kind].radius + 1) / d : 0;
    return { moveX: Math.sin(time * 0.8) > 0 ? side : -side * 0.6, moveZ: away > 0 || d > 230 ? 1 : d > 120 ? 0.4 : -0.3, lift: Math.sin(time * 0.53) * 0.7, yaw, pitch, guns: !away && off < size + 0.04 && d < 640, rockets: s.foes.length > 0 && off < 0.5 };
  };
}
