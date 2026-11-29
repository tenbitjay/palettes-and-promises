"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { type Project, projectHref } from "@/lib/projects";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * Calls `fn(progress)` when the page scrolls while the element is on screen (0 as its top enters → 1 after
 * `span` screens) — at most once a frame, and never while it is off screen.
 */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>, fn: (q: number) => void, span = 1) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let on = false;
    let last = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const q = clamp((window.innerHeight - r.top) / (window.innerHeight * span));
      if (q === last) return;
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
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ref, fn, span]);
}

const STATEMENT =
  "We photograph and film the days people remember — weddings, family functions and corporate events. Quietly, carefully, with an eye for the moment in between, so that all you have to do is be there.";

/**
 * A white panel with a soft curved top rises over the opening screen; its words darken one by one
 * as you read down (after savvia.es).
 */
export function Intro() {
  const section = useRef<HTMLElement>(null);
  const curve = useRef<SVGSVGElement>(null);
  const words = useRef<HTMLSpanElement[]>([]);
  const list = STATEMENT.split(" ");
  const onScroll = useRef((q: number) => {
    if (curve.current) curve.current.style.transform = `scaleY(${(1 - clamp(q * 1.5) * 0.8).toFixed(3)})`;
    const lit = clamp((q - 0.3) / 0.75) * (list.length + 2);
    words.current.forEach((w, i) => w && w.classList.toggle("is-lit", i < lit));
  }).current;
  useScrollProgress(section, onScroll, 1.2);

  return (
    <section ref={section} className="intro" aria-label="About us">
      <svg ref={curve} className="intro__curve" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,20 C24,1 76,1 100,20 Z" />
      </svg>
      <div className="intro__inner">
        <p className="eyebrow">Palettes &amp; Promises · Photography &amp; film</p>
        <p className="intro__statement">
          {list.map((w, i) => (
            <span
              key={i}
              ref={(el) => {
                if (el) words.current[i] = el;
              }}
            >
              {w}{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

/** Films: one feature film large, a few more beside it. Placeholder posters until the real films are cut. */
export function Films({ projects }: { projects: Project[] }) {
  const [feature, ...rest] = projects;
  const play = (
    <span className="film__play" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22">
        <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
      </svg>
    </span>
  );
  return (
    <section id="films" className="section films" aria-labelledby="films-title">
      <div className="films__head">
        <div>
          <p className="eyebrow">Films</p>
          <h2 id="films-title">Every event, as a short film.</h2>
        </div>
        <p>Cinematic films with real voices and music — feature films and teasers for weddings, highlight reels and same-day edits for events and brands.</p>
      </div>
      <div className="films__grid">
        <Link href={projectHref(feature)} className="film film--feature" data-tilt data-cursor="Play">
          <span className="film__poster">
            <Image src={feature.cover.src} alt={feature.cover.alt} fill sizes="(max-width: 760px) 100vw, 62vw" data-zoom="1.12" />
            {play}
          </span>
          <span className="film__meta">
            <strong>{feature.title}</strong>
            <span>
              {feature.place} · {feature.category === "Weddings" ? "Feature film" : "Highlight film"}
            </span>
          </span>
        </Link>
        <ul className="films__list">
          {rest.map((c) => (
            <li key={c.slug}>
              <Link href={projectHref(c)} className="film" data-tilt data-cursor="Play">
                <span className="film__poster">
                  <Image src={c.cover.src} alt={c.cover.alt} fill sizes="(max-width: 760px) 100vw, 28vw" />
                  {play}
                </span>
                <span className="film__meta">
                  <strong>{c.title}</strong>
                  <span>{c.place} · {c.category === "Weddings" ? "Teaser" : "Highlight film"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <p className="films__note">Placeholder stills — the films themselves are added once they&rsquo;re delivered.</p>
    </section>
  );
}
