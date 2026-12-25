import { mix } from "./math";

export type Point = [number, number];
export type Grid = { values: Float64Array; nx: number; ny: number; cell: number };

/** Closed outlines of everywhere the grid is at or above `level` (marching squares, joined into rings). */
export function contours({ values: g, nx, ny, cell }: Grid, level: number): Point[][] {
  const next = new Map<number, number>(), points = new Map<number, Point>();
  const crossing = (a: number, b: number) => {
    const key = a < b ? a * 4e6 + b : b * 4e6 + a;
    if (!points.has(key)) {
      const t = (level - g[a]) / (g[b] - g[a]);
      points.set(key, [
        (mix(a % nx, b % nx, t) - 2) * cell,
        (mix(Math.floor(a / nx), Math.floor(b / nx), t) - 2) * cell,
      ]);
    }
    return key;
  };

  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, corners = [a, a + 1, a + nx + 1, a + nx], high = corners.map((c) => g[c] >= level);
    const enter: number[] = [], leave: number[] = [];
    for (let e = 0; e < 4; e++) {
      const n = (e + 1) % 4;
      if (high[e] !== high[n]) (high[e] ? leave : enter).push(crossing(corners[e], corners[n]));
    }
    // walking the corners clockwise: join each exit from high ground to the next entry
    if (leave.length === 1) next.set(leave[0], enter[0]);
    else if (leave.length === 2) {
      const [first, second] = high[0] ? enter : [enter[1], enter[0]];
      next.set(leave[0], first);
      next.set(leave[1], second);
    }
  }

  const rings: Point[][] = [];
  while (next.size) {
    const ring: Point[] = [];
    let key = next.keys().next().value as number;
    while (next.has(key)) {
      ring.push(points.get(key)!);
      const following = next.get(key)!;
      next.delete(key);
      key = following;
    }
    if (ring.length > 7) rings.push(ring);
  }
  return rings;
}

const f = (n: number) => n.toFixed(1);

/** SVG path data for a set of rings, smoothed through the midpoints. */
export const ringPath = (rings: Point[][]) => rings.map((r) => {
  const n = r.length;
  const mid = (i: number): Point => [(r[i % n][0] + r[(i + 1) % n][0]) / 2, (r[i % n][1] + r[(i + 1) % n][1]) / 2];
  let p = mid(0), d = `M${f(p[0])} ${f(p[1])}`;
  for (let i = 1; i <= n; i++) {
    p = mid(i);
    d += `Q${f(r[i % n][0])} ${f(r[i % n][1])} ${f(p[0])} ${f(p[1])}`;
  }
  return d + "Z";
}).join("");
