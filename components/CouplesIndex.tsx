"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Couple } from "@/lib/couples";

/** Where each photo floats around the title (percent of the stage) and how wide it is (vw); depth drives the drift. */
const SPOTS = [
  { x: 5, y: 9, w: 13, r: 1.25, d: 0.6 },
  { x: 24, y: 3, w: 8.5, r: 0.78, d: 1.2 },
  { x: 41, y: 12, w: 10.5, r: 1.2, d: 0.8 },
  { x: 71, y: 5, w: 15, r: 0.72, d: 0.5 },
  { x: 87, y: 34, w: 9.5, r: 1.3, d: 1.1 },
  { x: 3, y: 57, w: 15.5, r: 0.8, d: 0.7 },
  { x: 29, y: 70, w: 9, r: 1.25, d: 1.3 },
  { x: 63, y: 63, w: 13.5, r: 0.75, d: 0.9 },
];

/**
 * Every couple as a photo floating round a centred title (after telhaclarke.com.au's work index).
 * Hover a photo to see whose wedding it is; choose one and it opens out to fill the screen as their
 * personal gallery loads.
 */
export default function CouplesIndex({ couples }: { couples: Couple[] }) {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  // the photos drift against the pointer, each at its own depth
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
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      el.style.setProperty("--mx", x.toFixed(4));
      el.style.setProperty("--my", y.toFixed(4));
      // idle once the photos have caught up with the pointer (and on touch screens, which never move it)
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

  // open out: the chosen photo grows from where it sits to fill the screen, then the couple's page takes over
  const open = (e: React.MouseEvent<HTMLAnchorElement>, c: Couple) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const img = e.currentTarget.querySelector("img");
    if (!img) return;
    e.preventDefault();
    const r = img.getBoundingClientRect();
    const cover = document.createElement("div");
    cover.className = "couples-expand";
    cover.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
    Object.assign(cover.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.appendChild(cover);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => Object.assign(cover.style, { left: "0px", top: "0px", width: "100vw", height: "100vh" })),
    );
    router.prefetch(`/couples/${c.slug}`);
    window.setTimeout(() => {
      router.push(`/couples/${c.slug}`);
      window.setTimeout(() => cover.remove(), 900);
    }, 650);
  };

  const shown = hover === null ? null : couples[hover];

  return (
    <section className="couples-index" aria-labelledby="couples-title">
      <div ref={stage} className="couples-index__stage">
        <div className="couples-index__title" aria-live="polite">
          {shown ? (
            <>
              <h1 id="couples-title">{shown.names}</h1>
              <p>
                {shown.place} · {shown.season}
              </p>
            </>
          ) : (
            <>
              <h1 id="couples-title">
                Our couples<sup>({couples.length})</sup>
              </h1>
              <p>Choose a wedding to open its gallery.</p>
            </>
          )}
        </div>

        <ul className="couples-index__photos">
          {couples.map((c, i) => {
            const s = SPOTS[i % SPOTS.length];
            return (
              <li
                key={c.slug}
                className={hover !== null && hover !== i ? "is-dim" : undefined}
                style={{ "--x": `${s.x}%`, "--y": `${s.y}%`, "--w": `${s.w}vw`, "--r": s.r, "--d": s.d } as React.CSSProperties}
              >
                <Link
                  href={`/couples/${c.slug}`}
                  onClick={(e) => open(e, c)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  <span className="couples-index__frame">
                    <Image src={c.cover.src} alt={c.cover.alt} fill sizes="(max-width: 760px) 45vw, 16vw" />
                  </span>
                  <span className="couples-index__label">
                    <strong>{c.names}</strong>
                    <span>{c.place}</span>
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
