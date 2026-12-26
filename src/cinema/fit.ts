/** The largest size with the same shape that holds no more than `most` points. */
export function fit(w: number, h: number, most: number): [number, number] {
  if (w * h <= most) return [w, h]; const k = Math.sqrt(most / (w * h)), even = (n: number) => Math.floor(n * k / 2) * 2; return [even(w), even(h)];
}
