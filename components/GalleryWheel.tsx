"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { expandInto } from "@/lib/expand";
import Lightbox from "./Lightbox";

/** One stop on the wheel: a big frame, a small detail shot, and the caption shown when it reaches the middle. */
export type WheelItem = { key: string; src: string; alt: string; detail: string; title: string; sub: string; href?: string };

const STEP = 0.42; // angle between neighbouring photos on the wheel (radians)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The gallery as two wheels of photos (after carterogunsola.com): big frames roll along an arc on the left,
 * small detail shots counter-turn on the right, and whichever photo reaches the middle settles there with its
 * caption between the two.
 *
 * - Scroll mode (default): the wheels turn with the scroll. Pointing at a photo zooms it up to fit the screen;
 *   on a phone, tapping a photo opens it fitted to the screen.
 * - Auto mode: every second or two the wheel spins to a random photo, slowing to a stop like a real wheel.
 *   Resting the mouse on it stops it; pointing at a photo zooms that photo up to fit the screen. On a phone,
 *   tapping a photo opens it fitted to the screen. Previous / pause / next buttons are always there.
 */
export default function GalleryWheel({
  items,
  eyebrow = "Gallery · scroll to turn",
  action = "Open gallery",
  onOpen,
  Heading = "h1",
  id,
  auto = false,
  rise = false,
}: {
  items: WheelItem[];
  eyebrow?: string;
  action?: string;
  onOpen?: (index: number) => void;
  Heading?: "h1" | "h2" | "h3";
  /** Anchor id (on the home page this is #gallery). */
  id?: string;
  /** Spin on its own to a random photo every second or two (instead of turning with the scroll). */
  auto?: boolean;
  /** Rise over the section before it as a rounded panel (on the home page, over the opening screen). */
  rise?: boolean;
}) {
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const big = useRef<(HTMLElement | null)[]>([]);
  const small = useRef<(HTMLDivElement | null)[]>([]);
  const ctl = useRef({ goal: 0, hover: false, zoom: -1, paused: false, kick: () => {} });
  const lastPointer = useRef<string>("mouse");
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const n = items.length;
  ctl.current.paused = paused;

  // people who prefer reduced motion get a still wheel they turn with the buttons
  useEffect(() => {
    if (auto && window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, [auto]);

  useEffect(() => {
    const el = section.current;
    const st = stage.current;
    if (!el || !st) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = ctl.current;
    let raf = 0;
    const target = () => {
      if (auto) return c.goal;
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight)) * (n - 1);
    };
    let f = target();
    let zt = 0; // zoom progress of the photo under the mouse
    let zi = -1;
    let on = false;
    let first = true;

    const tick = () => {
      raf = 0;
      const goal = target();
      f += (goal - f) * (reduce ? 1 : auto ? 0.075 : 0.09);
      if (Math.abs(goal - f) < 0.0005) f = goal;
      if (c.zoom >= 0) zi = c.zoom;
      const zTarget = c.zoom >= 0 ? 1 : 0;
      zt += (zTarget - zt) * (reduce ? 1 : 0.16);
      if (Math.abs(zTarget - zt) < 0.002) zt = zTarget;
      if (zt === 0) zi = -1;

      const W = st.clientWidth;
      const H = st.clientHeight;
      const narrow = W < 760;
      const R = H * (narrow ? 0.85 : 0.95);
      const bx = narrow ? W * 0.5 : W * 0.29;
      big.current.forEach((card, i) => {
        if (!card) return;
        let a = (i - f) * STEP;
        const k = Math.abs(a) / STEP;
        let x = bx - R + R * Math.cos(a);
        let y = H * (narrow ? 0.42 : 0.5) + R * Math.sin(a);
        let s = 1 - Math.min(k, 2.4) * 0.26;
        let op = clamp(2.6 - k);
        let z = 100 - Math.round(k * 10);
        if (i === zi && zt > 0) {
          // the photo under the mouse grows to fit the screen, level and centred
          const fit = Math.min((W * 0.86) / card.offsetWidth, (H * 0.8) / card.offsetHeight);
          x = lerp(x, W / 2, zt);
          y = lerp(y, H / 2, zt);
          a = lerp(a, 0, zt);
          s = lerp(s, fit, zt);
          op = 1;
          z = 1000;
        } else op *= 1 - 0.8 * zt;
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${a.toFixed(4)}rad) scale(${s.toFixed(3)})`;
        card.style.opacity = op.toFixed(3);
        card.style.zIndex = String(z);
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
        card.style.opacity = (clamp(2.4 - k) * (1 - 0.8 * zt)).toFixed(3);
      });
      if (caption.current) caption.current.style.opacity = (1 - zt).toFixed(3);
      const a = ((Math.round(f) % n) + n) % n;
      setActive((prev) => (prev === a ? prev : a));
      // keep animating only while on screen and something is still moving
      const moving = f !== goal || (zt !== 0 && zt !== 1);
      if ((on && moving) || first) raf = requestAnimationFrame(tick);
      first = false;
    };
    const kick = () => {
      if (on && !raf) raf = requestAnimationFrame(tick);
    };
    c.kick = kick;
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      kick();
    });
    io.observe(el);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    raf = requestAnimationFrame(tick);

    // auto mode: spin to a random photo every 1.2–2.1 s while visible, not hovered and not paused
    let timer = 0;
    const spin = () => {
      if (on && !c.hover && !c.paused && !reduce && !document.hidden) {
        const cur = Math.round(c.goal);
        let next = cur;
        while (next === cur) next = Math.floor(Math.random() * n);
        c.goal = next;
        kick();
      }
      timer = window.setTimeout(spin, 1200 + Math.random() * 900);
    };
    if (auto) timer = window.setTimeout(spin, 1400);

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [n, auto]);

  const step = (d: number) => {
    ctl.current.goal = (((Math.round(ctl.current.goal) + d) % n) + n) % n;
    ctl.current.kick();
  };
  const zoomTo = (i: number) => {
    ctl.current.zoom = i;
    ctl.current.kick();
  };
  // a tap on a phone opens the photo fitted to the screen; a click with the mouse opens the gallery
  const onCardClick = (e: React.MouseEvent<HTMLElement>, i: number) => {
    if (lastPointer.current !== "mouse") {
      e.preventDefault();
      setViewer(i);
      return;
    }
    const it = items[i];
    if (it.href) expandInto(e as React.MouseEvent<HTMLAnchorElement>, it.href, router.push);
    else onOpen?.(i);
  };

  const c = items[active];

  return (
    <section
      ref={section}
      id={id}
      className={`wheel${auto ? " wheel--auto" : ""}${rise ? " wheel--rise" : ""}`}
      style={{ height: auto ? undefined : `${100 + (n - 1) * 55}vh` }}
      aria-label={eyebrow}
      aria-roledescription={auto ? "carousel" : undefined}
    >
      <div
        ref={stage}
        className="wheel__stage"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") ctl.current.hover = true;
        }}
        onPointerLeave={() => {
          ctl.current.hover = false;
          zoomTo(-1);
        }}
        onPointerDown={(e) => (lastPointer.current = e.pointerType)}
      >
        <p className="wheel__eyebrow eyebrow">{eyebrow}</p>

        {items.map((it, i) => {
          const media = <Image src={it.src} alt={it.alt} fill sizes="(max-width: 760px) 80vw, 60vw" />;
          const setRef = (el: HTMLElement | null) => {
            big.current[i] = el;
          };
          const hover = {
            onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && zoomTo(i),
            onPointerLeave: (e: React.PointerEvent) => e.pointerType === "mouse" && zoomTo(-1),
          };
          return it.href ? (
            <Link
              key={it.key}
              href={it.href}
              ref={setRef}
              className="wheel__card"
              aria-label={`${action}: ${it.title}`}
              data-cursor="Open"
              onClick={(e) => onCardClick(e, i)}
              {...hover}
            >
              {media}
            </Link>
          ) : (
            <button
              key={it.key}
              type="button"
              ref={setRef}
              className="wheel__card"
              aria-label={`${action}: ${it.title}`}
              data-cursor="View"
              onClick={(e) => onCardClick(e, i)}
              {...hover}
            >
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

        <div ref={caption} className="wheel__caption" aria-live={paused || !auto ? "polite" : "off"}>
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
          {auto && (
            <div className="wheel__controls">
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? "Play the wheel" : "Pause the wheel"}>
                {paused ? (
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
                  </svg>
                )}
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next photo">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {viewer !== null && (
        <Lightbox
          photos={items.map((it) => ({ src: it.src, alt: it.alt, caption: `${it.title} · ${it.sub}`, href: it.href }))}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
          title="Gallery"
        />
      )}
    </section>
  );
}
