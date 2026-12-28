const LONG = 5 * 60_000, NAP = 5000, MOST = 2;
/**
 * Now and then a system takes the graphics chip away: a phone does it to a page that sleeps, a computer when it thinks the chip hangs. The picture is gone then, and only a new start brings it back.
 * After three such losses in a short time some browsers give no 3D pictures at all until they are closed. So there are at most two new starts, and a film during which it happened is not shown again on this device.
 */
export function rescue(o: { /** Was the film on? */ film: boolean; /** Milliseconds since the page was last hidden. */ away: number; /** When it happened before. */ before: number[]; now: number }): { again: boolean; /** May the film be shown from now on? */ film: boolean; times: number[] } {
  const times = [...o.before.filter(t => t > o.now - LONG && t < o.now && t > 0), o.now]; return { again: times.length <= MOST, film: !(o.film && o.away > NAP), times };
}
