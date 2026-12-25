import { contours, ringPath, type Point } from "./contours";
import { clamp, ease, mix, noise, random, seg, smoothMax } from "./math";

// The paddies are contour lines of a smooth height field. Each content section raises the land under it as
// it scrolls in, so rings spread out from the highest paddy nearby until the top opens into clear paper.
const SEED = 7753;
const LEVELS: [height: number, colour: string][] = [
  [0.30, "#E2EAD6"], [0.40, "#DDE8EA"], [0.49, "#D8E3CA"], [0.58, "#D5E4E8"], [0.67, "#E0E8D3"], [0.76, "#DDE8EA"],
];
const PAPER: [number, string] = [0.86, "#F6F5F1"];
const FAR_COLOURS = ["#EFF1E7", "#F3F1EA", "#EBEFEA"];

const CELL = 20; // grid size, px
const EDGE = 16; // spare grid rows above and below each strip, so neighbours match exactly
const RING = 38; // width of the rings around content, px
const SLOPE = 0.1 / RING; // steepness of the land around content, height per px
const RISE = 6; // how far the text rises as it fades in, px
const AIR = 300; // room above and below content for its rings, px

type Clearing = { id: string; el: HTMLElement; x: number; y: number; a: number; b: number; distance: Float64Array; covered: number };
type Strip = { top: number; height: number; nx: number; ny: number; base: Float64Array; svg: SVGSVGElement; grown: number; clearing?: Clearing };
type Parts = { land: HTMLElement; back: SVGSVGElement; hero: HTMLElement; foot: HTMLElement; sections: HTMLElement[] };

export function createPaddies({ land, back, hero, foot, sections }: Parts, drift: number) {
  let strips: Strip[] = [], scale = 1, headroom = 60; // headroom: space kept for the docked header, px

  function heightAt(px: number, py: number) {
    const x = (px + 40) / scale, y = (py + 40) / scale, s = SEED * 7, q = 120 * noise(x / 500, y / 420, s + 5);
    // capped so the land never reaches paper by itself
    return Math.min(0.85, 0.86 * noise((x + q) / 760, (y + q) / 470, s) + 0.14 * noise(x / 330, y / 240, s + 1));
  }

  /** One slice of the page, drawn on its own so that growing a section only redraws that section. */
  function addStrip(top: number, height: number, w: number): Strip {
    const nx = Math.ceil(w / CELL) + 5, ny = Math.ceil(height / CELL) + 2 * EDGE + 1, base = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const inside = i && j && i < nx - 1 && j < ny - 1;
      base[j * nx + i] = inside ? heightAt((i - 2) * CELL, top + (j - EDGE) * CELL) : -1;
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.style.top = `${top}px`;
    svg.setAttribute("width", `${w}`);
    svg.setAttribute("height", `${height}`);
    land.append(svg);
    const strip: Strip = { top, height, nx, ny, base, svg, grown: -1 };
    strips.push(strip);
    return strip;
  }

  function draw(s: Strip, values: Float64Array) {
    const first = -1.5 * CELL, last = (s.ny - 3.5) * CELL, smallest = s.clearing ? 60 : 240 * scale;
    // drop specks, but never a shape that is cut by the edge of the strip
    const keep = (ring: Point[]) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of ring) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return y0 < first || y1 > last || Math.max(x1 - x0, y1 - y0) > smallest;
    };
    const paths = (s.clearing ? [...LEVELS, PAPER] : LEVELS).map(([level, colour]) => {
      const rings = contours({ values, nx: s.nx, ny: s.ny, cell: CELL }, level).filter(keep);
      return `<path d="${ringPath(rings)}" fill="${colour}" fill-rule="evenodd"/>`;
    });
    s.svg.innerHTML = `<g transform="translate(0 ${(2 - EDGE) * CELL})">${paths.join("")}</g>`;
  }

  /** Distance outside (+) or inside (-) a clearing's outline, px: round at the core, roomy at the rim, slightly wavy. */
  function distance(c: Pick<Clearing, "x" | "y" | "a" | "b">, x: number, y: number) {
    const dx = Math.abs(x - c.x), dy = Math.abs(y - c.y), m = Math.min(c.a, c.b), r = m * 0.56;
    const qx = dx - c.a + r, qy = dy - c.b + r;
    const rim = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    const core = (Math.hypot(dx / c.a, dy / c.b) - 1) * m;
    return mix(core, rim, ease(seg(rim, -0.7 * m, -0.02 * m))) - 16 + 32 * (noise(x / 170, y / 150, SEED + 9) - 0.5);
  }

  /** How far the land starts below paper before a clearing opens. */
  const depth = (c: Pick<Clearing, "a" | "b">) => 0.62 + Math.min(c.a, c.b) * SLOPE;

  /** How open a clearing must be, 0 to 1, for its paper to lie under all of its text. */
  function coveredAt(c: Pick<Clearing, "x" | "y" | "a" | "b">, width: number, height: number) {
    let furthest = -Infinity;
    for (let k = 0; k <= 20; k++) {
      const x = c.x + width * (k / 20 - 0.5), y = c.y - height / 2 + (height + RISE) * (k / 20);
      furthest = Math.max(furthest,
        distance(c, x, c.y - height / 2), distance(c, x, c.y + height / 2 + RISE),
        distance(c, c.x - width / 2, y), distance(c, c.x + width / 2, y));
    }
    return clamp(1 + ((furthest + 16) * SLOPE) / depth(c)); // 16px to spare, as the drawn outline is smoothed
  }

  /** Raise the land under a section: 0 is untouched, 1 is fully open. */
  function grow(s: Strip, c: Clearing, amount: number) {
    if (Math.abs(amount - s.grown) < 0.002 && (amount === s.grown || (amount !== 0 && amount !== 1))) return;
    s.grown = amount;
    const sunk = (1 - amount) * depth(c), values = s.base.slice();
    for (let j = 1; j < s.ny - 1; j++) for (let i = 1; i < s.nx - 1; i++) {
      const n = j * s.nx + i, raised = PAPER[0] - c.distance[n] * SLOPE - sunk;
      if (raised > 0.2) values[n] = smoothMax(values[n], Math.min(raised, 1.6), 0.07);
    }
    draw(s, values);
  }

  /** The back layer: a few broad pale bands. */
  function drawFarLayer(w: number, h: number, vh: number) {
    const R = random(20261224);
    let out = "", i = 0;
    for (let y = vh * 0.3; y < h + 200; y += 260 + R() * 340) {
      const waves = [1, 2].map((k) => [(24 + R() * 34) / k, (((0.5 + R() * 0.6) * k) / Math.max(w, 700)) * 2 * Math.PI, R() * 2 * Math.PI]);
      const tilt = (R() - 0.5) * 150;
      let d = "";
      for (let x = -20; x <= w + 20; x += 20) {
        const wave = waves.reduce((sum, [amp, freq, phase]) => sum + amp * Math.sin(freq * x + phase), 0);
        d += `${d ? "L" : "M"}${x} ${(y + tilt * (x / w - 0.5) + wave).toFixed(1)}`;
      }
      out += `<path d="${d}V${h + 400}H-20Z" fill="${FAR_COLOURS[i++ % FAR_COLOURS.length]}"/>`;
    }
    back.style.height = `${h}px`;
    back.innerHTML = out;
  }

  /** Scroll position where a section has finished opening: before its top reaches the header, however long it is. */
  const opensAt = (c: Clearing, vh: number) => Math.min(c.y - vh * 0.56, c.y - c.b - headroom);

  return {
    /** Size the page, choose where each section sits, and draw everything. */
    build(w: number, vh: number) {
      scale = Math.max(0.6, Math.min(1.2, w / 1300));
      const snap = (v: number) => Math.ceil(v / CELL) * CELL, pad = w < 760 ? 26 : 64;
      headroom = w < 760 ? 112 : 60;
      land.innerHTML = "";
      strips = [];
      let top = snap(vh * 1.3);
      hero.style.height = `${top}px`;
      addStrip(0, top, w);

      for (const section of sections) {
        const el = section.querySelector("article")!;
        const cw = el.offsetWidth, ch = el.offsetHeight, a = cw / 2 + pad, b = ch / 2 + pad;
        const height = snap(Math.max(vh * 1.1, 2 * (b + AIR)));
        section.style.height = `${height}px`;
        // plant it on the highest ground in reach; data-x on the section (0 left, 1 right) fixes where it sits across
        let best = -1, x = w / 2, y = top + height / 2;
        const x0 = Math.min(w / 2, a + 20), wanted = parseFloat(section.dataset.x ?? "");
        const [from, to] = Number.isNaN(wanted) ? [x0, w - x0] : Array(2).fill(Math.max(x0, Math.min(w - x0, wanted * w)));
        for (let py = top + b + AIR; py <= top + height - b - AIR + 1; py += 20) for (let px = from; px <= to; px += 20) {
          const v = heightAt(px, py);
          if (v > best) { best = v; x = px; y = py; }
        }
        const s = addStrip(top, height, w), field = new Float64Array(s.nx * s.ny);
        for (let j = 0; j < s.ny; j++) for (let i = 0; i < s.nx; i++) {
          field[j * s.nx + i] = distance({ x, y, a, b }, (i - 2) * CELL, top + (j - EDGE) * CELL);
        }
        s.clearing = { id: section.id, el, x, y, a, b, distance: field, covered: coveredAt({ x, y, a, b }, cw, ch) };
        el.style.left = `${x - cw / 2}px`;
        el.style.top = `${y - ch / 2 - top - pad - AIR}px`; // from where the section's padding puts it
        top += height;
      }

      const footHeight = snap(vh * 0.5);
      foot.style.height = `${footHeight}px`;
      addStrip(top, footHeight, w);
      for (const s of strips) if (!s.clearing) draw(s, s.base);
      drawFarLayer(w, (top + footHeight) * drift + vh, vh);
    },

    /** Grow whatever is in reach of the scroll position. Returns the id of the section being read, if any. */
    update(y: number, vh: number, calm: boolean) {
      back.style.transform = `translateY(${-y * drift}px)`;
      let current: string | null = null;
      for (const s of strips) {
        const c = s.clearing;
        if (!c) continue;
        if (y > c.y - c.b - vh * 0.5) current = c.id;
        // the land finishes rising a little early; the text fades in only once there is paper under all of it
        const open = opensAt(c, vh), from = open - vh * 0.52, to = open - vh * 0.08;
        const amount = calm ? 1 : seg(y, from, to), shown = calm ? 1 : ease(seg(y, mix(from, to, c.covered), open));
        const near = s.top < y + vh * 1.3 && s.top + s.height > y - vh * 0.3;
        if (s.grown < 0 || near || amount === 0 || amount === 1) grow(s, c, amount);
        c.el.style.opacity = `${shown}`;
        c.el.style.transform = `translateY(${(1 - shown) * RISE}px)`;
      }
      return current;
    },

    /** Scroll position that shows a section fully open. */
    scrollTarget(id: string, vh: number) {
      const c = strips.find((s) => s.clearing?.id === id)?.clearing;
      return c ? Math.max(opensAt(c, vh), Math.min(c.y - vh * 0.52, c.y - c.b - headroom)) : null;
    },
  };
}
