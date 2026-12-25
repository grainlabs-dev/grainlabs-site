export const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far t is between a and b, from 0 to 1. */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** Ease in and out. */
export const ease = (k: number) => k * k * (3 - 2 * k);
/** Ease out, overshooting slightly. */
export const overshoot = (k: number, s = 1.4) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;

/** Maximum of a and b, rounded off where they are within k of each other. */
export function smoothMax(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Seeded random numbers, 0 to 1. */
export function random(seed: number) {
  let n = seed;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let z = Math.imul(n ^ (n >>> 15), 1 | n);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number, s: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D noise, 0 to 1. */
export function noise(x: number, y: number, s: number) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  return mix(mix(hash(i, j, s), hash(i + 1, j, s), u), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
}
