"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { expandInto } from "@/lib/expand";
import { type Project, projectHref } from "@/lib/projects";

/** Where each photo floats round the title (percent of the stage), how wide (vw), its shape (h/w) and drift depth. */
const SPOTS = [
  { x: 3, y: 6, w: 11, r: 1.25, d: 0.6 },
  { x: 17, y: 1, w: 7.5, r: 0.78, d: 1.2 },
  { x: 29, y: 9, w: 9, r: 1.2, d: 0.8 },
  { x: 43, y: 2, w: 7, r: 0.8, d: 1.3 },
  { x: 56, y: 10, w: 9.5, r: 1.15, d: 0.7 },
  { x: 72, y: 3, w: 12, r: 0.72, d: 0.5 },
  { x: 89, y: 16, w: 8.5, r: 1.3, d: 1.1 },
  { x: 2, y: 40, w: 10, r: 0.8, d: 0.9 },
  { x: 15, y: 58, w: 8, r: 1.25, d: 1.2 },
  { x: 79, y: 42, w: 9, r: 0.78, d: 0.8 },
  { x: 89, y: 62, w: 8.5, r: 1.2, d: 1.0 },
  { x: 4, y: 73, w: 12, r: 0.75, d: 0.6 },
  { x: 28, y: 70, w: 9, r: 1.25, d: 1.1 },
  { x: 47, y: 74, w: 7.5, r: 0.8, d: 1.3 },
  { x: 63, y: 66, w: 12, r: 0.72, d: 0.7 },
];

/**
 * Every project as a photo floating round a centred title (after telhaclarke.com.au's "All work" index).
 * Hover a photo to see whose day it was; choose one and it opens out to fill the screen as its gallery loads.
 */
export default function CouplesIndex({
  projects,
  id,
  Heading = "h1",
}: {
  projects: Project[];
  /** Anchor id (on the home page this is #work). */
  id?: string;
  /** h1 on its own page, h2 when it is a section of the home page. */
  Heading?: "h1" | "h2";
}) {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  // the photos drift against the mouse, each at its own depth (idle once caught up; touch screens never move it)
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    const tick = () => {
      raf = 0;
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.09;
      el.style.setProperty("--mx", x.toFixed(4));
      el.style.setProperty("--my", y.toFixed(4));
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.0005) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const shown = hover === null ? null : projects[hover];

  return (
    <section id={id} className="couples-index" aria-labelledby="couples-title">
      <div ref={stage} className="couples-index__stage">
        <div className="couples-index__title" aria-live="polite">
          {shown ? (
            <>
              <p className="eyebrow">{shown.category}</p>
              <Heading id="couples-title">{shown.title}</Heading>
              <p>
                {shown.place} · {shown.season}
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Weddings · Functions · Corporate</p>
              <Heading id="couples-title">
                All work<sup>({projects.length})</sup>
              </Heading>
              <p>Choose a photo to open its gallery.</p>
            </>
          )}
        </div>

        <ul className="couples-index__photos">
          {projects.map((p, i) => {
            const s = SPOTS[i % SPOTS.length];
            return (
              <li
                key={p.slug}
                className={hover === i ? "is-on" : hover !== null ? "is-dim" : undefined}
                style={{ "--x": `${s.x}%`, "--y": `${s.y}%`, "--w": `${s.w}vw`, "--r": s.r, "--d": s.d } as React.CSSProperties}
              >
                <Link
                  href={projectHref(p)}
                  onClick={(e) => expandInto(e, projectHref(p), router.push)}
                  onMouseEnter={() => {
                    setHover(i);
                    router.prefetch(projectHref(p));
                  }}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  data-cursor="Open"
                >
                  <span className="couples-index__frame">
                    <Image src={p.cover.src} alt={p.cover.alt} fill sizes="(max-width: 760px) 45vw, 13vw" />
                  </span>
                  <span className="couples-index__label">
                    <strong>{p.title}</strong>
                    <span>
                      {p.category} · {p.place}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
