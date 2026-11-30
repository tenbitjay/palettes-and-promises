"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Site-wide behaviour, kept deliberately quiet:
 *   - a new page starts at its top (back/forward and links to a #section keep their own position)
 *   - anything marked data-reveal fades up gently the first time it scrolls into view, staggered among its
 *     siblings; under prefers-reduced-motion it is simply shown
 */
export default function Interactions() {
  const pathname = usePathname();
  const popped = useRef(false);

  useEffect(() => {
    const onPop = () => (popped.current = true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // a refresh always starts at the top, on the word — the browser's habit of putting you back where you were (and
  // any #section left in the address) is dropped. Arriving by a link to a #section still goes to that section.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    let late = 0;
    const top = () => window.scrollTo(0, 0);
    if (nav?.type === "reload") {
      if (window.location.hash) history.replaceState(history.state, "", window.location.pathname + window.location.search);
      top();
      // the browser may still jump to the old #section once everything has loaded: back to the top after that too
      if (document.readyState === "complete") late = window.setTimeout(top, 60);
      else window.addEventListener("load", () => (late = window.setTimeout(top, 60)), { once: true });
    }
    // Safari keeps its own memory of the position despite "manual": leave the page at the top as it unloads
    window.addEventListener("pagehide", top);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener("pagehide", top);
    };
  }, []);

  useEffect(() => {
    if (popped.current) {
      popped.current = false;
      return;
    }
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const arm = () => {
      document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)").forEach((el) => {
        const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.hasAttribute("data-reveal")) : [el];
        el.style.setProperty("--reveal-delay", `${Math.min(sibs.indexOf(el), 6) * 80}ms`);
        if (reduce) el.classList.add("is-in");
        else io.observe(el);
      });
    };
    arm();
    root.classList.add("reveal-ready");
    // content that appears later (filters, client components) gets armed too
    const mo = new MutationObserver(() => arm());
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, [pathname]);

  return null;
}
