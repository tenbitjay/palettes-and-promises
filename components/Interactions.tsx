"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Site-wide interactions, switched on by data attributes so any component (server or client) can opt in:
 *
 *   data-cursor="View"  — the cursor ring grows and shows this label over the element (mouse only)
 *   data-magnetic       — the element leans towards the pointer (mouse only; keep to 1–2 per screen)
 *   data-tilt           — a card tilts towards the pointer with a soft sheen; on touch it presses in
 *   data-reveal         — fades/rises in when scrolled into view, staggered among its siblings
 *
 * Plus a thin reading-progress line at the top. Everything is skipped under prefers-reduced-motion,
 * and the pointer effects only run on devices with a precise pointer (mouse / trackpad).
 */
export default function Interactions() {
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // a new page starts at its top (the fixed header fools Next into thinking it's already in view);
  // the back/forward buttons and links to a #section keep their own position
  const pathname = usePathname();
  const popped = useRef(false);
  useEffect(() => {
    const onPop = () => (popped.current = true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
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
    const fine = window.matchMedia("(pointer: fine)").matches;
    const root = document.documentElement;
    const cleanups: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      window.addEventListener(t, fn as EventListener, opts);
      cleanups.push(() => window.removeEventListener(t, fn as EventListener, opts));
    };

    /* ---------- reading progress */
    let pRaf = 0;
    const progress = () => {
      pRaf = 0;
      const max = root.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? (window.scrollY / max).toFixed(4) : 0})`;
    };
    on("scroll", () => {
      if (!pRaf) pRaf = requestAnimationFrame(progress);
    }, { passive: true });
    progress();

    /* ---------- reveal on scroll (staggered among siblings) */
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
        el.style.setProperty("--reveal-delay", `${Math.min(sibs.indexOf(el), 8) * 70}ms`);
        if (reduce) el.classList.add("is-in");
        else io.observe(el);
      });
    };
    arm();
    root.classList.add("reveal-ready");
    // content that appears later (filters, client components) gets armed too
    const mo = new MutationObserver(() => arm());
    mo.observe(document.body, { childList: true, subtree: true });
    cleanups.push(() => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove("reveal-ready");
    });

    /* ---------- touch: cards press in when tapped */
    const pressStart = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const card = (e.target as Element).closest<HTMLElement>("[data-tilt]");
      card?.classList.add("is-pressed");
    };
    const pressEnd = () => document.querySelectorAll(".is-pressed").forEach((el) => el.classList.remove("is-pressed"));
    on("pointerdown", pressStart, { passive: true });
    on("pointerup", pressEnd, { passive: true });
    on("pointercancel", pressEnd, { passive: true });

    if (reduce || !fine) {
      return () => {
        cleanups.forEach((f) => f());
        cancelAnimationFrame(pRaf);
      };
    }

    /* ---------- cursor ring, magnetic elements, card tilt (mouse only) */
    root.classList.add("has-cursor");
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let cRaf = 0;
    let magnet: HTMLElement | null = null;
    let tilt: HTMLElement | null = null;

    const follow = () => {
      cRaf = 0;
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      if (ring.current) ring.current.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
      if (Math.abs(x - rx) + Math.abs(y - ry) > 0.3) cRaf = requestAnimationFrame(follow);
    };

    const release = (el: HTMLElement | null) => {
      if (el) el.style.transform = "";
    };

    // label + size of the ring for whatever is under the pointer
    const describe = (t: Element | null) => {
      const labelled = t?.closest<HTMLElement>("[data-cursor]") ?? null;
      const clickable = t?.closest("a, button, [role='button'], input, select, textarea, label");
      ring.current?.classList.toggle("is-label", !!labelled);
      ring.current?.classList.toggle("is-hover", !labelled && !!clickable);
      if (label.current) label.current.textContent = labelled?.dataset.cursor ?? "";
    };
    // the page can scroll under a still mouse: look again at what's under it, and let go of any tilted card
    let sRaf = 0;
    const onScrollCheck = () => {
      if (sRaf || x < 0) return;
      sRaf = requestAnimationFrame(() => {
        sRaf = 0;
        describe(document.elementFromPoint(x, y));
        if (tilt) {
          tilt.style.removeProperty("--rx");
          tilt.style.removeProperty("--ry");
          tilt.classList.remove("is-tilting");
          tilt = null;
        }
      });
    };
    on("scroll", onScrollCheck, { passive: true });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!cRaf) cRaf = requestAnimationFrame(follow);
      const t = e.target as Element;

      describe(t);

      // magnetic: lean towards the pointer, never leaving the hit area
      const m = t.closest<HTMLElement>("[data-magnetic]");
      if (m !== magnet) {
        release(magnet);
        magnet = m;
      }
      if (m) {
        const r = m.getBoundingClientRect();
        m.style.transform = `translate3d(${((x - r.left - r.width / 2) * 0.28).toFixed(1)}px, ${((y - r.top - r.height / 2) * 0.28).toFixed(1)}px, 0)`;
      }

      // tilt: rotate towards the pointer and move the sheen under it
      const c = t.closest<HTMLElement>("[data-tilt]");
      if (c !== tilt) {
        if (tilt) {
          tilt.style.removeProperty("--rx");
          tilt.style.removeProperty("--ry");
          tilt.classList.remove("is-tilting");
        }
        tilt = c;
      }
      if (c) {
        const r = c.getBoundingClientRect();
        const px = (x - r.left) / r.width;
        const py = (y - r.top) / r.height;
        c.classList.add("is-tilting");
        c.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
        c.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
        c.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        c.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      }
    };
    const onLeave = () => {
      x = y = -100;
      rx = ry = -100;
      if (ring.current) ring.current.style.transform = "translate3d(-100px, -100px, 0)";
    };
    on("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    cleanups.push(() => document.removeEventListener("mouseleave", onLeave));

    return () => {
      cleanups.forEach((f) => f());
      cancelAnimationFrame(pRaf);
      cancelAnimationFrame(cRaf);
      root.classList.remove("has-cursor");
      release(magnet);
    };
  }, []);

  return (
    <>
      <div ref={bar} className="progress-line" aria-hidden="true" />
      <div ref={ring} className="cursor-ring" aria-hidden="true">
        <span ref={label} />
      </div>
    </>
  );
}
