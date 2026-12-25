/** A smooth line through [time, ...values]. It starts at rest and leaves with the speed `out`. */
export function line(keys: number[][], out: number[] = []): (t: number) => number[] {
  const n = keys[0].length - 1, slope = keys.map((k, i) => Array.from({ length: n }, (_, j) => (i === 0 ? 0 : i === keys.length - 1 ? out[j] ?? 0 : (keys[i + 1][j + 1] - keys[i - 1][j + 1]) / (keys[i + 1][0] - keys[i - 1][0]))));
  return t => { t = Math.max(keys[0][0], Math.min(keys[keys.length - 1][0], t)); let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], d = b[0] - a[0], k = (t - a[0]) / d, k2 = k * k, k3 = k2 * k; return Array.from({ length: n }, (_, j) => a[j + 1] * (2 * k3 - 3 * k2 + 1) + slope[i][j] * d * (k3 - 2 * k2 + k) + b[j + 1] * (3 * k2 - 2 * k3) + slope[i + 1][j] * d * (k3 - k2)); };
}
