import type { Game } from '../sim/game';
import { cleanName, escapeHtml, type Settings } from './settings';

import { phone } from '../pwa/phone';
import type { Flight } from '../sim/flight';
import type { Space } from '../sim/space';

export type Screen = 'start' | 'paused' | 'dead' | 'won';
export type Chapter = 'roof' | 'giant' | 'sky' | 'space' | 'overtime';
const CHAPTERS: [Chapter, string][] = [['roof', 'The roof'], ['giant', 'The giant'], ['sky', 'The helicopter'], ['space', 'The stolen ship'], ['overtime', 'Overtime: it never ends']];
const FLYING = [['Mouse', 'Look and steer'], ['Left mouse', 'Guns'], ['Right mouse', 'Six rockets'], ['W A S D', 'Fly'], ['Space / Shift', 'Climb / dive'], ['Esc', 'Pause']];
const PILOTING = [['Mouse', 'Look and steer'], ['Left mouse', 'Plasma lances'], ['Right mouse', 'Twelve seekers'], ['W / S', 'Full thrust / brake'], ['A D, Space / Shift', 'Slide, up / down'], ['Esc', 'Pause']];
const THUMBS = { roof: [['Left thumb', 'Move. Push it further to run'], ['Right thumb', 'Look'], ['Red button', 'Shoot, and look while you do'], ['Bent arrow', 'Turn right round'], ['Tap a gun', 'Take it']], air: [['Left thumb', 'Fly'], ['Right thumb', 'Look and steer'], ['Red button', 'Guns'], ['Arrows', 'Up / down']] };
const CONTROLS = [['Mouse', 'Aim and shoot'], ['Right mouse', 'Scope (sniper)'], ['W A S D', 'Move'], ['Shift / Space', 'Sprint / jump'], ['1 to 8 or wheel', 'Change gun'], ['R', 'Reload'], ['Esc', 'Pause']];

export function createMenu(root: HTMLElement, settings: Settings, on: { play(): void; chapter?(c: Chapter): void; retry(): void; change(s: Settings): void; /** Played with thumbs instead of a mouse. */ touch?(): boolean }) {
  const name = '<label class="name">What ruined your day?<input type="text" name="name" maxlength="18" autocomplete="off" spellcheck="false"></label>', options = `<fieldset>${name}
    <label>Volume<input type="range" name="volume" min="0" max="1" step="0.05"></label><label>Music<input type="range" name="music" min="0" max="1" step="0.05"></label>
    <label>${on.touch?.() ? 'Look speed' : 'Mouse speed'}<input type="range" name="sensitivity" min="0.2" max="3" step="0.05"></label>
    <label>Blood<select name="blood"><option value="full">Full</option><option value="reduced">Reduced</option><option value="off">Off (sparks)</option></select></label>
    <label>God mode (never die)<input type="checkbox" name="god"></label><label>Full ammo mode<input type="checkbox" name="fullAmmo"></label><label>Screen shake<input type="checkbox" name="shake"></label><label>Bright flashes<input type="checkbox" name="flashes"></label></fieldset>`;
  const list = (rows: string[][], cls = '') => `<dl class="${cls}">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  const stats = (g: Game) => list([['Things destroyed', String(g.stats.kills)], ['Thrown off the roof', String(g.stats.thrown)], ['Shots fired', String(g.stats.shots)], ['Damage dealt', Math.round(g.stats.damage).toLocaleString('en')], ['Longest kill', `${Math.round(g.stats.longest)} m`]], 'stats');
  const airStats = (f: Flight | Space, where = 'Time in the air') => list([['Ships brought down', String(f.stats.downed)], [where, `${Math.floor(f.stats.time / 60)}:${String(Math.floor(f.stats.time % 60)).padStart(2, '0')}`]], 'stats');
  const chapters = `<nav><span>Or go straight to</span>${CHAPTERS.map(([c, name]) => `<button class="chapter" data-chapter="${c}">${name}</button>`).join('')}</nav>`;
  // The space tour starts the page again under its own address, so it has the whole memory of a phone to itself.
  const tour = '<button class="tour" data-tour>The whole universe<small>Launch, land on every world, and walk</small></button>';
  const bind = () => root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]').forEach(i => {
    if (i.name === 'name') { i.value = settings.name; i.addEventListener('input', () => { settings.name = cleanName(i.value); on.change(settings); }); i.addEventListener('change', () => { i.value = settings.name; }); return; }
    const k = i.name as keyof Settings, box = i instanceof HTMLInputElement && i.type === 'checkbox';
    if (box) (i as HTMLInputElement).checked = settings[k] as boolean; else i.value = String(settings[k]);
    i.addEventListener('input', () => { Object.assign(settings, { [k]: box ? (i as HTMLInputElement).checked : i.type === 'range' ? Number(i.value) : i.value }); on.change(settings); });
  });
  /** The version, and how to keep the game on this device. */
  const about = () => { const s = phone.state, how = s.update ? 'A new version is ready.' : s.offline ? 'It plays without internet.' : '', keep = !s.update && s.apple && !s.installed ? ' To keep it: Share, then Add to Home Screen.' : ''; return `${s.version ? `<span>Version ${escapeHtml(s.version)}. ${how}${keep}</span>` : ''}${s.update ? '<button data-do="restart">Restart with it</button>' : s.canInstall ? '<button data-do="install">Install the game</button>' : ''}`; };
  const foot = () => { const f = root.querySelector('footer'); if (!f) return; f.innerHTML = about(); f.querySelector<HTMLElement>('button')?.addEventListener('click', e => ((e.currentTarget as HTMLElement).dataset.do === 'restart' ? phone.restart() : phone.install())); }; phone.on(foot);
  return {
    show(screen: Screen, g: Game, note = '', air: Flight | null = null, space: Space | null = null, best = 0) {
      const body: Record<Screen, string> = {
        start: `<h1>BAD<br>DAY</h1><p>Something ugly is coming over the bridge. Take it out on them.</p>${name}<button>Play</button>${tour}${chapters}${on.touch?.() ? list(THUMBS.roof) : list(CONTROLS.filter(([k]) => k !== 'R' || !settings.fullAmmo))}<footer></footer>`,
        paused: `<h1>PAUSED</h1><p>${note || 'They will wait. Probably.'}</p><button>Resume</button>${on.touch?.() ? (space || air ? list(THUMBS.air) : '') : space ? list(PILOTING) : air ? list(FLYING) : ''}${options}${chapters}${tour}<footer></footer>`,
        dead: g.overtime ? `<h1>OVERTIME<br>DENIED</h1><p>You made it to wave ${g.wave + 1}.${best > g.wave + 1 ? ` Your best is ${best}.` : ' Nobody here has gone further.'} You start again from this wave.</p><button>Try again</button>${chapters}${stats(g)}` : `<h1>ROUGH<br>DAY</h1><p>Wave ${g.wave + 1} got you. You start again from this wave.</p><button>Try again</button>${stats(g)}`,
        won: `<h1>FEEL<br>BETTER?</h1><p>The roof is yours. Listen to the rain for a second.</p><button>Play again</button>${stats(g)}`,
      };
      if (air) { body.dead = `<h1>MAYDAY<br>MONDAY</h1><p>The sky got you. You take off again from this wave.</p><button>Fly again</button>${airStats(air)}`; body.won = `<h1>THE SKY<br>IS YOURS</h1><p>One ship is left, and it is very big.</p><button>Fly again</button>${chapters}${airStats(air)}`; }
      if (space) { body.dead = `<h1>LOST<br>IN SPACE</h1><p>${['The swarm got you.', 'The door is still open.', 'It has one good shot left. So do you.'][space.part]} What you broke stays broken.</p><button>Try again</button>${airStats(space, 'Time in space')}`; body.won = `<h1>IT IS<br>TUESDAY</h1><p>The door is shut. The coffee is cold. Nobody will ever believe you.</p><button>Play it all again</button>${chapters}${airStats(space, 'Time in space')}`; }
      root.innerHTML = `<section${screen === 'paused' ? ' class="small"' : ''}>${body[screen]}</section>`; root.hidden = false; bind(); foot();
      root.querySelectorAll<HTMLElement>('[data-chapter]').forEach(n => n.addEventListener('click', () => on.chapter?.(n.dataset.chapter as Chapter))); root.querySelector('[data-tour]')?.addEventListener('click', () => { history.replaceState(null, '', location.pathname + location.search); location.reload(); }); const b = root.querySelector('button')!; b.addEventListener('click', () => (screen === 'dead' || screen === 'won' ? on.retry() : on.play())); b.focus({ preventScroll: true });
    },
    hide() { root.hidden = true; root.innerHTML = ''; },
  };
}
