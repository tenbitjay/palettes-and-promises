"use client";

import { useEffect, useRef } from "react";
import { loading, markReady } from "@/lib/loading";
import { heroState } from "./state";

/*
 * The hero's background photograph — a garden path under arches of roses — given depth (2.5D).
 * A depth guess suits this picture: the far end of the path, near the vanishing point, is far away;
 * the arches and roses towards the edges and the bottom are close. From that:
 *   - the pointer (or a finger) shifts near things more than far ones, so the photo moves like real space;
 *   - scrolling walks you forward down the path, the near arches opening out faster than the far ones;
 *   - on arrival the view eases back from a slight push-in, and it breathes very slowly at rest.
 * Plain WebGL, one full-screen triangle; it only draws while the hero is on screen.
 */

const VERT = `
attribute vec2 position;
varying vec2 vUv;
void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
uniform sampler2D uImg;
uniform vec2 uRes;
uniform float uImgAspect, uZoom, uTime, uAlpha;
uniform vec2 uMouse;
uniform vec2 uFocus;
uniform vec3 uWash;
varying vec2 vUv;
void main() {
  // cover the screen with the photo, with a little overscan so the edges never show while it moves
  float sa = uRes.x / uRes.y;
  vec2 fit = sa > uImgAspect ? vec2(1.0, uImgAspect / sa) : vec2(sa / uImgAspect, 1.0);
  vec2 uv = (vUv - 0.5) * fit / 1.12 + 0.5;
  // depth: far at the end of the path (the vanishing point, uFocus), near towards the edges and the floor
  vec2 V = uFocus;
  float d = clamp(length((uv - V) * vec2(1.0, 1.3)) * 1.8 + (V.y - uv.y) * 0.35, 0.0, 1.0);
  // walk forward: near things open out faster than far ones
  float z = uZoom + sin(uTime * 0.25) * 0.012;
  uv = V + (uv - V) / (1.0 + z * (0.35 + 0.9 * d));
  // look around: near things shift more than far ones
  uv += uMouse * vec2(0.032, 0.022) * (d - 0.25);
  vec3 c = texture2D(uImg, clamp(uv, 0.002, 0.998)).rgb;
  // a light ivory wash towards the top, where the headline sits (the words carry their own glow too)
  c = mix(c, uWash, smoothstep(0.45, 0.98, vUv.y) * 0.42 + 0.03);
  c *= mix(0.9, 1.0, smoothstep(1.05, 0.35, length(vUv - 0.5) * 1.35));
  gl_FragColor = vec4(c * uAlpha, uAlpha);
}`;

/**
 * src: the photo. focus: where its vanishing point is, as fractions of the photo from the top-left (default: centre).
 */
export default function PhotoDepth({ src, active, focus = [0.5, 0.5] }: { src: string; active: boolean; focus?: [number, number] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(active);
  const start = useRef<() => void>(() => {});
  live.current = active;
  // when the hero comes back on screen, wake the draw loop
  useEffect(() => {
    if (active) start.current();
  }, [active]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return;
    const sh = (type: number, code: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const uRes = u("uRes"), uImgAspect = u("uImgAspect"), uZoom = u("uZoom"), uTime = u("uTime"), uAlpha = u("uAlpha"), uMouse = u("uMouse");
    gl.uniform3f(u("uWash"), 0.976, 0.953, 0.925);
    // the shader's y runs bottom-up
    gl.uniform2f(u("uFocus"), focus[0], 1 - focus[1]);

    const tex = gl.createTexture();
    let ready = false;
    let readyAt = 0;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.uniform1f(uImgAspect, img.naturalWidth / img.naturalHeight);
      ready = true;
      readyAt = performance.now();
      markReady("photo");
    };
    img.src = src;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const r = cv.getBoundingClientRect();
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uRes, cv.width, cv.height);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();

    const t0 = performance.now();
    let mx = 0;
    let my = 0;
    let raf = 0;
    const frame = (now: number) => {
      // sleep while the hero is off screen or the tab is hidden; start() wakes it
      if (!live.current || document.hidden) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      if (!ready) return;
      mx += (heroState.mx - mx) * 0.06;
      my += (heroState.my - my) * 0.06;
      const since = loading.revealed ? (now - Math.max(readyAt, loading.revealedAt)) / 1000 : 0;
      const intro = Math.pow(Math.max(0, 1 - since / 2.8), 3); // eases back from a slight push-in on arrival
      gl.uniform1f(uZoom, intro * 0.16 + heroState.walk * 0.85);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform2f(uMouse, mx, -my);
      gl.uniform1f(uAlpha, Math.min(1, since / 0.8));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    start.current = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onVis = () => start.current();
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [src]);

  return <canvas ref={canvas} className="hero__photo" aria-hidden="true" />;
}
