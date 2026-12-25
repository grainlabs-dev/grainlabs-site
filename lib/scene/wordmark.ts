import { clamp, ease, mix, overshoot, seg } from "./math";

// The wordmark is drawn in a 1600 x 1000 space, set in STIX Two Text at 176px. These positions were
// measured from that font, with a grain of rice in place of the i. Changing the name means re-measuring.
export const FONT_SIZE = 176;
export const BASELINE = 546.33;
export const LETTERS: [string, number][] = [
  ["g", 466.66], ["r", 547.44], ["a", 607.27], ["n", 743.69], ["l", 840.66], ["a", 886.06], ["b", 966.14], ["s", 1053.61],
];
export const GRAIN_PATH = "M20 2C29 2 34 22 34 52C34 80 28 98 19 98C10 98 6 80 6 52C6 22 11 2 20 2Z";

/** The part of that space the wordmark and its opening animation use. */
export const BOX = { x: 180, y: 150, w: 960, h: 460 };
export const INK = { left: 466, right: 1120 }; // the finished wordmark's edges

const GAP = 56.3; // how far "gra" slides to let the grain in
const SCALE = 1.1506;
const END = { x: 717.29, y: 488.24, r: 8 };

// Timeline, in seconds
const STOP = 0.84, JUMP = 1.06, LAND = 1.74;
export const DURATION = 3.2;

const X0 = 237, X1 = 474, STEPS = 4, LEAN = 13;
const { sin, cos, abs, PI } = Math;

/** The opening animation: returns a function that poses the grain and letters at time t. */
export function createWordmark(grain: SVGPathElement, letters: SVGTextElement[]) {
  // Outline samples, so the grain's lowest point always touches the ground
  const length = grain.getTotalLength();
  const outline = Array.from({ length: 120 }, (_, i) => {
    const p = grain.getPointAtLength((length * i) / 120);
    return [p.x - 20, p.y - 50];
  });
  const lowest = (deg: number) => {
    const a = (deg * PI) / 180;
    return Math.max(...outline.map(([x, y]) => SCALE * (x * sin(a) + y * cos(a))));
  };
  const ground = END.y + lowest(END.r);

  // The grain is uncooked: it only ever moves and rotates, never squashes or stretches.
  function pose(t: number) {
    let x: number, r: number, y: number | undefined, lift = 0;
    if (t < STOP) {
      // waddle: rock side to side, hop forward through upright
      const k = seg(t, 0, STOP), p = STEPS * (k < 0.8 ? k * 1.08 : 1 - (1 - (k - 0.8) / 0.2) ** 1.6 * 0.136);
      x = X0 + ((X1 - X0) * (p + (0.85 * sin(2 * PI * p)) / (2 * PI))) / STEPS;
      const calm = 1 - 0.55 * seg(t, STOP - 0.35, STOP), s = ease(seg(t, STOP - 0.12, STOP));
      r = mix(calm * (3 + 15 * sin(PI * p)), 0, s);
      lift = 11 * calm * abs(cos(PI * p)) ** 1.5 * (1 - s);
    } else if (t < JUMP) {
      // rock back, then tip forward into the jump
      const wind = ease(seg(t, STOP, STOP + 0.12)), tip = seg(t, STOP + 0.12, JUMP) ** 2;
      r = mix(-18 * wind, LEAN, tip);
      x = X1 - 6 * wind;
    } else if (t < LAND) {
      // one full flip over "gra"
      const k = seg(t, JUMP, LAND);
      x = mix(X1 - 6, END.x, 1 - (1 - clamp(k / 0.92)) ** 1.7);
      y = mix(ground - lowest(LEAN), END.y, k) - 235 * 4 * k * (1 - k);
      r = mix(LEAN, 360 + END.r, 1 - (1 - clamp(k / 0.95)) ** 1.6);
    } else {
      // one small hard bounce, then still
      const k = seg(t, LAND, LAND + 0.15);
      x = END.x;
      r = END.r;
      lift = 9 * 4 * k * (1 - k);
    }
    return `translate(${x} ${y ?? ground - lowest(r) - lift}) rotate(${r}) scale(${SCALE}) translate(-20 -50)`;
  }

  return (t: number) => {
    grain.setAttribute("transform", pose(t));
    letters.forEach((el, i) => {
      let x = LETTERS[i][1], skew = 0;
      if (i < 3) {
        // g, r, a shuffle back one after another
        const start = JUMP + 0.06 + i * 0.045, k = seg(t, start, start + 0.42);
        x += GAP * (1 - overshoot(k));
        skew = 9 * sin(PI * k) * (1 - k);
      }
      el.setAttribute("transform", `translate(${x} ${BASELINE}) skewX(${skew})`);
    });
  };
}

/** How visible the tagline is at time t: it fades in just after the grain lands. */
export const taglineOpacity = (t: number) => ease(seg(t, LAND + 0.2, LAND + 0.5));
