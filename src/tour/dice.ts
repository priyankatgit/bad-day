/** The same three numbers always throw the same dice: 0 to 1. */
export const dice = (a: number, b: number, c = 0): number => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
