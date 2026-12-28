import * as THREE from 'three';

/** What is sewn on the suit. The emblem belongs to the Indian Space Research Organisation; change this one word to fly under the flag of India or under our own badge. */
export type PatchKind = 'isro' | 'flag' | 'badge';
export const EMBLEM: PatchKind = 'isro';

type C2 = CanvasRenderingContext2D;
/** Draws into a square of 100 by 100. */
const DRAW: Record<PatchKind, (g: C2) => void> = {
  // An orange arrow shoots up between two blue panels; the name stands on its left in Devanagari, on its right in English.
  isro(g) {
    g.fillStyle = '#ece9e1'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#ee7a1e'; g.beginPath(); g.moveTo(50, 9); g.bezierCurveTo(53, 24, 57, 46, 63.5, 71); g.bezierCurveTo(59, 65, 54.5, 62.5, 50, 62.5); g.bezierCurveTo(45.5, 62.5, 41, 65, 36.5, 71); g.bezierCurveTo(43, 46, 47, 24, 50, 9); g.fill();
    g.fillStyle = '#1b62ad'; for (const s of [-1, 1]) for (const k of [0, 1]) { const x = (v: number) => 50 + s * v, a = 11.5 + k * 13.6, b = a + 11.8, y = 40 + k * 1.2; g.beginPath(); g.moveTo(x(a), y); g.lineTo(x(b), y + 1); g.lineTo(x(b), y + 11.4); g.lineTo(x(a + 1.6), y + 10.6); g.closePath(); g.fill(); } g.strokeStyle = '#1b62ad'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(13, 46.4); g.lineTo(44, 45.6); g.moveTo(87, 46.4); g.lineTo(56, 45.6); g.stroke();
    g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.fillStyle = '#ee7a1e'; g.font = '700 20px "Nirmala UI", "Kohinoor Devanagari", "Noto Sans Devanagari", "Mangal", sans-serif'; g.fillText('\u0907\u0938\u0930\u094b', 27, 90, 36); g.fillStyle = '#1b62ad'; g.font = '700 21px "Trebuchet MS", "Gill Sans", "Avenir Next", sans-serif'; g.fillText('isro', 73, 89.5, 36);
  },
  flag(g) { for (const [c, y] of [['#f0862a', 0], ['#efece4', 1], ['#17803a', 2]] as const) { g.fillStyle = c; g.fillRect(0, 17 + y * 22, 100, 22.3); } g.fillStyle = '#ece9e1'; g.fillRect(0, 0, 100, 17); g.fillRect(0, 83, 100, 17); g.strokeStyle = '#1c2f80'; g.lineWidth = 1.2; g.beginPath(); g.arc(50, 50, 9, 0, 7); g.stroke(); g.lineWidth = 0.55; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.beginPath(); g.moveTo(50, 50); g.lineTo(50 + Math.cos(a) * 9, 50 + Math.sin(a) * 9); g.stroke(); } g.fillStyle = '#1c2f80'; g.beginPath(); g.arc(50, 50, 1.8, 0, 7); g.fill(); },
  // Our own: the ship leaves the blue curve of home for a ring of stars.
  badge(g) {
    g.save(); g.beginPath(); g.arc(50, 50, 48, 0, 7); g.clip(); g.fillStyle = '#101a34'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#2f7fc4'; g.beginPath(); g.arc(34, 118, 58, 0, 7); g.fill(); g.strokeStyle = '#a9d8f4'; g.lineWidth = 1.6; g.beginPath(); g.arc(34, 118, 59.5, 0, 7); g.stroke(); g.fillStyle = '#6fae6a'; g.beginPath(); g.ellipse(24, 76, 13, 5, -0.2, 0, 7); g.fill(); g.strokeStyle = '#f08a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 82); g.bezierCurveTo(42, 74, 60, 54, 68, 32); g.stroke();
    g.save(); g.translate(70, 27); g.rotate(0.42); g.fillStyle = '#f1eee6'; g.beginPath(); g.moveTo(0, -13); g.bezierCurveTo(5, -6, 5, 4, 4, 9); g.lineTo(9, 13); g.lineTo(-9, 13); g.lineTo(-4, 9); g.bezierCurveTo(-5, 4, -5, -6, 0, -13); g.fill(); g.restore(); g.fillStyle = '#ffe2a0'; for (const [x, y, r] of [[22, 24, 1.8], [36, 14, 1.2], [44, 34, 1.4], [18, 44, 1.1], [84, 52, 1.7], [76, 68, 1.2], [88, 38, 1]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.restore();
  },
};
/** The patch as cloth: its colours, and the run of the threads that makes it shine and stand out. */
export function patchMaterial(kind: PatchKind, u: { uDust: THREE.IUniform<THREE.Color>; uDirt: THREE.IUniform<number> }, size = 512): THREE.MeshStandardMaterial {
  const round = kind === 'badge', c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d') as C2, k = size / 100; g.scale(k, k); DRAW[kind](g);
  // The hem: a thick wound thread all the way round.
  g.lineWidth = 4.4; g.strokeStyle = round ? '#d8b04a' : '#9a968c'; g.beginPath(); if (round) g.arc(50, 50, 47.4, 0, 7); else g.roundRect(2.4, 2.4, 95.2, 95.2, 7); g.stroke();
  const d = g.getImageData(0, 0, size, size), b = document.createElement('canvas'); b.width = b.height = size; const h = b.getContext('2d') as C2, o = h.createImageData(size, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, R = d.data[i], G = d.data[i + 1], B = d.data[i + 2], ink = Math.min(1, (Math.max(R, G, B) - Math.min(R, G, B)) / 90), px = x / k - 50, py = y / k - 50, rim = round ? Math.hypot(px, py) > 45.2 : Math.max(Math.abs(px), Math.abs(py)) > 45.4, run = rim ? Math.atan2(py, px) * 96 : (x * 0.55 + y * (R > B ? 0.8 : -0.8)) * (512 / size) * 0.95, thread = 0.5 + 0.5 * Math.sin(run), high = rim ? 190 + 55 * thread : 60 + ink * 90 + (ink > 0.3 ? 46 : 16) * thread; o.data[i] = o.data[i + 1] = o.data[i + 2] = high; o.data[i + 3] = 255; const tone = 0.86 + 0.2 * thread; d.data[i] = R * tone; d.data[i + 1] = G * tone; d.data[i + 2] = B * tone; const out = round ? Math.hypot(px, py) > 49.4 : Math.hypot(Math.max(0, Math.abs(px) - 42), Math.max(0, Math.abs(py) - 42)) > 7.6; d.data[i + 3] = out ? 0 : 255; } g.putImageData(d, 0, 0); h.putImageData(o, 0, 0);
  const map = new THREE.CanvasTexture(c), bump = new THREE.CanvasTexture(b); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.62, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => { s.uniforms.uDust = u.uDust; s.uniforms.uDirt = u.uDirt; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDust; uniform float uDirt;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * .8, uDust * .9, uDirt * .22);'); }; m.addEventListener('dispose', () => { map.dispose(); bump.dispose(); }); return m;
}
