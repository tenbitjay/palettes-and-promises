"use client";

/**
 * Hero 3D story:
 *   a bride's hand (left) and a groom's hand (right) reach towards each other while their attire changes
 *   through 24 wedding traditions → they meet, clasp and shake → the hands burst into rose petals →
 *   the petals settle into a wedding aisle → camera flashes, and the couple appears in the middle.
 */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { allPairs, cultures, type Accessory, type HandLook } from "@/lib/cultures";
import { asset } from "@/lib/asset";
import { easeInOut, lerp, range, smooth, story } from "./progress";
import { aisleAt, attireAt, nightAt, passAt, TL, type Attire } from "./timeline";
import { HandRig, mixPose, emptyPose, POSES, WRIST } from "./hands/rig";
import {
  flashTexture,
  glowFloorTexture,
  makePetalMaterial,
  makeSkinMaterial,
  makeSleeveMaterial,
  rosePetalGeometry,
  runnerTexture,
  sleeveRoughness,
  sleeveTexture,
} from "./hands/materials";
import { buildCouple } from "./hands/couple";

const PI = Math.PI;
const N_CULT = cultures.length;
const FLOOR = -1.4;
const COUPLE_Z = -3;
/** The hands stand this far in front of the aisle, so the aisle is seen through the heart. */
const HZ = 4.5;
/** How far beyond the heart the aisle sits, deep in a forest clearing. */
const AISLE_Z = -30;
const CAM_D = 6;
const FOV = 35;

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

/** Screen-fitted layout, recomputed every frame from the viewport aspect. */
function layout(aspect: number) {
  const halfH = Math.tan(((FOV / 2) * PI) / 180) * CAM_D;
  const halfW = halfH * aspect;
  const S = Math.min(7.8, Math.max(2.7, halfW * 2.45));
  // widest fingertip gap that still keeps each cuff (the cultural attire) on screen
  const g0 = Math.max(0.2 * S, 2 * (halfW * 0.97 - 0.255 * S));
  return { halfW, S, g0, narrow: aspect < 0.9 };
}

/* ================================================================== HANDS */

type AccSet = { root: THREE.Group; rings: THREE.Group; ringItems: { mesh: THREE.Object3D; finger: "ring" | "index" }[] };

type HandObj = {
  side: "bride" | "groom";
  rig: HandRig;
  skin: ReturnType<typeof makeSkinMaterial>;
  sleeve: THREE.Mesh;
  sleeveMat: ReturnType<typeof makeSleeveMaterial>;
  forearm: THREE.Mesh;
  forearmMat: THREE.MeshPhysicalMaterial;
  acc: AccSet[];
  skinCols: THREE.Color[];
  nailCols: THREE.Color[];
  mirrored: boolean;
  scale: THREE.Vector3;
  pose: ReturnType<typeof emptyPose>;
};

const metal = (color: string, rough = 0.22) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough });
const glass = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.2 });

const wristAcc = (a: Accessory) => a.kind === "bangles" || a.kind === "beads" || a.kind === "thread" || a.kind === "kara";

function buildAccessories(look: HandLook, rig: HandRig): AccSet {
  const root = new THREE.Group();
  const rings = new THREE.Group();
  const ringItems: AccSet["ringItems"] = [];
  const torus = (R: number, tube: number, mat: THREE.Material, y: number, sx = 0.86) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 10, 48), mat);
    m.rotation.x = PI / 2;
    m.position.y = y;
    // object-space x = hand thickness, object-space y becomes the wrist width after the rotation
    m.scale.set(sx, 1.05, 1);
    root.add(m);
    return m;
  };
  for (const a of look.accessories ?? []) {
    switch (a.kind) {
      case "bangles":
        a.colors.forEach((c, i) => torus(0.043 + i * 0.0006, a.metal ? 0.0034 : 0.0032, a.metal ? metal(c) : glass(c), 0.008 + i * 0.0072));
        break;
      case "thread":
        torus(0.0395, 0.0014, new THREE.MeshStandardMaterial({ color: a.color, roughness: 0.9 }), 0.006);
        torus(0.0397, 0.0012, new THREE.MeshStandardMaterial({ color: a.color, roughness: 0.9 }), 0.0095);
        break;
      case "kara":
        torus(0.046, 0.0058, metal("#C9CDD3", 0.18), 0.012);
        break;
      case "beads": {
        const rows = a.rows ?? 2;
        const per = 46;
        const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0036, 8, 6), new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 0.8 }), rows * per);
        const m = new THREE.Matrix4();
        const col = new THREE.Color();
        let k = 0;
        for (let r = 0; r < rows; r++)
          for (let i = 0; i < per; i++) {
            const ang = (i / per) * PI * 2 + r * 0.07;
            m.makeTranslation(Math.cos(ang) * 0.039 * (1 + r * 0.02), 0.006 + r * 0.0072, Math.sin(ang) * 0.045 * (1 + r * 0.02));
            im.setMatrixAt(k, m);
            im.setColorAt(k, col.set(a.colors[(i + r * 2) % a.colors.length]));
            k++;
          }
        root.add(im);
        break;
      }
      case "cufflink": {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.012), metal(a.color, 0.15));
        c.position.set(0.0, 0.016, -0.057);
        root.add(c);
        break;
      }
      case "ring": {
        const ring = new THREE.Group();
        ring.add(new THREE.Mesh(new THREE.TorusGeometry(0.0098, 0.0017, 10, 36), metal(a.color, 0.18)));
        if (a.stone) {
          const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.0034, 1), new THREE.MeshPhysicalMaterial({ color: a.stone, roughness: 0.02, metalness: 0.1, clearcoat: 1 }));
          st.position.set(0.0115, 0, 0);
          ring.add(st);
        }
        rings.add(ring);
        ringItems.push({ mesh: ring, finger: a.finger });
        break;
      }
    }
  }
  rig.root.add(root);
  rig.holder.add(rings);
  root.visible = rings.visible = false;
  return { root, rings, ringItems };
}

function buildHand(src: THREE.Object3D, side: "bride" | "groom"): HandObj {
  const rig = new HandRig(src, new THREE.MeshBasicMaterial());
  const skin = makeSkinMaterial(rig.tips, rig.knuckles);
  rig.mesh.material = skin.material;
  const sleeveMat = makeSleeveMaterial();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1, 1, 48, 1, true), sleeveMat.material);
  const forearmMat = new THREE.MeshPhysicalMaterial({ color: "#c68863", roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color("#ff9e8c") });
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1, 1, 40, 1, true), forearmMat);
  forearm.scale.set(0.032, 0.95, 0.039);
  forearm.position.y = -0.006 + 0.475;
  rig.root.add(sleeve, forearm);
  rig.mesh.castShadow = rig.mesh.receiveShadow = true;
  sleeve.castShadow = sleeve.receiveShadow = forearm.castShadow = forearm.receiveShadow = true;

  const look = (i: number) => (side === "bride" ? allPairs[i].bride : allPairs[i].groom);
  const acc = allPairs.map((_, i) => buildAccessories(look(i), rig));
  acc.forEach((a) => [a.root, a.rings].forEach((g) => g.traverse((o) => void (o.castShadow = true))));
  const skinCols = allPairs.map((_, i) => new THREE.Color(look(i).skin));
  const nailCols = allPairs.map((_, i) => new THREE.Color(look(i).nail ?? "#e9b9b3"));

  // the model is a right hand; the bride's is mirrored into a left hand so the two make a symmetric heart
  const mirrored = side === "bride";
  const scale = side === "bride" ? new THREE.Vector3(-0.92, 0.96, 0.88) : new THREE.Vector3(1.04, 1.03, 1.08);
  return { side, rig, skin, sleeve, sleeveMat, forearm, forearmMat, acc, skinCols, nailCols, mirrored, scale, pose: emptyPose() };
}

const _c = new THREE.Color();
const _p = new THREE.Vector3();

function applyAttire(h: HandObj, at: Attire) {
  const lk = (i: number) => (h.side === "bride" ? allPairs[i].bride : allPairs[i].groom);
  const A = lk(at.prev);
  const B = lk(at.cur);
  const t = at.mix;
  _c.lerpColors(h.skinCols[at.prev], h.skinCols[at.cur], t);
  h.skin.material.color.copy(_c);
  h.forearmMat.color.copy(_c);
  h.skin.uniforms.uHenna.value = lerp(A.henna ?? 0, B.henna ?? 0, t);
  h.skin.uniforms.uHennaStyle.value = (t > 0.5 ? B : A).hennaStyle === "geometric" ? 1 : 0;
  h.skin.uniforms.uNail.value.lerpColors(h.nailCols[at.prev], h.nailCols[at.cur], t);
  h.skin.uniforms.uNailA.value = lerp(A.nail ? 1 : 0, B.nail ? 1 : 0, t);

  const sm = h.sleeveMat;
  sm.material.map = sleeveTexture(A.sleeve, A.skin);
  sm.uniforms.uMap2.value = sleeveTexture(B.sleeve, B.skin);
  sm.uniforms.uMix.value = t;
  sm.material.roughness = lerp(sleeveRoughness(A.sleeve.style), sleeveRoughness(B.sleeve.style), t);
  const bare = lerp(A.sleeve.style === "bare" ? 1 : 0, B.sleeve.style === "bare" ? 1 : 0, t);
  const start = lerp((A.accessories ?? []).some(wristAcc) ? 0.05 : 0, (B.accessories ?? []).some(wristAcc) ? 0.05 : 0, t);
  h.sleeve.scale.set(lerp(0.047, 0.033, bare), 0.95, lerp(0.055, 0.04, bare));
  h.sleeve.position.y = start + 0.475;

  h.acc.forEach((a, i) => {
    const s = i === at.cur ? (at.prev === at.cur ? 1 : t) : i === at.prev ? 1 - t : 0;
    const vis = s > 0.001;
    a.root.visible = a.rings.visible = vis;
    if (vis) {
      a.root.scale.setScalar(s);
      a.rings.scale.setScalar(1);
      a.ringItems.forEach((r) => r.mesh.scale.setScalar(Math.max(0.001, s)));
    }
  });
}

function setDissolve(h: HandObj, d: number) {
  // a dissolving hand stops casting a solid shadow
  h.rig.mesh.castShadow = h.sleeve.castShadow = h.forearm.castShadow = d < 0.25;
  h.skin.uniforms.uDissolve.value = d;
  h.sleeveMat.uniforms.uDissolve.value = d;
  h.forearm.visible = d < 0.6;
  h.forearmMat.opacity = 1;
  h.acc.forEach((a) => {
    if (a.root.visible) a.root.scale.multiplyScalar(1 - d);
    if (a.rings.visible) a.ringItems.forEach((r) => r.mesh.scale.multiplyScalar(1 - d));
  });
}

function Hands({ onReady }: { onReady?: () => void }) {
  const group = useRef<THREE.Group>(null);
  const hands = useRef<HandObj[] | null>(null);
  const at = useMemo<Attire>(() => ({ prev: 0, cur: 0, mix: 1 }), []);
  const ready = useRef(false);

  useEffect(() => {
    let disposed = false;
    new GLTFLoader().load(asset("/models/hands/right.glb"), (gltf) => {
      if (disposed || !group.current) return;
      const bride = buildHand(gltf.scene, "bride");
      const groom = buildHand(gltf.scene, "groom");
      group.current.add(bride.rig.root, groom.rig.root);
      hands.current = [bride, groom];
    });
    return () => {
      disposed = true;
    };
  }, []);

  useFrame((state) => {
    const hs = hands.current;
    if (!hs || !group.current) return;
    const p = story.p;
    const t = state.clock.elapsedTime;
    const { S, g0 } = layout(state.size.width / state.size.height);

    group.current.visible = p < TL.burstEnd + 0.002;
    if (!group.current.visible) return;

    attireAt(p, N_CULT, at);
    const intro = smooth(range(p, 0, TL.introEnd));
    const cultT = range(p, TL.introEnd, TL.cultEnd);
    const clasp = easeInOut(range(p, TL.cultEnd, TL.claspEnd));
    const grip = smooth(range(p, TL.cultEnd + 0.04, TL.claspEnd));
    const shake = range(p, TL.claspEnd, TL.shakeEnd);
    const burst = range(p, TL.dissolve, TL.burstEnd);

    // fingertip gap closes as the traditions go by
    const g1 = Math.min(g0, 0.24 * S);
    // the story opens with the hands already close (where they used to be a quarter of the way in)
    const gStart = lerp(g0, g1, 0.32);
    const gap = lerp(lerp(gStart * 1.35, gStart, intro), g1, cultT);
    const swapPull = p < TL.cultEnd ? Math.sin(PI * at.mix) * 0.035 * S * (at.prev === at.cur ? 0 : 1) : 0;
    // the finished heart beats twice before it bursts
    const bw = Math.sin(range(shake, 0.4, 1) * PI * 4); // hold the heart, then two beats
    const beat = 1 + (bw > 0 ? bw * bw : 0) * 0.075;

    const dbg = (window as unknown as { __heart?: Partial<typeof HEART> }).__heart;
    const H = dbg ? { ...HEART, ...dbg } : HEART;

    hs.forEach((h, idx) => {
      const sgn = idx === 0 ? -1 : 1;
      applyAttire(h, at);
      tmp.sc.copy(h.scale).multiplyScalar(S);

      // 1) where this hand sits in the finished heart (measured from the full heart pose)
      h.rig.thumbOpp = H.opp;
      h.rig.thumbSpread = H.spread;
      h.rig.thumbAdd = 0;
      h.rig.pose(POSES.heart);
      tmp.F.set(-sgn * Math.sin(H.a), Math.cos(H.a), 0);
      tmp.P.set(-sgn * Math.cos(H.a), -Math.sin(H.a), 0);
      orient(tmp.P, tmp.F, h.mirrored, tmp.qHeart);
      tipOf(h, "index-finger-tip", tmp.qHeart, tmp.iT);
      tipOf(h, "thumb-tip", tmp.qHeart, tmp.tT);
      // turn the half-heart so its fingertip→thumb-tip line is vertical, then butt it up to the centre line
      tmp.qFix.setFromAxisAngle(AXIS_Z, -Math.atan2(tmp.tT.x - tmp.iT.x, -(tmp.tT.y - tmp.iT.y)));
      tmp.qHeart.premultiply(tmp.qFix);
      tmp.iT.applyQuaternion(tmp.qFix);
      tmp.tT.applyQuaternion(tmp.qFix);
      tmp.heartPos.set(sgn * H.gap * S - (tmp.iT.x + tmp.tT.x) / 2, H.y * S - (tmp.iT.y + tmp.tT.y) / 2, -(tmp.iT.z + tmp.tT.z) / 2);

      // 2) reaching pose: palm down, back of the hand (henna, rings, nails) towards us
      tmp.F.set(-sgn, -0.06, 0);
      tmp.P.set(0, -0.55, -0.84);
      orient(tmp.P, tmp.F, h.mirrored, tmp.qReach);
      const bob = Math.sin(t * 0.9 + idx * 1.7) * 0.012 * S;
      tmp.reachPos.set(sgn * (gap / 2 + 0.178 * S * Math.abs(h.scale.y) + swapPull), bob, 0);

      // 3) blend reach → heart, and beat
      h.rig.root.position.lerpVectors(tmp.reachPos, tmp.heartPos, clasp).multiplyScalar(beat);
      h.rig.root.position.z += HZ;
      h.rig.root.quaternion.slerpQuaternions(tmp.qReach, tmp.qHeart, clasp);
      h.rig.root.scale.copy(tmp.sc).multiplyScalar(beat);

      // fingers: alive while reaching, curling into the half-heart
      mixPose(idx === 0 ? POSES.grace : POSES.reach, POSES.heart, grip, h.pose);
      if (dbg?.pose) mixPose(h.pose, dbg.pose, grip, h.pose);
      const breathe = (1 - grip) * 0.05;
      h.pose.index[0] += Math.sin(t * 1.3 + idx) * breathe;
      h.pose.middle[0] += Math.sin(t * 1.3 + idx + 0.4) * breathe;
      h.pose.ring[0] += Math.sin(t * 1.3 + idx + 0.8) * breathe;
      h.pose.pinky[0] += Math.sin(t * 1.3 + idx + 1.2) * breathe;
      h.rig.thumbOpp = H.opp * grip;
      h.rig.thumbSpread = H.spread * grip;
      h.rig.thumbAdd = H.tuck * (1 - grip);
      h.rig.pose(h.pose);

      // rings follow their finger
      for (const a of h.acc)
        if (a.rings.visible) for (const r of a.ringItems) h.rig.ringFrame(r.finger, r.mesh.position, r.mesh.quaternion);

      setDissolve(h, burst);
    });

    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => onReady?.());
    }
  });

  return <group ref={group} />;
}

/** The heart the two hands make (see ref/Final_hand_holding): tilt of each half, thumb swing, gap at the centre line. */
const HEART = { a: 0.45, opp: 1.0, spread: 0.5, gap: 0.004, y: 0.015, tuck: 0.6, pose: undefined as undefined | ReturnType<typeof emptyPose> };
const AXIS_Z = new THREE.Vector3(0, 0, 1);

const tmp = {
  qReach: new THREE.Quaternion(),
  qHeart: new THREE.Quaternion(),
  qFix: new THREE.Quaternion(),
  m: new THREE.Matrix4(),
  P: new THREE.Vector3(),
  F: new THREE.Vector3(),
  x: new THREE.Vector3(),
  y: new THREE.Vector3(),
  z: new THREE.Vector3(),
  iT: new THREE.Vector3(),
  tT: new THREE.Vector3(),
  sc: new THREE.Vector3(),
  heartPos: new THREE.Vector3(),
  reachPos: new THREE.Vector3(),
};

/**
 * Rotation that points the fingers along F and the palm along P.
 * Bind axes: fingers −Y, palm −X (a mirrored hand's palm ends up on +X).
 */
function orient(P: THREE.Vector3, F: THREE.Vector3, mirrored: boolean, out: THREE.Quaternion) {
  tmp.x.copy(P).normalize().multiplyScalar(mirrored ? 1 : -1);
  tmp.y.copy(F).normalize().multiplyScalar(-1);
  tmp.y.addScaledVector(tmp.x, -tmp.y.dot(tmp.x)).normalize();
  tmp.z.crossVectors(tmp.x, tmp.y);
  tmp.m.makeBasis(tmp.x, tmp.y, tmp.z);
  return out.setFromRotationMatrix(tmp.m);
}

/** A posed joint, relative to the wrist, after scale + rotation q (i.e. the root's local frame minus translation). */
function tipOf(h: HandObj, joint: string, q: THREE.Quaternion, out: THREE.Vector3) {
  return out.copy(h.rig.posed.get(joint)!).sub(WRIST).multiply(tmp.sc).applyQuaternion(q);
}

/* ================================================================= PETALS */

type PetalData = {
  start: THREE.Vector3;
  burst: THREE.Vector3;
  target: THREE.Vector3;
  tq: THREE.Quaternion;
  q0: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  d1: number;
  d2: number;
  ts: number;
  float: boolean;
  phase: number;
};

function Petals({ count, castShadows }: { count: number; castShadows: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => rosePetalGeometry(), []);
  const mat = useMemo(() => {
    const tex = new THREE.TextureLoader().load(asset("/textures/rose-petal-detail.jpg"));
    return makePetalMaterial(tex);
  }, []);

  const data = useMemo<PetalData[]>(() => {
    const r = rng(11);
    const flat = (yaw: number, tiltA = 0.25) =>
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2 + (r() - 0.5) * tiltA, 0, yaw, "XZY"));
    const out: PetalData[] = [];
    for (let i = 0; i < count; i++) {
      const k = r();
      const target = new THREE.Vector3();
      let tq: THREE.Quaternion;
      let ts = 0.085 + r() * 0.035;
      let float = false;
      if (k < 0.44) {
        // scattered over the aisle runner
        target.set((r() - 0.5) * 1.95 * (0.55 + 0.45 * r()), FLOOR + 0.004 + r() * 0.01, lerp(2.2, -8.8, r()));
        tq = flat(r() * PI * 2);
      } else if (k < 0.68) {
        // dense lines along both edges of the aisle
        const side = r() < 0.5 ? -1 : 1;
        target.set(side * (1.08 + (r() + r() - 1) * 0.12), FLOOR + 0.008 + r() * 0.03, lerp(2.2, -8.8, r()));
        tq = flat(r() * PI * 2, 0.8);
      } else if (k < 0.92) {
        // a floral arch behind the couple
        const R = 1.55;
        const legH = 1.15;
        const along = r() * (PI * R + 2 * legH);
        if (along < legH) target.set(-R, FLOOR + along, 0);
        else if (along < legH + PI * R) {
          const a = PI - (along - legH) / R;
          target.set(Math.cos(a) * R, FLOOR + legH + Math.sin(a) * R, 0);
        } else target.set(R, FLOOR + (along - legH - PI * R), 0);
        target.x += (r() - 0.5) * 0.24;
        target.y += (r() - 0.5) * 0.24;
        target.z = COUPLE_Z - 1.5 + (r() - 0.5) * 0.25;
        tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * PI * 2, r() * PI * 2, r() * PI * 2));
        ts = 0.1 + r() * 0.04;
      } else {
        // a few keep drifting in the air
        float = true;
        target.set((r() - 0.5) * 4.2, FLOOR + 0.4 + r() * 2.4, lerp(0.2, -7.5, r()));
        tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * PI * 2, r() * PI * 2, r() * PI * 2));
      }
      target.z += AISLE_Z;
      // petals are born along the outline of the hands' heart, then blown outwards
      const ht = r() * PI * 2;
      const hx = 16 * Math.sin(ht) ** 3;
      const hy = 13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht);
      const start = new THREE.Vector3(hx * 0.052 + (r() - 0.5) * 0.25, hy * 0.052 + 0.1 + (r() - 0.5) * 0.25, (r() - 0.5) * 0.35);
      const dir = new THREE.Vector3(start.x * 1.2 + (r() - 0.5) * 1.4, start.y + (r() - 0.35) * 1.2, (r() - 0.62) * 0.9).normalize();
      out.push({
        start,
        burst: start.clone().addScaledVector(dir, 1.6 + r() * 4.2),
        target,
        tq,
        q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * PI * 2, r() * PI * 2, r() * PI * 2)),
        axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
        spin: 3 + r() * 6,
        d1: r(),
        d2: r(),
        ts,
        float,
        phase: r() * PI * 2,
      });
    }
    return out;
  }, [count]);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const r = rng(3);
    const reds = ["#8E0F1E", "#A3142A", "#B5172F", "#9C1A2E", "#7E0B19"];
    const blush = ["#E8A0A8", "#F2C1C4", "#E9AEB5"];
    const ivory = ["#F6ECDF", "#FBF3E8"];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const k = r();
      const pal = k < 0.62 ? reds : k < 0.86 ? blush : ivory;
      c.set(pal[Math.floor(r() * pal.length)]).multiplyScalar(1.12);
      m.setColorAt(i, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count]);

  const T = useMemo(() => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), qs: new THREE.Quaternion(), s: new THREE.Vector3(), mid: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }), []);
  const floaters = useMemo(() => data.map((d, i) => (d.float ? i : -1)).filter((i) => i >= 0), [data]);
  const last = useRef({ p: -1, aspect: -1 });

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const p = story.p;
    m.visible = p > TL.dissolve - 0.004;
    if (!m.visible) return;
    const t = state.clock.elapsedTime;
    const aspect = state.size.width / state.size.height;
    const { S } = layout(aspect);
    const handScale = S / 7.8;
    // nothing moved: only the few petals still drifting in the air need updating
    const still = p === last.current.p && aspect === last.current.aspect;
    last.current.p = p;
    last.current.aspect = aspect;
    if (still && p < TL.pathEnd) return;
    const list = still ? floaters : null;
    const n = list ? list.length : data.length;

    for (let k = 0; k < n; k++) {
      const i = list ? list[k] : k;
      const d = data[i];
      const a = 1 - Math.pow(1 - range(p, TL.dissolve + d.d1 * 0.012, TL.burstEnd), 3);
      const b = easeInOut(range(p, TL.burstEnd - 0.008 + d.d2 * 0.035, TL.pathEnd - 0.03 + d.d2 * 0.03));

      T.a.copy(d.start).multiplyScalar(handScale);
      T.b.copy(d.burst).multiplyScalar(handScale);
      T.a.z += HZ;
      T.b.z += HZ;
      if (b <= 0) T.p.lerpVectors(T.a, T.b, a);
      else {
        // quadratic bezier from the burst point, up and over, down onto the aisle
        T.mid.addVectors(T.b, d.target).multiplyScalar(0.5);
        T.mid.y += 1.4;
        const u = 1 - b;
        T.p.set(0, 0, 0).addScaledVector(T.b, u * u).addScaledVector(T.mid, 2 * u * b).addScaledVector(d.target, b * b);
      }
      if (d.float && b >= 1) {
        T.p.x += Math.sin(t * 0.35 + d.phase) * 0.25;
        T.p.y -= ((t * 0.06 + d.phase) % 1) * 1.6 - 0.8;
        T.p.z += Math.cos(t * 0.3 + d.phase) * 0.2;
      }

      T.qs.setFromAxisAngle(d.axis, (a * 0.6 + b) * d.spin + (d.float ? t * 0.6 : 0));
      T.q.multiplyQuaternions(d.q0, T.qs);
      const settle = d.float ? 0 : smooth(range(b, 0.72, 1));
      T.q.slerp(d.tq, settle);

      const grow = smooth(range(a, 0, 0.25));
      T.s.setScalar(Math.max(0.0001, lerp(0.19 * handScale, d.ts, smooth(b)) * grow));
      T.m.compose(T.p, T.q, T.s);
      m.setMatrixAt(i, T.m);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} visible={false} castShadow={castShadows} />
  );
}

/* ================================================================== AISLE */

const FLASHES = 24; // extra flashes far behind the arch, on top of the guests' cameras
const LANTERNS = 9;

function Aisle() {
  const runner = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const couple = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const flashGroup = useRef<THREE.Group>(null);
  const lanterns = useRef<THREE.Group>(null);
  const pool = useRef<(THREE.PointLight | null)[]>([]);
  const haze = useRef<THREE.Sprite>(null);

  const coupleObj = useMemo(() => {
    const c = buildCouple();
    c.traverse((o) => void (o.castShadow = o.receiveShadow = true));
    return c;
  }, []);
  const tex = useMemo(() => ({ flash: flashTexture(), runner: runnerTexture(), glow: glowFloorTexture() }), []);
  // guests standing in rows either side of the aisle; most of them are taking photos
  const guests = useMemo(() => {
    const r = rng(77);
    const out: { x: number; z: number; h: number; side: number }[] = [];
    for (const side of [-1, 1])
      for (const row of [0, 1, 2])
        for (let z = 0.4 - row * 0.35; z > -9; z -= 0.62 + r() * 0.2)
          out.push({ side, x: side * (2.05 + row * 0.55 + (r() - 0.5) * 0.18), z: z + (r() - 0.5) * 0.2, h: 1.55 + r() * 0.3 });
    return out;
  }, []);
  const guestMeshes = useMemo(() => {
    // soft silhouettes, close to the dusk colour so they read as a crowd rather than objects
    const mat = new THREE.MeshBasicMaterial({ color: "#241a2a" });
    // a standing person's outline: legs, hips, waist, shoulders, neck (head is a separate sphere)
    const body = new THREE.LatheGeometry(
      [
        [0.0, 0.0],
        [0.15, 0.0],
        [0.13, 0.75],
        [0.16, 0.92],
        [0.135, 1.08],
        [0.19, 1.3],
        [0.2, 1.36],
        [0.15, 1.42],
        [0.05, 1.46],
        [0.045, 1.5],
        [0.0, 1.5],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      18,
    );
    const bodies = new THREE.InstancedMesh(body, mat, guests.length);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 12, 10), mat, guests.length);
    const m = new THREE.Matrix4();
    guests.forEach((g, i) => {
      const k = (g.h - 0.17) / 1.5;
      m.compose(new THREE.Vector3(g.x, FLOOR, g.z), new THREE.Quaternion(), new THREE.Vector3(k, k, k * 0.62));
      bodies.setMatrixAt(i, m);
      m.makeTranslation(g.x, FLOOR + g.h - 0.08, g.z);
      heads.setMatrixAt(i, m);
    });
    bodies.frustumCulled = heads.frustumCulled = false;
    return { bodies, heads };
  }, [guests]);
  const flashes = useMemo(() => {
    const r = rng(42);
    const out = guests
      .filter(() => r() < 0.75)
      .map((g) => ({ pos: new THREE.Vector3(g.x - g.side * 0.22, FLOOR + g.h - 0.12, g.z + 0.05), rate: 0.35 + r() * 0.7, phase: r() }));
    for (let i = 0; i < FLASHES; i++)
      out.push({ pos: new THREE.Vector3((r() - 0.5) * 9, FLOOR + 1 + r() * 2.2, -9 - r() * 4), rate: 0.4 + r() * 0.8, phase: r() });
    return out;
  }, [guests]);
  const flashMats = useMemo(
    () => flashes.map(() => new THREE.SpriteMaterial({ map: tex.flash, color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })),
    [flashes, tex.flash],
  );
  const lanternMat = useMemo(
    () => new THREE.SpriteMaterial({ map: tex.flash, color: "#ffb866", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    [tex.flash],
  );
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, FLOOR + 0.9, COUPLE_Z);
    return o;
  }, []);

  useFrame((state) => {
    const p = story.p;
    const t = state.clock.elapsedTime;
    const night = nightAt(p);
    const on = night > 0.001;
    if (runner.current) {
      runner.current.visible = on;
      (runner.current.material as THREE.MeshStandardMaterial).opacity = night;
    }
    if (glow.current) {
      glow.current.visible = on;
      (glow.current.material as THREE.MeshBasicMaterial).opacity = night;
    }
    if (couple.current) couple.current.visible = night > 0.01;
    if (spot.current) spot.current.intensity = night * 26;
    if (lanterns.current) {
      lanterns.current.visible = on;
      lanternMat.opacity = night * (0.55 + Math.sin(t * 7) * 0.05);
    }
    guestMeshes.bodies.visible = guestMeshes.heads.visible = on;
    if (haze.current) {
      haze.current.visible = on;
      (haze.current.material as THREE.SpriteMaterial).opacity = night * (0.28 + Math.sin(t * 0.6) * 0.03);
    }

    // camera flashes: guests snapping photos (the brightest three also light the scene)
    const firing = p > TL.flash;
    const best = [-1, -1, -1];
    const bestV = [0, 0, 0];
    flashes.forEach((f, i) => {
      const local = (t * f.rate + f.phase) % 1;
      const v = firing ? Math.max(0, 1 - local / 0.055) ** 1.3 : 0;
      flashMats[i].opacity = v;
      const spr = flashGroup.current?.children[i] as THREE.Sprite | undefined;
      if (spr) spr.scale.setScalar(0.08 + v * 1.5);
      for (let k = 0; k < 3; k++)
        if (v > bestV[k]) {
          for (let j = 2; j > k; j--) {
            best[j] = best[j - 1];
            bestV[j] = bestV[j - 1];
          }
          best[k] = i;
          bestV[k] = v;
          break;
        }
    });
    pool.current.forEach((l, k) => {
      if (!l) return;
      const i = best[k];
      l.intensity = i >= 0 ? bestV[k] * 16 : 0;
      if (i >= 0) l.position.copy(flashes[i].pos);
    });
  });

  return (
    <group position={[0, 0, AISLE_Z]}>
      <mesh ref={glow} rotation={[-PI / 2, 0, 0]} position={[0, FLOOR - 0.004, -2.5]} visible={false}>
        <planeGeometry args={[16, 16]} />
        <meshBasicMaterial map={tex.glow} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={runner} rotation={[-PI / 2, 0, 0]} position={[0, FLOOR, -2.6]} visible={false} receiveShadow>
        <planeGeometry args={[2.0, 13]} />
        <meshStandardMaterial map={tex.runner} transparent opacity={0} roughness={0.9} />
      </mesh>
      <group ref={lanterns} visible={false}>
        {Array.from({ length: LANTERNS * 2 }, (_, i) => {
          const side = i < LANTERNS ? -1 : 1;
          const z = lerp(3.2, -8.5, (i % LANTERNS) / (LANTERNS - 1));
          return (
            <group key={i} position={[side * 1.42, FLOOR, z]}>
              <mesh position={[0, 0.07, 0]}>
                <cylinderGeometry args={[0.035, 0.04, 0.14, 12]} />
                <meshBasicMaterial color="#FFD9A0" toneMapped={false} />
              </mesh>
              <sprite material={lanternMat} position={[0, 0.1, 0]} scale={[0.5, 0.5, 0.5]} />
            </group>
          );
        })}
      </group>
      <primitive object={coupleObj} ref={couple} position={[0, FLOOR, COUPLE_Z]} visible={false} />
      <primitive object={target} />
      <spotLight ref={spot} position={[0, FLOOR + 4.2, COUPLE_Z + 2.6]} target={target} angle={0.42} penumbra={0.85} intensity={0} color="#ffe2c2" distance={12} decay={1.2} />
      <group ref={flashGroup}>
        {flashes.map((f, i) => (
          <sprite key={i} material={flashMats[i]} position={f.pos} />
        ))}
      </group>
      {/* backlit haze at the far end of the aisle: the couple and guests read against it */}
      <sprite ref={haze} position={[0, FLOOR + 1.6, COUPLE_Z - 3.4]} scale={[10, 7, 1]} visible={false} renderOrder={-1}>
        <spriteMaterial map={tex.flash} color="#ffeedd" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <primitive object={guestMeshes.bodies} />
      <primitive object={guestMeshes.heads} />
      {[0, 1, 2].map((k) => (
        <pointLight key={k} ref={(l) => void (pool.current[k] = l)} intensity={0} distance={7} decay={1.4} color="#f4f6ff" />
      ))}
    </group>
  );
}

/* ============================================================ CAMERA/LIGHT */

function Rig() {
  const { scene, gl } = useThree();
  const key = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    scene.fog = new THREE.Fog("#16202c", 7, 58); // misty night-blue: far trees fade lighter, near ones stay dark
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);

  useFrame((state) => {
    const p = story.p;
    const t = state.clock.elapsedTime;
    const aspect = state.size.width / state.size.height;
    const narrow = aspect < 0.9;
    const { S } = layout(aspect);
    const night = nightAt(p);
    const pass = passAt(p);
    const k = aisleAt(p);
    // the heart fills ~70% of the frame width
    const closeUp = easeInOut(range(p, TL.cultEnd, TL.claspEnd));
    const d70 = (0.33 * S) / (0.7 * 2 * Math.tan(((FOV / 2) * PI) / 180) * aspect);
    const heartY = closeUp * HEART.y * S;
    pos.set(0, heartY, HZ + lerp(CAM_D, Math.max(2.4, d70), closeUp));
    // parallax zoom, stage 1: accelerate into the opening of the heart (the hands sweep past the frame edges)
    pos.lerp(_p.set(0, heartY, HZ - 0.5), pass);
    // stage 2: ease out over the aisle that was waiting beyond it
    pos.lerp(narrow ? _p.set(0, 0.25, 5.4 + AISLE_Z) : _p.set(0, -0.05, 3.1 + AISLE_Z), k);
    pos.x += Math.sin(t * 0.25) * lerp(0.04, 0.12, k);
    look.set(0, heartY, HZ - 6).lerp(_p.set(0, narrow ? -0.1 : 0.12, COUPLE_Z - 0.6 + AISLE_Z), k);
    state.camera.position.copy(pos);
    state.camera.lookAt(look);
    // a dark studio: almost no ambient, the corner light does the work
    scene.environmentIntensity = lerp(0.14, 0.1, night);
    if (key.current) key.current.intensity = lerp(0.12, 0.05, night);
    if (fill.current) fill.current.intensity = lerp(0.5, 0.35, night);
    if (hemi.current) hemi.current.intensity = 0.05;
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#fff6ee", "#2a2026", 0.05]} />
      <directionalLight ref={key} position={[3, 2, 5]} color="#d8dcff" intensity={0.12} />
      {/* rim light from behind: separates hands and silhouettes from the black */}
      <directionalLight ref={fill} position={[2, 3, -6]} color="#ffe9dc" intensity={0.5} />
    </>
  );
}


/* ======================================================== CORNER LIGHT */

const BEAM_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vT;
uniform float uLen;
void main() {
  vT = clamp((uLen * 0.5 - position.y) / uLen, 0.0, 1.0); // 0 at the lamp, 1 at the far end
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const BEAM_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vT;
uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
void main() {
  float facing = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
  float along = pow(1.0 - vT, 1.3) * smoothstep(0.0, 0.06, vT);
  float shimmer = 0.85 + 0.15 * sin(vT * 22.0 - uTime * 0.7);
  gl_FragColor = vec4(uColor, facing * along * shimmer * uOpacity);
}`;

const DUST = 260;

/**
 * One key light that always sits just outside the top-left corner of the frame (it rides with the camera):
 * a shadow-casting spotlight, a visible shaft of light, dust drifting in the beam and a soft glare at the source.
 */
function CornerLight({ shadows }: { shadows: boolean }) {
  const rig = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const beam = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Points>(null);
  const glare = useRef<THREE.Sprite>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const tex = useMemo(() => flashTexture(), []);
  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: { uColor: { value: new THREE.Color("#fff1de") }, uOpacity: { value: 0.26 }, uLen: { value: 1 }, uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const beamGeo = useMemo(() => new THREE.CylinderGeometry(0.02, 1, 1, 48, 1, true), []);
  const dustPos = useMemo(() => {
    const r = rng(9);
    const a = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i++) {
      // points inside a unit cone along -Y (apex at y = 0.5), scaled with the beam
      const t = 0.08 + r() * 0.85;
      const rad = Math.sqrt(r()) * t * 0.85;
      const ang = r() * PI * 2;
      a[i * 3] = Math.cos(ang) * rad;
      a[i * 3 + 1] = 0.5 - t;
      a[i * 3 + 2] = Math.sin(ang) * rad;
    }
    return a;
  }, []);
  const v = useMemo(() => ({ L: new THREE.Vector3(), T: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) }), []);

  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const g = rig.current;
    if (!g) return;
    g.position.copy(cam.position);
    g.quaternion.copy(cam.quaternion);
    const aspect = state.size.width / state.size.height;
    const t = state.clock.elapsedTime;
    const p = story.p;

    // lamp just outside the top-left corner, aimed across the stage, down and to the right
    const d = 1.4;
    const hh = Math.tan(((FOV / 2) * PI) / 180) * d;
    v.L.set(-hh * aspect * 1.18, hh * 1.22, -d);
    const far = lerp(7.5, 10, aisleAt(p));
    v.T.set(hh * aspect * 0.35 * (far / d), -hh * 0.55 * (far / d), -far);
    if (spot.current) {
      spot.current.position.copy(v.L);
      // keep the subject's exposure steady as the camera (and the lamp riding with it) moves in or out
      const k = aisleAt(p);
      const focus = _fp.set(0, lerp(0, FLOOR + 1.0, k), lerp(HZ, COUPLE_Z + AISLE_Z, k));
      const dist = g.localToWorld(_lw.copy(v.L)).distanceTo(focus);
      spot.current.intensity = 62 * Math.pow(dist / 6.5, 1.6);
    }
    target.position.copy(v.T);

    // the visible shaft: a cone from the lamp towards the target
    v.d.subVectors(v.T, v.L);
    const len = v.d.length() * 0.85;
    const aisleK = aisleAt(p);
    const radius = Math.tan(lerp(0.4, 0.26, aisleK)) * len;
    if (beam.current) {
      v.q.setFromUnitVectors(v.up, v.d.clone().normalize().negate());
      beam.current.quaternion.copy(v.q);
      beam.current.scale.set(radius, len, radius);
      beam.current.position.copy(v.L).addScaledVector(v.d.normalize(), len / 2);
      beamMat.uniforms.uLen.value = 1;
      beamMat.uniforms.uTime.value = t;
      beamMat.uniforms.uOpacity.value = lerp(0.26, 0.05, aisleK);
    }
    if (dust.current) {
      dust.current.quaternion.copy(v.q);
      dust.current.scale.set(radius, len, radius);
      dust.current.position.copy(beam.current!.position);
      (dust.current.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 0.5) * 0.1;
      // slow drift: rotate the cloud a touch around the beam axis
      dust.current.quaternion.multiply(_qd.setFromAxisAngle(v.up, t * 0.03));
    }
    if (glare.current) {
      glare.current.position.copy(v.L).lerp(v.T, 0.02);
      (glare.current.material as THREE.SpriteMaterial).opacity = 0.85;
    }
  });

  return (
    <group ref={rig}>
      <spotLight
        ref={spot}
        target={target}
        angle={0.5}
        penumbra={0.75}
        decay={1.6}
        distance={40}
        color="#fff1de"
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-near={0.3}
        shadow-camera-far={45}
      />
      <primitive object={target} />
      <mesh ref={beam} geometry={beamGeo} material={beamMat} renderOrder={5} />
      <points ref={dust} renderOrder={6}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPos, 3]} />
        </bufferGeometry>
        <pointsMaterial map={tex} color="#fff4e4" size={0.035} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <sprite ref={glare} scale={[2.6, 2.6, 2.6]} renderOrder={7}>
        <spriteMaterial map={tex} color="#fff1de" transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

const _qd = new THREE.Quaternion();
const _fp = new THREE.Vector3();
const _lw = new THREE.Vector3();

/* ============================================================== FOREST */

/** Dark leafy branches for the foreground (drawn once on a canvas): they frame the view and rush past as we fly in. */
function foliageTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  const r = rng(8);
  x.strokeStyle = "rgba(10,14,11,0.95)";
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(20, 230);
  x.quadraticCurveTo(110, 150, 236, 40);
  x.stroke();
  for (let i = 0; i < 90; i++) {
    const t = r();
    const bx = 20 + t * 216 + (r() - 0.5) * 70;
    const by = 230 - t * 190 + (r() - 0.5) * 70;
    x.save();
    x.translate(bx, by);
    x.rotate(r() * PI * 2);
    x.fillStyle = `rgba(${8 + r() * 10},${14 + r() * 14},${10 + r() * 10},${0.85 + r() * 0.15})`;
    x.beginPath();
    x.ellipse(0, 0, 14 + r() * 12, 5 + r() * 4, 0, 0, PI * 2);
    x.fill();
    x.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Night sky behind the forest: deep blue-black above, a warm glow low on the horizon at the end of the path. */
function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 512;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#060a14");
  g.addColorStop(0.4, "#15202f");
  g.addColorStop(0.6, "#2b3647");
  g.addColorStop(0.69, "#9a8474");
  g.addColorStop(0.75, "#3a3a44");
  g.addColorStop(1, "#10151e");
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A night forest that the camera travels through: pine silhouettes either side of a path, low branches that frame
 * the shot, fireflies, and a glowing sky at the far end. Near things pass quickly and far things slowly, so the
 * zoom reads as real depth (the-goonies.webflow.io-style parallax), and the fog makes the distance feel vast.
 */
function Forest({ small }: { small: boolean }) {
  const trees = small ? 170 : 320;
  const fireflies = useRef<THREE.Points>(null);
  const glowMat = useRef<THREE.SpriteMaterial>(null);

  const built = useMemo(() => {
    const r = rng(314);
    const crowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1, 1, 7, 1),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true }),
      trees * 3,
    );
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 1, 6), new THREE.MeshStandardMaterial({ color: "#0b0907", roughness: 1 }), trees);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    let placed = 0;
    let guard = 0;
    while (placed < trees && guard++ < trees * 20) {
      const z = lerp(HZ + 3, AISLE_Z - 32, r());
      const nearAisle = z < AISLE_Z + 9 && z > AISLE_Z - 12;
      const behind = z <= AISLE_Z - 12;
      const side = r() < 0.5 ? -1 : 1;
      const h = 5 + r() * 9;
      const crown = 1.55 * (h / 9) * 1.15; // widest the lowest tier can be
      const x = side * ((nearAisle ? 4.8 : 2.2) + crown + Math.pow(r(), 0.8) * 16);
      if (behind && Math.abs(x) < 5 + crown) continue; // keep a window of sky open straight down the path
      p.set(x, FLOOR + h * 0.18, z);
      sc.set(0.8 + h * 0.04, h * 0.36, 0.8 + h * 0.04);
      m.compose(p, q.identity(), sc);
      trunks.setMatrixAt(placed, m);
      for (let k = 0; k < 3; k++) {
        const rad = (1.55 - k * 0.4) * (h / 9) * (0.85 + r() * 0.3);
        const ch = h * 0.4;
        p.set(x + (r() - 0.5) * 0.15, FLOOR + h * 0.3 + k * h * 0.2 + ch / 2, z);
        q.setFromAxisAngle(up, r() * PI * 2);
        m.compose(p, q, sc.set(rad, ch, rad));
        crowns.setMatrixAt(placed * 3 + k, m);
        crowns.setColorAt(placed * 3 + k, col.setRGB(0.035 + r() * 0.02, 0.06 + r() * 0.03, 0.045 + r() * 0.02));
      }
      placed++;
    }
    crowns.count = placed * 3;
    trunks.count = placed;
    crowns.computeBoundingSphere();
    trunks.computeBoundingSphere();

    // foreground branches framing the path (they swing past the edges of the frame as we travel)
    const leaves = foliageTexture();
    const foliage: { pos: THREE.Vector3; scale: number; flip: boolean; rot: number }[] = [];
    const nF = small ? 26 : 46;
    for (let i = 0; i < nF; i++) {
      const side = i % 2 ? 1 : -1;
      const top = r() < 0.3;
      foliage.push({
        pos: new THREE.Vector3(
          top ? (r() - 0.5) * 4 : side * (1.7 + r() * 2.4),
          top ? 2.2 + r() * 1.4 : FLOOR + 0.6 + r() * 2.8,
          lerp(HZ - 1.5, AISLE_Z + 12, Math.pow(r(), 1.3)),
        ),
        scale: 2.2 + r() * 2.6,
        flip: side > 0,
        rot: (r() - 0.5) * 1.2 + (top ? PI : 0),
      });
    }

    // fireflies drifting along the path
    const nP = small ? 110 : 220;
    const ff = new Float32Array(nP * 3);
    for (let i = 0; i < nP; i++) {
      ff[i * 3] = (r() < 0.5 ? -1 : 1) * (0.8 + r() * 7);
      ff[i * 3 + 1] = FLOOR + 0.3 + r() * 2.8;
      ff[i * 3 + 2] = lerp(HZ, AISLE_Z - 6, r());
    }
    return { crowns, trunks, leaves, foliage, ff, sky: skyTexture(), glow: flashTexture() };
  }, [trees, small]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (fireflies.current) {
      (fireflies.current.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 1.7) * 0.25;
      fireflies.current.position.y = Math.sin(t * 0.4) * 0.12;
    }
    if (glowMat.current) glowMat.current.opacity = 0.75 + Math.sin(t * 0.25) * 0.06;
  });

  const pathLen = HZ + 2 - (AISLE_Z + 5);
  return (
    <group>
      {/* sky and horizon glow (not fogged: they are the light the forest is silhouetted against) */}
      <mesh position={[0, FLOOR + 18, AISLE_Z - 50]} renderOrder={-10}>
        <planeGeometry args={[320, 90]} />
        <meshBasicMaterial map={built.sky} fog={false} depthWrite={false} />
      </mesh>
      <sprite position={[0, FLOOR + 3.5, AISLE_Z - 46]} scale={[70, 26, 1]} renderOrder={-9}>
        <spriteMaterial ref={glowMat} map={built.glow} color="#f2c896" transparent opacity={0.75} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {/* forest floor and the path to the clearing */}
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, FLOOR - 0.012, -28]}>
        <planeGeometry args={[160, 170]} />
        <meshStandardMaterial color="#050806" roughness={1} />
      </mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, FLOOR - 0.006, AISLE_Z + 5 + pathLen / 2]}>
        <planeGeometry args={[1.6, pathLen]} />
        <meshStandardMaterial color="#17120d" roughness={1} />
      </mesh>
      <primitive object={built.trunks} />
      <primitive object={built.crowns} />
      {built.foliage.map((fo, i) => (
        <sprite key={i} position={fo.pos} scale={[fo.flip ? -fo.scale : fo.scale, fo.scale, 1]}>
          <spriteMaterial map={built.leaves} rotation={fo.rot} transparent depthWrite={false} />
        </sprite>
      ))}
      <points ref={fireflies}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[built.ff, 3]} />
        </bufferGeometry>
        <pointsMaterial map={built.glow} color="#ffd27a" size={0.09} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

/** Watches frame time and trades resolution for smoothness on slower devices. */
function AdaptiveResolution({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const st = useRef({ dpr: Math.min(max, typeof window !== "undefined" ? window.devicePixelRatio : 1), acc: 0, frames: 0 });
  useFrame((_, dt) => {
    const s = st.current;
    s.acc += Math.min(dt, 0.25);
    s.frames++;
    if (s.acc < 1) return;
    const avg = s.acc / s.frames; // seconds per frame over the last second
    s.acc = 0;
    s.frames = 0;
    let next = s.dpr;
    if (avg > 1 / 45) next = Math.max(0.75, s.dpr - 0.25);
    else if (avg < 1 / 58) next = Math.min(max, s.dpr + 0.125);
    if (next !== s.dpr) {
      s.dpr = next;
      setDpr(next);
    }
  });
  return null;
}

export default function HandsScene({ active, onReady }: { active: boolean; onReady?: () => void }) {
  const small = typeof window !== "undefined" && window.innerWidth < 760;
  const petals = small ? 1000 : 2200;
  const maxDpr = small ? 1.25 : 1.5;
  return (
    <Canvas
      className="story__canvas"
      shadows={small ? false : "percentage"}
      dpr={[0.75, maxDpr]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: FOV, near: 0.05, far: 220, position: [0, 0, CAM_D] }}
      gl={{ antialias: !small, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      resize={{ offsetSize: true, scroll: false }}
      aria-hidden
    >
      <Rig />
      <AdaptiveResolution max={maxDpr} />
      <CornerLight shadows={!small} />
      <Forest small={small} />
      <Hands onReady={onReady} />
      <Petals count={petals} castShadows={false} />
      <Aisle />
    </Canvas>
  );
}

