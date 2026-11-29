"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cultures, finalPair } from "@/lib/cultures";
import { clamp01, range, smooth, story } from "./progress";
import { attireAt, nightAt, SHOW_TRADITIONS, STORY_ENTRY, STORY_START, TL, type Attire } from "./timeline";

// three.js + R3F + the hand model only download after first paint, in the background.
const HandsScene = dynamic(() => import("./HandsScene"), { ssr: false });

type Mode = "pending" | "3d" | "2d" | "static";
const N = cultures.length;

function windowOpacity(p: number, a: number, b: number, f = 0.012) {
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

/** Simple gold line-art couple for the 2D fallback finale. */
function CoupleArt() {
  return (
    <svg className="couple-art" viewBox="0 0 200 220" fill="none" stroke="#E8D3A3" strokeWidth="1.6" aria-hidden="true">
      <circle cx="78" cy="38" r="11" />
      <path d="M70 52 q8 6 16 0 l6 34 q22 50 30 120 h-84 q8 -70 30 -120 z" fill="rgba(255,255,255,0.12)" />
      <path d="M68 34 q-30 30 -26 150" opacity="0.6" />
      <circle cx="128" cy="34" r="12" />
      <path d="M114 50 h28 l6 70 h-10 l-2 90 h-8 l-2 -70 l-2 70 h-8 l-2 -90 h-10 z" fill="rgba(20,20,26,0.6)" />
      <path d="M122 52 l6 14 l6 -14" stroke="#fff" />
      <path d="M100 118 q6 -4 12 0" />
    </svg>
  );
}

export default function ScrollStory() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const capRitual = useRef<HTMLParagraphElement>(null);
  const rail = useRef<HTMLOListElement>(null);
  const promise = useRef<HTMLDivElement>(null);
  const finale = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [load3D, setLoad3D] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const m = detectMode();
    setMode(m);
    if (m !== "3d") return;
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(() => setLoad3D(true), { timeout: 1200 });
    else setTimeout(() => setLoad3D(true), 300);
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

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
      const at: Attire = { prev: 0, cur: 0, mix: 1 };
      let shown = -1;
      const dots = rail.current ? Array.from(rail.current.children) as HTMLElement[] : [];

      const show = (el: HTMLElement | null, o: number) => {
        if (!el) return;
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        el.style.transform = `translateY(${((1 - o) * 14).toFixed(1)}px)`;
      };

      const apply = (P: number) => {
        const p = STORY_START + P * (1 - STORY_START);
        story.p = p;
        attireAt(p, N, at);
        const night = nightAt(p);
        st.style.setProperty("--p", p.toFixed(4));
        st.style.setProperty("--night", night.toFixed(4));

        show(intro.current, 1 - smooth(range(p, 0.018, TL.introEnd)));
        show(caption.current, windowOpacity(p, TL.introEnd - 0.004, TL.cultEnd + 0.004));
        if (SHOW_TRADITIONS) show(promise.current, windowOpacity(p, TL.cultEnd + 0.02, TL.shakeEnd + 0.004));
        else if (promise.current) {
          // the title rises, grows a little and fades as the hands come in
          const k = smooth(range(p, STORY_START + 0.002, STORY_START + 0.02));
          const el = promise.current;
          el.style.opacity = (1 - k).toFixed(3);
          el.style.visibility = k > 0.99 ? "hidden" : "visible";
          el.style.transform = `translateY(${(-k * 18).toFixed(2)}vh) scale(${(1 + k * 0.12).toFixed(3)})`;
        }
        if (cue.current) cue.current.style.opacity = (1 - smooth(range(p, STORY_START, STORY_START + 0.01))).toFixed(3);
        show(finale.current, windowOpacity(p, TL.flash + 0.012, 1.2));
        // on the landing frame, tell people the story goes both ways
        if (STORY_ENTRY > STORY_START) show(hint.current, windowOpacity(p, STORY_ENTRY - 0.012, STORY_ENTRY + 0.006, 0.006));
        if (rail.current) rail.current.style.opacity = windowOpacity(p, TL.introEnd - 0.004, TL.cultEnd + 0.004).toFixed(3);

        if (at.cur !== shown && at.cur < N) {
          shown = at.cur;
          const c = cultures[shown];
          if (capRitual.current) capRitual.current.textContent = c.ritual;
          st.style.setProperty("--tint", c.tint);
          caption.current?.classList.remove("is-swap");
          void caption.current?.offsetWidth;
          caption.current?.classList.add("is-swap");
          dots.forEach((d, i) => d.classList.toggle("is-on", i === shown));
        }
        if (at.cur === N && shown !== N) {
          shown = N;
          st.style.setProperty("--tint", finalPair.tint);
        }
      };

      const tween = gsap.to(proxy, {
        p: 1,
        ease: "none",
        onUpdate: () => apply(proxy.p),
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.6 },
      });
      // if the page was restored mid-scroll (reload, back button), start from where the reader already is
      ScrollTrigger.refresh();
      // a fresh visit lands part-way into the zoom; scrolling up rewinds to the full heart
      if (STORY_ENTRY > STORY_START && window.scrollY < 2 && !window.location.hash) {
        const span = section.current.offsetHeight - window.innerHeight;
        window.scrollTo(0, section.current.offsetTop + (span * (STORY_ENTRY - STORY_START)) / (1 - STORY_START));
        ScrollTrigger.update();
      }
      tween.progress(tween.scrollTrigger?.progress ?? 0);
      apply(proxy.p);
      // no header bar while the hero fills the screen; it returns once the content sections begin
      const heroTrigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top bottom",
        end: "bottom top+=80",
        onToggle: (self) => document.documentElement.classList.toggle("hero-in-view", self.isActive),
      });
      document.documentElement.classList.toggle("hero-in-view", heroTrigger.isActive);
      cleanup = () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        heroTrigger.kill();
        document.documentElement.classList.remove("hero-in-view");
      };
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [mode]);

  if (mode === "static") {
    return (
      <section className="story story--static" aria-label="Weddings around the world">
        <div className="story__static">
          {SHOW_TRADITIONS ? (
            <>
              <p className="eyebrow">Weddings around the world</p>
              <h1>Love speaks every language.</h1>
              <p className="story__lede">We plan celebrations rooted in {N} traditions and counting — and every one of them ends the same way.</p>
              <ul className="culture-chips">
                {cultures.map((c) => (
                  <li key={c.id} style={{ background: c.tint }}>
                    {c.ritual}
                  </li>
                ))}
              </ul>
              <h2>Every moment, made yours.</h2>
            </>
          ) : (
            <>
              <h1>Every tradition. One promise.</h1>
              <h2>Every moment, made yours.</h2>
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section ref={section} className={`story story--${mode}${ready ? " story--ready" : ""}`} aria-label="Two hands, one promise">
      <div ref={stage} className="story__stage">
        <div className="story__bg" aria-hidden="true" />
        {mode === "3d" && load3D && <HandsScene active={active} onReady={() => setReady(true)} />}
        {mode === "2d" && (
          <div className="story__fallback" aria-hidden="true">
            <CoupleArt />
          </div>
        )}

        {SHOW_TRADITIONS && (
          <>
            <div ref={intro} className="story__intro">
              <p className="eyebrow">Weddings around the world</p>
              <h1>Love speaks every language.</h1>
              <p className="story__lede">Scroll, and watch two hands find each other — through {N} wedding traditions.</p>
            </div>

            <div ref={caption} className="culture-caption" style={{ opacity: 0, visibility: "hidden" }} aria-live="polite">
              <p ref={capRitual} className="culture-caption__ritual">
                {cultures[0].ritual}
              </p>
            </div>

            <ol ref={rail} className="culture-rail" aria-hidden="true" style={{ opacity: 0 }}>
              {cultures.map((c, i) => (
                <li key={c.id} className={i === 0 ? "is-on" : undefined} style={{ "--c": c.tint } as React.CSSProperties} />
              ))}
            </ol>
          </>
        )}

        {SHOW_TRADITIONS ? (
          <div ref={promise} className="story__promise" style={{ opacity: 0, visibility: "hidden" }}>
            <h2>Every tradition. One promise.</h2>
          </div>
        ) : (
          // the title card over the opening frame (centred, as on the reference site); it lifts away as you scroll
          <div ref={promise} className="story__title">
            <p className="story__kicker">Every tradition. One promise.</p>
            <h1>
              Palettes <span>&amp;</span> Promises
            </h1>
          </div>
        )}

        <div ref={cue} className="story__cue" aria-hidden="true">
          <span className="story__mouse" />
        </div>

        <div ref={finale} className="story__finale" style={{ opacity: 0, visibility: "hidden" }}>
          <h2>Every moment, made yours.</h2>
          <a href="#enquire" className="btn btn--light">
            Begin your story
          </a>
        </div>

        {STORY_ENTRY > STORY_START && (
          <div ref={hint} className="story__updown" aria-hidden="true" style={{ opacity: 0, visibility: "hidden" }}>
            <span>↑ Scroll up for the heart</span>
            <span>Scroll down to continue ↓</span>
          </div>
        )}

        <a className="story__skip" href="#gallery">
          Skip the story ↓
        </a>
      </div>
    </section>
  );
}
