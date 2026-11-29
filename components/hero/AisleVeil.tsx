"use client";

import { useEffect, useRef } from "react";
import { heroState } from "./state";

/*
 * "Down the aisle": the opening screen starts behind an ivory bridal veil with a glowing heart-shaped window in it,
 * the rose garden showing through. Scrolling opens the heart until the veil is gone and you are standing in the
 * garden; rose petals drift down the whole way. Drawn in code (no stock photos): the veil's folds and tulle are
 * painted once per screen size into an offscreen canvas, then each frame only cuts the heart and draws petals.
 */

type Petal = { u: number; z: number; k: number; s: number; c: string };

const PETAL_COLOURS = ["#d46f80", "#f1b3b8", "#f9d8c8", "#e88f9f", "#f6c6c9"];

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** A heart with its point at (x, y + r); about 2r wide and 2r tall. */
function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.15, x - r * 0.85, y - r * 1.35, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.85, y - r * 1.35, x + r * 1.7, y - r * 0.15, x, y + r);
  ctx.closePath();
}

/** The veil: warm ivory tulle with soft vertical folds, a fine net and a darker hem towards the edges. */
function paintVeil(W: number, H: number, dpr: number) {
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#fbf7f1");
  base.addColorStop(0.55, "#f6eee4");
  base.addColorStop(1, "#efe3d6");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // folds: light and shade alternating unevenly across the width, like gathered fabric
  const r = rng(5);
  const folds = ctx.createLinearGradient(0, 0, W, 0);
  const n = Math.max(7, Math.round(W / 110));
  for (let i = 0; i <= n; i++) {
    const at = Math.min(1, Math.max(0, i / n + (r() - 0.5) * (0.8 / n)));
    folds.addColorStop(at, i % 2 ? `rgba(255,255,255,${0.18 + r() * 0.22})` : `rgba(150,112,88,${0.025 + r() * 0.04})`);
  }
  ctx.fillStyle = folds;
  ctx.fillRect(0, 0, W, H);

  // the net: a faint diamond mesh
  const tile = document.createElement("canvas");
  tile.width = tile.height = 7;
  const t = tile.getContext("2d");
  if (t) {
    t.strokeStyle = "rgba(120,90,70,0.07)";
    t.lineWidth = 0.6;
    t.beginPath();
    t.moveTo(0, 0);
    t.lineTo(7, 7);
    t.moveTo(7, 0);
    t.lineTo(0, 7);
    t.stroke();
    const pat = ctx.createPattern(tile, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // a soft shade towards the edges, so the eye goes to the heart
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  v.addColorStop(0, "rgba(120,86,64,0)");
  v.addColorStop(1, "rgba(120,86,64,0.16)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  return cv;
}

export default function AisleVeil({ active, still }: { active: boolean; still: boolean }) {
  const veilRef = useRef<HTMLCanvasElement>(null);
  const petalRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(active);
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    live.current = active;
    if (active) wake.current();
  }, [active]);

  useEffect(() => {
    const vc = veilRef.current;
    const pc = petalRef.current;
    if (!vc || !pc) return;
    const v = vc.getContext("2d");
    const p = pc.getContext("2d");
    if (!v || !p) return;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let veil: HTMLCanvasElement | null = null;
    let petals: Petal[] = [];

    const size = () => {
      W = vc.clientWidth;
      H = vc.clientHeight;
      const narrow = W < 760;
      dpr = Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 2);
      for (const c of [vc, pc]) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      v.setTransform(dpr, 0, 0, dpr, 0, 0);
      p.setTransform(dpr, 0, 0, dpr, 0, 0);
      veil = paintVeil(W, H, dpr);
      const r = rng(7);
      petals = Array.from({ length: narrow ? 22 : 38 }, () => ({
        u: r(),
        z: r(),
        k: r() * 6.3,
        s: r(),
        c: PETAL_COLOURS[Math.floor(r() * PETAL_COLOURS.length)],
      }));
    };
    size();

    // eased pointer, so the heart drifts a touch with the mouse
    let mx = 0;
    let my = 0;
    let raf = 0;
    let veilGone = false;

    const frame = (now: number) => {
      if (!live.current || document.hidden) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      mx += (heroState.mx - mx) * 0.06;
      my += (heroState.my - my) * 0.06;
      const open = heroState.open;

      // ---- the veil and its heart window
      if (open < 1) {
        if (veilGone) {
          vc.style.visibility = "visible";
          veilGone = false;
        }
        v.clearRect(0, 0, W, H);
        const cx = W / 2 + mx * 10 * (1 - open);
        const cy = H * 0.5 + my * 7 * (1 - open);
        // the veil itself comes towards you as the heart opens
        const z = 1 + open * open * 0.35;
        if (veil) v.drawImage(veil, W / 2 - (W * z) / 2, H / 2 - (H * z) / 2, W * z, H * z);
        // the heart grows slowly at first, then sweeps out past the edges
        const r0 = Math.min(W, H) * (W < 760 ? 0.2 : 0.15);
        const rEnd = Math.max(W, H) * 2.2;
        const e = open * open * (3 - 2 * open);
        const r = r0 + (rEnd - r0) * Math.pow(e, 2.2);
        // a soft edge: the blurred "shadow" of the cut erases too
        v.save();
        v.globalCompositeOperation = "destination-out";
        v.shadowColor = "rgba(0,0,0,1)";
        v.shadowBlur = 14 + r * 0.05;
        heartPath(v, cx, cy, r);
        v.fill();
        v.restore();
        // a warm, slowly breathing glow round the window, fading as it opens
        const pulse = still ? 1 : 0.75 + 0.25 * Math.sin(now / 650);
        v.save();
        v.strokeStyle = `rgba(222, 178, 112, ${(0.75 * (1 - open) * pulse).toFixed(3)})`;
        v.lineWidth = 2;
        v.shadowColor = "rgba(246, 210, 150, 0.95)";
        v.shadowBlur = 26;
        heartPath(v, cx, cy, r);
        v.stroke();
        v.restore();
      } else if (!veilGone) {
        v.clearRect(0, 0, W, H);
        vc.style.visibility = "hidden";
        veilGone = true;
      }

      // ---- petals drifting down (in front of the veil and the garden)
      p.clearRect(0, 0, W, H);
      if (!still) {
        for (const e of petals) {
          const y = ((e.z + now / (16000 + e.s * 9000)) % 1) * (H + 40) - 20;
          const x = e.u * W + Math.sin(now / 900 + e.k) * 22 + mx * -12 * (0.5 + e.s);
          const rr = 3 + e.s * 7;
          p.save();
          p.translate(x, y);
          p.rotate(e.k + now / 1500);
          p.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(now / 700 + e.k)));
          p.globalAlpha = 0.85;
          p.fillStyle = e.c;
          p.beginPath();
          p.moveTo(0, rr);
          p.bezierCurveTo(-rr * 1.3, 0, -rr * 0.6, -rr, 0, -rr * 0.7);
          p.bezierCurveTo(rr * 0.6, -rr, rr * 1.3, 0, 0, rr);
          p.fill();
          p.restore();
        }
      }
    };

    wake.current = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    let t = 0;
    const onResize = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        size();
        wake.current();
      }, 120);
    };
    const onVis = () => wake.current();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [still]);

  return (
    <>
      <canvas ref={veilRef} className="aisle__veil" aria-hidden="true" />
      <canvas ref={petalRef} className="aisle__petals" aria-hidden="true" />
    </>
  );
}
