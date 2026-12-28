/** What your eyes rest on opens and tells its story. off: how many degrees it is away from the middle of your look. */
export interface Rest { id: string; off: number; /** Large things are looked at sooner. */ wide?: number }
const NEAR = 4.6, NEED = 0.7, STAY = 2.2;
export function createLook() {
  let on = '', held = 0, open = '', gone = 0;
  return {
    /** What is open now, what the eyes are on, and how long they need: 0 to 1. */ get open() { return open; }, get on() { return on; }, get held() { return Math.min(1, held / NEED); },
    clear() { on = open = ''; held = gone = 0; },
    step(dt: number, list: Rest[]) {
      let best: Rest | null = null; for (const r of list) { const d = r.off - (r.wide ?? 0) * 0.4; if (d < NEAR && (!best || d < best.off - (best.wide ?? 0) * 0.4)) best = r; } const id = best?.id ?? '';
      if (id !== on) { on = id; held = 0; } if (id) held += dt; if (id && held >= NEED) { open = id; gone = 0; } else if (open && id !== open) { gone += dt; if (gone > STAY) open = ''; } else gone = 0;
    },
  };
}
export type Look = ReturnType<typeof createLook>;
