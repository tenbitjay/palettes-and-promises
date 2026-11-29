"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { markReady } from "@/lib/loading";
import AisleVeil from "./AisleVeil";
import ForestFrame from "./ForestFrame";
import PhotoDepth from "./PhotoDepth";
import { heroState } from "./state";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
/** 0 → 1 as the scroll progress p moves from a to b, eased at both ends */
const phase = (p: number, a: number, b: number) => smooth((p - a) / (b - a));

/** Heart-shaped flower arches over a long path (Unsplash, rfsY03Stekw): the aisle you walk down. */
const AISLE = { large: asset("/images/experiences/heart-arches.jpg"), small: asset("/images/experiences/heart-arches-1280.jpg") };
/** where the path vanishes in that photo, as fractions from its top-left */
const AISLE_FOCUS: [number, number] = [0.5, 0.6];

const HEADLINE = "Every moment, photographed and filmed the way you’ll remember it.";

/*
 * The scroll story, as fractions of the opening screen's scroll:
 *   0.00–0.06  the hint fades                       (hint)
 *   0.02–0.34  the heart in the veil opens           (open)
 *   0.18–0.82  you walk down the aisle: the garden draws closer, the leaves part and fade   (walk)
 *   0.60–0.80  the headline and buttons arrive, word by word   (title)
 * After that the gallery panel rises over it.
 */
const BEATS = { hint: [0, 0.06], open: [0.02, 0.34], walk: [0.18, 0.82], title: [0.6, 0.8] } as const;

/**
 * Opening screen, "Down the aisle": an ivory veil with a glowing heart-shaped window onto an aisle of heart-shaped
 * flower arches. Scroll
 * and the heart opens, you walk down the aisle as the leaves part and petals fall, and the studio's promise arrives.
 */
export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [three, setThree] = useState(false);
  // phones get the lighter copy of the photo
  const [photo, setPhoto] = useState(AISLE.large);
  // reduced motion: no veil and no scroll story; the garden, the frame and the headline, still
  const [still, setStill] = useState(false);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!window.location.hash) window.scrollTo(0, 0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(reduce);
    if (window.innerWidth < 760) setPhoto(AISLE.small);
    let gl = false;
    try {
      const c = document.createElement("canvas");
      gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {}
    if (!reduce && gl) setThree(true);
    else markReady("photo");
  }, []);

  // scroll drives the story; everything sleeps once the opening screen is off screen
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = section.current;
    const st = stage.current;
    if (!el || !st) return;
    let raf = 0;
    let last = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = still ? 1 : clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      if (Math.abs(p - last) < 0.0004) return;
      last = p;
      heroState.open = still ? 1 : phase(p, ...BEATS.open);
      heroState.walk = still ? 0 : phase(p, ...BEATS.walk);
      const title = still ? 1 : phase(p, ...BEATS.title);
      st.style.setProperty("--hint", (1 - phase(p, ...BEATS.hint)).toFixed(3));
      st.style.setProperty("--open", heroState.open.toFixed(4));
      st.style.setProperty("--walk", heroState.walk.toFixed(4));
      st.style.setProperty("--title", title.toFixed(4));
      // the buttons only take clicks once they have properly arrived
      st.classList.toggle("is-titled", title > 0.6);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();

    // the garden, the leaves and the heart follow the mouse — and a finger on phones
    const aim = (cx: number, cy: number) => {
      heroState.mx = (cx / window.innerWidth) * 2 - 1;
      heroState.my = (cy / window.innerHeight) * 2 - 1;
      st.style.setProperty("--mx", heroState.mx.toFixed(3));
      st.style.setProperty("--my", heroState.my.toFixed(3));
    };
    const onPointer = (e: PointerEvent) => e.pointerType === "mouse" && aim(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) aim(t.clientX, t.clientY);
    };
    const settle = () => {
      heroState.mx = 0;
      heroState.my = 0;
      st.style.setProperty("--mx", "0");
      st.style.setProperty("--my", "0");
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", settle, { passive: true });
    document.addEventListener("mouseleave", settle);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", settle);
      document.removeEventListener("mouseleave", settle);
      cancelAnimationFrame(raf);
    };
  }, [still]);

  return (
    <section ref={section} className={`hero${still ? " hero--still" : ""}`} aria-label="Palettes & Promises">
      <div ref={stage} className="hero__stage">
        {/* the aisle of heart arches: a still photo, given depth and the walk forward when 3D is available */}
        <div
          className="hero__sky"
          aria-hidden="true"
          style={{ "--sky": `url("${AISLE.large}")`, "--sky-sm": `url("${AISLE.small}")` } as React.CSSProperties}
        />
        {three && <PhotoDepth key={photo} src={photo} focus={AISLE_FOCUS} active={active} />}

        <ForestFrame />

        {!still && <AisleVeil active={active} still={still} />}

        {/* on the veil: the name, and a hint to scroll */}
        {!still && (
          <div className="aisle__intro" aria-hidden="true">
            <p className="aisle__name">
              Palettes <span>&amp;</span> Promises
            </p>
            <p className="aisle__hint">
              <span>Scroll to walk down the aisle</span>
              <i />
            </p>
          </div>
        )}

        <div className="hero__copy">
          <h1 aria-label={HEADLINE}>
            {HEADLINE.split(" ").map((w, i) => (
              <Fragment key={i}>
                <span className="hero__word" style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                  {w}
                </span>{" "}
              </Fragment>
            ))}
          </h1>
          <p>Photography and film for weddings, celebrations and corporate events — across India and Australia.</p>
          <div className="hero__actions">
            <Link href="/#enquire" className="btn" data-magnetic>
              Book your date
            </Link>
            <Link href="/#work" className="btn btn--ghost" data-magnetic>
              See our work
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
