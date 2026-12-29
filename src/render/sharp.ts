/** Which kind of graphics a device has. card: a graphics card of its own, which draws everything at its finest. */
export type Chip = 'phone' | 'weak' | 'strong' | 'card';
/** Tells it from the name the browser gives. */
export const chipOf = (name: string, phone: boolean): Chip => phone ? 'phone' : /nvidia|geforce|quadro|\brtx\b|\bgtx\b|radeon (\(tm\) )?(rx|pro|r9|vii)|\barc(\(tm\))? [ab]\d/i.test(name) ? 'card' : /intel|swiftshader|basic render/i.test(name) ? 'weak' : 'strong';
/** The film's canvas on a screen of w by h points: every one of them on a graphics card. */
export const filmSize = (w: number, h: number, dots: number, chip: Chip): { w: number; h: number; dots: number } => { const k = Math.min(1, Math.sqrt({ phone: 3.4e6, weak: 4.2e6, strong: 4.2e6, card: 9e6 }[chip] / Math.max(1, w * h))); return { w: Math.max(2, Math.round(w * k)), h: Math.max(2, Math.round(h * k)), dots: dots * k }; };

/** A picture may take this long. So many slow milliseconds later the picture gives way, and much sooner when it was only trying. */
const SMOOTH = 19, PATIENCE = 900, HASTY = 260;
/** After so much calm it tries to be sharper again, and so long it then has to go well. */
const REST = 6000, TRIAL = 2500;
/** Trades sharpness for smoothness while the game runs. `scale` is the share of the screen's own points that is drawn. */
export function createSharp(start: number, least: number, thin = 1) {
  let whole = 1, scale = start, limit = SMOOTH, slow = 0, usual = 0, tries = 0, before = 0, calm = 0, rest = REST, trial = 0, /** Milliseconds since the last try that went well. */ since = 1e9, safe: [number, number] = [start, 1];
  return {
    get scale() { return scale; },
    /** How much of the finished picture's fineness is left. It gives way last, and never below `thin`. */
    get whole() { return whole; },
    /** Another place begins, which may be lighter to draw: it need not wait long to try. */
    hope() { rest = REST; calm = Math.max(calm, REST / 2); },
    /** One picture took this long. True when the sharpness changed. */
    frame(ms: number): boolean {
      usual = usual ? usual + (ms - usual) * 0.06 : ms; slow = ms > limit ? slow + ms : Math.max(0, slow - ms * 0.35); calm = ms > limit ? Math.max(0, calm - ms * 4) : calm + ms;
      // It was only trying. When that does not go well it is back at once, and waits longer before the next time.
      since += ms; if (trial > 0) { trial -= ms; if (trial <= 0) since = 0; if (slow > HASTY) { [scale, whole] = safe; trial = slow = calm = usual = tries = 0; rest *= 3; return true; } }
      if (slow < PATIENCE) {
        if (slow === 0) tries = 0;
        // All is well for a while, but the picture is not as sharp as it could be: a stutter long ago must not cost anything for ever.
        if (calm > rest && (scale < start || whole < 1)) { safe = [scale, whole]; if (whole < 1) whole = Math.min(1, whole / 0.86 + 1e-9); else scale = start - scale < 0.1001 ? start : scale + 0.1; trial = TRIAL; slow = calm = usual = tries = 0; return true; }
        return false;
      }
      slow = calm = trial = 0; if (!tries) before = usual; /* It went well only for a moment. */ if (since < 30e3) { rest *= 3; since = 1e9; }
      // A phone that saves its battery draws 30 pictures a second whatever we do. Then a blurred picture would buy nothing.
      if (tries && (tries >= 3 || (scale <= least && whole <= thin)) && usual > before * 0.92) { limit = usual * 1.2; tries = 0; const same = scale === start && whole === 1; scale = start; whole = 1; return !same; }
      if (scale <= least) { if (whole <= thin) return false; tries++; whole = Math.max(thin, whole * 0.86); usual = 0; return true; } tries++; scale = Math.max(least, scale - (usual > 28 ? 0.2 : 0.1)); usual = 0; return true;
    },
  };
}
