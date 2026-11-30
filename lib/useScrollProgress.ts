"use client";

import { useEffect } from "react";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Calls `fn(q)` as the page scrolls past an element: q runs 0 → 1 from when the element's top meets `start`
 * (a fraction of the screen height from the top: 1 = the bottom edge) until it has moved `span` screens further.
 * At most once a frame, and asleep while the element is off screen.
 */
export function useScrollProgress(ref: React.RefObject<HTMLElement | null>, fn: (q: number) => void, span = 1, start = 1) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let on = true;
    let last = -1;
    const update = () => {
      raf = 0;
      const top = el.getBoundingClientRect().top;
      const q = clamp((window.innerHeight * start - top) / (window.innerHeight * span));
      if (Math.abs(q - last) < 0.0005) return;
      last = q;
      fn(q);
    };
    const onScroll = () => {
      if (on && !raf) raf = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on) onScroll();
    });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
    // fn is expected to be stable in intent; re-subscribing on every render is not needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, span, start]);
}

/** True when the visitor has asked their device for less motion (checked on the client only). */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
