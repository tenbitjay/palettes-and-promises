"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { expandInto } from "@/lib/expand";

/** One stop on the wheel: a big frame, a small detail shot, and the caption shown when it reaches the middle. */
export type WheelItem = { key: string; src: string; alt: string; detail: string; title: string; sub: string; href?: string };

const STEP = 0.42; // angle between neighbouring photos on the wheel (radians)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * The gallery as two slow wheels of photos turning with the scroll (after carterogunsola.com):
 * the big frames roll along an arc on the left, small detail shots counter-turn on the right,
 * and whichever photo reaches the middle settles there with its caption between the two.
 * Items with an href open that page (growing to full screen); otherwise onOpen(index) is called.
 */
export default function GalleryWheel({
  items,
  eyebrow = "Gallery · scroll to turn",
  action = "Open gallery",
  onOpen,
  Heading = "h1",
  id,
}: {
  items: WheelItem[];
  eyebrow?: string;
  action?: string;
  onOpen?: (index: number) => void;
  Heading?: "h1" | "h2" | "h3";
  /** Anchor id (on the home page this is #gallery). */
  id?: string;
}) {
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const big = useRef<(HTMLElement | null)[]>([]);
  const small = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const n = items.length;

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

  const c = items[active];

  return (
    <section ref={section} id={id} className="wheel" style={{ height: `${100 + (n - 1) * 55}vh` }} aria-label={eyebrow}>
      <div className="wheel__stage">
        <p className="wheel__eyebrow eyebrow">{eyebrow}</p>

        {items.map((it, i) => {
          const media = <Image src={it.src} alt={it.alt} fill sizes="(max-width: 760px) 80vw, 36vw" />;
          const setRef = (el: HTMLElement | null) => {
            big.current[i] = el;
          };
          return it.href ? (
            <Link
              key={it.key}
              href={it.href}
              ref={setRef}
              className="wheel__card"
              aria-label={`${action}: ${it.title}`}
              data-cursor="Open"
              onClick={(e) => expandInto(e, it.href!, router.push)}
            >
              {media}
            </Link>
          ) : (
            <button key={it.key} type="button" ref={setRef} className="wheel__card" aria-label={`${action}: ${it.title}`} data-cursor="View" onClick={() => onOpen?.(i)}>
              {media}
            </button>
          );
        })}

        {items.map((it, i) => (
          <div
            key={`${it.key}-detail`}
            ref={(el) => {
              small.current[i] = el;
            }}
            className="wheel__detail"
            aria-hidden="true"
          >
            <Image src={it.detail} alt="" fill sizes="14vw" />
          </div>
        ))}

        <div className="wheel__caption" aria-live="polite">
          <span className="wheel__count">
            {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <Heading key={c.key} className="wheel__title">
            {c.title}
          </Heading>
          <p>{c.sub}</p>
          {c.href ? (
            <Link href={c.href} className="btn btn--small" onClick={(e) => expandInto(e, c.href!, router.push)}>
              {action}
            </Link>
          ) : (
            <button type="button" className="btn btn--small" onClick={() => onOpen?.(active)}>
              {action}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
