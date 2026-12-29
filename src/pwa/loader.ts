const ROUNDS = 40, LINES: [number, string][] = [[0, 'Something is waking up'], [0.16, 'Loading unlimited ammo'], [0.36, 'Turning off the sun'], [0.56, 'Fuelling the helicopter'], [0.76, 'Teaching it your name'], [0.93, 'It can see you']];
/** On the way to the space tour. */
const SPACE: [number, string][] = [[0, 'Lighting the stars'], [0.2, 'Setting the planets on their way'], [0.42, 'Folding your spacesuit'], [0.62, 'Filling the tanks'], [0.84, 'Opening the hatch']];
export const lineAt = (p: number, tour = false): string => { const all = tour ? SPACE : LINES; return (all.filter(([at]) => p >= at).at(-1) ?? all[0])[1]; };
/** Small round dots as one path, the same ones every time. crowd: how many share one town. */
export const dots = (seed: number, n: number, w: number, h: number, crowd = 0): string => { let a = seed * 7919 + 17, out = ''; const next = () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; let x = 0, y = 0, wide = 0; const near = () => (next() + next() + next() - 1.5) * wide, keep = (v: number, most: number) => Math.round(Math.min(most, Math.max(0, v))); for (let i = 0; i < n; i++) { if (!crowd || i % crowd === 0) { x = next() * w; y = next() ** (crowd ? 1.6 : 1) * h; wide = crowd ? 20 + next() ** 3 * 150 : 0; } out += `M${keep(x + near(), w)} ${keep(y + near() * 0.3, h)}h.1`; } return out; };
/** The eyelids as one closed curve: shut at 0, wide open at 1. */
export const lids = (open: number): string => { const h = 3 + 100 * open; return `M8 110 Q200 ${(110 - h * 1.62).toFixed(1)} 392 110 Q200 ${(110 + h * 1.35).toFixed(1)} 8 110Z`; };
const ONCE = 'Only this once. After this it plays without internet.', AGAIN = 'Only what has changed. Then it starts again by itself.', mb = (n: number) => (n / 1e6).toFixed(1);

/** The first thing anybody sees: an eye that opens as the game arrives, over a magazine that fills. On the way to the space tour it is the Sun, coming up behind the Earth. */
export function createLoader(root: HTMLElement, tour = false) {
  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!, mag = $<HTMLElement>('.mag'), number = $<HTMLElement>('.count'), line = $<HTMLElement>('.line'), size = $<HTMLElement>('.size'), help = $<HTMLElement>('.help'), curves = root.querySelectorAll('.lid'), slit = $<SVGEllipseElement>('.slit');
  mag.innerHTML = '<i></i>'.repeat(ROUNDS); const rounds = [...mag.children]; let want = 0, shown = 0, all = 0, open = 0, frame = 0, last = 0, arrived: (() => void) | null = null, /** The Sun stays up. */ up = false, note = ONCE;
  const eye = (o: number) => { open = o; const d = lids(o); for (const c of curves) c.setAttribute('d', d); slit.setAttribute('rx', String(34 - 23 * o)); };
  const draw = () => { const n = Math.floor(shown * 100); number.textContent = `${n}%`; mag.setAttribute('aria-valuenow', String(n)); line.textContent = up ? 'Getting the new version' : lineAt(shown, tour); if (!up) dawn(shown); size.textContent = all ? `${mb(shown * all)} of ${mb(all)} MB` : ''; rounds.forEach((r, i) => r.classList.toggle('on', (i + 1) / ROUNDS <= shown + 1e-6)); eye(0.06 + 0.94 * shown ** 1.3); };
  // The number runs after the real one, so a fast line still shows it opening and a slow one never jumps.
  // The first picture can carry a time from just before the download began, so time never runs backwards here.
  const run = (now: number) => { const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; shown = Math.min(want, shown + dt * Math.min(0.8, 0.08 + (want - shown) * 5)); draw(); if (shown >= 1) { frame = 0; arrived?.(); return; } frame = shown < want ? requestAnimationFrame(run) : 0; };
  const chase = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); } };
  const calm = () => { root.classList.remove('stuck'); root.querySelector('nav')?.remove(); if (root.classList.contains('first')) { help.textContent = note; draw(); } };
  eye(0.06); /** How far the Sun is up, 0 to 1. The page itself moves it, also while the game is being built. */ const dawn = (k: number) => { if (tour) root.style.setProperty('--k', k.toFixed(3).replace(/\.?0+$/, '')); };
  if (tour) { const put = (c: string, layers: [string, number, string, number][]) => { const s = root.querySelector(c); if (s) s.innerHTML = layers.map(([d, wide, color, see]) => `<path d="${d}" stroke="${color}" stroke-width="${wide}" opacity="${see}"/>`).join(''); }; put('.stars', [[dots(1, 260, 1600, 900), 1.1, '#cfdcff', 0.5], [dots(2, 90, 1600, 900), 1.8, '#fff', 0.75], [dots(5, 16, 1600, 900), 2.8, '#ffe9cf', 0.95]]); put('.towns', [[dots(7, 1100, 1600, 300, 22), 1.2, '#ffa94e', 0.55], [dots(7, 330, 1600, 300, 6), 1.5, '#ffc27a', 0.4], [dots(9, 60, 1600, 300), 1.8, '#ffcf8a', 0.6]]); }
  return {
    calm,
    first() { root.classList.add('first'); help.textContent = ONCE; draw(); },
    /** Something newer is being fetched, over a Sun that is already up. */
    renew() { up = true; note = AGAIN; want = shown = 0; root.classList.remove('busy'); root.classList.add('first'); help.textContent = note; draw(); },
    progress(got: number, total: number) { all = total; want = Math.max(want, got / total); chase(); },
    /** Waits until the player has seen it reach the end. */
    full: () => new Promise<void>(ok => { if (shown >= 1 || document.hidden) ok(); else { arrived = ok; chase(); } }),
    building(first: boolean) { up = false; if (!first) root.classList.remove('first'); root.classList.add('busy'); line.textContent = tour ? 'Getting the rocket ready' : 'Building the city'; dawn(1); size.textContent = ''; help.textContent = first ? 'It is all on your device now.' : ''; if (!first) eye(0.55); },
    trouble(text: string, why: string, buttons: [string, () => void][]) {
      calm(); root.classList.add('stuck'); line.textContent = text; help.textContent = why; const nav = document.createElement('nav'); for (const [t, f] of buttons) { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', () => { calm(); f(); }); nav.append(b); } root.querySelector('.box')!.append(nav); nav.querySelector('button')?.focus();
    },
    /** It blinks, and you are there. In space there is nobody to blink. */
    done() { if (tour) { root.classList.add('gone'); setTimeout(() => root.remove(), 1500); return; } const from = open, t0 = performance.now(), shut = (now: number) => { const k = Math.min(1, (now - t0) / 150); eye(from * (1 - k)); if (k < 1) requestAnimationFrame(shut); }; requestAnimationFrame(shut); root.classList.add('gone'); setTimeout(() => root.remove(), 900); },
  };
}
