import type { Hearing, Sounds } from '../audio/ear';
import type { Start, Told, Word } from './film.worker';
import './premiere.css';

/** The film over the page while the rocket is being fuelled. It is painted by a thread of its own; here are only its canvas, the line that shows how full the tanks are, and two buttons. */
const KEY = 'universe-film', read = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } }, write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* It is shown whole again next time. */ } }, known = () => read() === '1', know = () => write('1'); let slept = -Infinity; document.addEventListener('visibilitychange', () => { slept = performance.now(); });
let root: HTMLElement | null = null, worker: Worker | null = null, state: 'off' | 'waiting' | 'on' | 'leaving' = 'off', clock: { t: number; at: number } | null = null, fuelled = false, level = 0, ear: Sounds | null = null, /** How it was when the finger came down. */ pressed: Hearing | null = null, over: () => void = () => {}, still = 0, made: () => void = () => {}, halt: () => void = () => {};
const post = (m: Word) => worker?.postMessage(m), $ = <T extends HTMLElement>(s: string) => root!.querySelector<T>(s)!, thumb = () => matchMedia('(pointer: coarse)').matches;
/** As fine as the screen, up to a sensible number of points. */
/** The whole screen. The film's own thread knows the graphics chip, and takes fewer points where all of them would be too many. */
const size = () => { const d = Math.min(devicePixelRatio || 1, 3); return { w: innerWidth * d, h: innerHeight * d, dots: d }; };
const show = () => { if (!root) return; root.classList.toggle('ready', fuelled); root.classList.toggle('empty', level < 0.01); $('.fuel i').style.transform = `scaleX(${level.toFixed(3)})`; $('p').textContent = `Fuelling ${Math.round(level * 100)}%`; if (ear) { const h = ear.state(), b = $('.ear'); b.hidden = false; b.dataset.now = h; b.setAttribute('aria-label', h === 'on' ? 'Turn the sound off' : h === 'off' ? 'Turn the sound on' : $('.ear span').textContent!); } };
/** Where sound has to wait for a touch, any touch will do. After that only the button turns it off and on. */
const listen = (was: Hearing | undefined, button: boolean) => { if (!ear || !(was === 'waiting' || button)) return; if (was === 'waiting') ear.open(); else ear.turn(); show(); }, skip = () => { if (fuelled && state === 'on') post('skip'); };
const wake = () => { if (!root) return; root.classList.remove('still'); clearTimeout(still); still = window.setTimeout(() => root?.classList.add('still'), 2600); };
const keys = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key) || state === 'off') return; e.stopImmediatePropagation(); if (e.key !== 'Tab') e.preventDefault(); if (e.repeat) return; const at = !!document.activeElement?.closest('#premiere .ear') && /^(Enter| )$/.test(e.key); listen(ear?.state(), at || e.code === 'KeyM'); if (!at && /^(Escape|Enter| )$/.test(e.key)) skip(); }, resized = () => post(size());
function close(): void { state = 'off'; clock = null; worker?.terminate(); worker = null; root?.remove(); root = null; clearTimeout(still); removeEventListener('keydown', keys, true); removeEventListener('resize', resized); }

export const premiere = {
  /** It has its canvas, or there is no film. A browser gives a canvas to another thread only while this one is free, so whoever builds something long waits for this first. */ made: Promise.resolve() as Promise<void>,
  /** Can this device show it? Whoever asked for calm pictures is left in peace. */
  able: (): boolean => typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype && !matchMedia('(prefers-reduced-motion: reduce)').matches && read() !== 'no',
  /** Not on this device, from now on. */ never() { write('no'); }, /** Milliseconds since the page was hidden, or shown again. */ get away() { return document.hidden ? 0 : performance.now() - slept; }, /** Away with it, at once. */ stop() { if (state !== 'off') halt(); },
  /** Begins after so many seconds. True once it covers the page, false when there will be no film. again: somebody asked for it. */
  begin(wait: number, again = false): Promise<boolean> {
    if (state !== 'off' || !premiere.able()) return Promise.resolve(false);
    return new Promise<boolean>(ok => {
      state = 'waiting'; fuelled = again; root = document.createElement('div'); root.id = 'premiere'; root.innerHTML = `<canvas aria-label="A short film: from the Earth past the Moon and Saturn, out of our galaxy, to a black hole"></canvas><button class="ear" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6L13 19V5L7.6 9.5zM16.5 9a4.2 4.2 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="no" d="M4 3.5l16.5 17"/></svg><span>${thumb() ? 'Tap for sound' : 'Click for sound'}</span></button><p></p><button class="skip">Skip</button><div class="fuel"><i></i></div>`;
      premiere.made = new Promise<void>(q => { made = q; }); const end = () => { const was = over; over = () => {}; close(); made(); ok(false); was(); }; halt = end;
      try { worker = new Worker(new URL('./film.worker.ts', import.meta.url), { type: 'module' }); const canvas = $<HTMLElement>('canvas') as unknown as HTMLCanvasElement, off = canvas.transferControlToOffscreen(); worker.postMessage({ canvas: off, ...size(), small: thumb(), wait, seen: !again && known() } satisfies Start, [off]); if (again) post('ready'); } catch (e) { console.warn(e); end(); return; }
      worker.onerror = e => { console.warn('No film here.', e.message); end(); };
      worker.onmessage = (e: MessageEvent<Told>) => { const m = e.data; if (m.say === 'no' || m.say === 'gone') { if (m.say === 'no' && state === 'on' && premiere.away > 5000) premiere.never(); end(); return; } if (m.say === 'made') { made(); return; } clock = { t: m.t, at: m.at }; if (!m.say) return; if (m.say === 'rolling') { state = 'on'; root?.classList.add('seen'); show(); wake(); ok(true); } else if (m.say === 'leaving') { state = 'leaving'; know(); root?.classList.add('out'); } };
      root.addEventListener('pointerdown', e => { e.stopPropagation(); pressed = ear?.state() ?? null; wake(); }); root.addEventListener('pointermove', wake); root.addEventListener('click', e => { e.stopPropagation(); /* The same touch may already have begun it. */ const was = pressed ?? ear?.state(); pressed = null; listen(was, !!(e.target as Element).closest('.ear')); if ((e.target as Element).closest('.skip')) skip(); }); addEventListener('keydown', keys, true); addEventListener('resize', resized); document.body.append(root); show();
    });
  },
  /** The page under it need not be painted. */ get covers() { return state === 'waiting' || state === 'on'; }, /** Any part of it is still there. */ get on() { return state !== 'off'; },
  /** The film's time now, or null while nothing of it is heard. */ time: (): number | null => (clock && state !== 'off' && state !== 'leaving' ? clock.t + Math.min(20, (performance.timeOrigin + performance.now() - clock.at) / 1000) : null),
  /** How full the tanks are, 0 to 1. */ fuel(k: number) { level = Math.max(level, k); show(); }, ready() { if (fuelled) return; fuelled = true; level = 1; show(); post('ready'); },
  /** What its sound does, and what turns it off and on. */ sound(s: Sounds) { ear = s; show(); }, /** It has just begun, or stopped. */ hear() { show(); }, /** When all of it is over. At once if there is none. */ after(f: () => void) { if (state === 'off') f(); else over = f; },
};
