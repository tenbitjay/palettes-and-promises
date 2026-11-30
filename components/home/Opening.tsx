"use client";

import { useEffect, useRef } from "react";
import { asset } from "@/lib/asset";
import { film, PHONE_MEDIA, playQuietly, setDarkChrome, applyPhonePoster } from "@/lib/video";

/*
 * ─── Settings: the values worth tweaking ───────────────────────────────────────────────────────────────────────────
 *   lines     the word, one entry per line ("&" is set smaller, in the italic serif)
 *   focus     which character the camera flies through: line index + character index (the "&").
 *             Any character works: the aim is the thickest point of its stroke, found by drawing it once.
 *   zoom      the least the word zooms; it goes further on its own if the stroke needs it to cover the screen
 *   scroll    how many screens of scrolling the zoom takes while the section is pinned
 *   fade      when the silver fades away, as fractions of the zoom (start, end)
 *   sceneFrom the scene's starting scale; it settles to 1 as you zoom, for depth
 *   chrome    when the chrome colours bloom, as fractions of the zoom (start, full), and how strong they get
 *   depth     how far the letters stand off the silver, as a share of the letter height
 */
const CONFIG = {
  lines: ["PALETTES", "&", "PROMISES"],
  focus: { line: 1, char: 0 },
  zoom: 80,
  scroll: 2.4,
  fade: [0.72, 0.94] as [number, number],
  sceneFrom: 1.2,
  chrome: { from: 0.3, full: 0.85, strength: 0.6 },
  depth: 0.06,
};

/** the silver foil's vertical light bands, left to right (offset, colour): a bright band, deeper greys between */
const BANDS: [number, string][] = [
  [0, "#7d8188"], [0.09, "#a7abb1"], [0.18, "#e4e6e8"], [0.25, "#ffffff"], [0.3, "#ffffff"], [0.38, "#dfe1e4"],
  [0.5, "#a3a7ad"], [0.6, "#8e9298"], [0.7, "#c2c5ca"], [0.78, "#dadcdf"], [0.88, "#9fa3a9"], [1, "#7b7f86"],
];
/** chrome colours: the thin-film rainbow on polished chrome */
const CHROME = ["#ff7ac8", "#ffd36e", "#8ff0a4", "#6fd8ff", "#b48cff", "#ff7ac8"];

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/**
 * A small, seamless tile of hammered foil grain: random heights smoothed into tiny bumps, lit from above-left. It
 * repeats across the silver as an overlay of light and shade. Made once, as an image.
 */
function grainTile(size = 192): string {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const r = rng(29);
  const n = size * size;
  let a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = r();
  const at = (arr: Float32Array, x: number, y: number) => arr[((y + size) % size) * size + ((x + size) % size)];
  const b = new Float32Array(n);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      b[y * size + x] =
        (at(a, x, y) * 4 + at(a, x - 1, y) + at(a, x + 1, y) + at(a, x, y - 1) + at(a, x, y + 1) +
          (at(a, x - 1, y - 1) + at(a, x + 1, y - 1) + at(a, x - 1, y + 1) + at(a, x + 1, y + 1)) * 0.5) / 10;
  a = b;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const e = (at(a, x - 1, y) - at(a, x + 1, y)) * 0.8 + (at(a, x, y - 1) - at(a, x, y + 1)) * 1.2;
      const v = Math.max(0, Math.min(255, 128 + e * 520));
      const k = (y * size + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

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
  const k = 2;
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

/** the scene behind the word: the reel cut from the studio's own showreel; phones held upright get a portrait cut */
const SCENE = film(asset, "reel");
/** how many stacked copies make the letters' raised sides */
const SIDES = 8;

/**
 * "Zoom through the text" opening, in silver foil. The studio's name is cut out of a sheet of hammered silver (an SVG
 * mask, so the edges stay sharp at any zoom), the letters standing off it in 3D, the film playing inside them. The
 * name zooms in as the page opens; as you scroll, the section holds still and the name zooms on into the "&" while
 * chrome colours bloom across the silver; then the silver fades and the film fills the screen.
 *
 * The light on the silver moves with the scroll, the mouse, a finger on a phone, and — where the browser allows it
 * without asking (Android) — the phone's tilt. GSAP ScrollTrigger (pin + scrub) drives the zoom; Lenis smooths the
 * scrolling. With reduced motion there is no zoom and no moving light: the film simply fades in, still.
 */
export default function Opening() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const zoomG = useRef<SVGGElement>(null);
  const introG = useRef<SVGGElement>(null);
  const sidesZoom = useRef<SVGGElement>(null);
  const sidesIntro = useRef<SVGGElement>(null);
  const veil = useRef<SVGGElement>(null);
  const bands = useRef<SVGLinearGradientElement>(null);
  const chrome = useRef<SVGRectElement>(null);
  const chromeGrad = useRef<SVGLinearGradientElement>(null);
  const grain = useRef<SVGPatternElement>(null);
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
    let fs = 100;

    /** size the SVG to the screen (1 unit = 1px) and set the word as large as fits, then find the focus letter */
    const layout = () => {
      const s = svg.current;
      if (!s) return;
      const W = box.clientWidth;
      const H = box.clientHeight;
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      s.querySelectorAll<SVGRectElement>("[data-cover]").forEach((r) => {
        r.setAttribute("x", "-4");
        r.setAttribute("y", "-4");
        r.setAttribute("width", String(W + 8));
        r.setAttribute("height", String(H + 8));
      });
      bands.current?.setAttribute("x2", String(W));
      chromeGrad.current?.setAttribute("x1", "0");
      chromeGrad.current?.setAttribute("y1", String(H));
      chromeGrad.current?.setAttribute("x2", String(W));
      chromeGrad.current?.setAttribute("y2", "0");
      s.querySelector("#opening-glow")?.setAttribute("cx", String(W * 0.3));
      s.querySelector("#opening-glow")?.setAttribute("cy", String(-H * 0.1));
      s.querySelector("#opening-glow")?.setAttribute("r", String(H * 1.1));
      s.querySelector("#opening-edges")?.setAttribute("cx", String(W / 2));
      s.querySelector("#opening-edges")?.setAttribute("cy", String(H / 2));
      s.querySelector("#opening-edges")?.setAttribute("r", String(Math.hypot(W, H) * 0.62));
      const [t1, amp, t3] = words.current;
      if (!t1 || !amp || !t3) return;
      for (const t of [t1, t3]) t.setAttribute("font-size", "100");
      const widest = Math.max(t1.getBBox().width, t3.getBBox().width) || 1;
      fs = Math.min((W * 0.88 * 100) / widest, (H * 0.64) / 2.05);
      const y1 = H / 2 - 0.325 * fs + 0.02 * H;
      t1.setAttribute("font-size", fs.toFixed(2));
      t3.setAttribute("font-size", fs.toFixed(2));
      amp.setAttribute("font-size", (fs * 0.62).toFixed(2));
      for (const t of [t1, amp, t3]) t.setAttribute("x", String(W / 2));
      t1.setAttribute("y", y1.toFixed(2));
      amp.setAttribute("y", (y1 + 0.55 * fs).toFixed(2));
      t3.setAttribute("y", (y1 + 1.35 * fs).toFixed(2));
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
      await document.fonts?.ready;
      if (cancelled) return;
      grain.current?.querySelector("image")?.setAttribute("href", grainTile());
      layout();
      el.classList.add("is-ready");

      if (reduce) {
        el.classList.add("is-still");
        scene.current?.pause();
        return;
      }

      // ---- the state everything is drawn from
      const intro = { s: 0.3, o: 0 };
      const fly = { s: 1, p: 0 };
      let light = 0; // where the light sits, -1 (left) to 1 (right), eased towards `aim`
      let aim = 0;

      const scaleAbout = (g: SVGGElement | null, s: number, x: number, y: number) =>
        g?.setAttribute("transform", `matrix(${s},0,0,${s},${x * (1 - s)},${y * (1 - s)})`);

      const draw = () => {
        const W = box.clientWidth;
        // the word: the cut-out faces (in the mask) and the raised sides move together
        for (const g of [introG.current, sidesIntro.current]) {
          scaleAbout(g, intro.s, W / 2, box.clientHeight / 2);
          g?.setAttribute("opacity", intro.o.toFixed(3));
        }
        for (const g of [zoomG.current, sidesZoom.current]) scaleAbout(g, fly.s, origin.x, origin.y);
        // the sides taper away as the zoom flies in, so they never grow into slabs; the light leans them
        const step = (fs * CONFIG.depth) / SIDES / Math.pow(fly.s, 0.9);
        const lean = -light * 0.9;
        sidesIntro.current?.querySelectorAll<SVGUseElement>("use[data-side]").forEach((u) => {
          const i = Number(u.dataset.side);
          u.setAttribute("transform", `translate(${(lean * i * step).toFixed(2)},${(i * step).toFixed(2)})`);
        });
        const lip = sidesIntro.current?.querySelector<SVGGElement>("[data-lip]");
        lip?.setAttribute("transform", `translate(${(light * fs * 0.018 / fly.s).toFixed(2)},${(-fs * 0.02 / fly.s).toFixed(2)})`);
        lip?.setAttribute("opacity", fly.s > 4 ? "0" : "1");
        // the light: the bands slide with the light and the scroll
        const shift = (light * 0.12 + fly.p * 0.2) * W;
        bands.current?.setAttribute("gradientTransform", `translate(${shift.toFixed(1)},0)`);
        // chrome colours bloom with the zoom, gently at first
        const b = Math.min(1, Math.max(0, (fly.p - CONFIG.chrome.from) / (CONFIG.chrome.full - CONFIG.chrome.from)));
        chrome.current?.setAttribute("opacity", (CONFIG.chrome.strength * Math.pow(b, 1.6)).toFixed(3));
        chromeGrad.current?.setAttribute("gradientTransform", `translate(${((fly.p * 0.5 + light * 0.15) * W).toFixed(1)},0)`);
      };
      draw();

      // the light eases towards where it is aimed, a frame at a time, and rests when it gets there
      let raf = 0;
      const tick = () => {
        raf = 0;
        light += (aim - light) * 0.08;
        draw();
        if (Math.abs(aim - light) > 0.002) raf = requestAnimationFrame(tick);
      };
      const aimAt = (v: number) => {
        aim = Math.max(-1, Math.min(1, v));
        if (!raf) raf = requestAnimationFrame(tick);
      };
      // the mouse on desktop, a finger on a phone
      const onPointer = (e: PointerEvent) => {
        if (e.pointerType === "mouse") aimAt((e.clientX / window.innerWidth) * 2 - 1);
      };
      const onTouch = (e: TouchEvent) => {
        const t = e.touches[0];
        if (t) aimAt((t.clientX / window.innerWidth) * 2 - 1);
      };
      // the phone's tilt, where the browser gives it without asking (Android); iPhones would need a permission prompt
      const onTilt = (e: DeviceOrientationEvent) => {
        if (e.gamma != null) aimAt(e.gamma / 35);
      };
      const askless = typeof DeviceOrientationEvent !== "undefined" &&
        typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission !== "function";
      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("touchmove", onTouch, { passive: true });
      if (askless) window.addEventListener("deviceorientation", onTilt);

      const ctx = gsap.context(() => {
        gsap.to(intro, { s: 1, o: 1, duration: 2.4, ease: "expo.out", onUpdate: draw });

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
              setDarkChrome("opening", self.progress > CONFIG.fade[1] - 0.04 && self.progress < 1);
            },
            onLeave: () => {
              html.classList.remove("at-opening");
              setDarkChrome("opening", false);
            },
            onEnterBack: () => html.classList.add("at-opening"),
          },
        });
        // the zoom accelerates (a constant-feeling flight forward); p is the plain scroll progress the colours follow
        tl.fromTo(fly, { s: 1 }, { s: () => zoomTo, ease: "power3.in", duration: 1, onUpdate: draw }, 0)
          .fromTo(fly, { p: 0 }, { p: 1, duration: 1, onUpdate: draw }, 0)
          .fromTo(scene.current, { scale: CONFIG.sceneFrom }, { scale: 1, duration: 1 }, 0)
          .fromTo(veil.current, { opacity: 1 }, { opacity: 0, duration: CONFIG.fade[1] - CONFIG.fade[0] }, CONFIG.fade[0]);
      }, el);

      const relayout = () => {
        layout();
        draw();
      };
      ScrollTrigger.addEventListener("refreshInit", relayout);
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
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onPointer);
        window.removeEventListener("touchmove", onTouch);
        window.removeEventListener("deviceorientation", onTilt);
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

  // the silver's raised sides, deep to near, in darker to lighter silver
  const sideFill = (i: number) => {
    const k = i / SIDES;
    return `rgb(${Math.round(138 + 72 * (1 - k))},${Math.round(143 + 72 * (1 - k))},${Math.round(154 + 70 * (1 - k))})`;
  };

  return (
    <section ref={root} className="opening" aria-labelledby="opening-title">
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
            {/* the silver: broad vertical bands of light */}
            <linearGradient ref={bands} id="opening-bands" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0" spreadMethod="reflect">
              {BANDS.map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </linearGradient>
            <radialGradient id="opening-glow" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="opening-edges" gradientUnits="userSpaceOnUse">
              <stop offset="0.55" stopColor="#3c4048" stopOpacity="0" />
              <stop offset="1" stopColor="#3c4048" stopOpacity="0.28" />
            </radialGradient>
            <linearGradient ref={chromeGrad} id="opening-chrome" gradientUnits="userSpaceOnUse" spreadMethod="repeat">
              {CHROME.map((c, i) => (
                <stop key={i} offset={i / (CHROME.length - 1)} stopColor={c} />
              ))}
            </linearGradient>
            {/* the hammered foil grain, a small tile repeated */}
            <pattern ref={grain} id="opening-grain" patternUnits="userSpaceOnUse" width="192" height="192">
              <image width="192" height="192" preserveAspectRatio="none" />
            </pattern>
            {CONFIG.lines.map((line, i) => (
              <text key={i} id={`opening-line-${i}`} className={line === "&" ? "opening__amp" : "opening__word"} textAnchor="middle"
                ref={(t) => {
                  words.current[i] = t;
                }}
              >
                {line}
              </text>
            ))}
            <mask id="opening-mask" maskUnits="userSpaceOnUse" x="-10000" y="-10000" width="20000" height="20000">
              {/* white keeps the silver, black cuts it away: the word is a window onto the film */}
              <rect data-cover fill="#fff" />
              <g ref={zoomG}>
                <g ref={introG} fill="#000">
                  {CONFIG.lines.map((_, i) => (
                    <use key={i} href={`#opening-line-${i}`} />
                  ))}
                </g>
              </g>
            </mask>
          </defs>
          <g ref={veil} mask="url(#opening-mask)">
            <rect data-cover fill="url(#opening-bands)" />
            <rect data-cover fill="url(#opening-glow)" />
            <rect data-cover fill="url(#opening-edges)" />
            <rect ref={chrome} data-cover fill="url(#opening-chrome)" opacity="0" style={{ mixBlendMode: "color" }} />
            <rect data-cover fill="url(#opening-grain)" opacity="0.32" style={{ mixBlendMode: "overlay" }} />
            {/* the raised word: stacked sides in silver, then a bright lip where the light catches the top edges */}
            <g ref={sidesZoom}>
              <g ref={sidesIntro}>
                {Array.from({ length: SIDES }, (_, k) => SIDES - k).map((i) => (
                  <g key={i} fill={sideFill(i)}>
                    {CONFIG.lines.map((_, j) => (
                      <use key={j} data-side={i} href={`#opening-line-${j}`} />
                    ))}
                  </g>
                ))}
                <g data-lip fill="#f4f5f7" style={{ filter: "drop-shadow(0 0 1px rgba(255,255,255,0.9))" }}>
                  {CONFIG.lines.map((_, j) => (
                    <use key={j} href={`#opening-line-${j}`} />
                  ))}
                </g>
              </g>
            </g>
          </g>
        </svg>
      </div>
    </section>
  );
}
