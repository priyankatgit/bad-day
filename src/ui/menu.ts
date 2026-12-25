import type { Game } from '../sim/game';
import type { Settings } from './settings';

export type Screen = 'start' | 'paused' | 'dead' | 'won';
const CONTROLS = [['Mouse', 'Aim and shoot'], ['Right mouse', 'Scope (sniper)'], ['W A S D', 'Move'], ['Shift / Space', 'Sprint / jump'], ['1 to 8 or wheel', 'Change gun'], ['R', 'Reload'], ['Esc', 'Pause']];

export function createMenu(root: HTMLElement, settings: Settings, on: { play(): void; retry(): void; change(s: Settings): void }) {
  const options = `<fieldset>
    <label>Volume<input type="range" name="volume" min="0" max="1" step="0.05"></label><label>Music<input type="range" name="music" min="0" max="1" step="0.05"></label>
    <label>Mouse speed<input type="range" name="sensitivity" min="0.2" max="3" step="0.05"></label>
    <label>Blood<select name="blood"><option value="full">Full</option><option value="reduced">Reduced</option><option value="off">Off (sparks)</option></select></label>
    <label>Full ammo mode<input type="checkbox" name="fullAmmo"></label><label>Screen shake<input type="checkbox" name="shake"></label><label>Bright flashes<input type="checkbox" name="flashes"></label></fieldset>`;
  const list = (rows: string[][], cls = '') => `<dl class="${cls}">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  const stats = (g: Game) => list([['Things destroyed', String(g.stats.kills)], ['Thrown off the roof', String(g.stats.thrown)], ['Shots fired', String(g.stats.shots)], ['Damage dealt', Math.round(g.stats.damage).toLocaleString('en')], ['Longest kill', `${Math.round(g.stats.longest)} m`]], 'stats');
  const bind = () => root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]').forEach(i => {
    const k = i.name as keyof Settings, box = i instanceof HTMLInputElement && i.type === 'checkbox';
    if (box) (i as HTMLInputElement).checked = settings[k] as boolean; else i.value = String(settings[k]);
    i.addEventListener('input', () => { Object.assign(settings, { [k]: box ? (i as HTMLInputElement).checked : i.type === 'range' ? Number(i.value) : i.value }); on.change(settings); });
  });
  return {
    show(screen: Screen, g: Game, note = '') {
      const body: Record<Screen, string> = {
        start: `<h1>BAD<br>DAY</h1><p>Something ugly is coming over the bridge. Take it out on them.</p><button>Play</button>${list(CONTROLS.filter(([k]) => k !== 'R' || !settings.fullAmmo))}`,
        paused: `<h1>PAUSED</h1><p>${note || 'They will wait. Probably.'}</p><button>Resume</button>${options}`,
        dead: `<h1>ROUGH<br>DAY</h1><p>Wave ${g.wave + 1} got you. You start again from this wave.</p><button>Try again</button>${stats(g)}`,
        won: `<h1>FEEL<br>BETTER?</h1><p>The roof is yours. Listen to the rain for a second.</p><button>Play again</button>${stats(g)}`,
      };
      root.innerHTML = `<section${screen === 'paused' ? ' class="small"' : ''}>${body[screen]}</section>`; root.hidden = false; bind();
      const b = root.querySelector('button')!; b.addEventListener('click', () => (screen === 'dead' || screen === 'won' ? on.retry() : on.play())); b.focus({ preventScroll: true });
    },
    hide() { root.hidden = true; root.innerHTML = ''; },
  };
}
