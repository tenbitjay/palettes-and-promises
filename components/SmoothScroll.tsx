"use client";

import { useEffect } from "react";

/**
 * Smooth scrolling (Lenis), driven by GSAP's ticker so ScrollTrigger and Lenis move in the same frame — the pinned,
 * scrubbed opening stays glued to the scroll. Links to #sections glide there too. Off under reduced motion, and on
 * touch screens Lenis leaves the native (already smooth) scrolling alone.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop = () => {};
    let cancelled = false;
    (async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -48 } });
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      stop = () => {
        gsap.ticker.remove(raf);
        lenis.destroy();
      };
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, []);
  return null;
}
