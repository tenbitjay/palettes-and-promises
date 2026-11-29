import * as THREE from "three";
import type { Sleeve } from "@/lib/cultures";

/* ------------------------------------------------------------ shared GLSL */

const NOISE = /* glsl */ `
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i + vec3(0,0,0)), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const DISSOLVE_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.32, 0.38) * dEdge * 2.5;
`;

/* ------------------------------------------------------------------- skin */

export type SkinUniforms = {
  uTips: { value: THREE.Vector3[] };
  uKnuckles: { value: THREE.Vector3[] };
  uHenna: { value: number };
  uHennaStyle: { value: number };
  uHennaColor: { value: THREE.Color };
  uNail: { value: THREE.Color };
  uNailA: { value: number };
  uDissolve: { value: number };
  /** 1 = backlit silhouette: every tone (palms and nails included) goes to the material colour. */
  uSil: { value: number };
};

export function makeSkinMaterial(tips: THREE.Vector3[], knuckles: THREE.Vector3[]) {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#c68863",
    roughness: 0.55,
    sheen: 0.25,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#c8604e"),
    clearcoat: 0.06,
    clearcoatRoughness: 0.6,
  });
  const u: SkinUniforms = {
    uTips: { value: tips },
    uKnuckles: { value: knuckles },
    uHenna: { value: 0 },
    uHennaStyle: { value: 0 },
    uHennaColor: { value: new THREE.Color("#6e2a12") },
    uNail: { value: new THREE.Color("#e9b9b3") },
    uNailA: { value: 0 },
    uDissolve: { value: 0 },
    uSil: { value: 0 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nvarying vec3 vBindN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;\nvBindN = normal;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vBind; varying vec3 vBindN;
uniform vec3 uTips[5]; uniform vec3 uKnuckles[14]; uniform float uHenna; uniform float uHennaStyle; uniform vec3 uHennaColor;
uniform vec3 uNail; uniform float uNailA; uniform float uDissolve; uniform float uSil;
${NOISE}
float ringLine(float r, float s, float w){ float d = abs(fract(r / s + 0.5) - 0.5) * s; return 1.0 - smoothstep(w, w * 1.8, d); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float dEdge = 0.0;
if (uDissolve > 0.0) {
  float dn = vnoise(vBind * 150.0) * 0.75 + vnoise(vBind * 420.0) * 0.25;
  if (dn < uDissolve * 1.05) discard;
  dEdge = 1.0 - smoothstep(0.0, 0.07, dn - uDissolve * 1.05);
}

float tipD = 1e3; vec3 tipV = vec3(1.0);
for (int i = 0; i < 5; i++) { vec3 dv = vBind - uTips[i]; float d = length(dv); if (d < tipD) { tipD = d; tipV = dv; } }
float back = smoothstep(0.05, 0.45, vBindN.x);
float palmSide = smoothstep(0.05, 0.55, -vBindN.x);

// --- living skin -------------------------------------------------------
float pore = vnoise(vBind * 900.0);
float blotch = vnoise(vBind * 90.0);
diffuseColor.rgb *= 0.965 + 0.05 * pore + 0.04 * (blotch - 0.5);
float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
// palms are lighter and pinker, most visibly on deeper skin tones
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3(0.30, 0.19, 0.16), palmSide * (0.18 + 0.55 * (1.0 - smoothstep(0.08, 0.5, lum))));
// knuckles: warmer skin plus fine crease lines across the finger
float kn = 0.0; float crease = 0.0;
for (int i = 0; i < 14; i++) {
  vec3 j = uKnuckles[i];
  float dj = length(vBind - j);
  if (dj > 0.016) continue;
  float lat = length(vBind.xz - j.xz);
  float dy = vBind.y - j.y;
  float near = 1.0 - smoothstep(0.008, 0.0125, lat);
  kn = max(kn, (1.0 - smoothstep(0.003, 0.011, dj)));
  float lines = 0.0;
  for (int k = -2; k <= 2; k++) lines = max(lines, 1.0 - smoothstep(0.00025, 0.0006, abs(dy - float(k) * 0.0017 - 0.0005 * sin(vBind.z * 900.0))));
  crease = max(crease, lines * near * (1.0 - smoothstep(0.002, 0.0055, abs(dy))));
}
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06, 0.9, 0.88), kn * (0.45 * back + 0.25));
diffuseColor.rgb *= 1.0 - crease * (0.16 * back + 0.22 * palmSide);
// warm, flushed fingertips
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.9, 0.88), (1.0 - smoothstep(0.006, 0.016, tipD)) * 0.6);

// henna
float hm = 1.0 - smoothstep(0.0105, 0.0125, tipD);
vec2 q = vec2(vBind.y - 0.012, vBind.z + 0.002);
float r = length(q); float ang = atan(q.y, q.x);
if (uHenna < 0.001) {
  // no henna on this hand
} else if (uHennaStyle < 0.5) {
  float rr = r * (1.0 + 0.13 * sin(ang * 8.0));
  float m = max(ringLine(rr, 0.0062, 0.00055), 1.0 - smoothstep(0.0032, 0.0040, r));
  float petals = (1.0 - smoothstep(0.0, 0.18, abs(sin(ang * 12.0)))) * step(0.012, r) * step(r, 0.019);
  m = max(m, petals) * (1.0 - smoothstep(0.025, 0.029, r));
  float bands = ringLine(vBind.y, 0.0105, 0.0006) * step(vBind.y, -0.036) * step(-0.088, vBind.y);
  float dots = (1.0 - smoothstep(0.0009, 0.0013, length(vec2(fract(vBind.y / 0.0105) - 0.5, 0.0) * 0.0105 + vec2(0.0, 0.0)))) * step(vBind.y, -0.036);
  float zz = abs(fract(vBind.z / 0.008) - 0.5) * 0.006;
  float wrist = 1.0 - smoothstep(0.0005, 0.0009, abs(vBind.y - 0.046 - zz));
  hm = max(hm, max(m, max(max(bands, dots * 0.0), wrist)) * back);
} else {
  float l1 = abs(fract((vBind.y + vBind.z) / 0.0085) - 0.5);
  float l2 = abs(fract((vBind.y - vBind.z) / 0.0085) - 0.5);
  float lat = (1.0 - smoothstep(0.05, 0.09, min(l1, l2))) * (1.0 - smoothstep(0.028, 0.032, r));
  float dotc = 1.0 - smoothstep(0.08, 0.14, length(vec2(l1, l2)));
  hm = max(hm, max(lat, dotc * (1.0 - smoothstep(0.028, 0.032, r))) * back);
}
diffuseColor.rgb = mix(diffuseColor.rgb, uHennaColor, clamp(hm * uHenna, 0.0, 1.0) * 0.88);

// nails: an elongated plate on the back of each fingertip, with a paler free edge
float nailD = length(vec3(tipV.x * 1.1, (tipV.y - 0.0035) * 0.62, tipV.z * 1.05));
float nail = (1.0 - smoothstep(0.0062, 0.0078, nailD)) * smoothstep(0.25, 0.65, vBindN.x);
vec3 natural = diffuseColor.rgb * vec3(1.06, 0.93, 0.93) + vec3(0.1, 0.07, 0.07);
natural = mix(natural, vec3(0.95, 0.9, 0.86), (1.0 - smoothstep(-0.004, -0.001, tipV.y)) * 0.6);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(natural, uNail, uNailA), nail * (1.0 - clamp(hm * uHenna, 0.0, 1.0) * 0.6));
float skinGloss = nail;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse, uSil);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.82 + 0.36 * pore) * mix(1.0, 0.3, skinGloss), 0.15, 1.0);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        DISSOLVE_EMISSIVE + "\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.22, 0.07, 0.05) * 0.18; // faint subsurface warmth",
      );
  };
  m.customProgramCacheKey = () => "pp-skin";
  return { material: m, uniforms: u };
}

/* ------------------------------------------------------- sleeve / forearm */

export type SleeveUniforms = { uMap2: { value: THREE.Texture | null }; uMix: { value: number }; uDissolve: { value: number } };

export function makeSleeveMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.6, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffffff"), side: THREE.DoubleSide });
  const u: SleeveUniforms = { uMap2: { value: null }, uMix: { value: 1 }, uDissolve: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLocal;\nuniform sampler2D uMap2; uniform float uMix; uniform float uDissolve;\n${NOISE}`)
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(uMap2, vMapUv), uMix);
  diffuseColor *= sampledDiffuseColor;
#endif
float dEdge = 0.0;
if (uDissolve > 0.0) {
  float dn = vnoise(vLocal * 150.0) * 0.75 + vnoise(vLocal * 420.0) * 0.25;
  if (dn < uDissolve * 1.05) discard;
  dEdge = 1.0 - smoothstep(0.0, 0.07, dn - uDissolve * 1.05);
}`,
      )
      .replace("#include <emissivemap_fragment>", DISSOLVE_EMISSIVE);
  };
  m.customProgramCacheKey = () => "pp-sleeve";
  return { material: m, uniforms: u };
}

/* --------------------------------------------------------- sleeve textures */

const texCache = new Map<string, THREE.CanvasTexture>();

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amt: number) {
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amt;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function silkSheen(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 0.12) {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(Math.sin(i * 1.7) * 0.5 + 0.5) * strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Canvas texture for a sleeve. Canvas bottom = the cuff at the wrist. */
export function sleeveTexture(s: Sleeve, skin: string): THREE.CanvasTexture {
  const key = `${s.style}|${s.base}|${s.accent}|${s.accent2}|${s.accent3}|${s.style === "bare" ? skin : ""}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 512;
  const [c, x] = canvas(W, H);
  const A = s.accent ?? "#d4af37";
  const B = s.accent2 ?? A;
  const C = s.accent3 ?? B;
  x.fillStyle = s.style === "bare" ? skin : s.base;
  x.fillRect(0, 0, W, H);

  switch (s.style) {
    case "border": {
      silkSheen(x, W, H);
      x.fillStyle = A;
      x.fillRect(0, H - 58, W, 34);
      x.fillStyle = B;
      for (let i = 0; i < W; i += 16) {
        x.beginPath();
        x.moveTo(i, H - 41);
        x.lineTo(i + 8, H - 53);
        x.lineTo(i + 16, H - 41);
        x.lineTo(i + 8, H - 29);
        x.closePath();
        x.fill();
      }
      x.fillStyle = A;
      x.fillRect(0, H - 70, W, 3);
      x.fillRect(0, H - 16, W, 3);
      // scattered zari buttis
      x.fillStyle = A;
      for (let r = 0; r < 10; r++)
        for (let k = 0; k < 6; k++) {
          const cx = k * 44 + (r % 2) * 22 + 8;
          const cy = r * 40 + 10;
          x.beginPath();
          x.arc(cx, cy, 2.6, 0, Math.PI * 2);
          x.fill();
        }
      break;
    }
    case "brocade": {
      silkSheen(x, W, H, 0.1);
      x.strokeStyle = A;
      x.fillStyle = A;
      x.lineWidth = 1.6;
      for (let r = 0; r < 12; r++)
        for (let k = 0; k < 5; k++) {
          const cx = k * 56 + (r % 2) * 28 + 14;
          const cy = r * 44 + 18;
          for (let p = 0; p < 4; p++) {
            x.beginPath();
            x.ellipse(cx + Math.cos((p * Math.PI) / 2) * 6, cy + Math.sin((p * Math.PI) / 2) * 6, 5, 3, (p * Math.PI) / 2, 0, Math.PI * 2);
            x.stroke();
          }
          x.beginPath();
          x.arc(cx, cy, 2.2, 0, Math.PI * 2);
          x.fill();
        }
      x.fillRect(0, H - 10, W, 4);
      break;
    }
    case "kente": {
      const cols = [s.base, A, B, C];
      for (let r = 0; r < H / 32; r++)
        for (let k = 0; k < W / 32; k++) {
          const vertical = (r + k) % 2 === 0;
          const col = cols[(r * 3 + k) % cols.length];
          x.fillStyle = col;
          x.fillRect(k * 32, r * 32, 32, 32);
          x.fillStyle = cols[(r + k + 1) % cols.length];
          for (let t = 4; t < 32; t += 8) {
            if (vertical) x.fillRect(k * 32 + t, r * 32, 3, 32);
            else x.fillRect(k * 32, r * 32 + t, 32, 3);
          }
        }
      noise(x, W, H, 18);
      break;
    }
    case "saekdong": {
      // rainbow bands right above the white cuff (the part of the sleeve that stays in view)
      const cols = [A, B, C, s.base, "#F7F2EA"];
      for (let i = 0; H - 30 - (i + 1) * 15 > 0; i++) {
        x.fillStyle = cols[i % cols.length];
        x.fillRect(0, H - 30 - (i + 1) * 15, W, 15);
      }
      x.fillStyle = "#FBF8F2";
      x.fillRect(0, H - 30, W, 30);
      silkSheen(x, W, H, 0.12);
      break;
    }
    case "lace": {
      x.strokeStyle = "rgba(196,178,150,0.55)";
      x.lineWidth = 1.1;
      for (let r = 0; r < 16; r++)
        for (let k = 0; k < 9; k++) {
          const cx = k * 30 + (r % 2) * 15;
          const cy = r * 32 + 8;
          x.beginPath();
          x.arc(cx, cy, 9, 0, Math.PI * 2);
          x.stroke();
          for (let p = 0; p < 6; p++) {
            const a = (p / 6) * Math.PI * 2;
            x.beginPath();
            x.ellipse(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3.2, 1.6, a, 0, Math.PI * 2);
            x.stroke();
          }
        }
      // scalloped cuff
      x.fillStyle = s.base;
      x.fillRect(0, H - 30, W, 30);
      x.strokeStyle = "rgba(180,160,130,0.7)";
      for (let i = 0; i < W; i += 16) {
        x.beginPath();
        x.arc(i + 8, H - 30, 8, 0, Math.PI);
        x.stroke();
      }
      break;
    }
    case "satin":
      silkSheen(x, W, H, 0.16);
      x.fillStyle = "rgba(0,0,0,0.06)";
      x.fillRect(0, H - 14, W, 2);
      break;
    case "suit": {
      noise(x, W, H, 14);
      x.fillStyle = A; // shirt cuff
      x.fillRect(0, H - 44, W, 44);
      x.fillStyle = "rgba(0,0,0,0.12)";
      x.fillRect(0, H - 45, W, 2);
      x.fillStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i < W; i += 6) x.fillRect(i, 0, 1, H - 46);
      break;
    }
    case "tartan": {
      x.globalAlpha = 0.55;
      const bands: [string, number, number][] = [
        [A, 0, 40],
        [B, 58, 8],
        [A, 90, 40],
        ["#F4E4B0", 140, 4],
      ];
      for (const [col, off, w] of bands)
        for (let i = 0; i < 2; i++) {
          x.fillStyle = col;
          x.fillRect(off + i * 160, 0, w, H);
          x.fillRect(0, off + i * 160, W, w);
          x.fillRect(0, off + 320 + i * 160, W, w);
        }
      x.globalAlpha = 1;
      noise(x, W, H, 16);
      break;
    }
    case "embroidered": {
      silkSheen(x, W, H, 0.08);
      const cols = [A, B, C];
      for (let k = 0; k < 7; k++) {
        const cx = k * 38 + 14;
        const cy = H - 70;
        for (let p = 0; p < 6; p++) {
          x.fillStyle = cols[(k + p) % 3];
          const a = (p / 6) * Math.PI * 2;
          x.beginPath();
          x.ellipse(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 6, 3.5, a, 0, Math.PI * 2);
          x.fill();
        }
        x.fillStyle = "#3D7A4A";
        x.beginPath();
        x.ellipse(cx + 18, cy + 16, 7, 3, 0.6, 0, Math.PI * 2);
        x.fill();
      }
      x.fillStyle = A;
      x.fillRect(0, H - 30, W, 4);
      x.fillRect(0, H - 108, W, 3);
      break;
    }
    case "check": {
      x.fillStyle = A;
      for (let i = 0; i < W; i += 64) x.fillRect(i + 40, 0, 10, H);
      for (let i = 0; i < H; i += 64) x.fillRect(0, i + 40, W, 10);
      x.globalAlpha = 0.35;
      for (let i = 0; i < W; i += 64) x.fillRect(i + 20, 0, 3, H);
      x.globalAlpha = 1;
      noise(x, W, H, 16);
      break;
    }
    case "tapa": {
      x.fillStyle = A;
      for (let r = 0; r < H / 32; r++) {
        if (r % 3 === 1) {
          for (let k = 0; k < W; k += 16) {
            x.beginPath();
            x.moveTo(k, r * 32 + 28);
            x.lineTo(k + 8, r * 32 + 6);
            x.lineTo(k + 16, r * 32 + 28);
            x.fill();
          }
        } else {
          x.fillRect(0, r * 32 + 14, W, 3);
          for (let k = 0; k < W; k += 12) x.fillRect(k, r * 32 + 20, 5, 5);
        }
      }
      noise(x, W, H, 20);
      break;
    }
    case "knit": {
      x.strokeStyle = "rgba(0,0,0,0.12)";
      x.lineWidth = 2;
      for (let i = 0; i < W; i += 10)
        for (let j = 0; j < H; j += 12) {
          x.beginPath();
          x.moveTo(i, j);
          x.lineTo(i + 5, j + 6);
          x.lineTo(i + 10, j);
          x.stroke();
        }
      x.fillStyle = "rgba(0,0,0,0.08)";
      for (let i = 0; i < W; i += 6) x.fillRect(i, H - 50, 2, 50);
      break;
    }
    case "bare": {
      const g = x.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, "rgba(0,0,0,0.06)");
      g.addColorStop(0.5, "rgba(255,255,255,0.06)");
      g.addColorStop(1, "rgba(0,0,0,0.06)");
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      break;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

export function sleeveRoughness(style: Sleeve["style"]) {
  return { satin: 0.32, brocade: 0.38, border: 0.36, saekdong: 0.38, lace: 0.7, suit: 0.82, tartan: 0.9, embroidered: 0.55, kente: 0.8, check: 0.9, tapa: 0.95, knit: 0.97, bare: 0.5 }[style];
}

/* ----------------------------------------------------------- rose petals */

export function makePetalMaterial(detail: THREE.Texture) {
  detail.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({
    map: detail,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
#ifdef USE_MAP
vec2 pu = vMapUv;
float baseL = 1.0 - smoothstep(0.0, 0.32, pu.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3(0.42, 0.38, 0.26), baseL * 0.5);
float vein = abs(sin(atan(pu.x - 0.5, pu.y + 0.3) * 54.0));
diffuseColor.rgb *= 1.0 - 0.09 * (1.0 - smoothstep(0.0, 0.3, vein)) * (1.0 - baseL * 0.6);
float edge = smoothstep(0.3, 0.5, abs(pu.x - 0.5)) + smoothstep(0.86, 1.0, pu.y);
diffuseColor.rgb *= 1.0 - 0.22 * clamp(edge, 0.0, 1.0);
#endif`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.12; // soft, velvety glow in place of physical sheen");
  };
  m.customProgramCacheKey = () => "pp-petal";
  return m;
}

/** A cupped, slightly rolled rose petal: grid geometry shaped like a real petal (narrow base, broad notched top). */
export function rosePetalGeometry() {
  const SEG_U = 14;
  const SEG_V = 16;
  const g = new THREE.PlaneGeometry(1, 1, SEG_U, SEG_V);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const xn = u * 2 - 1; // -1..1 across
    // width profile: narrow claw at the base, broad rounded top
    const width = 0.16 + 0.84 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5) ** 0.8;
    const halfW = 0.5 * width;
    let y = v * (1 - 0.14 * xn * xn); // rounded top corners
    y -= 0.06 * Math.exp(-((xn / 0.18) ** 2)) * v ** 8; // tiny notch
    const x = xn * halfW;
    // cup across the width, roll the top edge outwards, slight lengthwise bow
    let z = 0.32 * (xn * xn) * width;
    z -= 0.18 * Math.max(0, v - 0.72) ** 2 * 4 * (0.6 + 0.4 * xn * xn);
    z += 0.08 * Math.sin(v * Math.PI);
    z += 0.02 * Math.sin(xn * 9 + v * 5) * v; // ruffled edge
    pos.setXYZ(i, x, y, z);
  }
  g.translate(0, -0.15, 0);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------ misc sprites */

export function flashTexture() {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,250,240,0.9)");
  g.addColorStop(0.35, "rgba(255,236,220,0.25)");
  g.addColorStop(1, "rgba(255,230,210,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = "lighter";
  for (const [w, h] of [
    [128, 3],
    [3, 128],
  ]) {
    const lg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    lg.addColorStop(0, "rgba(255,255,255,0.9)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = lg;
    x.fillRect(64 - w / 2, 64 - h / 2, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function runnerTexture() {
  const [c, x] = canvas(256, 1024);
  x.fillStyle = "#F7F1E8";
  x.fillRect(0, 0, 256, 1024);
  x.strokeStyle = "rgba(200,170,110,0.55)";
  x.lineWidth = 2;
  x.strokeRect(14, -10, 228, 1044);
  x.setLineDash([3, 6]);
  x.strokeRect(24, -10, 208, 1044);
  noise(x, 256, 1024, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

export function glowFloorTexture() {
  const [c, x] = canvas(256, 256);
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,214,170,0.55)");
  g.addColorStop(0.5, "rgba(170,120,140,0.25)");
  g.addColorStop(1, "rgba(60,40,60,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
