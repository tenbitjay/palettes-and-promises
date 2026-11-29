"use client";

import { useEffect } from "react";

/**
 * Scroll-linked parallax for the content sections (after the-goonies.webflow.io):
 *   [data-zoom="1.3"]  — the element starts zoomed in and settles to 1× as it scrolls through the viewport
 *   [data-speed="0.9"] — the element drifts at its own pace (<1 lags, >1 leads), for layered depth
 *   [data-rise]        — section headings glide up and fade in as they arrive
 * Skipped entirely for people who prefer reduced motion.
 */
export default function ParallaxZoom() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>("[data-zoom]").forEach((el) => {
          gsap.fromTo(
            el,
            { scale: Number(el.dataset.zoom) || 1.25 },
            { scale: 1, ease: "none", scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: true } },
          );
        });
        gsap.utils.toArray<HTMLElement>("[data-speed]").forEach((el) => {
          const speed = Number(el.dataset.speed) || 1;
          gsap.fromTo(
            el,
            { y: (speed - 1) * -160 },
            { y: (speed - 1) * 160, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } },
          );
        });
        gsap.utils.toArray<HTMLElement>("[data-rise]").forEach((el) => {
          gsap.from(el, {
            y: 60,
            opacity: 0,
            scale: 0.96,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 92%", end: "top 55%", scrub: true },
          });
        });
      });
      cleanup = () => ctx.revert();
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);
  return null;
}
