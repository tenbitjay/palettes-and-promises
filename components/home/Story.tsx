"use client";

import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { prefersReducedMotion } from "@/lib/useScrollProgress";
import { film, PHONE_MEDIA, playQuietly, setDarkChrome, applyPhonePoster } from "@/lib/video";

/** A wedding day in seven moments, every clip cut from the studio's own showreel (see scripts/cut-clips.py). */
const CHAPTERS = [
  { key: "morning", title: "The morning", text: "The curtains open on the day you have waited for." },
  { key: "promise", title: "The promise", text: "Two rings, your names in ink, and a hand that will not quite stay still." },
  { key: "rituals", title: "The rituals", text: "Bangles, garlands and the knots tied by family. Every tradition, honoured." },
  { key: "vows", title: "The vows", text: "A veil caught in the light, and the kiss everyone was waiting for." },
  { key: "together", title: "Together", text: "A quiet walk, just the two of you, before the night begins." },
  { key: "celebration", title: "The celebration", text: "Petals in the air and a dance floor that never empties." },
  { key: "forever", title: "Forever", text: "Henna on a shoulder. The small things you will want to hold on to." },
].map((c) => ({ ...c, ...film(asset, c.key) }));

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * The story: the screen holds still while you scroll through the day, one chapter at a time. Each chapter's film
 * fills the screen, crossfading in and playing; the words sit over it at the bottom, on a soft dark gradient, and a
 * row of marks shows where you are (and jumps there).
 */
export default function Story() {
  const section = useRef<HTMLElement>(null);
  const films = useRef<(HTMLVideoElement | null)[]>([]);
  const [at, setAt] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const n = CHAPTERS.length;

  // which chapter: how far through the tall section the page has scrolled
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const q = clamp(-r.top / Math.max(1, r.height - window.innerHeight), 0, 0.9999);
      setAt(Math.floor(q * n));
      // while the film fills the screen, the top bar steps out of the way (as on the opening)
      // the film covers the screen from the moment the section's top reaches it until its bottom leaves
      const covering = r.top <= 1 && r.bottom >= window.innerHeight - 1;
      document.documentElement.classList.toggle("at-story", r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5);
      setDarkChrome("story", covering);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("at-story");
      setDarkChrome("story", false);
    };
  }, [n]);

  // play the current chapter only; fetch it and the next one ahead of time
  useEffect(() => {
    const still = prefersReducedMotion();
    films.current.forEach((v, i) => {
      if (!v) return;
      if (i === at || i === at + 1) v.preload = "auto";
      if (i === at && onScreen && !still) {
        // from the start of the clip (only once it has loaded: rewinding an unloaded video blanks it on iPhones)
        if (v.readyState > 0) v.currentTime = 0;
        playQuietly(v);
      } else v.pause();
    });
  }, [at, onScreen]);

  const jump = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((i + 0.5) / n) * travel, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <section ref={section} id="story" className="story" style={{ "--n": n } as React.CSSProperties} aria-labelledby="story-title">
      <div className="story__stage">
        <div className="story__films">
          {CHAPTERS.map((c, i) => (
            <video
              key={c.key}
              ref={(el) => {
                films.current[i] = el;
                applyPhonePoster(el, c.phonePoster);
              }}
              className={`story__film${i === at ? " is-on" : ""}`}
              poster={c.poster}
              muted
              loop
              playsInline
              preload={i === 0 ? "auto" : "none"}
              aria-hidden="true"
              tabIndex={-1}
            >
              <source media={PHONE_MEDIA} src={c.phoneSrc} type="video/mp4" />
              <source src={c.src} type="video/mp4" />
            </video>
          ))}
        </div>
        <div className="story__text">
          <h2 id="story-title" className="story__title">
            The story <span>· a wedding day in seven moments</span>
          </h2>
          <div className="story__chapters" aria-live="polite">
            {CHAPTERS.map((c, i) => (
              <div key={c.key} className={`story__chapter${i === at ? " is-on" : ""}`} aria-hidden={i !== at}>
                <p className="story__num">
                  {String(i + 1).padStart(2, "0")} <span>/ {String(n).padStart(2, "0")}</span>
                </p>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
              </div>
            ))}
          </div>
          <div className="story__marks" role="group" aria-label="Go to a moment">
            {CHAPTERS.map((c, i) => (
              <button key={c.key} type="button" className={i === at ? "is-on" : i < at ? "is-past" : undefined} aria-label={c.title} aria-current={i === at} onClick={() => jump(i)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
