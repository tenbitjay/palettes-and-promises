"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import MarigoldSVG, { ArchLineArt, MandapLineArt } from "./MarigoldSVG";
import { BEATS, clamp01, easeInOut, range, smooth, story } from "./progress";

// three.js + R3F only download after first paint, in the background.
const Scene = dynamic(() => import("./Scene"), { ssr: false });

type Mode = "pending" | "3d" | "2d" | "static";

const CHAPTERS = [
  {
    kicker: "I · The Bud",
    title: "It starts with a moment.",
    body: "A glance across a room. A yes. A single marigold bud.",
    win: [-1, 0.11],
  },
  {
    kicker: "II · The Bloom",
    title: "We listen first.",
    body: "Before mood boards and menus, we sit with your story — the families, the rituals, the song your grandmother insists on. Everything blooms from there.",
    win: [0.13, 0.29],
  },
  {
    kicker: "III · Two Worlds",
    title: "Two worlds, one story.",
    body: "Marigold garlands, diyas and a red-and-gold mandap. Eucalyptus, wildflowers and golden-hour light on the coast. We design both, beautifully.",
    win: [0.34, 0.53],
  },
  {
    kicker: "IV · The Union",
    title: "Then we bring them together.",
    body: "Traditional, modern or a little of both — one shared celebration that feels unmistakably yours.",
    win: [0.58, 0.74],
  },
  {
    kicker: "V · The Capture",
    title: "And we keep it.",
    body: "Click. The moment, preserved — and added to the wall of every wedding we've loved.",
    win: [0.81, 0.97],
  },
] as const;

function chapterOpacity(p: number, [a, b]: readonly [number, number]) {
  const f = 0.025;
  return Math.min(clamp01((p - a) / f), clamp01((b - p) / f));
}

function detectMode(): Mode {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const lowPower =
    nav.connection?.saveData ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 2);
  if (lowPower) return "2d";
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) return "2d";
  } catch {
    return "2d";
  }
  return "3d";
}

export default function ScrollStory() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const chapters = useRef<(HTMLDivElement | null)[]>([]);
  const [mode, setMode] = useState<Mode>("pending");
  const [load3D, setLoad3D] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  // Decide 3D / 2D / static once on the client.
  useEffect(() => {
    const m = detectMode();
    setMode(m);
    if (m !== "3d") return;
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(() => setLoad3D(true), { timeout: 1200 });
    else setTimeout(() => setLoad3D(true), 300);
  }, []);

  // Pause rendering when the hero is off-screen.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll → progress (GSAP ScrollTrigger, scrubbed for smoothness).
  useEffect(() => {
    if (mode === "pending" || mode === "static") return;
    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled || !section.current || !stage.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const st = stage.current;
      const proxy = { p: 0 };

      const apply = (p: number) => {
        story.p = p;
        const bloom = smooth(range(p, ...BEATS.bloom));
        const worlds = smooth(range(p, BEATS.flight[0], BEATS.build[1]));
        const union = easeInOut(range(p, ...BEATS.union));
        const cap = easeInOut(range(p, BEATS.capture + 0.01, 0.9));
        const drop = easeInOut(range(p, 0.93, 1));
        const flash = Math.max(0, 1 - Math.abs(p - BEATS.capture) / 0.012);
        st.style.setProperty("--p", p.toFixed(4));
        st.style.setProperty("--bloom", bloom.toFixed(4));
        st.style.setProperty("--worlds", worlds.toFixed(4));
        st.style.setProperty("--union", union.toFixed(4));
        st.style.setProperty("--cap", cap.toFixed(4));
        st.style.setProperty("--drop", drop.toFixed(4));
        st.style.setProperty("--flash", flash.toFixed(4));
        chapters.current.forEach((el, i) => {
          if (!el) return;
          const o = chapterOpacity(p, CHAPTERS[i].win);
          el.style.opacity = o.toFixed(3);
          el.style.transform = `translateY(${((1 - o) * 18).toFixed(1)}px)`;
          el.style.visibility = o < 0.01 ? "hidden" : "visible";
        });
      };

      const tween = gsap.to(proxy, {
        p: 1,
        ease: "none",
        onUpdate: () => apply(proxy.p),
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.7 },
      });
      apply(0);
      cleanup = () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [mode]);

  return (
    <section ref={section} className={`story story--${mode}${ready ? " story--ready" : ""}`} aria-label="Our story, told in five moments">
      <div ref={stage} className="story__stage">
        <div className="story__frame">
          <div className="story__bg" aria-hidden="true" />
          <div className="story__poster">
            <MarigoldSVG />
          </div>
          {mode === "2d" && (
            <div className="story__fallback" aria-hidden="true">
              <MandapLineArt className="fallback__mandap" />
              <ArchLineArt className="fallback__arch" />
            </div>
          )}
          {mode === "3d" && load3D && <Scene active={active} onReady={() => setReady(true)} />}
          <p className="story__caption" aria-hidden="true">
            your moment, kept
          </p>
        </div>
        <div className="story__flash" aria-hidden="true" />

        <div className="story__chapters">
          {CHAPTERS.map((c, i) => (
            <div
              key={c.title}
              ref={(el) => void (chapters.current[i] = el)}
              className={`chapter chapter--${i % 2 ? "right" : "left"}`}
              style={i === 0 ? undefined : { opacity: 0, visibility: "hidden" }}
            >
              <p className="eyebrow">{c.kicker}</p>
              {i === 0 ? <h1 className="chapter__title">{c.title}</h1> : <h2 className="chapter__title">{c.title}</h2>}
              <p className="chapter__body">{c.body}</p>
            </div>
          ))}
        </div>
        <div className="story__hint" aria-hidden="true">
          <span>Scroll to bloom</span>
          <i />
        </div>
      </div>
    </section>
  );
}
