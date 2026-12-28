import type { createInput } from '../input';

export type Kit = 'off' | 'film' | 'roof' | 'sky' | 'space';
const REACH = 46, DEAD = 0.14;
/** How far a thumb pushes: a direction, a strength from 0 to 1, and whether it is pushed all the way. */
export function stickOf(dx: number, dy: number, reach = REACH): { x: number; z: number; full: boolean } {
  const l = Math.hypot(dx, dy), p = Math.min(1, l / reach); if (p < DEAD) return { x: 0, z: 0, full: false };
  const s = (p - DEAD) / (1 - DEAD) / l; return { x: dx * s, z: -dy * s || 0, full: l > reach * 0.98 };
}
/** A quick swipe turns further than a slow one: a flick looks behind you, a slow thumb still aims exactly. */
export const flick = (points: number, ms: number): number => 1 + Math.max(0, Math.min(1.6, (points / Math.max(4, ms) - 0.6) * 0.5));
const ICON: Record<string, string> = {
  fire: '<circle cx="12" cy="12" r="6.5"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>', jump: '<path d="M4 14l8-8 8 8M12 6v15"/>', scope: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>', reload: '<path d="M20 12a8 8 0 1 1-2.6-5.9M18 2v5h-5"/>',
  rockets: '<path d="M5 19l3-1 11-11V4h-3L5 15zM9 8L5 9l-2 4M16 15l-1 4-4 2"/>', up: '<path d="M4 15l8-8 8 8"/>', down: '<path d="M4 9l8 8 8-8"/>', pause: '<path d="M8 5v14M16 5v14"/>', about: '<path d="M6 20V10a6 6 0 0 1 12 0v9M13 14.5l5 5 5-5"/>',
};
const icon = (n: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`, button = (cls: string, name: string, key: string, art: string) => `<button class="${cls}" aria-label="${name}"${key ? ` data-key="${key}"` : ''}>${icon(art)}</button>`;

/** Two thumbs instead of a mouse and a keyboard. Left side walks, right side looks, buttons do the rest. */
export function createTouch(root: HTMLElement, input: ReturnType<typeof createInput>, on: { look(dx: number, dy: number, ms: number): void; pause(): void; skip(): void; /** Turn right round. */ about(): void }) {
  root.id ||= 'touch'; root.hidden = true;
  root.innerHTML = `<div class="nub"><i></i></div>${button('fire', 'Fire', 'Mouse0', 'fire')}${button('jump', 'Jump', 'Space', 'jump')}${button('about', 'Turn around', '', 'about')}${button('scoped', 'Scope', '', 'scope')}${button('reload', 'Reload', 'KeyR', 'reload')}${button('rockets', 'Rockets', 'Mouse2', 'rockets')}${button('up', 'Up', 'Space', 'up')}${button('down', 'Down', 'ShiftLeft', 'down')}${button('pause', 'Pause', '', 'pause')}<button class="skip">Skip</button><p class="turn">Better sideways: turn your phone</p>`;
  const nub = root.querySelector<HTMLElement>('.nub')!, knob = nub.querySelector<HTMLElement>('i')!, scope = root.querySelector<HTMLElement>('.scoped')!;
  let kit: Kit = 'off', sniper = false, zoomed = false, reload = true; const fingers = new Map<number, { does: 'walk' | 'look' | 'key'; x: number; y: number; at: number; key?: string; el?: HTMLElement }>();
  const zoom = (v: boolean) => { if (zoomed !== v) { zoomed = v; input.hold('Mouse2', v); scope.classList.toggle('on', v); } };
  const walk = (dx: number, dy: number) => { const s = stickOf(dx, dy), l = Math.max(1, Math.hypot(dx, dy) / REACH); input.stick(s.x, s.z); if (kit === 'roof') input.hold('ShiftLeft', s.full); knob.style.transform = `translate(${dx / l}px, ${dy / l}px)`; nub.classList.toggle('full', s.full && kit === 'roof'); };
  const base = (x: number, y: number) => { nub.style.left = `${x}px`; nub.style.top = `${y}px`; };
  const lift = (id: number) => {
    const f = fingers.get(id); if (!f) return; fingers.delete(id); f.el?.classList.remove('on');
    if (f.does === 'walk') { walk(0, 0); nub.classList.remove('on'); } else if (f.key && ![...fingers.values()].some(o => o.key === f.key)) input.hold(f.key, false);
  };
  root.addEventListener('pointerdown', e => {
    e.preventDefault(); const el = (e.target as Element).closest<HTMLElement>('button'); if (el?.classList.contains('pause')) { on.pause(); return; } if (el?.classList.contains('skip')) { on.skip(); return; } if (kit === 'off' || kit === 'film') return;
    if (el?.classList.contains('about')) { on.about(); return; } if (el === scope && el) { zoom(!zoomed); return; } try { root.setPointerCapture(e.pointerId); } catch { /* The finger is already gone, or cannot be followed off the glass. The press still counts. */ }
    if (el) { const key = el.dataset.key!; el.classList.add('on'); fingers.set(e.pointerId, { does: 'key', key, el, x: e.clientX, y: e.clientY, at: e.timeStamp }); input.hold(key, true); return; }
    if (e.clientX < window.innerWidth * 0.42 && ![...fingers.values()].some(f => f.does === 'walk')) { fingers.set(e.pointerId, { does: 'walk', x: e.clientX, y: e.clientY, at: e.timeStamp }); base(e.clientX, e.clientY); nub.classList.add('on'); walk(0, 0); }
    else fingers.set(e.pointerId, { does: 'look', x: e.clientX, y: e.clientY, at: e.timeStamp });
  });
  root.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; if (f.does === 'walk') {
      // The stick comes along behind the thumb, so turning back is always one short move, however far the thumb has slid.
      const far = Math.hypot(dx, dy); if (far > REACH) { const k = 1 - REACH / far; f.x += dx * k; f.y += dy * k; base(f.x, f.y); } walk(e.clientX - f.x, e.clientY - f.y); return;
    }
    const ms = e.timeStamp - f.at; f.x = e.clientX; f.y = e.clientY; f.at = e.timeStamp; if (f.does === 'look' || f.key === 'Mouse0') on.look(dx, dy, ms);
  });
  for (const t of ['pointerup', 'pointercancel']) root.addEventListener(t, e => lift((e as PointerEvent).pointerId)); root.addEventListener('contextmenu', e => e.preventDefault());

  return {
    get firing() { return [...fingers.values()].some(f => f.key === 'Mouse0'); },
    /** Which buttons are on the glass. Changing the set lets go of everything. */
    show(next: Kit, has: { sniper: boolean; reload: boolean }) {
      if (next !== kit) { for (const id of [...fingers.keys()]) lift(id); zoom(false); input.clear(); kit = next; root.hidden = kit === 'off'; root.dataset.kit = kit; }
      if (has.sniper !== sniper) { sniper = has.sniper; root.classList.toggle('sniper', sniper); if (!sniper) zoom(false); } if (has.reload !== reload) { reload = has.reload; root.classList.toggle('loads', reload); }
    },
  };
}
