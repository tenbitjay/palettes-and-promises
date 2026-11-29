"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { loading, markReady } from "@/lib/loading";
import * as THREE from "three";

/**
 * Written by the Hero section: scroll progress across the hero (0 → 1), and where the pointer or finger is
 * (mx, my in −1…1 from the centre of the screen; `touch` while a finger is down).
 */
export const bloomState = { p: 0, mx: 0, my: 0, touch: false };

const PI = Math.PI;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/* ------------------------------------------------------------------ petals */
/*
 * Every petal is a flat grid shaped in the vertex shader: narrow at the base, widest two-thirds up, a rounded
 * tip; cupped across its width (inner petals wrap tight round the heart), leaning out from the stem and rolling
 * back at the tip as the flower opens — outer petals first. Per instance: (t = inner→outer, seed, flower id).
 */
const PETAL_VERT = /* glsl */ `
attribute vec3 aPetal; // t, seed, flower
uniform float uOpen[6];
varying float vV; varying float vU; varying float vT; varying float vF;
varying vec3 vN; varying vec3 vW;

vec3 petal(float u, float v, float t, float seed, float open) {
  float L = mix(0.34, 1.0, pow(t, 0.75)) * (0.9 + 0.2 * seed);
  float wmax = L * mix(0.7, 1.0, t);
  float w = wmax * pow(sin(3.14159 * pow(clamp(v, 0.0, 1.0), 1.6)), 0.45) + 0.02 * L;
  float o = clamp(open * (0.55 + 0.9 * t) - 0.15 * (1.0 - t), 0.0, 1.4);
  float tilt0 = mix(0.03, 0.42, t) + o * mix(0.1, 1.05, t);
  float curl = 0.3 * t + o * t * 1.5;
  // the spine, integrated (y up the stem, z outward)
  vec2 s = vec2(0.0);
  float dv = v / 8.0;
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.5) * dv;
    float th = tilt0 + curl * a * a;
    s += vec2(sin(th), cos(th)) * dv * L;
  }
  float thv = tilt0 + curl * v * v;
  vec3 N = vec3(0.0, -sin(thv), cos(thv));
  // cupped across the width
  float cup = mix(3.2, 1.1, t) * (1.0 - 0.55 * min(o, 1.0)) / max(L, 0.25);
  float ang = u * w * cup;
  float R = 1.0 / cup;
  float noff = -(1.0 - cos(ang)) * R;
  // soft ruffles along the edge of the outer petals
  noff += sin(u * 16.0 + seed * 9.0) * 0.018 * v * v * t * (0.4 + o);
  return vec3(sin(ang) * R, s.y, s.x) + N * noff;
}

void main() {
  float t = aPetal.x; float seed = aPetal.y; float f = aPetal.z;
  float open = uOpen[int(f + 0.5)];
  float u = uv.x - 0.5; float v = uv.y;
  vec3 p = petal(u, v, t, seed, open);
  float e = 0.01;
  vec3 pu = petal(u + e, v, t, seed, open) - p;
  vec3 pv = petal(u, v + e, t, seed, open) - p;
  vec3 n = normalize(cross(pu, pv));
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(m) * n);
  vV = v; vU = u; vT = t; vF = f;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PETAL_FRAG = /* glsl */ `
uniform vec3 uBase[6]; uniform vec3 uEdge[6]; uniform vec3 uKey;
varying float vV; varying float vU; varying float vT; varying float vF;
varying vec3 vN; varying vec3 vW;
void main() {
  int fi = int(vF + 0.5);
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 col = mix(uBase[fi], uEdge[fi], smoothstep(0.1, 0.95, vV));
  col = mix(col * 0.8, col, smoothstep(0.0, 0.7, vT)); // the heart of the bloom is deeper
  col *= 1.0 - 0.045 * pow(abs(sin(vU * 46.0)), 6.0) * vV; // fine veins
  vec3 L = normalize(uKey);
  vec3 V = normalize(cameraPosition - vW);
  float diff = max(dot(n, L), 0.0);
  float through = max(dot(-n, L), 0.0); // light glowing through a thin petal
  vec3 lit = col * (0.5 + 0.6 * diff) + col * vec3(1.0, 0.86, 0.82) * through * 0.42;
  lit *= mix(0.58, 1.0, smoothstep(0.0, 0.55, vV)) * mix(0.78, 1.0, vT); // soft shade deep in the flower
  lit += uEdge[fi] * pow(1.0 - abs(dot(n, V)), 3.0) * 0.14; // a light rim
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Flowers: 0 main rose, 1 second rose, 2 bud, 3 sepals, 4 loose falling petals. */
const PALETTE = {
  base: ["#a8344f", "#d9837b", "#9c2c48", "#4f6b3e", "#d46f80", "#000000"],
  edge: ["#f1b3b8", "#f9d8c8", "#e88f9f", "#8aa56e", "#f6c4c8", "#000000"],
};

type FlowerSpec = { pos: [number, number, number]; rot: [number, number, number]; scale: number; petals: number; id: number };
const FLOWERS: FlowerSpec[] = [
  { pos: [0.05, -0.42, 0], rot: [0.62, 0.15, -0.05], scale: 0.5, petals: 34, id: 0 },
  { pos: [-0.72, -0.9, -0.25], rot: [0.5, 0.5, 0.35], scale: 0.36, petals: 28, id: 1 },
  { pos: [0.62, -0.18, -0.35], rot: [0.25, -0.3, -0.25], scale: 0.2, petals: 14, id: 2 },
];

/** Fewer vertices on phones: the petals stay smooth at that size. */
function petalGeometry(narrow = false) {
  return narrow ? new THREE.PlaneGeometry(1, 1, 7, 12) : new THREE.PlaneGeometry(1, 1, 10, 18);
}

function useMaterials() {
  return useMemo(() => {
    const petal = new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: PETAL_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uOpen: { value: [0.3, 0.3, 0.1, 1.25, 0.7, 0] },
        uBase: { value: PALETTE.base.map((c) => new THREE.Color(c)) },
        uEdge: { value: PALETTE.edge.map((c) => new THREE.Color(c)) },
        uKey: { value: new THREE.Vector3(-0.6, 0.9, 0.8) },
      },
    });
    const stem = new THREE.MeshStandardMaterial({ color: "#5c7a4a", roughness: 0.55 });
    const leaf = new THREE.MeshStandardMaterial({ color: "#6f9159", roughness: 0.5, side: THREE.DoubleSide });
    return { petal, stem, leaf };
  }, []);
}

function leafShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.34, 0.2, 0.36, 0.7, 0, 1);
  s.bezierCurveTo(-0.36, 0.7, -0.34, 0.2, 0, 0);
  const g = new THREE.ShapeGeometry(s, 10);
  // a gentle fold along the midrib and an arch along the length
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, Math.abs(x) * 0.35 - Math.sin(y * PI) * 0.12);
  }
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ the bouquet */
function Bouquet({ narrow }: { narrow: boolean }) {
  const mats = useMaterials();
  const group = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);

  const built = useMemo(() => {
    const geo = petalGeometry(narrow);
    const sepalsPer = 5;
    const total = FLOWERS.reduce((n, f) => n + f.petals + sepalsPer, 0);
    const mesh = new THREE.InstancedMesh(geo, mats.petal, total);
    const attr = new Float32Array(total * 3);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    let k = 0;
    const golden = PI * (3 - Math.sqrt(5));
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // each flower's petals in a phyllotaxis spiral, inner (t=0) to outer (t=1)
    FLOWERS.forEach((f) => {
      for (let i = 0; i < f.petals; i++) {
        const t = i / (f.petals - 1);
        const a = i * golden;
        e.set(0, a, 0);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(Math.sin(a) * 0.03 * t, 0, Math.cos(a) * 0.03 * t), q, new THREE.Vector3(1, 1, 1));
        mesh.setMatrixAt(k, m);
        attr.set([t, rnd(), f.id], k * 3);
        k++;
      }
      for (let i = 0; i < sepalsPer; i++) {
        const a = (i / sepalsPer) * PI * 2 + 0.3;
        q.setFromEuler(e.set(0, a, 0));
        m.compose(new THREE.Vector3(0, -0.02, 0), q, new THREE.Vector3(0.55, 0.45, 0.55));
        mesh.setMatrixAt(k, m);
        attr.set([1, rnd(), 3], k * 3);
        k++;
      }
    });
    geo.setAttribute("aPetal", new THREE.InstancedBufferAttribute(attr, 3));
    mesh.frustumCulled = false;
    // which instances belong to which flower (their matrices are re-based on the flower head each frame)
    const local: THREE.Matrix4[] = [];
    for (let i = 0; i < total; i++) {
      const mm = new THREE.Matrix4();
      mesh.getMatrixAt(i, mm);
      local.push(mm);
    }
    const owner: number[] = [];
    FLOWERS.forEach((f, fi) => {
      for (let i = 0; i < f.petals + sepalsPer; i++) owner.push(fi);
    });

    // stems from below the frame up to each head, and leaves along them
    const stems: THREE.Mesh[] = [];
    const leaves: THREE.Mesh[] = [];
    const lg = leafShape();
    FLOWERS.forEach((f, fi) => {
      const [x, y, z] = f.pos;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x * 0.35, -3.2, z * 0.5),
        new THREE.Vector3(x * 0.6 + 0.05 * (fi - 1), (y - 3.2) * 0.5, z * 0.8),
        new THREE.Vector3(x * 0.95, y - 0.35, z),
        new THREE.Vector3(x, y - 0.02, z),
      ]);
      stems.push(new THREE.Mesh(new THREE.TubeGeometry(curve, narrow ? 24 : 48, 0.022 * (f.scale / 0.5 + 0.4), narrow ? 6 : 8), mats.stem));
      const nLeaves = fi === 2 ? 1 : 2;
      for (let j = 0; j < nLeaves; j++) {
        const u = 0.32 + j * 0.22;
        const p = curve.getPoint(u);
        const leaf = new THREE.Mesh(lg, mats.leaf);
        const side = (j + fi) % 2 === 0 ? 1 : -1;
        leaf.position.copy(p);
        leaf.rotation.set(0.5, side * 0.6 + fi * 0.4, side * -1.05);
        leaf.scale.setScalar(0.42 * (f.scale / 0.5 + 0.4));
        leaves.push(leaf);
      }
    });
    return { mesh, local, owner, stems, leaves };
  }, [mats, narrow]);

  // loose petals: a shower that falls once as the page opens, then a steady drift through the frame
  const fall = useMemo(() => {
    const ambient = narrow ? 14 : 30;
    const shower = narrow ? 26 : 60;
    const n = ambient + shower;
    const geo = petalGeometry(narrow);
    const attr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) attr.set([0.85, (i * 0.37) % 1, 4], i * 3);
    geo.setAttribute("aPetal", new THREE.InstancedBufferAttribute(attr, 3));
    const mesh = new THREE.InstancedMesh(geo, mats.petal, n);
    mesh.frustumCulled = false;
    const seeds = Array.from({ length: n }, (_, i) => ({
      x: ((i * 0.618) % 1) * 2 - 1,
      z: -0.6 + ((i * 0.31) % 1) * 1.4,
      speed: 0.06 + ((i * 0.53) % 1) * 0.06,
      phase: i * 1.7,
      size: 0.07 + ((i * 0.29) % 1) * 0.05,
      // shower petals start above the frame at staggered heights and fall once, a little faster
      once: i >= ambient,
      y0: 1.9 + ((i * 0.437) % 1) * 3.2,
      fallSpeed: 0.55 + ((i * 0.71) % 1) * 0.45,
    }));
    return { mesh, seeds };
  }, [mats, narrow]);

  const _m = useMemo(() => new THREE.Matrix4(), []);
  const _h = useMemo(() => new THREE.Matrix4(), []);
  const _q = useMemo(() => new THREE.Quaternion(), []);
  const _e = useMemo(() => new THREE.Euler(), []);
  const _v = useMemo(() => new THREE.Vector3(), []);
  const _s = useMemo(() => new THREE.Vector3(), []);
  const look = useRef({ x: 0, y: 0 });

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // hold at the start until the preloader lifts, so the bouquet grows in (and the petals shower) on screen
    if (start.current === null || !loading.revealed) start.current = t;
    markReady("bloom");
    const since = t - start.current;
    const p = bloomState.p;
    // grows up into the frame on arrival, then blooms with the scroll
    const grow = 1 - Math.pow(1 - clamp01(since / 2.6), 3);
    const g = group.current;
    // the bouquet turns to follow the pointer (or a finger on a phone), easing in gently
    look.current.x += (bloomState.mx - look.current.x) * 0.05;
    look.current.y += (bloomState.my - look.current.y) * 0.05;
    const lx = look.current.x;
    const ly = look.current.y;
    if (g) {
      const base = narrow ? -0.3 : -0.22;
      g.position.set(lx * 0.12, lerp(-2.6, base, grow) + p * 0.35, 0);
      g.rotation.z = Math.sin(t * 0.55) * 0.025 - lx * 0.06;
      g.rotation.x = ly * 0.1;
      g.rotation.y = Math.sin(t * 0.3) * 0.08 + p * 0.25 + lx * 0.45;
      g.scale.setScalar((narrow ? 0.8 : 1.28) * (1 + p * 0.12));
    }
    const open = 0.18 + 0.32 * smooth(clamp01((since - 0.6) / 2.4)) + 0.55 * smooth(p);
    const u = mats.petal.uniforms.uOpen.value as number[];
    u[0] = open;
    u[1] = open * 0.92;
    u[2] = 0.08 + open * 0.22;

    // place every petal on its flower's head (each head sways a little on its own)
    FLOWERS.forEach((f, fi) => {
      _e.set(f.rot[0] + Math.sin(t * 0.8 + fi) * 0.03, f.rot[1], f.rot[2] + Math.sin(t * 0.6 + fi * 2) * 0.03);
      _q.setFromEuler(_e);
      _h.compose(_v.set(...f.pos), _q, _s.setScalar(f.scale));
      for (let i = 0; i < built.owner.length; i++) {
        if (built.owner[i] !== fi) continue;
        _m.multiplyMatrices(_h, built.local[i]);
        built.mesh.setMatrixAt(i, _m);
      }
    });
    built.mesh.instanceMatrix.needsUpdate = true;

    // drifting petals, nudged aside by the pointer
    const halfH = 1.6;
    const halfW = halfH * (state.size.width / state.size.height);
    const px = lx * halfW;
    const py = -ly * halfH;
    fall.seeds.forEach((s, i) => {
      let y: number;
      if (s.once) {
        y = s.y0 - since * s.fallSpeed;
        if (y < -2.3) {
          // fallen past the bottom: tuck it away
          _m.makeScale(0, 0, 0);
          fall.mesh.setMatrixAt(i, _m);
          return;
        }
      } else {
        y = 1.9 - (((t * s.speed + s.phase * 0.13) % 1) * 4.2);
      }
      _v.set(s.x * halfW * 0.92 + Math.sin(t * 0.7 + s.phase) * 0.25, y, s.z);
      const dx = _v.x - px;
      const dy = _v.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < 0.5) {
        const push = (0.5 - d2) * 0.9;
        _v.x += dx * push;
        _v.y += dy * push;
      }
      _q.setFromEuler(_e.set(t * 0.6 + s.phase, t * 0.4 + s.phase * 2, t * 0.3));
      _m.compose(_v, _q, _s.setScalar(s.size));
      fall.mesh.setMatrixAt(i, _m);
    });
    fall.mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={group}>
        <primitive object={built.mesh} />
        {built.stems.map((m, i) => (
          <primitive key={`s${i}`} object={m} />
        ))}
        {built.leaves.map((m, i) => (
          <primitive key={`l${i}`} object={m} />
        ))}
      </group>
      <primitive object={fall.mesh} />
    </>
  );
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The hero's 3D bouquet on a transparent canvas (the page's sky and the giant name show through).
 * It only renders while the hero is on screen; phones render at a lighter resolution without MSAA.
 */
export default function BloomScene({ narrow, active }: { narrow: boolean; active: boolean }) {
  return (
    <Canvas
      className="hero__canvas"
      frameloop={active ? "always" : "never"}
      dpr={[1, narrow ? 1.5 : 2]}
      gl={{ alpha: true, antialias: !narrow, powerPreference: "high-performance" }}
      camera={{ position: [0, 0, 6], fov: 30 }}
      flat={false}
    >
      <hemisphereLight args={["#fff4ec", "#d7dcc8", 1.3]} />
      <directionalLight position={[-3, 4, 4]} intensity={1.6} color="#fff1e6" />
      <Bouquet narrow={narrow} />
    </Canvas>
  );
}
