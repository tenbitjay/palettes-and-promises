"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { bloomState } from "./BloomScene";

// three.js only downloads after first paint
const BloomScene = dynamic(() => import("./BloomScene"), { ssr: false });

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Opening screen (after vansitaaddanki.com): a soft pastel sky, the studio's name sliding by in giant letters,
 * and a bouquet of roses growing up into the frame — it blooms as you scroll, before the white panel rises over it.
 */
export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const [three, setThree] = useState<"no" | "yes" | "narrow">("no");

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo(0, 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gl = false;
    try {
      const c = document.createElement("canvas");
      gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {}
    if (!reduce && gl) setThree(window.innerWidth < 760 ? "narrow" : "yes");
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const tick = () => {
      const r = el.getBoundingClientRect();
      const p = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      bloomState.p = p;
      if (copy.current) {
        copy.current.style.opacity = (1 - clamp01(p * 2.2)).toFixed(3);
        copy.current.style.transform = `translateY(${(-p * 10).toFixed(2)}vh)`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const name = "Palettes & Promises ";
  return (
    <section ref={section} className="hero" aria-label="Palettes & Promises">
      <div className="hero__stage">
        <div className="hero__sky" aria-hidden="true" />
        <div className="hero__name" aria-hidden="true">
          <div>
            <span>{name}</span>
            <span>{name}</span>
            <span>{name}</span>
            <span>{name}</span>
          </div>
        </div>

        {three !== "no" && <BloomScene narrow={three === "narrow"} />}

        <div ref={copy} className="hero__copy">
          <h1>
            Weddings, photographed &amp; filmed the way you&rsquo;ll remember them.
          </h1>
          <p>Planning, photography and film for weddings across India and Australia.</p>
          <div className="hero__actions">
            <Link href="/#enquire" className="btn">
              Plan your wedding
            </Link>
            <Link href="/#films" className="btn btn--ghost">
              Watch our films
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
