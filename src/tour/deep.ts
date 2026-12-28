import type { World, WorldId } from './worlds';

/** As deep as people's one probe into a giant planet could still speak: about 23 times the air at home (Galileo, 7 December 1995). The ship turns back there too. */
export const END = 23;
/** What is said on the way down, and at the lowest place. The number is the weight of the gas, in bars. */
export const DEEP: Partial<Record<WorldId, { way: [number, string][]; end: string[] }>> = {
  jupiter: { way: [[1.12, 'The balloon lets gas out. Down we go.'], [2.3, 'The second clouds. Ammonia and sulfur.'], [4.6, 'The third clouds. Probably water.'], [7.2, 'Warm as a summer day now. Still nothing to breathe.'], [11, 'Hardly any sunlight is left.'], [15.8, 'Outside it is hotter than boiling water.']], end: ['Here the only probe people ever sent fell silent.', 'There is no ground. Far below, the gas becomes an ocean of hydrogen.'] },
  saturn: { way: [[1.12, 'The balloon lets gas out. Down we go.'], [2.6, 'The gold turns to brown.'], [5.5, 'Every minute the gas is heavier.'], [10, 'Hardly any sunlight is left.'], [14.5, 'Warm as a summer day now. Still nothing to breathe.']], end: ['Nothing people have made was ever this deep in Saturn.', 'There is no ground. Only more gas, until it is pressed into a liquid.'] },
  uranus: { way: [[1.12, 'The balloon lets gas out. Down we go.'], [2.6, 'Blue turns to green, and green to dark.'], [6, 'Only one ship ever flew past here. In 1986.'], [11, 'Hardly any sunlight is left.']], end: ['No probe was ever sent down here. You are the first.', 'There is no ground. Far below lies a hot, thick sea of melted ice.'] },
  neptune: { way: [[1.12, 'The balloon lets gas out. Down we go.'], [2.6, 'The fastest winds are above you now.'], [6, 'Only one ship ever flew past here. In 1989.'], [11, 'Hardly any sunlight is left.']], end: ['No probe was ever sent down here. You are the first.', 'There is no ground. The gas turns into melted ice, and that hides a core of rock.'] },
};
const ZERO = 273.15, STIFF = 3.3;
/** Gas that is pressed grows warm. How much with every kilometre depends on the weight of the world. */
const climb = (w: World) => w.g / 12.9;
export const warmAt = (w: World, km: number): number => w.temp[0] + climb(w) * km;
export const barAt = (w: World, km: number): number => w.bar * ((warmAt(w, km) + ZERO) / (w.temp[0] + ZERO)) ** STIFF;
/** How far under the deck the gas has this weight, in kilometres. */
export const depthOf = (w: World, bar: number): number => ((bar / w.bar) ** (1 / STIFF) - 1) * (w.temp[0] + ZERO) / climb(w);
/** How much of the day comes down there. */
export const daylight = (bar: number): number => Math.exp(-Math.max(0, bar - 1) / 5.5);
const READ = 0.105;
/** One line at a time. rest: seconds at the lowest place. */
export function lineAt(w: World, bar: number, down: boolean, rest: number): string {
  const l = DEEP[w.id]; if (!l || !down) return ''; if (bar >= END - 0.01) return rest < 7.5 ? l.end[0] : rest < 16 ? l.end[1] : ''; const end = depthOf(w, END), p = depthOf(w, bar) / end; for (let i = l.way.length - 1; i >= 0; i--) { const q = depthOf(w, l.way[i][0]) / end; if (p >= q) return p < q + READ ? l.way[i][1] : ''; } return '';
}
const DOWN = 1 / 58, UP = 1 / 15;
/** The balloon lets gas out and the deck sinks, or it is heated and all of it rises. deep: 0 at the clouds, 1 at the limit. */
export function createSink(w: World) {
  const end = DEEP[w.id] ? depthOf(w, END) : 0; let p = 0, v = 0, down = false, rest = 0;
  return {
    get deep() { return p; }, get down() { return down; }, get rest() { return rest; }, get speed() { return v; }, get km() { return p * end; }, get bar() { return barAt(w, p * end); }, get warm() { return warmAt(w, p * end); }, get line() { return lineAt(w, this.bar, down, rest); },
    go(d: boolean) { if (end) { down = d; if (!d) rest = 0; } },
    step(dt: number) {
      if (!end) return; /* It slows down before both ends, so that nothing bumps. */ const left = down ? 1 - p : p, want = (down ? DOWN : -UP) * Math.min(1, left / (down ? 0.045 : 0.13) + 0.02); v += (want - v) * Math.min(1, dt * 0.9); if (Math.sign(v) === Math.sign(want) && Math.abs(v) > Math.abs(want) && left < 0.2) v = want; p += v * dt; if (p >= 1) { p = 1; v = 0; } if (p <= 0) { p = 0; if (!down) v = 0; } if (down && p > 0.9996) p = 1; if (!down && p < 0.0004) { p = 0; v = 0; } rest = p === 1 && down ? rest + dt : 0;
    },
  };
}
export type Sink = ReturnType<typeof createSink>;
