"use client";

import { useEffect, useRef } from "react";
import { BOX, GRAIN_PATH, LETTERS } from "@/lib/scene/wordmark";
import { mountScene } from "@/lib/scene/scene";

// The drawing layers around the page's text. Everything that moves is handled by mountScene.
export default function Scene({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => mountScene(root.current!), []);

  return (
    <div ref={root} className="scene">
      <noscript>
        <style>{`.scene .caption,.scene .tabs{visibility:visible;position:static}.scene section{min-height:0;padding:24px}.scene article{position:static;opacity:1}.scene .hero{height:0}.scene .sr-only{position:static;width:auto;height:auto;clip-path:none}`}</style>
      </noscript>
      <div className="sky" aria-hidden="true"><svg data-part="back" /></div>
      <div className="land" data-part="land" aria-hidden="true" />
      <div className="bar" data-part="bar" />
      <svg className="mark" data-part="mark" viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} aria-hidden="true">
        {LETTERS.map(([letter], i) => <text key={i} data-part="letter">{letter}</text>)}
        <path data-part="grain" d={GRAIN_PATH} />
      </svg>
      {children}
    </div>
  );
}
