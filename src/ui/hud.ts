import { GUNS, GUN_ORDER } from '../data/guns';
import { WAVES } from '../data/waves';
import type { Game, GameEvent } from '../sim/game';
import type { Settings } from './settings';

const WAVE_NAMES = ['MONDAY MORNING', 'INBOX: 24 UNREAD', 'THE LOUD MEETING', "DON'T LOOK AWAY", 'EVERYTHING. AT ONCE.'];
const WAVE_TIPS = ['Shotgun up close. Shove them off the roof.', 'Hold down the minigun.', 'Screamers make the rest faster. Snipe them on the bridge.', 'Stalkers only move when you are not looking.', 'Let it all out.'];
const PRAISE = ['', '', '', 'NICE', 'BRUTAL', 'BRUTAL', 'SAVAGE', 'SAVAGE', 'UNHINGED', 'UNHINGED', 'THERAPEUTIC'];

export function createHud(root: HTMLElement, lens: HTMLCanvasElement) {
  root.innerHTML = `<div class="scope" hidden><i></i><span></span></div><div class="cross"><i></i><i></i><i></i><i></i></div><div class="mark"></div><div class="from"></div>
    <div class="wave"></div><div class="combo"></div><div class="big"></div><div class="shotline"></div>
    <div class="health"><b></b><div class="bar"><i></i></div></div><div class="guns">${GUN_ORDER.map((g, i) => `<span>${i + 1}<em> ${GUNS[g].name}</em></span>`).join('')}</div>
    <div class="ammo"><b></b><span></span><p></p><small></small><div class="heat"><i></i></div></div>`;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const el = { scope: $('.scope'), range: $('.scope span'), cross: $('.cross'), mark: $('.mark'), from: $('.from'), wave: $('.wave'), combo: $('.combo'), big: $('.big'), line: $('.shotline'), health: $('.health'), hp: $('.health b'), bar: $('.bar i'), ammoBox: $('.ammo'), ammo: $('.ammo b'), mag: $('.ammo span'), gun: $('.ammo p'), kind: $('.ammo small'), heatBox: $('.heat'), heat: $('.heat i') };
  const guns = [...root.querySelectorAll('.guns span')];
  const text = new Map<HTMLElement, string>(), put = (e: HTMLElement, s: string) => { if (text.get(e) !== s) { text.set(e, s); e.innerHTML = s; } };
  const pen = lens.getContext('2d')!; let spots: { x: number; y: number; r: number; life: number; run: number }[] = [], drawn = false;
  let mark = 0, big = 0, line = 0, gap = 0, combo = 0, comboLeft = 0, pop = 0, arrows: { x: number; z: number; t: number; el: HTMLElement }[] = [];
  const announce = (title: string, sub: string, secs = 2.8) => { put(el.big, `${title}<small>${sub}</small>`); big = secs; };

  return {
    announce, get combo() { return combo; },
    wave(n: number) { announce(WAVE_NAMES[n], WAVE_TIPS[n], 3.4); },
    longShot(distance: number) { put(el.line, `${Math.round(distance)} METRES<small>Straight to the point.</small>`); line = 1.5; },
    lensBlood(power: number, set: Settings) { if (set.blood !== 'full') return; for (let i = 0; i < 5 * power; i++) spots.push({ x: Math.random(), y: Math.random() * 0.85, r: (0.004 + Math.random() ** 3 * 0.034) * (0.7 + power * 0.3), life: 1 + Math.random() * 1.2, run: Math.random() * 0.05 }); },
    reset() { combo = comboLeft = big = line = 0; spots = []; for (const a of arrows) a.el.remove(); arrows = []; },
    update(g: Game, events: GameEvent[], dt: number, view: { yaw: number; scope: number; range: number; cinema: boolean }) {
      for (const e of events) {
        if (e.type === 'fired') gap = e.gun === 'shotgun' ? 26 : e.gun === 'sniper' ? 30 : Math.min(17, gap + 3);
        else if (e.type === 'hit') { mark = Math.max(mark, 0.6); el.mark.style.color = e.weak ? '#ffcf4a' : '#fff'; }
        else if (e.type === 'killed') { mark = 1; el.mark.style.color = '#ff2e55'; combo++; comboLeft = 2.6; pop = 1; }
        else if (e.type === 'playerHit') { const d = document.createElement('div'); d.innerHTML = '<i></i>'; el.from.append(d); arrows.push({ x: e.from.x, z: e.from.z, t: 1, el: d }); }
        else if (e.type === 'waveCleared' && g.phase !== 'won') announce('BREATHE', 'Next wave in a moment', 2.6);
        else if (e.type === 'waveStart') this.wave(e.wave);
      }
      for (const name of ['cross', 'wave', 'health', 'ammoBox'] as const) el[name].style.visibility = view.cinema ? 'hidden' : '';
      root.querySelector<HTMLElement>('.guns')!.style.visibility = view.cinema ? 'hidden' : '';
      const w = g.guns[g.current], s = GUNS[g.current];
      gap *= Math.exp(-dt * 9); el.cross.style.setProperty('--gap', `${(g.current === 'shotgun' ? 13 : 5) + gap}px`); el.cross.style.opacity = view.scope > 0.5 ? '0' : '0.9';
      mark = Math.max(0, mark - dt * 5); el.mark.style.opacity = view.cinema ? '0' : String(Math.min(1, mark * 1.6)); el.mark.style.transform = `scale(${1.35 - mark * 0.4})`;
      el.scope.hidden = view.scope < 0.85 || view.cinema; put(el.range, view.range < 200 ? `${Math.round(view.range)} m` : '');
      put(el.wave, `WAVE ${g.wave + 1} / ${WAVES.length}<small>${g.queue.length + g.creatures.length} left</small>`);
      put(el.hp, String(Math.ceil(g.player.hp))); el.bar.style.width = `${g.player.hp}%`; el.health.classList.toggle('hurt', g.player.hp < 35);
      const full = g.fullAmmo; put(el.ammo, full ? '∞' : w.reloadLeft > 0 ? '··' : String(w.ammo)); put(el.mag, full ? '' : `/ ${s.magazine}`); put(el.gun, s.name); put(el.kind, w.reloadLeft > 0 ? 'RELOADING' : w.overheated ? 'OVERHEATED' : s.ammoName);
      el.ammoBox.classList.toggle('full', full); el.ammoBox.classList.toggle('low', !full && (w.ammo <= s.magazine * 0.2 || w.overheated)); el.heatBox.style.visibility = s.heatPerShot && !full && !view.cinema ? 'visible' : 'hidden'; el.heat.style.width = `${w.heat * 100}%`;
      guns.forEach((n, i) => n.classList.toggle('on', GUN_ORDER[i] === g.current));
      comboLeft -= dt; if (comboLeft <= 0) combo = 0; pop *= Math.exp(-dt * 11);
      put(el.combo, combo > 2 ? `${combo}×<small>${PRAISE[Math.min(10, combo)]}</small>` : ''); el.combo.style.transform = `scale(${1 + pop * 0.35}) rotate(${-pop * 4}deg)`; el.combo.style.opacity = view.cinema ? '0' : String(Math.min(1, comboLeft * 1.5));
      big = Math.max(0, big - dt); el.big.style.opacity = view.cinema ? '0' : String(Math.min(1, big * 2)); line = Math.max(0, line - dt); el.line.style.opacity = String(Math.min(1, line * 3));
      arrows = arrows.filter(a => { a.t -= dt * 0.9; if (a.t <= 0) { a.el.remove(); return false; } const ang = Math.atan2(-(a.x - g.player.pos.x), -(a.z - g.player.pos.z)); a.el.style.transform = `rotate(${view.yaw - ang}rad)`; a.el.style.opacity = view.cinema ? '0' : String(a.t); return true; });
      if (spots.length || drawn) {
        if (lens.width !== innerWidth || lens.height !== innerHeight) { lens.width = innerWidth; lens.height = innerHeight; }
        pen.clearRect(0, 0, lens.width, lens.height); drawn = spots.length > 0; if (spots.length > 90) spots.splice(0, spots.length - 90);
        for (const p of spots) { p.life -= dt * 0.7; p.y += p.run * dt; const a = Math.min(1, p.life) * 0.72; if (a <= 0) continue; const x = p.x * lens.width, y = p.y * lens.height, r = p.r * lens.height; const gr = pen.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r); gr.addColorStop(0, `rgba(190,22,34,${a * 0.75})`); gr.addColorStop(0.75, `rgba(96,2,8,${a})`); gr.addColorStop(1, `rgba(60,0,4,0)`); pen.fillStyle = gr; pen.beginPath(); pen.ellipse(x, y, r, r * (1.05 + p.run * 5), 0, 0, 7); pen.fill(); }
        spots = spots.filter(p => p.life > 0);
      }
    },
  };
}
