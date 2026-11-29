"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Couple } from "@/lib/couples";

const STEP = 0.42; // angle between neighbouring photos on the wheel (radians)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * The gallery as two slow wheels of photos turning with the scroll (after carterogunsola.com):
 * the big frames roll along an arc on the left, small detail shots counter-turn on the right,
 * and whichever wedding reaches the middle settles there with its name between the two.
 */
export default function GalleryWheel({ couples }: { couples: Couple[] }) {
  const section = useRef<HTMLElement>(null);
  const big = useRef<(HTMLAnchorElement | null)[]>([]);
  const small = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const n = couples.length;

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const target = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight)) * (n - 1);
    };
    let f = target();
    let on = false;
    let first = true;
    const tick = () => {
      raf = 0;
      const goal = target();
      f += (goal - f) * (reduce ? 1 : 0.09);
      if (Math.abs(goal - f) < 0.0005) f = goal;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const narrow = W < 760;
      const R = H * (narrow ? 0.85 : 0.95);
      const bx = narrow ? W * 0.5 : W * 0.29;
      big.current.forEach((card, i) => {
        if (!card) return;
        const a = (i - f) * STEP;
        const k = Math.abs(a) / STEP;
        const x = bx - R + R * Math.cos(a);
        const y = H * (narrow ? 0.42 : 0.5) + R * Math.sin(a);
        const s = 1 - Math.min(k, 2.4) * 0.26;
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${a.toFixed(4)}rad) scale(${s.toFixed(3)})`;
        card.style.opacity = clamp(2.6 - k).toFixed(3);
        card.style.zIndex = String(100 - Math.round(k * 10));
        card.tabIndex = k < 0.5 ? 0 : -1;
      });
      const sx = W * 0.8;
      small.current.forEach((card, i) => {
        if (!card) return;
        const a = (i - f) * STEP;
        const k = Math.abs(a) / STEP;
        const x = sx + R - R * Math.cos(a);
        const y = H * 0.5 - R * Math.sin(a); // turns the other way
        const s = 1 - Math.min(k, 2.4) * 0.22;
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(-a + 0.12 * Math.sin(i)).toFixed(4)}rad) scale(${s.toFixed(3)})`;
        card.style.opacity = clamp(2.4 - k).toFixed(3);
      });
      const a = Math.round(clamp(f, 0, n - 1));
      setActive((prev) => (prev === a ? prev : a));
      // keep easing only while the wheel is on screen and still moving
      if ((on && f !== goal) || first) raf = requestAnimationFrame(tick);
      first = false;
    };
    const kick = () => {
      if (on && !raf) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      kick();
    });
    io.observe(el);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    raf = requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
    };
  }, [n]);

  const c = couples[active];

  return (
    <section ref={section} className="wheel" style={{ height: `${100 + (n - 1) * 55}vh` }} aria-label="Gallery">
      <div className="wheel__stage">
        <p className="wheel__eyebrow eyebrow">Gallery · scroll to turn</p>

        {couples.map((cp, i) => (
          <Link
            key={cp.slug}
            href={`/couples/${cp.slug}`}
            ref={(el) => {
              big.current[i] = el;
            }}
            className="wheel__card"
            aria-label={`Open ${cp.names}'s gallery`}
          >
            <Image src={cp.cover.src} alt={cp.cover.alt} fill sizes="(max-width: 760px) 80vw, 36vw" />
          </Link>
        ))}

        {couples.map((cp, i) => (
          <div
            key={`${cp.slug}-detail`}
            ref={(el) => {
              small.current[i] = el;
            }}
            className="wheel__detail"
            aria-hidden="true"
          >
            <Image src={cp.photos[0].src} alt="" fill sizes="14vw" />
          </div>
        ))}

        <div className="wheel__caption" aria-live="polite">
          <span className="wheel__count">
            {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <h1 key={c.slug}>{c.names}</h1>
          <p>
            {c.place} · {c.season}
          </p>
          <Link href={`/couples/${c.slug}`} className="btn btn--small">
            Open gallery
          </Link>
        </div>
      </div>
    </section>
  );
}
