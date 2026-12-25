/** Limits one step to 50 ms, so a stall never becomes a jump or a burst of damage. */
export const clampDt = (seconds: number): number => (seconds > 0 ? Math.min(seconds, 0.05) : 0);
