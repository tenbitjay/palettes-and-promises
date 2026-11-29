"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Couple } from "@/lib/couples";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Calls `fn(progress)` each frame while the element is on screen (0 as its top enters → 1 after `span` screens). */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>, fn: (q: number) => void, span = 1) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let on = false;
    const tick = () => {
      const r = el.getBoundingClientRect();
      fn(clamp((window.innerHeight - r.top) / (window.innerHeight * span)));
      if (on) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    tick();
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref, fn, span]);
}

const STATEMENT =
  "We plan weddings, then photograph and film them — one team from the first call to the last frame. Every ritual honoured, every family welcomed, every small moment kept, so that on the day all you have to do is be there.";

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
        <p className="eyebrow">Palettes &amp; Promises · Weddings, photography &amp; film</p>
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
export function Films({ couples }: { couples: Couple[] }) {
  const [feature, ...rest] = couples;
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
          <h2 id="films-title">Your day, as a short film.</h2>
        </div>
        <p>Cinematic wedding films with your own vows, voices and music — a feature film, a teaser and a same-day edit for the reception.</p>
      </div>
      <div className="films__grid">
        <Link href={`/couples/${feature.slug}`} className="film film--feature">
          <span className="film__poster">
            <Image src={feature.cover.src} alt={feature.cover.alt} fill sizes="(max-width: 760px) 100vw, 62vw" data-zoom="1.12" />
            {play}
          </span>
          <span className="film__meta">
            <strong>{feature.names}</strong>
            <span>
              {feature.place} · Feature film
            </span>
          </span>
        </Link>
        <ul className="films__list">
          {rest.map((c) => (
            <li key={c.slug}>
              <Link href={`/couples/${c.slug}`} className="film">
                <span className="film__poster">
                  <Image src={c.cover.src} alt={c.cover.alt} fill sizes="(max-width: 760px) 100vw, 28vw" />
                  {play}
                </span>
                <span className="film__meta">
                  <strong>{c.names}</strong>
                  <span>{c.place} · Teaser</span>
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

/** A quiet two-column list of weddings: the label stays put on the left, big cards scroll by on the right (after vansitaaddanki.com). */
export function SelectedWeddings({ couples }: { couples: Couple[] }) {
  return (
    <section id="weddings" className="selected" aria-labelledby="selected-title">
      <div className="selected__aside">
        <p className="eyebrow">Selected weddings</p>
        <h2 id="selected-title">Real days, kept beautifully.</h2>
        <p>Each wedding opens into the couple&rsquo;s own gallery — the photographs, the film and the story of the day.</p>
        <p className="selected__links">
          <Link href="/couples">All couples →</Link>
          <Link href="/gallery">Gallery →</Link>
        </p>
      </div>
      <ul className="selected__list">
        {couples.map((c) => (
          <li key={c.slug}>
            <Link href={`/couples/${c.slug}`} className="selected__card">
              <span className="selected__img">
                <Image src={c.cover.src} alt={c.cover.alt} fill sizes="(max-width: 760px) 100vw, 60vw" data-zoom="1.12" />
              </span>
              <span className="selected__meta">
                <strong>{c.names}</strong>
                <span>
                  {c.place} · {c.season}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
