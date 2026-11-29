"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { markPartial, markReady } from "@/lib/loading";
import ForestFrame from "./ForestFrame";
import { expandInto } from "@/lib/expand";
import { projectBySlug, projectHref } from "@/lib/projects";
import { bloomState } from "./BloomScene";
import PhotoDepth from "./PhotoDepth";

// three.js only downloads after first paint
const BloomScene = dynamic(() => import("./BloomScene"), { ssr: false });
// ThreeUI's ribbon field (MIT): a soft, pointer-reactive WebGL background behind the name and bouquet
const Ribbons = dynamic(() => import("@designcodeio/threeui/components/RibbonFieldBackground").then((m) => m.RibbonFieldBackground), { ssr: false });

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Tints for the ribbon field so it sits in the blush palette (tuned by eye). */
const RIBBON = { hue: 140, saturation: 1.1, brightness: 1.4, opacity: 0.42 };

/** A few client photos floating on the opening screen (open their galleries); the last two also show on phones. */
const HERO_PICKS = ["ananya-and-josh", "a-sangeet-night", "isha-and-tom", "annual-awards-gala"]
  .map((s) => projectBySlug(s))
  .filter((p): p is NonNullable<typeof p> => !!p);

/** "A 25th anniversary": the garden path under arches of roses, behind everything on the opening screen. */
const HERO_PHOTO = asset("/images/experiences/garden.jpg");

const HEADLINE = "Every moment, photographed and filmed the way you’ll remember it.";

/**
 * Opening screen (after vansitaaddanki.com): a soft pastel sky, the studio's name in full in giant letters,
 * and a bouquet of roses growing up into the frame — it blooms as you scroll, before the white panel rises over it.
 */
export default function Hero() {
  const section = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const router = useRouter();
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
    else {
      markReady("photo");
      markReady("bloom");
    }
    // the floating photos on screen (hidden ones on phones don't count)
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>(".hero__pic img")).filter((i) => i.offsetParent !== null);
    if (!imgs.length) markReady("pics");
    let loaded = 0;
    const one = () => {
      loaded++;
      markPartial("pics", loaded / imgs.length);
      if (loaded >= imgs.length) markReady("pics");
    };
    imgs.forEach((img) => {
      if (img.complete && img.naturalWidth) one();
      else {
        img.addEventListener("load", one, { once: true });
        img.addEventListener("error", one, { once: true });
      }
    });
  }, []);

  // the scroll position drives the bloom and the heading; all of it sleeps once the hero is off screen
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    let last = -1;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      bloomState.p = p;
      stage.current?.style.setProperty("--p", p.toFixed(4));
      if (copy.current) {
        copy.current.style.opacity = (1 - clamp01(p * 2.2)).toFixed(3);
        copy.current.style.transform = `translate3d(0, ${(-p * 10).toFixed(2)}vh, 0)`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();

    // the bouquet follows the mouse — and a finger on phones (touchmove keeps firing while you scroll)
    const aim = (cx: number, cy: number) => {
      bloomState.mx = (cx / window.innerWidth) * 2 - 1;
      bloomState.my = (cy / window.innerHeight) * 2 - 1;
      // the floating photos follow too (CSS eases them)
      stage.current?.style.setProperty("--mx", bloomState.mx.toFixed(3));
      stage.current?.style.setProperty("--my", bloomState.my.toFixed(3));
    };
    const onPointer = (e: PointerEvent) => e.pointerType === "mouse" && aim(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) aim(t.clientX, t.clientY);
    };
    const settle = () => {
      bloomState.mx = 0;
      bloomState.my = 0;
      stage.current?.style.setProperty("--mx", "0");
      stage.current?.style.setProperty("--my", "0");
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
  }, []);

  return (
    <section ref={section} className="hero" aria-label="Palettes & Promises">
      <div ref={stage} className="hero__stage">
        {/* the anniversary garden photo: still here, or given depth and motion when 3D is available */}
        <div className="hero__sky" aria-hidden="true" style={{ backgroundImage: `url("${HERO_PHOTO}")` }} />
        {three !== "no" && <PhotoDepth src={HERO_PHOTO} active={active} />}
        {three === "yes" && (
          <div className="hero__ribbons" aria-hidden="true">
            <Ribbons speed={0.6} pointerAmount={0.8} hue={RIBBON.hue} saturation={RIBBON.saturation} brightness={RIBBON.brightness} opacity={RIBBON.opacity} />
          </div>
        )}
        <p className="hero__name" aria-hidden="true">
          <span>Palettes</span> <span>&amp; Promises</span>
        </p>

        {/* a few client photos floating at the sides: they drift in depth with the pointer and lift away on scroll */}
        <ul className="hero__photos" aria-label="Recent work">
          {HERO_PICKS.map((p, i) => (
            <li key={p.slug} className={`hero__pic hero__pic--${i}`} style={{ "--i": i } as React.CSSProperties}>
              <Link
                href={projectHref(p)}
                aria-label={`Open ${p.title}`}
                data-cursor="Open"
                onClick={(e) => expandInto(e, projectHref(p), router.push)}
              >
                <span className="hero__pic-frame">
                  <Image src={p.cover.src} alt={p.cover.alt} fill sizes="(max-width: 760px) 32vw, 14vw" priority={i < 2} />
                </span>
                <span className="hero__pic-cap">{p.title}</span>
              </Link>
            </li>
          ))}
        </ul>

        {three !== "no" && <BloomScene narrow={three === "narrow"} active={active} />}

        <ForestFrame />

        <div ref={copy} className="hero__copy">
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
