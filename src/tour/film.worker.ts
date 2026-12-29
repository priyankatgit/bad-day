import { chipOf, createSharp, filmSize } from '../render/sharp';
import { projector, type Say } from './film';
import { createReel } from './reel';

/** The film's own thread. The page may stand still for many seconds while it builds the rocket; the film goes on. */
export interface Start { canvas: OffscreenCanvas; w: number; h: number; /** How many of its points make one of the page. */ dots: number; small: boolean; /** Seconds until it may begin, and whether it was seen whole before. */ wait: number; seen: boolean }
export type Word = { w: number; h: number; dots: number } | 'ready' | 'skip';
export type Told = { /** 'made': it has its canvas and its shaders are on the way. */ say?: Say | 'made' | 'no'; t: number; /** When this was so, in milliseconds since 1970. */ at: number };
const tell = (say: Told['say'], t: number) => self.postMessage({ say, t, at: performance.timeOrigin + performance.now() } satisfies Told), next = (f: (now: number) => void) => { if (typeof requestAnimationFrame === 'function') requestAnimationFrame(f); else setTimeout(() => f(performance.now()), 16); };

function open(s: Start): void {
  let reel: ReturnType<typeof createReel> = null; const words: Word[] = []; self.onmessage = (e: MessageEvent<Word>) => { words.push(e.data); };
  try { reel = createReel(s.canvas, { small: s.small, weak: false }); } catch (e) { console.warn(e); } if (!reel) { tell('no', 0); self.close(); return; } tell('made', 0); const r = reel, gl = r.gl;
  let last = performance.now(), told = 0, awful = 0, warm = 0; const run = projector({ wait: s.wait, seen: s.seen }), chip = gl.getExtension('WEBGL_debug_renderer_info'), kind = chipOf(String(gl.getParameter(chip ? chip.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), s.small), cut = (s: { w: number; h: number; dots: number }) => filmSize(s.w, s.h, s.dots, kind); let { w, h, dots } = cut(s); const /* A small picture is drawn whole. */ fair = () => Math.min(1, Math.max({ phone: 0.66, weak: 0.66, strong: 0.8, card: 1 }[kind], Math.sqrt(6e5 / (w * h)))); /* While the rocket is built, what makes it slow is not the film. */ let sharp = createSharp(fair(), fair() * 0.8); const fit = () => r.resize(w, h, sharp.scale, dots); fit();
  const end = () => { gl.getExtension('WEBGL_lose_context')?.loseContext(); self.close(); };
  const loop = (now: number) => {
    const ms = now - last; last = now; for (const x of words.splice(0)) { if (x === 'ready') { run.ready(); sharp = createSharp(fair(), fair() * 0.6); fit(); } else if (x === 'skip') run.skip(); else { ({ w, h, dots } = cut(x)); sharp = createSharp(fair(), fair() * 0.6); fit(); } }
    if (gl.isContextLost()) { tell('no', 0); self.close(); return; }
    try {
      const can = r.ready(), p = run.step(ms / 1000, can && warm > 3); if (p.say) tell(p.say, p.t); if (p.say === 'gone') { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); setTimeout(end, 60); return; }
      // The first pictures are painted unseen: that is when the graphics chip learns how.
      if (p.see > 0 || (can && warm < 4)) { r.draw(p.t, p.see, p.dark); if (can && p.see === 0) warm++; } r.paint();
      if (p.see >= 1 && ms < 400) { if (sharp.frame(ms)) fit(); awful = sharp.scale <= 0.5 && ms > 130 ? awful + ms : Math.max(0, awful - ms * 2); if (awful > 4000) run.skip(); }
      if (now > told + 250 && p.see > 0) { told = now; tell(undefined, p.t); }
    } catch (e) { console.warn(e); tell('no', 0); end(); return; }
    next(loop);
  }; next(loop);
}
self.onmessage = (e: MessageEvent<Start>) => open(e.data);
