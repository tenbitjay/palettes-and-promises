"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Project } from "@/lib/projects";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * The couple's cover photo held full screen while their story slides past (after telhaclarke.com.au):
 * first their names, then the chapter titles drift across in a row — the current one bright —
 * with a few words about each in the corner.
 */
export default function CoupleChapters({ project: couple }: { project: Project }) {
  const section = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);
  const n = couple.chapters.length;

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const rawP = () => {
      const r = el.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    };
    let shown = rawP();
    let on = false;
    let first = true;
    const tick = () => {
      raf = 0;
      const target = rawP();
      shown += (target - shown) * (reduce ? 1 : 0.12);
      if (Math.abs(target - shown) < 0.0003) shown = target;
      const p = shown;
      // 0 → 0.18: the names; then the chapters, one after another
      const intro = clamp(p / 0.18);
      if (names.current) {
        names.current.style.opacity = (1 - intro).toFixed(3);
        names.current.style.transform = `translateY(${(-intro * 8).toFixed(2)}vh)`;
      }
      const c = clamp((p - 0.16) / 0.8) * (n - 1); // fractional chapter index
      if (row.current) {
        row.current.style.opacity = clamp((p - 0.1) / 0.08).toFixed(3);
        const items = row.current.children as HTMLCollectionOf<HTMLElement>;
        const head = items[0];
        const step = head ? head.offsetWidth + 64 : 400;
        row.current.style.transform = `translateX(${(-c * step).toFixed(1)}px)`;
      }
      if (img.current) img.current.style.transform = `scale(${(1.08 - p * 0.08).toFixed(4)})`;
      const a = p < 0.12 ? -1 : Math.round(c);
      setActive((prev) => (prev === a ? prev : a));
      if ((on && shown !== target) || first) raf = requestAnimationFrame(tick);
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

  return (
    <section ref={section} className="couple-story" style={{ height: `${120 + n * 70}vh` }} aria-label={`The story of ${couple.title}`}>
      <div className="couple-story__stage">
        <div ref={img} className="couple-story__img">
          <Image src={couple.cover.src} alt={couple.cover.alt} fill priority sizes="100vw" />
        </div>
        <div className="couple-story__shade" aria-hidden="true" />

        <div ref={names} className="couple-story__names">
          <p className="eyebrow">
            {couple.category} · {couple.place} · {couple.season}
          </p>
          <h1>{couple.title}</h1>
        </div>

        <div className="couple-story__track" aria-hidden={active < 0}>
          <div ref={row} className="couple-story__row" style={{ opacity: 0 }}>
            {couple.chapters.map((ch, i) => (
              <h2 key={ch.title} className={i === active ? "is-on" : undefined}>
                {ch.title}
              </h2>
            ))}
          </div>
        </div>

        <div className="couple-story__text" aria-live="polite">
          {active >= 0 && (
            <>
              <span className="couple-story__count">
                {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
              </span>
              <p key={active}>{couple.chapters[active].text}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
