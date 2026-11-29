"use client";

/**
 * The 3D scroll story. Everything is procedural (no model downloads), so the
 * 3D payload is just three.js + R3F code — far under the 3 MB budget.
 *
 * Beats (story.p from 0 → 1):
 *   bud → bloom → petals split into two streams (mandap | eucalyptus arch)
 *   → the two scenes merge → the frame freezes for the polaroid capture.
 */

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BEATS, clamp01, easeInOut, lerp, range, smooth, story } from "./progress";

/* ------------------------------------------------------------------ helpers */

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PI = Math.PI;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

function petalGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.17, 0.08, 0.21, 0.33, 0.1, 0.5);
  s.quadraticCurveTo(0, 0.57, -0.1, 0.5);
  s.bezierCurveTo(-0.21, 0.33, -0.17, 0.08, 0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // cup the petal and give the tip a soft backwards curl
    pos.setZ(i, 1.7 * x * x - 0.35 * Math.max(0, y - 0.3) ** 2 + 0.04 * Math.sin(x * 40) * y);
  }
  g.computeVertexNormals();
  return g;
}

function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.075, 0.1, 0, 0.24);
  s.quadraticCurveTo(-0.075, 0.1, 0, 0);
  const g = new THREE.ShapeGeometry(s, 4);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.6 * pos.getX(i) ** 2);
  g.computeVertexNormals();
  return g;
}

/* --------------------------------------------------------- layout constants */

// Mandap (local space)
const M = { hw: 0.85, hd: 0.55, top: 0.85, base: -1.1 };
// Arch (local space)
const A = { r: 1.15, cy: 0.15, ground: -1.3 };

function mandapTargets(n: number, rand: () => number) {
  const pts: THREE.Vector3[] = [];
  const jitter = (v: THREE.Vector3) =>
    v.add(new THREE.Vector3((rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06));
  const nFrontSwag = Math.round(n * 0.38);
  const nStrand = Math.round(n * 0.14);
  const nBack = Math.round(n * 0.12);
  const nToran = n - nFrontSwag - nStrand * 2 - nBack;
  for (let i = 0; i < nFrontSwag; i++) {
    const t = i / (nFrontSwag - 1);
    const row = i % 2;
    const sag = row ? 0.38 : 0.24;
    pts.push(jitter(new THREE.Vector3(lerp(-M.hw, M.hw, t), M.top - 0.05 - sag * Math.sin(PI * t), M.hd + 0.05)));
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < nStrand; i++) {
      const t = i / (nStrand - 1);
      pts.push(jitter(new THREE.Vector3(side * (M.hw + 0.02), lerp(M.top - 0.05, M.base + 0.35, t), M.hd + 0.07)));
    }
  }
  for (let i = 0; i < nBack; i++) {
    const t = i / Math.max(1, nBack - 1);
    pts.push(jitter(new THREE.Vector3(lerp(-M.hw, M.hw, t), M.top - 0.05 - 0.28 * Math.sin(PI * t), -M.hd)));
  }
  for (let i = 0; i < nToran; i++) {
    const t = i / Math.max(1, nToran - 1);
    pts.push(jitter(new THREE.Vector3(lerp(-M.hw, M.hw, t), M.top + 0.06, M.hd + 0.04)));
  }
  return pts;
}

function archPoint(theta: number, out = 0, z = 0) {
  const r = A.r + out;
  return new THREE.Vector3(r * Math.cos(theta), A.cy + r * Math.sin(theta), z);
}

function archTargets(n: number, rand: () => number) {
  const pts: THREE.Vector3[] = [];
  const nA = Math.round(n * 0.55);
  const nB = Math.round(n * 0.3);
  const nC = n - nA - nB;
  for (let i = 0; i < nA; i++) pts.push(archPoint(lerp(0.56 * PI, 1.0 * PI, rand()), (rand() - 0.3) * 0.22, (rand() - 0.5) * 0.22));
  for (let i = 0; i < nB; i++) pts.push(archPoint(lerp(0.02 * PI, 0.3 * PI, rand()), (rand() - 0.3) * 0.2, (rand() - 0.5) * 0.2));
  for (let i = 0; i < nC; i++)
    pts.push(new THREE.Vector3(A.r + (rand() - 0.5) * 0.3, lerp(A.ground + 0.1, A.ground + 0.45, rand()), (rand() - 0.5) * 0.25));
  return pts;
}

/* ------------------------------------------------------------- petal setup */

type Petal = {
  layer: number;
  theta: number;
  r: number;
  bud: number;
  open: number;
  size: number;
  stream: 0 | 1;
  delay: number;
  phase: number;
  turns: number;
  swirl: number;
  tumbleAxis: THREE.Vector3;
  base: THREE.Color;
  wild: THREE.Color;
  target: THREE.Vector3;
  tq: THREE.Quaternion;
  ts: number;
};

const LAYERS = 8;

function buildPetals() {
  const rand = rng(7);
  const petals: Petal[] = [];
  const inner = new THREE.Color("#F2A65A");
  const outer = new THREE.Color("#FFDDB2");
  const wildPalette = ["#F4C2C2", "#D9CCEB", "#FFF7EE", "#FFD8A8", "#EEB6C6", "#E8D3A3"].map((c) => new THREE.Color(c));

  for (let l = 0; l < LAYERS; l++) {
    const count = 10 + l * 5;
    const lt = l / (LAYERS - 1);
    for (let k = 0; k < count; k++) {
      const theta = (k / count) * PI * 2 + l * 0.37 + (rand() - 0.5) * 0.12;
      const base = inner.clone().lerp(outer, lt * 0.9 + rand() * 0.1);
      base.offsetHSL(0, 0, (rand() - 0.5) * 0.05);
      petals.push({
        layer: l,
        theta,
        r: 0.03 + l * 0.034,
        bud: 0.1 + lt * 0.32,
        open: 0.45 + lt * 1.05,
        size: 0.5 + lt * 0.55,
        stream: Math.cos(theta) < 0 ? 0 : 1,
        delay: (1 - lt) * 0.28 + rand() * 0.1,
        phase: rand() * PI * 2,
        turns: 0.6 + rand() * 1.2,
        swirl: 0.25 + rand() * 0.55,
        tumbleAxis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
        base,
        wild: wildPalette[Math.floor(rand() * wildPalette.length)].clone(),
        target: new THREE.Vector3(),
        tq: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * PI * 2, rand() * PI * 2, rand() * PI * 2)),
        ts: 0.32 + rand() * 0.18,
      });
    }
  }
  const s0 = petals.filter((p) => p.stream === 0);
  const s1 = petals.filter((p) => p.stream === 1);
  const t0 = mandapTargets(s0.length, rand);
  const t1 = archTargets(s1.length, rand);
  s0.forEach((p, i) => p.target.copy(t0[i]));
  s1.forEach((p, i) => p.target.copy(t1[i]));
  return petals;
}

/* --------------------------------------------------------------- layout */

type Layout = {
  worldsM: THREE.Vector3;
  worldsA: THREE.Vector3;
  worldsScale: number;
  unionM: THREE.Vector3;
  unionMS: number;
  unionA: THREE.Vector3;
  unionAS: number;
  camBud: THREE.Vector3;
  camWorlds: THREE.Vector3;
  camUnion: THREE.Vector3;
  flowerScale: number;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const WIDE: Layout = {
  worldsM: V(-2.05, 0, -0.3),
  worldsA: V(2.05, 0, -0.3),
  worldsScale: 0.92,
  unionM: V(0, 0, -1.4),
  unionMS: 1.05,
  unionA: V(0, 0, 0.6),
  unionAS: 1.45,
  camBud: V(0, 0.35, 3.4),
  camWorlds: V(0, 0.5, 7.4),
  camUnion: V(0, 0.9, 8.2),
  flowerScale: 1,
};

const NARROW: Layout = {
  worldsM: V(-0.75, 1.0, -0.4),
  worldsA: V(0.75, -0.85, -0.4),
  worldsScale: 0.6,
  unionM: V(0, 0.1, -1.6),
  unionMS: 0.82,
  unionA: V(0, 0.1, 0.3),
  unionAS: 1.1,
  camBud: V(0, 0.35, 4.8),
  camWorlds: V(0, 0.2, 8.6),
  camUnion: V(0, 0.5, 8.2),
  flowerScale: 0.85,
};

/* ------------------------------------------------------------ structures */

function useStoryClock() {
  // Time that stops once the capture "freezes" the frame.
  const t = useRef(0);
  useFrame((_, dt) => {
    if (story.p < BEATS.capture) t.current += Math.min(dt, 0.05);
  });
  return t;
}

const gold = "#D9B970";

function Mandap({ groupRef }: { groupRef: React.RefObject<THREE.Group | null> }) {
  const platform = useRef<THREE.Group>(null);
  const pillars = useRef<(THREE.Mesh | null)[]>([]);
  const canopy = useRef<THREE.Group>(null);
  const diyas = useRef<THREE.Group>(null);
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const clock = useStoryClock();

  const geo = useMemo(() => {
    const pillar = new THREE.CylinderGeometry(0.045, 0.06, M.top - M.base, 14).translate(0, (M.top - M.base) / 2, 0);
    const canopyG = new THREE.ConeGeometry(1.25, 0.55, 4, 1).rotateY(PI / 4).translate(0, 0.275, 0);
    const bowl = new THREE.SphereGeometry(0.06, 14, 8, 0, PI * 2, PI / 2, PI / 2);
    const flame = new THREE.ConeGeometry(0.022, 0.075, 8).translate(0, 0.0375, 0);
    return { pillar, canopyG, bowl, flame };
  }, []);

  const pillarPos: [number, number][] = [
    [-M.hw, M.hd],
    [M.hw, M.hd],
    [-M.hw, -M.hd],
    [M.hw, -M.hd],
  ];
  const diyaX = [-0.95, -0.57, -0.19, 0.19, 0.57, 0.95];

  useFrame(() => {
    const b = range(story.p, ...BEATS.build);
    const t = clock.current;
    platform.current?.scale.set(1, Math.max(0.001, smooth(range(b, 0, 0.25))), 1);
    pillars.current.forEach((m, i) => m?.scale.set(1, Math.max(0.001, smooth(range(b, 0.1 + i * 0.06, 0.5 + i * 0.06))), 1));
    const c = smooth(range(b, 0.5, 0.85));
    canopy.current?.scale.setScalar(Math.max(0.001, c));
    const d = smooth(range(b, 0.7, 1));
    diyas.current?.scale.setScalar(Math.max(0.001, d));
    flames.current.forEach((f, i) => f?.scale.set(1, 1 + Math.sin(t * 13 + i * 1.7) * 0.18, 1));
    if (light.current) light.current.intensity = d * (2.2 + Math.sin(t * 9) * 0.25);
  });

  return (
    <group ref={groupRef}>
      <group ref={platform} position={[0, M.base - 0.2, 0]}>
        <mesh position={[0, 0.04, 0]}>
          <boxGeometry args={[2.5, 0.08, 1.9]} />
          <meshStandardMaterial color="#EFE2C6" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[2.2, 0.12, 1.6]} />
          <meshStandardMaterial color="#F7EEDC" roughness={0.8} />
        </mesh>
      </group>
      {pillarPos.map(([x, z], i) => (
        <mesh key={i} ref={(m) => void (pillars.current[i] = m)} geometry={geo.pillar} position={[x, M.base, z]}>
          <meshStandardMaterial color="#F6EAD0" roughness={0.5} metalness={0.15} />
        </mesh>
      ))}
      <group ref={canopy} position={[0, M.top, 0]}>
        <mesh scale={[1, 1, 0.7]} geometry={geo.canopyG}>
          <meshStandardMaterial color="#C8565A" roughness={0.65} />
        </mesh>
        {/* gold beams */}
        {[
          [0, 0, M.hd, 1.85, 0.05, 0.05],
          [0, 0, -M.hd, 1.85, 0.05, 0.05],
          [M.hw, 0, 0, 0.05, 0.05, 1.2],
          [-M.hw, 0, 0, 0.05, 0.05, 1.2],
        ].map(([x, y, z, w, h, d], i) => (
          <mesh key={i} position={[x, y, z]}>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color={gold} metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 0.62, 0]}>
          <sphereGeometry args={[0.05, 12, 10]} />
          <meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <coneGeometry args={[0.03, 0.14, 10]} />
          <meshStandardMaterial color={gold} metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
      <group ref={diyas} position={[0, M.base + 0.01, 0.72]}>
        {diyaX.map((x, i) => (
          <group key={i} position={[x, 0.06, 0]}>
            <mesh geometry={geo.bowl}>
              <meshStandardMaterial color="#D4875A" roughness={0.8} side={THREE.DoubleSide} />
            </mesh>
            <mesh ref={(m) => void (flames.current[i] = m)} geometry={geo.flame} position={[0, 0.005, 0]}>
              <meshBasicMaterial color="#FFB547" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      <pointLight ref={light} position={[0, M.base + 0.35, 0.9]} color="#FFB878" intensity={0} distance={4} decay={1.4} />
    </group>
  );
}

const LEAVES = 150;

function Arch({ groupRef }: { groupRef: React.RefObject<THREE.Group | null> }) {
  const legs = useRef<(THREE.Mesh | null)[]>([]);
  const arc = useRef<THREE.Mesh>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const buttons = useRef<THREE.Group>(null);

  const leafGeo = useMemo(() => leafGeometry(), []);
  const legGeo = useMemo(() => {
    const h = A.cy - A.ground;
    return new THREE.CylinderGeometry(0.035, 0.04, h, 10).translate(0, h / 2, 0);
  }, []);
  const leafData = useMemo(() => {
    const rand = rng(21);
    const greens = ["#A9C9B4", "#CDE5D7", "#8DB59F", "#BFD9C8", "#9FC2AE"].map((c) => new THREE.Color(c));
    return Array.from({ length: LEAVES }, (_, i) => {
      const clusterA = i < LEAVES * 0.62;
      const theta = clusterA ? lerp(0.46 * PI, 1.04 * PI, rand()) : lerp(-0.04 * PI, 0.38 * PI, rand());
      const pos = archPoint(theta, (rand() - 0.4) * 0.3, (rand() - 0.5) * 0.3);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * PI, rand() * PI * 2, theta + (rand() - 0.5) * 2.4));
      return {
        pos,
        q,
        size: 0.8 + rand() * 0.9,
        th: clusterA ? lerp(0.35, 0.8, (theta - 0.46 * PI) / (0.58 * PI)) : lerp(0.4, 0.85, rand()),
        color: greens[Math.floor(rand() * greens.length)],
      };
    });
  }, []);

  const buttonPos = useMemo(() => {
    const rand = rng(5);
    return Array.from({ length: 11 }, (_, i) =>
      i < 7 ? archPoint(lerp(0.6 * PI, 0.95 * PI, rand()), 0.12 + rand() * 0.12, (rand() - 0.5) * 0.2) : archPoint(lerp(0.05 * PI, 0.25 * PI, rand()), 0.1 + rand() * 0.1, (rand() - 0.5) * 0.2),
    );
  }, []);

  useEffect(() => {
    const m = leavesRef.current;
    if (!m) return;
    leafData.forEach((l, i) => m.setColorAt(i, l.color));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [leafData]);

  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), s: new THREE.Vector3() }), []);
  const lastB = useRef(-1);

  useFrame(() => {
    const b = range(story.p, ...BEATS.build);
    legs.current.forEach((l) => l?.scale.set(1, Math.max(0.001, smooth(range(b, 0, 0.35))), 1));
    arc.current?.scale.setScalar(Math.max(0.001, smooth(range(b, 0.25, 0.55))));
    buttons.current?.scale.setScalar(Math.max(0.001, smooth(range(b, 0.75, 1))));
    if (Math.abs(b - lastB.current) < 1e-4) return;
    lastB.current = b;
    const m = leavesRef.current;
    if (!m) return;
    leafData.forEach((l, i) => {
      const k = smooth(range(b, l.th, l.th + 0.18));
      tmp.s.setScalar(Math.max(0.001, k * l.size));
      tmp.m.compose(l.pos, l.q, tmp.s);
      m.setMatrixAt(i, tmp.m);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={groupRef}>
      {[-1, 1].map((side, i) => (
        <mesh key={side} ref={(m) => void (legs.current[i] = m)} geometry={legGeo} position={[side * A.r, A.ground, 0]}>
          <meshStandardMaterial color="#D8C7A8" roughness={0.85} />
        </mesh>
      ))}
      <mesh ref={arc} position={[0, A.cy, 0]}>
        <torusGeometry args={[A.r, 0.035, 8, 64, PI]} />
        <meshStandardMaterial color="#D8C7A8" roughness={0.85} />
      </mesh>
      <instancedMesh ref={leavesRef} args={[leafGeo, undefined, LEAVES]} frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.7} />
      </instancedMesh>
      {/* billy buttons — a native Australian wildflower accent */}
      <group ref={buttons}>
        {buttonPos.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color="#E8C25A" roughness={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* --------------------------------------------------------------- union */

const SPARKS = 140;

function UnionDetails() {
  const runner = useRef<THREE.Mesh>(null);
  const pts = useRef<THREE.Points>(null);
  const clock = useStoryClock();
  const positions = useMemo(() => {
    const rand = rng(99);
    const a = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) {
      a[i * 3] = (rand() - 0.5) * 5;
      a[i * 3 + 1] = rand() * 3 - 1.1;
      a[i * 3 + 2] = (rand() - 0.5) * 3.5;
    }
    return a;
  }, []);

  useFrame(() => {
    const u = easeInOut(range(story.p, ...BEATS.union));
    if (runner.current) {
      runner.current.scale.set(1, Math.max(0.001, u), 1);
      (runner.current.material as THREE.MeshStandardMaterial).opacity = u * 0.85;
    }
    if (pts.current) {
      (pts.current.material as THREE.PointsMaterial).opacity = u * 0.9;
      pts.current.rotation.y = clock.current * 0.05;
      pts.current.position.y = Math.sin(clock.current * 0.4) * 0.05;
    }
  });

  return (
    <>
      <mesh ref={runner} rotation={[-PI / 2, 0, 0]} position={[0, -1.295, 1.6]}>
        <planeGeometry args={[0.8, 4.2]} />
        <meshStandardMaterial color="#F4C2C2" transparent opacity={0} roughness={1} />
      </mesh>
      <points ref={pts}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#E3C27F" size={0.035} transparent opacity={0} depthWrite={false} />
      </points>
    </>
  );
}

function Ground() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(243,232,214,1)");
    g.addColorStop(0.55, "rgba(246,238,226,0.7)");
    g.addColorStop(1, "rgba(251,248,243,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const k = smooth(range(story.p, BEATS.flight[0], BEATS.build[0] + 0.05));
    if (ref.current) (ref.current.material as THREE.MeshBasicMaterial).opacity = k;
  });
  return (
    <mesh ref={ref} rotation={[-PI / 2, 0, 0]} position={[0, -1.31, 0]}>
      <circleGeometry args={[7, 48]} />
      <meshBasicMaterial map={tex} transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/* ----------------------------------------------------------- main story */

function Story({ onReady }: { onReady?: () => void }) {
  const petals = useMemo(() => buildPetals(), []);
  const N = petals.length;
  const geo = useMemo(() => petalGeometry(), []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mandap = useRef<THREE.Group>(null);
  const arch = useRef<THREE.Group>(null);
  const flowerParts = useRef<THREE.Group>(null);
  const glow = useRef<THREE.PointLight>(null);
  const clock = useStoryClock();
  const ready = useRef(false);

  const T = useMemo(
    () => ({
      G: new THREE.Matrix4(),
      L: new THREE.Matrix4(),
      W: new THREE.Matrix4(),
      fp: new THREE.Vector3(),
      fq: new THREE.Quaternion(),
      fs: new THREE.Vector3(),
      fe: new THREE.Euler(0, 0, 0, "XYZ"),
      qa: new THREE.Quaternion(),
      qb: new THREE.Quaternion(),
      lp: new THREE.Vector3(),
      lq: new THREE.Quaternion(),
      ls: new THREE.Vector3(),
      p0: new THREE.Vector3(),
      q0: new THREE.Quaternion(),
      s0: new THREE.Vector3(),
      tp: new THREE.Vector3(),
      tq: new THREE.Quaternion(),
      gq: new THREE.Quaternion(),
      gs: new THREE.Vector3(),
      gp: new THREE.Vector3(),
      tumble: new THREE.Quaternion(),
      col: new THREE.Color(),
      look: new THREE.Vector3(),
      cam: new THREE.Vector3(),
    }),
    [],
  );

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    petals.forEach((p, i) => m.setColorAt(i, p.base));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [petals]);

  useFrame((state) => {
    const p = story.p;
    const t = clock.current;
    const L = state.size.width / state.size.height < 0.9 ? NARROW : WIDE;

    const openT = smooth(range(p, ...BEATS.bloom));
    const flightT = range(p, ...BEATS.flight);
    const unionT = easeInOut(range(p, ...BEATS.union));

    /* camera */
    const toWorlds = smooth(range(p, 0.24, 0.44));
    T.cam.lerpVectors(L.camBud, L.camWorlds, toWorlds).lerp(L.camUnion, unionT);
    T.cam.x += Math.sin(t * 0.3) * 0.08;
    state.camera.position.copy(T.cam);
    // during the bloom the flower slides left so the copy can sit on the right (wide screens)
    const side = L === WIDE ? lerp(0, -0.75, openT) * (1 - toWorlds) : 0;
    T.look.set(0, lerp(0.35, 0, toWorlds) + unionT * (L === WIDE ? 0.95 : 0.2), lerp(0, -0.45, unionT));
    state.camera.lookAt(T.look);

    /* the two worlds, and their union */
    const mg = mandap.current;
    const ag = arch.current;
    if (mg && ag) {
      const vis = flightT > 0;
      mg.visible = ag.visible = vis;
      mg.position.lerpVectors(L.worldsM, L.unionM, unionT);
      mg.scale.setScalar(lerp(L.worldsScale, L.unionMS, unionT));
      mg.rotation.y = lerp(0.35, 0, unionT);
      ag.position.lerpVectors(L.worldsA, L.unionA, unionT);
      ag.scale.setScalar(lerp(L.worldsScale, L.unionAS, unionT));
      ag.rotation.y = lerp(-0.35, 0, unionT);
      mg.updateMatrixWorld();
      ag.updateMatrixWorld();
    }

    /* the flower frame */
    T.fp.set(side, 0.35 + Math.sin(t * 0.8) * 0.05, 0);
    T.fe.set(lerp(-1.15, -0.15, openT), 0, t * 0.12 + openT * 0.6);
    T.fq.setFromEuler(T.fe);
    T.fs.setScalar(lerp(1, 0.86, openT) * L.flowerScale);
    T.G.compose(T.fp, T.fq, T.fs);

    if (flowerParts.current) {
      const fp = flowerParts.current;
      fp.matrix.copy(T.G);
      const k = 1 - smooth(range(p, BEATS.flight[0] - 0.02, BEATS.flight[0] + 0.1));
      fp.visible = k > 0.001;
      const ks = Math.max(k, 0.001);
      fp.matrix.multiply(T.L.makeScale(ks, ks, ks));
    }
    if (glow.current) {
      glow.current.position.copy(T.fp).add(T.lp.set(0, 0, 0.4));
      glow.current.intensity = Math.sin(PI * range(p, 0.12, 0.45)) * 2.2;
    }

    /* petals */
    const m = mesh.current;
    if (!m) return;
    let colorsDirty = false;
    for (let i = 0; i < N; i++) {
      const pe = petals[i];
      const lt = pe.layer / (LAYERS - 1);
      const k = smooth(clamp01(openT * 1.35 - (1 - lt) * 0.35));
      const a = lerp(pe.bud, pe.open, k);
      const r = lerp(pe.r * 0.55, pe.r, k);
      T.qa.setFromAxisAngle(Z, pe.theta - PI / 2);
      T.qb.setFromAxisAngle(X, PI / 2 - a);
      T.lq.multiplyQuaternions(T.qa, T.qb);
      T.lp.set(r * Math.cos(pe.theta), r * Math.sin(pe.theta), -lt * 0.02);
      T.ls.setScalar(pe.size * lerp(0.8, 1, k));
      T.L.compose(T.lp, T.lq, T.ls);
      T.W.multiplyMatrices(T.G, T.L);

      const f = smooth(clamp01((flightT - pe.delay) / 0.6));
      if (f > 0 && mg && ag) {
        T.W.decompose(T.p0, T.q0, T.s0);
        const g = pe.stream === 0 ? mg : ag;
        T.tp.copy(pe.target).applyMatrix4(g.matrixWorld);
        g.matrixWorld.decompose(T.gp, T.gq, T.gs);
        T.tq.multiplyQuaternions(T.gq, pe.tq);

        const arc = Math.sin(PI * f);
        const ang = f * pe.turns * PI * 2 + pe.phase;
        T.p0.lerp(T.tp, f);
        T.p0.x += Math.cos(ang) * arc * pe.swirl * 0.6;
        T.p0.y += Math.sin(ang) * arc * pe.swirl + arc * 0.45;
        T.p0.z += Math.sin(ang * 0.7) * arc * pe.swirl * 0.8;
        if (f >= 1) T.p0.y += Math.sin(t * 1.6 + pe.phase) * 0.008;

        T.q0.slerp(T.tq, f);
        T.tumble.setFromAxisAngle(pe.tumbleAxis, arc * 3.2);
        T.q0.multiply(T.tumble);
        T.s0.setScalar(lerp(T.s0.x, pe.ts * T.gs.x, f));
        T.W.compose(T.p0, T.q0, T.s0);

        if (pe.stream === 1) {
          T.col.copy(pe.base).lerp(pe.wild, f);
          m.setColorAt(i, T.col);
          colorsDirty = true;
        }
      } else if (pe.stream === 1 && flightT <= 0.001) {
        m.setColorAt(i, pe.base);
        colorsDirty = true;
      }
      m.setMatrixAt(i, T.W);
    }
    m.instanceMatrix.needsUpdate = true;
    if (colorsDirty && m.instanceColor) m.instanceColor.needsUpdate = true;

    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => onReady?.());
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} color="#FFF3E6" />
      <hemisphereLight args={["#FFF6EA", "#E8D3A3", 0.9]} />
      <directionalLight position={[4, 3, 3]} intensity={1.7} color="#FFD49A" />
      <directionalLight position={[-3, 2, 4]} intensity={0.6} color="#F4C2C2" />
      <pointLight ref={glow} color="#FFC27A" intensity={0} distance={5} decay={1.2} />

      <instancedMesh ref={mesh} args={[geo, undefined, N]} frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.55} emissive="#FFB070" emissiveIntensity={0.04} />
      </instancedMesh>

      <group ref={flowerParts} matrixAutoUpdate={false}>
        {/* pom-pom centre */}
        <mesh position={[0, 0, 0.02]} scale={[1, 1, 0.7]}>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshStandardMaterial color="#E8964A" roughness={0.8} />
        </mesh>
        {/* calyx + stem, seen while it's still a bud */}
        <mesh position={[0, 0, -0.06]} scale={[1, 1, 0.8]}>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshStandardMaterial color="#8FB39C" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0, -0.55]} rotation={[PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.025, 1, 8]} />
          <meshStandardMaterial color="#8FB39C" roughness={0.8} />
        </mesh>
      </group>

      <Mandap groupRef={mandap} />
      <Arch groupRef={arch} />
      <UnionDetails />
      <Ground />
    </>
  );
}

export default function Scene({ active, onReady }: { active: boolean; onReady?: () => void }) {
  return (
    <Canvas
      className="story__canvas"
      flat
      dpr={[1, 1.75]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 40, near: 0.1, far: 60, position: [0, 0.35, 3.4] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      // measure layout size, not the CSS-transformed size (the frame scales into a polaroid)
      resize={{ offsetSize: true, scroll: false }}
      aria-hidden
    >
      <Story onReady={onReady} />
    </Canvas>
  );
}
