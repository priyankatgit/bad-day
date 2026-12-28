const SMOOTH = 19, PATIENCE = 900;
/** Trades sharpness for smoothness while the game runs. `scale` is the share of the screen's own points that is drawn. */
export function createSharp(start: number, least: number, thin = 1) {
  let whole = 1, scale = start, limit = SMOOTH, slow = 0, usual = 0, tries = 0, before = 0;
  return {
    get scale() { return scale; },
    /** How much of the finished picture's fineness is left. It gives way last, and never below `thin`. */
    get whole() { return whole; },
    /** One picture took this long. True when the sharpness changed. */
    frame(ms: number): boolean {
      usual = usual ? usual + (ms - usual) * 0.06 : ms; slow = ms > limit ? slow + ms : Math.max(0, slow - ms * 0.35);
      if (slow < PATIENCE) { if (slow === 0) tries = 0; return false; } slow = 0; if (!tries) before = usual;
      // A phone that saves its battery draws 30 pictures a second whatever we do. Then a blurred picture would buy nothing.
      if (tries && (tries >= 3 || (scale <= least && whole <= thin)) && usual > before * 0.92) { limit = usual * 1.2; tries = 0; const same = scale === start && whole === 1; scale = start; whole = 1; return !same; }
      if (scale <= least) { if (whole <= thin) return false; tries++; whole = Math.max(thin, whole * 0.86); usual = 0; return true; } tries++; scale = Math.max(least, scale - (usual > 28 ? 0.2 : 0.1)); usual = 0; return true;
    },
  };
}
