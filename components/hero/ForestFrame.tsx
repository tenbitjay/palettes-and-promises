"use client";

import { useEffect, useRef } from "react";

/*
 * A frame of dark, backlit foliage round the opening screen, as if looking out from inside a forest (the idea of the
 * foreground leaves on the-goonies.webflow.io, drawn here in code rather than copied). Leaf clusters fill everything
 * outside an oval opening, thick at the corners and ragged towards the middle. Two layers: far leaves, crisp and a
 * touch lighter; near leaves, bigger, darker and out of focus. They shift with the pointer at different depths, sway
 * a little, and as you scroll on they zoom out past the edges and fade. Drawn once per size into canvases; all the
 * motion is CSS transforms.
 */

type Layer = {
  seed: number;
  clusters: number;
  leafMin: number;
  leafMax: number;
  light: [number, number];
  blur: number;
  edge: number; // how far outside the opening this layer starts (1 = right at its rim)
  rim: number; // how much backlight catches the leaf edges (0–1)
};

/** An area the leaves keep out of (the headline, subtitle and buttons), in the canvas's own pixels */
type Clear = { x0: number; y0: number; x1: number; y1: number } | null;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** One leaf pointing along +x from the origin. kind: 0 = ovate, 1 = broad and round, 2 = long and narrow */
function leaf(ctx: CanvasRenderingContext2D, len: number, kind: number, fill: string, rim: string | null) {
  const w = len * (kind === 1 ? 0.5 : kind === 2 ? 0.2 : 0.34);
  const shoulder = kind === 1 ? 0.45 : 0.28;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * shoulder, -w, len * 0.78, -w * 0.85, len, 0);
  ctx.bezierCurveTo(len * 0.78, w * 0.85, len * shoulder, w, 0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(0.6, len * 0.02);
    ctx.stroke();
  }
}

function drawLayer(cv: HTMLCanvasElement, L: Layer, clear: Clear) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const r = rng(L.seed);
  const narrow = W < 760;
  // the opening: an oval a little low of centre, taller below than above so the rose and buttons stay clear
  const cx = W / 2;
  const cy = H * 0.52;
  const rx = W * (narrow ? 0.4 : 0.33);
  const ryTop = H * (narrow ? 0.44 : 0.56); // the headline sits up here: keep the top middle clear
  const ryBot = H * (narrow ? 0.56 : 0.72);
  const scale = narrow ? W / 560 : Math.min(W, H * 1.6) / 1000; // leaf size follows the screen (bigger on phones)
  const dist = (x: number, y: number) => {
    const dx = (x - cx) / rx;
    const dy = (y - cy) / (y < cy ? ryTop : ryBot);
    return Math.sqrt(dx * dx + dy * dy);
  };

  ctx.filter = L.blur ? `blur(${L.blur}px)` : "none";

  // a soft dark shade under the leaves at the very edges, so the frame reads as solid where it is thickest
  const shade = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.45, cx, cy, Math.hypot(W, H) * 0.62);
  shade.addColorStop(0, "hsla(150 30% 6% / 0)");
  shade.addColorStop(1, `hsla(150 30% 6% / ${L.blur ? 0.55 : 0.35})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  let placed = 0;
  let tries = 0;
  while (placed < L.clusters && tries < L.clusters * 30) {
    tries++;
    const x = -W * 0.06 + r() * W * 1.12;
    const y = -H * 0.06 + r() * H * 1.12;
    const d = dist(x, y);
    // more leaves the further out; a ragged rim towards the opening
    if (d < L.edge + (r() - 0.5) * 0.25) continue;
    if (r() > Math.min(1, (d - L.edge + 0.35) * 1.4)) continue;
    // a cluster may start near the words, but none starts on them
    const inClear = (px: number, py: number, pad: number) =>
      !!clear && px > clear.x0 - pad && px < clear.x1 + pad && py > clear.y0 - pad && py < clear.y1 + pad;
    if (inClear(x, y, 0)) continue;
    placed++;

    // a cluster: a short twig reaching in towards the opening, with leaves along it and a fan at the tip
    const inward = Math.atan2(cy - y, cx - x) + (r() - 0.5) * 1.6;
    let twig = (20 + r() * 50) * scale * 2;
    let tx = x + Math.cos(inward) * twig;
    let ty = y + Math.sin(inward) * twig;
    // a twig heading into the words stops short of them
    for (let k = 0; k < 4 && inClear(tx, ty, 4); k++) {
      twig *= 0.6;
      tx = x + Math.cos(inward) * twig;
      ty = y + Math.sin(inward) * twig;
    }
    const light = L.light[0] + r() * (L.light[1] - L.light[0]);
    const hue = 140 + r() * 30;
    ctx.strokeStyle = `hsl(${hue - 20} 25% ${Math.max(2, light - 3)}%)`;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, 2.2 * scale + 0.5);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + tx) / 2 + (r() - 0.5) * twig * 0.4, (y + ty) / 2 + (r() - 0.5) * twig * 0.4, tx, ty);
    ctx.stroke();

    const kind = r() < 0.55 ? 0 : r() < 0.6 ? 1 : 2;
    const leaves = 4 + Math.floor(r() * 6);
    for (let i = 0; i < leaves; i++) {
      const t = 0.25 + (i / leaves) * 0.85;
      const lx = x + (tx - x) * t;
      const ly = y + (ty - y) * t;
      const len = (L.leafMin + r() * (L.leafMax - L.leafMin)) * scale * 100 * (0.7 + t * 0.4);
      if (inClear(lx, ly, len * (L.blur ? 0.9 : 0.6))) continue; // no leaf over the words
      const l = light + (r() - 0.5) * 4;
      const fill = `hsl(${hue + (r() - 0.5) * 12} ${18 + r() * 16}% ${Math.max(2, l)}%)`;
      const rim = L.rim && r() < L.rim ? `hsla(${hue - 10} 35% ${l + 22}% / ${0.25 + r() * 0.3})` : null;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(inward + (i % 2 ? 1 : -1) * (0.4 + r() * 0.9) + (r() - 0.5) * 0.4);
      leaf(ctx, len, kind, fill, rim);
      ctx.restore();
    }
  }
}

export default function ForestFrame() {
  const far = useRef<HTMLCanvasElement>(null);
  const near = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const draw = () => {
      const narrow = window.innerWidth < 760;
      // keep the leaves off the words: the headline, subtitle and buttons, measured where they sit now
      let clear: Clear = null;
      const host = far.current?.parentElement?.parentElement;
      const copy = host?.parentElement?.querySelector(".hero__copy");
      if (host && copy) {
        const base = host.getBoundingClientRect();
        const rects = [...copy.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width && r.height);
        if (rects.length) {
          clear = {
            x0: Math.min(...rects.map((r) => r.left)) - base.left,
            y0: Math.min(...rects.map((r) => r.top)) - base.top,
            x1: Math.max(...rects.map((r) => r.right)) - base.left,
            y1: Math.max(...rects.map((r) => r.bottom)) - base.top,
          };
        }
      }
      if (far.current)
        drawLayer(far.current, { seed: 11, clusters: narrow ? 210 : 230, leafMin: 0.32, leafMax: 0.55, light: [9, 17], blur: 0, edge: 1, rim: 0.35 }, clear);
      if (near.current)
        drawLayer(near.current, { seed: 29, clusters: narrow ? 80 : 90, leafMin: 0.6, leafMax: 1.0, light: [4, 9], blur: narrow ? 2 : 3.5, edge: 1.22, rim: 0 }, clear);
    };
    draw();
    // the text settles once the fonts arrive: measure again then
    document.fonts?.ready.then(() => draw());
    let t = 0;
    const onResize = () => {
      window.clearTimeout(t);
      t = window.setTimeout(draw, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(t);
    };
  }, []);

  return (
    <div className="forest" aria-hidden="true">
      <div className="forest__layer forest__layer--far">
        <canvas ref={far} />
      </div>
      <div className="forest__layer forest__layer--near">
        <canvas ref={near} />
      </div>
    </div>
  );
}
