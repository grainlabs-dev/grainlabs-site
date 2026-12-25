import { clamp, ease, mix, seg } from "./math";
import { createPaddies } from "./paddies";
import { BASELINE, BOX, createWordmark, DURATION, FONT_SIZE, INK, taglineOpacity } from "./wordmark";

// Scrolling docks the wordmark, tagline, date and tabs into a header. All sizes in px unless noted.
const TRAVEL = 0.9; // share of a screen height the move takes
const LINE = 38; // baseline of the docked header
const DOCKED_SIZE = 34; // wordmark font size once docked
const HEADER = 60; // height of the docked header, for one row
const TAGLINE_BASELINE = 652; // where the tagline starts, in wordmark units

type Caption = { el: HTMLElement; base: number; width: number; docked: number };

/** Distance from the top of the window to an element's text baseline. */
function baseline(el: Element) {
  const probe = document.createElement("b");
  probe.style.cssText = "display:inline-block;width:0;height:0";
  el.prepend(probe);
  const y = probe.getBoundingClientRect().bottom;
  probe.remove();
  return y;
}

/** Wire up the page. Returns a function that undoes it. */
export function mountScene(root: HTMLElement): () => void {
  const part = <T extends Element | null = HTMLElement>(name: string) => root.querySelector(`[data-part="${name}"]`) as T;
  const parts = <T extends Element = HTMLElement>(name: string) => [...root.querySelectorAll<T>(`[data-part="${name}"]`)];

  const tagline = part<HTMLElement | null>("tagline"), established = part<HTMLElement | null>("established"); // both optional
  const tabs = part("tabs"), bar = part("bar");
  const mark = part<SVGSVGElement>("mark"), sections = parts("section"), links = [...tabs.querySelectorAll("a")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(pointer: coarse)").matches;
  const poseWordmark = createWordmark(part<SVGPathElement>("grain"), parts<SVGTextElement>("letter"));
  const paddies = createPaddies(
    { land: part("land"), back: part<SVGSVGElement>("back"), hero: part("hero"), foot: part("foot"), sections },
    calm ? 1 : 0.6, // how fast the back layer scrolls, relative to the page
  );

  const cleanup = new AbortController(), { signal } = cleanup;
  let frame = 0, time = 0, built = { w: 0, h: 0 };
  let m: ReturnType<typeof measure>, glide: Animation | undefined;

  function measureCaption(el: HTMLElement, size: number, dockedSize: number, maxWidth = Infinity): Caption {
    el.style.transform = "none";
    el.style.fontSize = `${size}px`;
    if (el.offsetWidth > maxWidth) el.style.fontSize = `${(size *= maxWidth / el.offsetWidth)}px`;
    return { el, base: baseline(el), width: el.offsetWidth, docked: Math.min(1, dockedSize / size) };
  }

  /** Sizes that only change with the window, the fonts or the text. */
  function measure() {
    const w = document.documentElement.clientWidth, h = innerHeight, u = Math.min(w / 1600, h / 1000);
    const markScale = Math.min(Math.max(w / 1600, Math.min(w, 560) / 900), h / 1000);
    const pad = Math.max(80 * u, 20), narrow = w < 760;
    const note = tagline && measureCaption(tagline, Math.max(30.4 * markScale, 13), 15, w - 40);
    const est = established && measureCaption(established, Math.max(22.4 * u, 11), 12);
    if (note && !narrow) note.docked = Math.min(note.docked, (w / 2 - 85 - pad) / note.width); // stay clear of the docked wordmark

    // Tabs share the captions' baseline and right margin (12px is the tab's own padding)
    tabs.style.transform = "none";
    const drop = links.length ? LINE - baseline(links[0].firstElementChild!) : 0;
    tabs.style.transform = `translate(${12 - pad}px,${drop}px)`;
    const tabsWidth = tabs.offsetWidth - 24;
    // does the date fit between the docked wordmark and the tabs?
    const estFits = !!est && !narrow && w - pad - tabsWidth - 32 - est.width * est.docked >= w / 2 + 90;

    // The wordmark docks in the centre, or on the left if the tabs need the room, or below them as a last resort
    const small = Math.min(markScale, DOCKED_SIZE / FONT_SIZE), tabsLeft = w - pad - tabsWidth - 16;
    const centred = w / 2 + (INK.right - 800) * small <= tabsLeft || (!!note && !narrow);
    const stacked = !centred && pad + (INK.right - INK.left) * small > tabsLeft;
    const dockX = centred || stacked ? w / 2 : pad + (800 - INK.left) * small, row = stacked ? 40 : 0;
    mark.style.width = `${BOX.w * markScale}px`;
    mark.style.height = `${BOX.h * markScale}px`;
    const header = HEADER + row + (note && narrow ? 24 : 0);
    return { w, h, u, markScale, small, dockX, row, header, pad, narrow, note, est, tabsWidth, estFits };
  }

  /** Where the wordmark sits once it is e of the way to the header. */
  function markAt(e: number) {
    const { w, h, markScale, small, dockX, row } = m, k = mix(markScale, small, e);
    const cx = mix(w / 2, dockX, e), cy = mix(h / 2, LINE + row - (BASELINE - 500) * small, e);
    return `translate(${cx + (BOX.x - 800) * k}px,${cy + (BOX.y - 500) * k}px) scale(${k / markScale})`;
  }

  /** On touch screens, let the browser tie the wordmark to the scroll itself: it stays smooth while the paddies redraw. */
  function glideMark() {
    glide?.cancel();
    glide = undefined;
    const Timeline = (window as { ScrollTimeline?: new (options: object) => AnimationTimeline }).ScrollTimeline;
    if (!touch || !Timeline || !("rangeStart" in Animation.prototype)) return;
    const transform = Array.from({ length: 41 }, (_, i) => markAt(ease(i / 40)));
    glide = mark.animate({ transform }, {
      fill: "both", timeline: new Timeline({ source: document.documentElement, axis: "block" }),
      rangeStart: "0px", rangeEnd: `${TRAVEL * m.h}px`,
    } as KeyframeAnimationOptions);
  }

  /** Place everything for the current scroll position. */
  function layout() {
    const { w, h, u, markScale, dockX, row, header, pad, narrow, note, est, tabsWidth, estFits } = m;
    const y = Math.max(0, scrollY), p = clamp(y / (TRAVEL * h)), e = ease(p);

    const current = paddies.update(y, h, calm);
    for (const a of links) {
      if (a.hash === `#${current}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    }

    if (!glide) mark.style.transform = markAt(e);

    // The tagline starts centred under the wordmark. It docks at the left of the header along a quarter
    // ellipse, (cos(-t), sin(-t)) for t from PI/2 to PI: left first, out of the way, then up.
    if (note) {
      const s = mix(1, note.docked, e), y0 = h / 2 + (TAGLINE_BASELINE - 500) * markScale;
      let x: number, line: number;
      if (narrow) {
        // no room beside the tabs on phones: stay under the wordmark
        x = mix((w - note.width) / 2, dockX < w / 2 ? pad : (w - note.width * s) / 2, e);
        line = mix(y0, LINE + row + 24, e);
      } else {
        const t = (Math.PI / 2) * (1 + e), x0 = (w - note.width) / 2;
        x = x0 + (x0 - pad) * Math.cos(-t);
        line = LINE - (y0 - LINE) * Math.sin(-t);
      }
      note.el.style.transform = `translate(${x}px,${line - note.base * s}px) scale(${s})`;
      note.el.style.opacity = `${taglineOpacity(time)}`;
    }

    // The date docks beside the tabs, or fades out if there is no room
    if (est) {
      const q = mix(1, est.docked, e), side = estFits ? (tabsWidth + 32) * ease(seg(p, 0.45, 0.95)) : 0;
      est.el.style.transform = `translate(${-pad - side}px,${mix(h - Math.max(83 * u, 72), LINE, e) - est.base * q}px) scale(${q})`;
      est.el.style.opacity = `${estFits ? 1 : 1 - ease(seg(e, 0.16, 0.3))}`;
    }

    // Soft blur, so content stays clear of the header
    bar.style.height = `${header + 40}px`;
    bar.style.opacity = `${ease(seg(p, 0.75, 1))}`;
    bar.style.visibility = p > 0.75 ? "" : "hidden"; // a blur costs time even when it is see-through
  }

  const texts = [tagline, established, tabs, ...sections.map((s) => s.querySelector("article"))].filter((el) => el !== null);
  const textSize = () => texts.map((el) => `${el.offsetWidth}x${el.offsetHeight}`).join();
  let builtFor = "";

  function refresh(rebuild = false) {
    // ignore small height changes, such as phone address bars sliding away
    const resized = document.documentElement.clientWidth !== built.w || Math.abs(innerHeight - built.h) >= 130;
    if (touch && !rebuild && !resized) return;
    m = measure();
    if (rebuild || resized) {
      built = { w: m.w, h: m.h };
      paddies.build(m.w, m.h, m.header);
    }
    glideMark();
    builtFor = textSize();
    layout();
  }

  function goTo(id: string, smooth: boolean) {
    const top = paddies.scrollTarget(id, innerHeight);
    if (top !== null) scrollTo({ top, behavior: smooth && !calm ? "smooth" : "instant" });
    return top !== null;
  }

  function play() {
    const start = performance.now();
    const tick = (now: number) => {
      time = Math.min(DURATION, Math.max(0, (now - start) / 1000));
      poseWordmark(time);
      layout();
      if (time < DURATION) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  document.fonts.ready.then(() => {
    if (signal.aborted) return;
    if (calm) time = DURATION;
    poseWordmark(time);
    refresh(true);
    root.dataset.ready = "";
    if (location.hash) goTo(location.hash.slice(1), false);

    addEventListener("scroll", layout, { passive: true, signal });
    addEventListener("resize", () => refresh(), { signal });
    addEventListener("hashchange", () => goTo(location.hash.slice(1), false), { signal });
    tabs.addEventListener("click", (event) => {
      const link = (event.target as Element).closest("a");
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (goTo(link.hash.slice(1), true)) {
        event.preventDefault();
        history.replaceState(null, "", link.hash); // shareable, without filling up the Back button
      }
    }, { signal });

    // Re-measure when the text changes size, e.g. while editing app/page.tsx
    const observer = new ResizeObserver(() => { if (textSize() !== builtFor) refresh(true); });
    for (const el of texts) observer.observe(el);
    signal.addEventListener("abort", () => observer.disconnect());

    if (!calm) play();
  });

  return () => {
    cleanup.abort();
    cancelAnimationFrame(frame);
    glide?.cancel();
    delete root.dataset.ready;
  };
}
