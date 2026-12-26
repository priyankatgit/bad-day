import { GUNS, GUN_ORDER } from '../data/guns';
import { WAVES } from '../data/waves';
import type { Game, GameEvent } from '../sim/game';
import { AIR_WAVES, HELI, SALVO, type Flight, type FlightEvent } from '../sim/flight';
import { CRAFT, SEEKERS, type Space, type SpaceEvent } from '../sim/space';
import { ACTS, BOSS } from '../sim/boss';
import { escapeHtml, type Settings } from './settings';

const OVERTIME = ['Nobody asked if you had plans.', 'This could have been an email.', 'They moved the deadline. Again.', 'Quick question before you go.', 'The coffee machine is out of order.', 'Per my last bullet.', 'Somebody booked the roof until midnight.', 'Let us circle back to this.', 'Your weekend has been postponed.', 'Have you tried turning them off?'];
const WAVE_NAMES = ['MONDAY MORNING', 'INBOX: 46 UNREAD', 'THE LOUD MEETING', "DON'T LOOK AWAY", 'EVERYTHING. AT ONCE.'];
const WAVE_TIPS = ['Keys 1 to 8 change guns. Every one of them is yours.', 'Press 4. Send them all home at once.', 'Screamers make the rest faster. Snipe them on the bridge.', 'Stalkers only move when you are not looking.', 'Press 8. Let it all out.'];
/** The same tips for a player with thumbs. */
const WAVE_THUMBS: Record<number, string> = { 0: 'Tap a number below to take a gun. Every one of them is yours.', 1: 'Take number 4. Send them all home at once.', 4: 'Take number 8. Let it all out.' }, AIR_THUMBS: Record<number, string> = { 0: 'Red button: guns. Above it: six rockets that know the way.', 2: 'The arrows climb and dive. The streets are yours.' }, SPACE_THUMBS: Record<number, string> = { 0: 'Red button: lances. Above it: twelve seekers. Left thumb up is full thrust.' };
const thumbs = () => document.body.classList.contains('touch');
/** The giant's three pairs of eyes: what stands on the screen when each opens. */
const eyesLeft = (n: number) => `${n || 'No'} eye${n === 1 ? '' : 's'} left`;
const ACT_LINES: [(n: string) => string, string][] = [[n => n, 'It is looking at you. Shoot the eyes that are open.'], [n => `${n} IS NOT DONE`, 'Two more eyes. It is faster now.'], [() => 'THE LAST PAIR', 'End this day.']];
const SPACE_NAMES = ['THE COMMUTE', 'THE DOOR', 'THE EXIT INTERVIEW'], SPACE_TIPS = ['Left mouse: lances. Right mouse: twelve seekers. W is full thrust.', 'Anchors on its rim hold it open. Break them all.', 'Burning hearts along its hull. Fly close and put them out.'];
const AIR_NAMES = ['RUSH HOUR', 'MIDDLE MANAGEMENT', 'THE BOARD MEETING'], AIR_TIPS = ['Left mouse: guns. Right mouse: six rockets that know the way.', 'The big ones keep sending more. Break them first.', 'Space climbs, Shift dives. The streets are yours.'];
const PRAISE = ['', '', '', 'NICE', 'BRUTAL', 'BRUTAL', 'SAVAGE', 'SAVAGE', 'UNHINGED', 'UNHINGED', 'THERAPEUTIC'];

/** Splashes as they look on glass: ragged, thick at the rim, thin and see-through in the middle. */
function lensDrops(): HTMLCanvasElement[] {
  return Array.from({ length: 7 }, (_, n) => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); if (!x) return c; const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const lump = (px: number, py: number, r: number, rough: number) => { const f = [rnd(0, 7), rnd(0, 7), rnd(0, 7)]; x.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, k = r * (1 + rough * (Math.sin(t * 3 + f[0]) * 0.5 + Math.sin(t * 5 + f[1]) * 0.3 + Math.sin(t * 9 + f[2]) * 0.2)); x.lineTo(px + Math.cos(t) * k, py + Math.sin(t) * k * rnd(0.97, 1.03)); } x.closePath(); const g = x.createRadialGradient(px - r * 0.2, py - r * 0.2, 0, px, py, r * 1.15); g.addColorStop(0, 'rgba(120,6,12,.42)'); g.addColorStop(0.6, 'rgba(92,2,8,.6)'); g.addColorStop(0.9, 'rgba(48,0,4,.92)'); g.addColorStop(1, 'rgba(34,0,3,.8)'); x.fillStyle = g; x.fill(); };
    const way = rnd(0, 7), long = n > 3 ? rnd(0.7, 1) : 0.25; for (let i = 0; i < 9 + n * 2; i++) { const d = rnd(14, 66), t = way + rnd(-1, 1) * (1.4 - long); lump(80 + Math.cos(t) * d, 80 + Math.sin(t) * d, rnd(1, 6) * (1.2 - d / 90), 0.25); }
    if (long > 0.5) for (let i = 0; i < 4; i++) lump(80 + Math.cos(way) * i * 9, 80 + Math.sin(way) * i * 9, 17 - i * 3.4, 0.22); else lump(80, 80, rnd(17, 25), 0.24); return c;
  });
}

export function createHud(root: HTMLElement, lens: HTMLCanvasElement) {
  root.innerHTML = `<div class="scope" hidden><i></i><span></span></div><div class="cross"><i></i><i></i><i></i><i></i></div><div class="mark"></div><div class="from"></div>
    <div class="wave"></div><div class="boss" hidden><b></b><p><span><i></i></span><span><i></i></span><span><i></i></span></p></div><div class="combo"></div><div class="big"></div><div class="shotline"></div>
    <div class="health"><b></b><div class="bar"><i></i></div></div><div class="guns">${GUN_ORDER.map((g, i) => `<span>${i + 1}<em> ${GUNS[g].name}</em></span>`).join('')}</div>
    <div class="ammo"><b></b><span></span><p></p><small></small><div class="heat"><i></i></div></div>`;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const el = { scope: $('.scope'), range: $('.scope span'), cross: $('.cross'), mark: $('.mark'), from: $('.from'), wave: $('.wave'), combo: $('.combo'), big: $('.big'), line: $('.shotline'), health: $('.health'), hp: $('.health b'), bar: $('.bar i'), ammoBox: $('.ammo'), ammo: $('.ammo b'), mag: $('.ammo span'), gun: $('.ammo p'), kind: $('.ammo small'), heatBox: $('.heat'), heat: $('.heat i') };
  const guns = [...root.querySelectorAll('.guns span')];
  const text = new Map<HTMLElement, string>(), put = (e: HTMLElement, s: string) => { if (text.get(e) !== s) { text.set(e, s); e.innerHTML = s; } };
  const pen = lens.getContext('2d')!, drops = lensDrops(); let spots: { x: number; y: number; r: number; life: number; run: number; turn: number; kind: number }[] = [], drawn = false, boxes: { x: number; y: number; r: number; big: boolean; out: number }[] = [];
  let mark = 0, big = 0, line = 0, gap = 0, combo = 0, comboLeft = 0, pop = 0, arrows: { x: number; z: number; t: number; el: HTMLElement }[] = [];
  /** low: under the middle, where it does not cover a face. */
  const announce = (title: string, sub: string, secs = 2.8, low = false) => { put(el.big, `${title}<small>${sub}</small>`); el.big.classList.toggle('low', low); big = secs; };

  const hitFrom = (p: { x: number; z: number }, kind = '') => { const d = document.createElement('div'); d.className = kind; d.innerHTML = '<i></i>'; el.from.append(d); arrows.push({ x: p.x, z: p.z, t: 1, el: d }); };
  /** What the roof and the helicopter share: fading marks, praise, arrows toward whoever hit you, and the glass in front of the eye. */
  const fade = (dt: number, view: { yaw: number; cinema: boolean }, me: { x: number; z: number }) => {
    for (const name of ['cross', 'wave', 'health', 'ammoBox'] as const) el[name].style.visibility = view.cinema ? 'hidden' : '';
    mark = Math.max(0, mark - dt * 5); el.mark.style.opacity = view.cinema ? '0' : String(Math.min(1, mark * 1.6)); el.mark.style.transform = `scale(${1.35 - mark * 0.4})`;
    comboLeft -= dt; if (comboLeft <= 0) combo = 0; pop *= Math.exp(-dt * 11);
    put(el.combo, combo > 2 ? `${combo}×<small>${PRAISE[Math.min(10, combo)]}</small>` : ''); el.combo.style.transform = `scale(${1 + pop * 0.35}) rotate(${-pop * 4}deg)`; el.combo.style.opacity = view.cinema ? '0' : String(Math.min(1, comboLeft * 1.5));
    big = Math.max(0, big - dt); el.big.style.opacity = view.cinema ? '0' : String(Math.min(1, big * 2)); line = Math.max(0, line - dt); el.line.style.opacity = String(Math.min(1, line * 3));
    arrows = arrows.filter(a => { a.t -= dt * 0.9; if (a.t <= 0) { a.el.remove(); return false; } const ang = Math.atan2(-(a.x - me.x), -(a.z - me.z)); a.el.style.transform = `rotate(${view.yaw - ang}rad)`; a.el.style.opacity = view.cinema ? '0' : String(a.t); return true; });
    if (spots.length || boxes.length || drawn) {
      if (lens.width !== innerWidth || lens.height !== innerHeight) { lens.width = innerWidth; lens.height = innerHeight; }
      pen.clearRect(0, 0, lens.width, lens.height); drawn = spots.length + boxes.length > 0; if (spots.length > 90) spots.splice(0, spots.length - 90);
      for (const p of spots) { p.life -= dt * 0.7; p.y += p.run * dt; const a = Math.min(1, p.life) * 0.72; if (a <= 0) continue; const r = p.r * lens.height * 3.2; pen.globalAlpha = a; pen.setTransform(Math.cos(p.turn), Math.sin(p.turn), -Math.sin(p.turn), Math.cos(p.turn), p.x * lens.width, p.y * lens.height); pen.drawImage(drops[p.kind], -r, -r, r * 2, r * 2); }
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1;
      spots = spots.filter(p => p.life > 0);
      // Four small corners round every ship, so a dark hull is never lost against a dark city.
      if (!view.cinema) for (const b of boxes) { const x = b.x * lens.width, y = b.y * lens.height, r = b.r * lens.height, c = Math.min(10, r * 0.5); pen.strokeStyle = b.big ? '#ffb020' : '#ff3d6e'; pen.lineWidth = b.big ? 2.5 : 1.6; pen.globalAlpha = 0.25 + 0.6 * b.out; pen.beginPath(); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pen.moveTo(x + u * r, y + v * (r - c)); pen.lineTo(x + u * r, y + v * r); pen.lineTo(x + u * (r - c), y + v * r); } pen.stroke(); } pen.globalAlpha = 1;
    }
  };
  const boss = $('.boss'), bossName = $('.boss b'), eyes = [...boss.querySelectorAll<HTMLElement>('i')];
  return {
    announce, /** What ruined the player's day. */ name: 'MONDAY', get combo() { return combo; },
    wave(n: number, overtime = false) { if (overtime) announce(`OVERTIME ${n + 1}`, OVERTIME[n % OVERTIME.length], 3.4); else if (WAVES[n].boss) big = 0; else announce(WAVE_NAMES[n], (thumbs() && WAVE_THUMBS[n]) || WAVE_TIPS[n], 3.4); },
    longShot(distance: number) { put(el.line, `${Math.round(distance)} METRES<small>Straight to the point.</small>`); line = 1.5; },
    lensBlood(power: number, set: Settings) { if (set.blood !== 'full') return; for (let i = 0; i < 5 * power; i++) spots.push({ x: Math.random(), y: Math.random() * 0.85, r: (0.004 + Math.random() ** 3 * 0.034) * (0.7 + power * 0.3), life: 1 + Math.random() * 1.2, run: Math.random() * 0.05, turn: Math.random() * 7, kind: Math.floor(Math.random() * drops.length) }); },
    reset() { combo = comboLeft = big = line = 0; boss.hidden = true; spots = []; for (const a of arrows) a.el.remove(); arrows = []; },
    update(g: Game, events: GameEvent[], dt: number, view: { yaw: number; scope: number; range: number; cinema: boolean }) {
      for (const e of events) {
        if (e.type === 'fired') gap = e.gun === 'shotgun' ? 26 : e.gun === 'sniper' ? 30 : Math.min(17, gap + 3);
        else if (e.type === 'hit') { mark = Math.max(mark, 0.6); el.mark.style.color = e.weak ? '#ffcf4a' : '#fff'; }
        else if (e.type === 'killed') { mark = 1; el.mark.style.color = '#ff2e55'; combo++; comboLeft = 2.6; pop = 1; }
        else if (e.type === 'playerHit') hitFrom(e.from);
        else if (e.type === 'bossStep') { const off = Math.atan2(-(e.pos.x - g.player.pos.x), -(e.pos.z - g.player.pos.z)) - view.yaw; if (Math.cos(off) < 0.6) hitFrom(e.pos, 'look'); }
        else if (e.type === 'bossHit') { mark = Math.max(mark, e.eye < 0 ? 0.3 : 0.7); el.mark.style.color = e.eye < 0 ? '#8f8799' : '#ffcf4a'; }
        else if (e.type === 'bossEye') { mark = 1; el.mark.style.color = '#ff2e55'; }
        else if (e.type === 'bossAct') { const [title, sub] = ACT_LINES[e.act]; announce(escapeHtml(title(this.name)), sub, 3.6, true); }
        else if (e.type === 'bossDead') announce(`${escapeHtml(this.name)} IS OVER`, 'Listen. It is quiet.', 4.5);
        else if (e.type === 'waveCleared' && g.phase !== 'won') announce('BREATHE', 'Next wave in a moment', 2.6);
        else if (e.type === 'waveStart') this.wave(e.wave, g.overtime);
      }
      root.querySelector<HTMLElement>('.guns')!.style.visibility = view.cinema ? 'hidden' : '';
      const w = g.guns[g.current], s = GUNS[g.current];
      gap *= Math.exp(-dt * 9); el.cross.style.setProperty('--gap', `${(g.current === 'shotgun' ? 13 : 5) + gap}px`); el.cross.style.opacity = view.scope > 0.5 ? '0' : '0.9';
      el.scope.hidden = view.scope < 0.85 || view.cinema; put(el.range, view.range < 200 ? `${Math.round(view.range)} m` : '');
      put(el.wave, `${g.overtime ? `OVERTIME ${g.wave + 1}` : `WAVE ${g.wave + 1} / ${WAVES.length}`}<small>${!g.boss ? (g.queue.length + g.creatures.length ? `${g.queue.length + g.creatures.length} left` : '') : g.boss.phase === 'arrive' ? 'Something is coming' : eyesLeft(g.boss.eyes.filter(x => x > 0).length)}</small>`);
      const there = !!g.boss && g.boss.phase !== 'arrive' && g.boss.phase !== 'dying'; boss.hidden = !there; boss.style.visibility = view.cinema ? 'hidden' : ''; if (g.boss && there) { put(bossName, escapeHtml(this.name)); eyes.forEach((e, i) => { e.style.width = `${ACTS[i].reduce((sum, x) => sum + g.boss!.eyes[x], 0) / (ACTS[i].length * BOSS.eyeHp) * 100}%`; }); }
      put(el.hp, String(Math.ceil(g.player.hp))); el.bar.style.width = `${g.player.hp}%`; el.health.classList.toggle('hurt', g.player.hp < 35);
      const full = g.fullAmmo; put(el.ammo, full ? '∞' : w.reloadLeft > 0 ? '··' : String(w.ammo)); put(el.mag, full ? '' : `/ ${s.magazine}`); put(el.gun, s.name); put(el.kind, w.reloadLeft > 0 ? 'RELOADING' : w.overheated ? 'OVERHEATED' : s.ammoName);
      el.ammoBox.classList.toggle('full', full); el.ammoBox.classList.toggle('low', !full && (w.ammo <= s.magazine * 0.2 || w.overheated)); el.heatBox.style.visibility = s.heatPerShot && !full && !view.cinema ? 'visible' : 'hidden'; el.heat.style.width = `${w.heat * 100}%`;
      guns.forEach((n, i) => n.classList.toggle('on', GUN_ORDER[i] === g.current)); fade(dt, view, g.player.pos);
    },
    airWave(n: number) { announce(AIR_NAMES[n], (thumbs() && AIR_THUMBS[n]) || AIR_TIPS[n], 3.6); },
    spacePart(n: number) { announce(SPACE_NAMES[n], (thumbs() && SPACE_THUMBS[n]) || SPACE_TIPS[n], 4); },
    space(s: Space, events: SpaceEvent[], dt: number, view: { yaw: number; cinema: boolean }) {
      for (const e of events) {
        if (e.type === 'shot') { gap = Math.min(10, gap + 1.5); if (e.hit) { mark = Math.max(mark, 0.6); el.mark.style.color = '#fff'; } }
        else if (e.type === 'down') { mark = 1; el.mark.style.color = '#ff2e55'; if (s.phase === 'won') continue; combo++; comboLeft = 3.8; pop = 1; }
        else if (e.type === 'craftHit') hitFrom(e.from);
        else if (e.type === 'clear') announce(s.part ? 'THE DOOR IS LOOSE' : 'BREATHE', s.part ? 'Something very big did not like that.' : 'What holds that door open?', 3.6); else if (e.type === 'part') this.spacePart(e.part);
      }
      const h = s.craft, ready = 1 - h.salvoIn / SEEKERS.every, darters = s.foes.filter(c => c.kind === 'darter').length, big = s.foes.length - darters; root.querySelector<HTMLElement>('.guns')!.style.visibility = 'hidden'; el.scope.hidden = true; gap *= Math.exp(-dt * 9); el.cross.style.setProperty('--gap', `${7 + gap}px`); el.cross.style.opacity = '0.9';
      put(el.wave, `${SPACE_NAMES[s.part]}<small>${s.part === 0 ? `${s.queue + darters} left` : s.phase !== 'flying' ? '' : s.part === 1 ? `${big} ${big === 1 ? 'anchor' : 'anchors'} left` : `${big} ${big === 1 ? 'heart' : 'hearts'} left`}</small>`); put(el.hp, String(Math.ceil(h.hp))); el.bar.style.width = `${h.hp / CRAFT.hp * 100}%`; el.health.classList.toggle('hurt', h.hp < 35);
      put(el.ammo, '∞'); put(el.mag, ''); put(el.gun, ready >= 1 ? 'SEEKERS READY' : 'GROWING SEEKERS'); put(el.kind, 'PLASMA LANCES'); el.ammoBox.classList.add('full'); el.ammoBox.classList.remove('low'); el.heatBox.style.visibility = view.cinema ? 'hidden' : 'visible'; el.heat.style.width = `${ready * 100}%`; fade(dt, view, h.pos);
    },
    /** Where the enemy ships are on the screen, in parts of it. */
    marks(list: { x: number; y: number; r: number; big: boolean; out: number }[]) { boxes = list; },
    air(f: Flight, events: FlightEvent[], dt: number, view: { yaw: number; cinema: boolean }) {
      for (const e of events) {
        if (e.type === 'shot') { gap = Math.min(10, gap + 1.5); if (e.hit === 'foe') { mark = Math.max(mark, 0.6); el.mark.style.color = '#fff'; } }
        else if (e.type === 'down') { mark = 1; el.mark.style.color = '#ff2e55'; combo++; comboLeft = 3.4; pop = 1; }
        else if (e.type === 'heliHit') hitFrom(e.from);
        else if (e.type === 'airClear') announce('BREATHE', 'More on the way', 2.6); else if (e.type === 'airWave') this.airWave(e.wave); else if (e.type === 'won') announce('THE SKY IS OPEN', 'One of them is still up there.', 5);
      }
      root.querySelector<HTMLElement>('.guns')!.style.visibility = 'hidden'; el.scope.hidden = true; gap *= Math.exp(-dt * 9); el.cross.style.setProperty('--gap', `${7 + gap}px`); el.cross.style.opacity = '0.9'; const h = f.heli, ready = 1 - h.salvoIn / SALVO.every;
      put(el.wave, `SKY ${f.wave + 1} / ${AIR_WAVES.length}<small>${f.queue.length + f.foes.length} left</small>`); put(el.hp, String(Math.ceil(h.hp))); el.bar.style.width = `${h.hp / HELI.hp * 100}%`; el.health.classList.toggle('hurt', h.hp < 35);
      put(el.ammo, '∞'); put(el.mag, ''); put(el.gun, ready >= 1 ? 'ROCKETS READY' : 'LOADING ROCKETS'); put(el.kind, 'TWIN MINIGUNS'); el.ammoBox.classList.add('full'); el.ammoBox.classList.remove('low'); el.heatBox.style.visibility = view.cinema ? 'hidden' : 'visible'; el.heat.style.width = `${ready * 100}%`; fade(dt, view, h.pos);
    },
  };
}
