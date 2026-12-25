/** Contact sheets for screenings: many moments of the film on one picture, with their times. */
interface Api { film(t: number, lead?: number): void; renderer: { domElement: HTMLCanvasElement } }
export function sheet(api: Api, from: number, step: number, cols = 4, rows = 4, lead = 0.4): string {
  document.getElementById('sheet')?.remove(); const src = api.renderer.domElement, out = document.createElement('canvas'), w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / rows); out.id = 'sheet'; out.width = w * cols; out.height = h * rows; out.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000'; document.body.append(out);
  const x = out.getContext('2d')!; x.font = '13px sans-serif'; x.imageSmoothingQuality = 'high'; const film = document.getElementById('film')!; film.style.visibility = 'hidden';
  for (let i = 0; i < cols * rows; i++) { const t = from + i * step; api.film(t, lead); const cx = (i % cols) * w, cy = Math.floor(i / cols) * h, sh = src.height * 0.77; x.drawImage(src, 0, src.height * 0.115, src.width, sh, cx, cy, w - 2, h - 2); x.fillStyle = '#ff0'; x.fillText(t.toFixed(1), cx + 5, cy + 14); }
  return `${from} to ${from + (cols * rows - 1) * step}`;
}
/** Takes the sheet off the screen again. */
export function clear(): void { document.getElementById('sheet')?.remove(); document.getElementById('film')!.style.visibility = ''; }
