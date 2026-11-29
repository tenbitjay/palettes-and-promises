"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadProgress, markPartial, markReady, markRevealed, onLoadChange } from "@/lib/loading";

const MAX_WAIT = 12000; // never hold anyone longer than this, however slow the connection

/**
 * A white screen with a loading bar and the percentage done. It stays until the opening screen's fonts,
 * photos and 3D are ready, then lifts away and the opening animations begin.
 */
export default function Preloader() {
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const target = useRef(0);

  // no scrolling (and no opening animations) behind the loader
  useLayoutEffect(() => {
    document.documentElement.classList.add("is-loading");
    return () => document.documentElement.classList.remove("is-loading");
  }, []);

  useEffect(() => {
    const t0 = performance.now();
    // fonts and the page's own load event
    document.fonts?.ready.then(() => markReady("fonts"));
    if (!document.fonts) markReady("fonts");
    const onWin = () => markReady("window");
    if (document.readyState === "complete") onWin();
    else window.addEventListener("load", onWin, { once: true });
    // the document itself counts for a little while the rest arrives
    markPartial("window", 0.3);

    const off = onLoadChange(() => {
      target.current = loadProgress();
    });
    target.current = loadProgress();

    let raf = 0;
    let shownNow = 0;
    let last = t0;
    let finishing = false;
    let hard = 0;
    const finish = () => {
      if (finishing) return;
      finishing = true;
      cancelAnimationFrame(raf);
      shownNow = 1;
      setShown(1);
      window.setTimeout(() => {
        setLeaving(true);
        document.documentElement.classList.remove("is-loading");
        markRevealed();
        window.setTimeout(() => setGone(true), 900);
      }, 250);
    };
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(200, now - last);
      last = now;
      const goal = now - t0 > MAX_WAIT ? 1 : target.current;
      // ease towards the real figure (it only ever rises), at the same pace whatever the frame rate
      shownNow += (goal - shownNow) * (1 - Math.exp(-dt / 160));
      if (goal >= 1 && 1 - shownNow < 0.004) return finish();
      setShown(shownNow);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // a backstop that does not depend on animation frames (they stall in background tabs)
    hard = window.setTimeout(finish, MAX_WAIT + 1500);
    return () => {
      off();
      cancelAnimationFrame(raf);
      window.clearTimeout(hard);
      window.removeEventListener("load", onWin);
    };
  }, []);

  if (gone) return null;
  const pct = Math.round(shown * 100);
  return (
    <div className={`preloader${leaving ? " is-leaving" : ""}`} role="status" aria-live="polite" aria-label={`Loading ${pct}%`}>
      <p className="preloader__pct" aria-hidden="true">
        {pct}
        <span>%</span>
      </p>
      <div className="preloader__foot">
        <p className="preloader__name">
          Palettes <span>&amp;</span> Promises
        </p>
        <div className="preloader__bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${shown.toFixed(4)})` }} />
        </div>
      </div>
    </div>
  );
}
