"use client";

import { useEffect, useRef } from "react";
import { asset } from "@/lib/asset";
import { film, PHONE_MEDIA, playQuietly, setDarkChrome, applyPhonePoster } from "@/lib/video";

/*
 * ─── Settings: the values worth tweaking ───────────────────────────────────────────────────────────────────────────
 *   bg        the solid layer the word is cut out of (white, as asked; "#0b0b0b" for the dark version)
 *   lines     the word, one entry per line ("&" is set smaller, in the italic serif)
 *   focus     which character the camera flies through: line index + character index (the "&").
 *             Any character works: the aim is the thickest point of its stroke, found by drawing it once.
 *   zoom      the least the word zooms; it goes further on its own if the stroke needs it to cover the screen
 *             (a thin character like the italic "&" needs ~150–250x, a capital "I" ~80x)
 *   scroll    how many screens of scrolling the zoom takes while the section is pinned
 *   fade      when the solid layer fades away, as fractions of the zoom (start, end)
 *   sceneFrom the scene's starting scale; it settles to 1 as you zoom, for depth
 */
const CONFIG = {
  bg: "#ffffff",
  lines: ["PALETTES", "&", "PROMISES"],
  focus: { line: 1, char: 0 },
  zoom: 80,
  scroll: 2.4,
  fade: [0.72, 0.94] as [number, number],
  sceneFrom: 1.2,
};

/**
 * The thickest point of one character's stroke, in the SVG's own units: draw the line of text on a hidden canvas in
 * the same typeface, keep only that character's box, and find the inked pixel furthest from any edge (a chamfer
 * distance transform). Flying in there lands inside the ink — never in a hole or between strokes — and r, the
 * stroke's half-width there, says how far to zoom before it covers the screen.
 */
function strokeCentre(t: SVGTextElement, index: number): { x: number; y: number; r: number } | null {
  const ext = t.getExtentOfChar(index);
  const cs = getComputedStyle(t);
  const size = Number(t.getAttribute("font-size"));
  const k = 2; // draw at twice the size, for precision
  const pad = 4;
  const w = Math.ceil(ext.width * k) + pad * 2;
  const h = Math.ceil(ext.height * k) + pad * 2;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx || !w || !h) return null;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size * k}px ${cs.fontFamily}`;
  const spacing = parseFloat(cs.letterSpacing);
  if (spacing && "letterSpacing" in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing * k}px`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.translate(pad - ext.x * k, pad - ext.y * k);
  ctx.fillText(t.textContent ?? "", Number(t.getAttribute("x")) * k, Number(t.getAttribute("y")) * k);
  const px = ctx.getImageData(0, 0, w, h).data;

  const BIG = 1e9;
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = px[i * 4 + 3] > 127 ? BIG : 0;
  const D = Math.SQRT2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + D);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + D);
      }
      d[i] = v;
    }
  let best = -1;
  let bestD = 0;
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!d[i]) continue;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + D);
        if (x > 0) v = Math.min(v, d[i + w - 1] + D);
      }
      d[i] = v;
      if (v > bestD) {
        bestD = v;
        best = i;
      }
    }
  if (best < 0) return null;
  return { x: ext.x + ((best % w) - pad) / k, y: ext.y + (Math.floor(best / w) - pad) / k, r: bestD / k };
}

/** the scene behind the word: the reel cut from the studio's own showreel (swap for any video, or an <img>) */
// on phones held upright, a portrait cut framed on each shot's subject (scripts/cut-phone-clips.py)
const SCENE = film(asset, "reel");

/**
 * "Zoom through the text" opening. A full-screen solid layer with the studio's name cut out of it (an SVG mask, so the
 * edges stay sharp at any zoom); the film plays behind and shows through the letters. The name zooms in as the page
 * opens; then, as you scroll, the section holds still and the name zooms on and on, flying into the "&", the solid
 * layer fades and the film fills the screen — and the page scrolls on.
 *
 * GSAP ScrollTrigger (pin + scrub) drives it; Lenis smooths the scrolling (components/SmoothScroll.tsx). With reduced
 * motion there is no zoom: the film simply fades in, still.
 */
export default function Opening() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const zoomG = useRef<SVGGElement>(null);
  const introG = useRef<SVGGElement>(null);
  const veil = useRef<SVGRectElement>(null);
  const scene = useRef<HTMLVideoElement>(null);
  const words = useRef<(SVGTextElement | null)[]>([]);

  useEffect(() => {
    const el = root.current;
    const box = pin.current;
    if (!el || !box) return;
    const html = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let revert = () => {};
    let origin = { x: 0, y: 0 };
    let zoomTo = CONFIG.zoom;

    /** size the SVG to the screen (1 unit = 1px) and set the word as large as fits, then find the focus letter */
    const layout = () => {
      const s = svg.current;
      if (!s) return;
      const W = box.clientWidth;
      const H = box.clientHeight;
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      // the solid layer and the mask's white reach a little past the edges, so no hairline gap ever shows
      s.querySelectorAll<SVGRectElement>("[data-cover]").forEach((r) => {
        r.setAttribute("x", "-4");
        r.setAttribute("y", "-4");
        r.setAttribute("width", String(W + 8));
        r.setAttribute("height", String(H + 8));
      });
      const [t1, amp, t3] = words.current;
      if (!t1 || !amp || !t3) return;
      // font size: as large as fits 88% of the width (measured at 100px), and the block within 64% of the height
      for (const t of [t1, t3]) t.setAttribute("font-size", "100");
      const widest = Math.max(t1.getBBox().width, t3.getBBox().width) || 1;
      const fs = Math.min((W * 0.88 * 100) / widest, (H * 0.64) / 2.05);
      const y1 = H / 2 - 0.325 * fs + 0.02 * H;
      t1.setAttribute("font-size", fs.toFixed(2));
      t3.setAttribute("font-size", fs.toFixed(2));
      amp.setAttribute("font-size", (fs * 0.62).toFixed(2));
      for (const t of [t1, amp, t3]) t.setAttribute("x", String(W / 2));
      t1.setAttribute("y", y1.toFixed(2));
      amp.setAttribute("y", (y1 + 0.55 * fs).toFixed(2));
      t3.setAttribute("y", (y1 + 1.35 * fs).toFixed(2));
      // the focus point: the thickest point of the chosen character's stroke; zoom far enough that the stroke there
      // (radius r) grows past the furthest corner of the screen
      const focus = words.current[CONFIG.focus.line];
      const hit = focus ? strokeCentre(focus, CONFIG.focus.char) : null;
      if (hit) {
        origin = { x: hit.x, y: hit.y };
        const corner = Math.max(Math.hypot(hit.x, hit.y), Math.hypot(W - hit.x, hit.y), Math.hypot(hit.x, H - hit.y), Math.hypot(W - hit.x, H - hit.y));
        zoomTo = Math.max(CONFIG.zoom, (corner / Math.max(hit.r, 0.5)) * 1.15);
      }
    };

    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      gsap.registerPlugin(ScrollTrigger);
      // measure with the real typeface, not the fallback
      await document.fonts?.ready;
      if (cancelled) return;
      layout();
      el.classList.add("is-ready");

      if (reduce) {
        el.classList.add("is-still");
        scene.current?.pause();
        return;
      }

      // GSAP tweens plain numbers and we write the SVG transforms ourselves: shapes inside a <mask> are not rendered
      // on their own, so GSAP's svgOrigin cannot measure them. scale s about (x, y) = matrix(s,0,0,s,x(1-s),y(1-s)).
      const scaleAbout = (g: SVGGElement | null, s: number, x: number, y: number) =>
        g?.setAttribute("transform", `matrix(${s},0,0,${s},${x * (1 - s)},${y * (1 - s)})`);
      const intro = { s: 0.3, o: 0 };
      const fly = { s: 1 };
      const drawIntro = () => {
        scaleAbout(introG.current, intro.s, box.clientWidth / 2, box.clientHeight / 2);
        introG.current?.setAttribute("opacity", intro.o.toFixed(3));
      };
      const drawFly = () => scaleAbout(zoomG.current, fly.s, origin.x, origin.y);
      drawIntro();

      const ctx = gsap.context(() => {
        // as the page opens: the name zooms in from far away and settles
        gsap.to(intro, { s: 1, o: 1, duration: 2.4, ease: "expo.out", onUpdate: drawIntro });

        // as you scroll: hold the screen, fly through the letter, let the film take over
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: el,
            pin: box,
            start: "top top",
            end: () => `+=${window.innerHeight * CONFIG.scroll}`,
            scrub: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              html.classList.toggle("at-opening", self.progress < 0.98);
              // once the white has gone and the film fills the screen, the browser's bars go dark to match
              setDarkChrome("opening", self.progress > CONFIG.fade[1] - 0.04 && self.progress < 1);
            },
            onLeave: () => {
              html.classList.remove("at-opening");
              setDarkChrome("opening", false);
            },
            onEnterBack: () => html.classList.add("at-opening"),
          },
        });
        // an accelerating zoom feels like a constant flight forward
        tl.fromTo(fly, { s: 1 }, { s: () => zoomTo, ease: "power3.in", duration: 1, onUpdate: drawFly }, 0)
          .fromTo(scene.current, { scale: CONFIG.sceneFrom }, { scale: 1, duration: 1 }, 0)
          .fromTo(veil.current, { opacity: 1 }, { opacity: 0, duration: CONFIG.fade[1] - CONFIG.fade[0] }, CONFIG.fade[0]);
      }, el);

      // re-measure on resize, before ScrollTrigger works out its positions again (and redraw at the new size)
      const relayout = () => {
        layout();
        drawIntro();
        drawFly();
      };
      ScrollTrigger.addEventListener("refreshInit", relayout);
      // …and whenever the opening's own width changes (rotation, a window resized without a resize event); height
      // changes are left alone, so a phone's address bar sliding away never restarts the measuring
      let lastW = box.clientWidth;
      const ro = new ResizeObserver(() => {
        if (box.clientWidth === lastW) return;
        lastW = box.clientWidth;
        ScrollTrigger.refresh();
      });
      ro.observe(box);
      html.classList.add("at-opening");
      revert = () => {
        ro.disconnect();
        ScrollTrigger.removeEventListener("refreshInit", relayout);
        ctx.revert();
        html.classList.remove("at-opening");
        setDarkChrome("opening", false);
      };
    })();

    return () => {
      cancelled = true;
      revert();
    };
  }, []);

  // the film sleeps while the opening is off screen
  useEffect(() => {
    const el = root.current;
    const v = scene.current;
    if (!el || !v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) playQuietly(v);
      else v.pause();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={root} className="opening" aria-labelledby="opening-title" style={{ "--opening-bg": CONFIG.bg } as React.CSSProperties}>
      <h1 id="opening-title" className="sr-only">
        Palettes &amp; Promises — wedding photography and films
      </h1>
      <div ref={pin} className="opening__pin">
        <video
          ref={(v) => {
            scene.current = v;
            applyPhonePoster(v, SCENE.phonePoster);
          }}
          className="opening__scene"
          poster={SCENE.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          tabIndex={-1}
        >
          <source media={PHONE_MEDIA} src={SCENE.phoneSrc} type="video/mp4" />
          <source src={SCENE.src} type="video/mp4" />
        </video>
        <svg ref={svg} className="opening__veil" aria-hidden="true" focusable="false">
          <defs>
            <mask id="opening-mask" maskUnits="userSpaceOnUse" x="-10000" y="-10000" width="20000" height="20000">
              {/* white keeps the solid layer, black cuts it away: the word is a window onto the film */}
              <rect data-cover fill="#fff" />
              <g ref={zoomG}>
                <g ref={introG}>
                  {CONFIG.lines.map((line, i) => (
                    <text
                      key={i}
                      ref={(t) => {
                        words.current[i] = t;
                      }}
                      className={line === "&" ? "opening__amp" : "opening__word"}
                      textAnchor="middle"
                      fill="#000"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              </g>
            </mask>
          </defs>
          <rect ref={veil} data-cover fill="var(--opening-bg)" mask="url(#opening-mask)" />
        </svg>
      </div>
    </section>
  );
}
