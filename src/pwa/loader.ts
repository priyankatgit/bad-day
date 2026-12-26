const ROUNDS = 40, LINES: [number, string][] = [[0, 'Something is waking up'], [0.16, 'Loading unlimited ammo'], [0.36, 'Turning off the sun'], [0.56, 'Fuelling the helicopter'], [0.76, 'Teaching it your name'], [0.93, 'It can see you']];
export const lineAt = (p: number): string => (LINES.filter(([at]) => p >= at).at(-1) ?? LINES[0])[1];
/** The eyelids as one closed curve: shut at 0, wide open at 1. */
export const lids = (open: number): string => { const h = 3 + 100 * open; return `M8 110 Q200 ${(110 - h * 1.62).toFixed(1)} 392 110 Q200 ${(110 + h * 1.35).toFixed(1)} 8 110Z`; };
const ONCE = 'Only this once. After this it plays without internet.', mb = (n: number) => (n / 1e6).toFixed(1);

/** The first thing anybody sees: an eye that opens as the game arrives, over a magazine that fills. */
export function createLoader(root: HTMLElement) {
  const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!, mag = $<HTMLElement>('.mag'), number = $<HTMLElement>('.count'), line = $<HTMLElement>('.line'), size = $<HTMLElement>('.size'), help = $<HTMLElement>('.help'), curves = root.querySelectorAll('.lid'), slit = $<SVGEllipseElement>('.slit');
  mag.innerHTML = '<i></i>'.repeat(ROUNDS); const rounds = [...mag.children]; let want = 0, shown = 0, all = 0, open = 0, frame = 0, last = 0, arrived: (() => void) | null = null;
  const eye = (o: number) => { open = o; const d = lids(o); for (const c of curves) c.setAttribute('d', d); slit.setAttribute('rx', String(34 - 23 * o)); };
  const draw = () => { const n = Math.floor(shown * 100); number.textContent = `${n}%`; mag.setAttribute('aria-valuenow', String(n)); line.textContent = lineAt(shown); size.textContent = all ? `${mb(shown * all)} of ${mb(all)} MB` : ''; rounds.forEach((r, i) => r.classList.toggle('on', (i + 1) / ROUNDS <= shown + 1e-6)); eye(0.06 + 0.94 * shown ** 1.3); };
  // The number runs after the real one, so a fast line still shows it opening and a slow one never jumps.
  // The first picture can carry a time from just before the download began, so time never runs backwards here.
  const run = (now: number) => { const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; shown = Math.min(want, shown + dt * Math.min(0.8, 0.08 + (want - shown) * 5)); draw(); if (shown >= 1) { frame = 0; arrived?.(); return; } frame = shown < want ? requestAnimationFrame(run) : 0; };
  const chase = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(run); } };
  const calm = () => { root.classList.remove('stuck'); root.querySelector('nav')?.remove(); if (root.classList.contains('first')) { help.textContent = ONCE; draw(); } };
  eye(0.06);
  return {
    calm,
    first() { root.classList.add('first'); help.textContent = ONCE; draw(); },
    progress(got: number, total: number) { all = total; want = Math.max(want, got / total); chase(); },
    /** Waits until the player has seen it reach the end. */
    full: () => new Promise<void>(ok => { if (shown >= 1 || document.hidden) ok(); else { arrived = ok; chase(); } }),
    building(first: boolean) { root.classList.add('busy'); line.textContent = 'Building the city'; size.textContent = ''; help.textContent = first ? 'It is all on your device now.' : ''; if (!first) eye(0.55); },
    trouble(text: string, why: string, buttons: [string, () => void][]) {
      calm(); root.classList.add('stuck'); line.textContent = text; help.textContent = why; const nav = document.createElement('nav'); for (const [t, f] of buttons) { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', () => { calm(); f(); }); nav.append(b); } root.querySelector('.box')!.append(nav); nav.querySelector('button')?.focus();
    },
    /** It blinks, and you are there. */
    done() { const from = open, t0 = performance.now(), shut = (now: number) => { const k = Math.min(1, (now - t0) / 150); eye(from * (1 - k)); if (k < 1) requestAnimationFrame(shut); }; requestAnimationFrame(shut); root.classList.add('gone'); setTimeout(() => root.remove(), 900); },
  };
}
