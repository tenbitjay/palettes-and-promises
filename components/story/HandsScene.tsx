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
import { aisleAt, attireAt, nightAt, passAt, STORY_START, TL, type Attire } from "./timeline";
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
const AISLE_Z = -60;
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
/** Hands as backlit silhouettes against the sun (after the user's reference clip). */
const SILHOUETTE = true;
const SIL_COLOR = new THREE.Color("#0a0706");
/** Turns a lit material into a flat, unlit silhouette colour (it still dissolves into petals). */
function flatten(m: THREE.MeshPhysicalMaterial) {
  m.color.setRGB(0, 0, 0);
  m.emissive.copy(SIL_COLOR);
  m.sheen = 0;
  m.clearcoat = 0;
  m.specularIntensity = 0;
  m.envMapIntensity = 0;
}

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

  if (SILHOUETTE) {
    // backlit by the setting sun (the reference clip): hands and arms read as near-black shapes
    // flat, clean shapes: no shading, gloss or reflections — just a crisp shadow against the sky
    h.skin.uniforms.uHenna.value = 0;
    h.skin.uniforms.uNailA.value = 0;
    h.skin.uniforms.uSil.value = 1;
    for (const mat of [h.skin.material, h.forearmMat, sm.material]) flatten(mat);
    h.sleeve.scale.set(0.033, 0.95, 0.04); // bare forearms, as in the clip
    h.acc.forEach((a) => (a.root.visible = a.rings.visible = false));
    return;
  }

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
    const aspect = state.size.width / state.size.height;
    const { S, halfW } = layout(aspect);
    const halfH = halfW / aspect;

    group.current.visible = p < TL.burstEnd + 0.002;
    if (!group.current.visible) return;

    attireAt(p, N_CULT, at);
    // the motion from the reference clip: arms come down from the top corners, the fingertips meet,
    // then the hands slide together into a held clasp and sway gently
    const enter = smooth(range(p, STORY_START, STORY_START + 0.014));
    const reach = smooth(range(p, STORY_START + 0.004, TL.touch));
    const clasp = easeInOut(range(p, TL.touch, TL.claspEnd));
    const grip = smooth(range(p, TL.touch + 0.006, TL.claspEnd));
    const burst = range(p, TL.dissolve, TL.burstEnd);
    const tilt = 0.62; // fingers angle down towards each other, forearms rise steeply to the top corners
    const gap = lerp(halfW * 0.85, 0.01 * S, reach);

    hs.forEach((h, idx) => {
      const sgn = idx === 0 ? -1 : 1;
      applyAttire(h, at);
      tmp.sc.copy(h.scale).multiplyScalar(S);
      const ls = 0.178 * S * Math.abs(h.scale.y); // wrist → fingertip

      // reaching: the bride's (left) palm faces down, the groom's (right) palm opens upwards
      tmp.F.set(-sgn * Math.cos(tilt), -Math.sin(tilt), 0);
      if (idx === 0) tmp.P.set(0, -0.92, -0.38);
      else tmp.P.set(0, 0.92, -0.38);
      orient(tmp.P, tmp.F, h.mirrored, tmp.qReach);
      // holding: palms together, the bride's hand in front
      tmp.F.set(-sgn * Math.cos(tilt * 0.6), -Math.sin(tilt * 0.6), 0);
      tmp.P.set(0, 0, idx === 0 ? -1 : 1);
      orient(tmp.P, tmp.F, h.mirrored, tmp.qHeart);

      // wrist positions: top corner → fingertips meeting in the middle → the clasp
      tmp.reachPos.set(sgn * (gap / 2 + ls * Math.cos(tilt)), ls * Math.sin(tilt) + 0.02 * S, 0);
      _corner.set(sgn * (halfW + ls * 1.4), halfH + ls, 0);
      tmp.reachPos.lerpVectors(_corner, tmp.reachPos, enter);
      tmp.heartPos.set(sgn * 0.07 * S, 0.035 * S, -sgn * 0.04 * S);
      h.rig.root.position.lerpVectors(tmp.reachPos, tmp.heartPos, clasp);
      h.rig.root.position.y += Math.sin(t * 0.7) * 0.012 * S * clasp; // the slow sway of held hands
      h.rig.root.position.x += Math.sin(t * 0.45) * 0.006 * S * clasp;
      h.rig.root.position.z += HZ;
      h.rig.root.quaternion.slerpQuaternions(tmp.qReach, tmp.qHeart, clasp);
      h.rig.root.scale.copy(tmp.sc);

      // fingers: relaxed and reaching → curling round each other
      mixPose(idx === 0 ? POSES.grace : POSES.open, POSES.grip, grip, h.pose);
      const breathe = (1 - grip) * 0.05;
      h.pose.index[0] += Math.sin(t * 1.3 + idx) * breathe;
      h.pose.middle[0] += Math.sin(t * 1.3 + idx + 0.4) * breathe;
      h.pose.ring[0] += Math.sin(t * 1.3 + idx + 0.8) * breathe;
      h.pose.pinky[0] += Math.sin(t * 1.3 + idx + 1.2) * breathe;
      h.rig.thumbOpp = 0;
      h.rig.thumbSpread = 0;
      h.rig.thumbAdd = (idx === 0 ? 0.6 : 0.25) * (1 - grip);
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

const _corner = new THREE.Vector3();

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
  const look = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    // warm sunset haze: the sea, far islands and trees melt into the horizon colour
    scene.fog = new THREE.Fog(SUNSET.horizon, 40, 300);
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.18;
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
    const pass = passAt(p);
    const k = aisleAt(p);
    const yC = 0.035 * S; // height of the joined hands
    // parallax push-in from the first scroll (as on the reference site): the foliage frame close to the
    // lens grows far faster than the hands and the sea behind it
    const dist = CAM_D * (narrow ? 1.2 : 1) * lerp(1, 0.84, smooth(range(p, STORY_START, TL.shakeEnd)));
    // the camera sits a little below the hands, so they hold against the bright sky with the sun between them
    const lift = Math.tan(SUN_EL);
    pos.set(0, yC - lift * dist, HZ + dist);
    // zoom, stage 1: accelerate into the joined hands
    pos.lerp(_p.set(0, yC, HZ - 0.5), pass);
    // stage 2: out over the sea to the island aisle
    pos.lerp(narrow ? _p.set(0, 0.25, 5.4 + AISLE_Z) : _p.set(0, -0.05, 3.1 + AISLE_Z), k);
    pos.x += Math.sin(t * 0.25) * lerp(0.03, 0.12, k);
    look.set(0, yC + lift * 20 * (1 - pass * 0.85), HZ - 20).lerp(_p.set(0, narrow ? -0.1 : 0.12, COUPLE_Z - 0.6 + AISLE_Z), k);
    state.camera.position.copy(pos);
    state.camera.lookAt(look);
  });

  return (
    <>
      <hemisphereLight args={["#ff9a5e", "#120a10", 0.16]} />
      {/* the setting sun behind everything: warm rim light, like the reference clip */}
      <directionalLight position={[0, 4, -60]} color="#ffa45a" intensity={3.2} />
      <directionalLight position={[3, 2, 5]} color="#9fb0ff" intensity={0.12} />
    </>
  );
}

/* =========================================================== KEY LIGHT */

/* ============================================================ FOLIAGE FRAME */

/** A leaf silhouette (ovate blade with a pointed tip and a short stalk), base at the origin, pointing +y. */
function leafGeometry() {
  const blade = new THREE.Shape();
  blade.moveTo(0, 0);
  blade.bezierCurveTo(0.44, 0.16, 0.52, 0.64, 0, 1);
  blade.bezierCurveTo(-0.52, 0.64, -0.44, 0.16, 0, 0);
  const stalk = new THREE.Shape();
  stalk.moveTo(-0.025, -0.28);
  stalk.lineTo(0.025, -0.28);
  stalk.lineTo(0.02, 0.04);
  stalk.lineTo(-0.02, 0.04);
  return new THREE.ShapeGeometry([blade, stalk], 6);
}

/**
 * Dark foliage framing the first frame, close to the lens (the reference site's foreground layer).
 * Branches reach in from the left, right and top edges; as the camera pushes in they swell past
 * the edges of the screen far faster than the hands and the sea behind — the parallax zoom.
 */
function Foliage({ small }: { small: boolean }) {
  const size = useThree((s) => s.size);
  const aspect = Math.round((size.width / size.height) * 20) / 20;
  const group = useRef<THREE.Group>(null);

  const built = useMemo(() => {
    const r = rng(77);
    const narrow = aspect < 0.9;
    const { S } = layout(aspect);
    const yC = 0.035 * S;
    const lift = Math.tan(SUN_EL);
    const dist0 = CAM_D * (narrow ? 1.2 : 1);
    // the opening camera, so the frame can be laid out in screen terms
    const cam = new THREE.PerspectiveCamera(); // (a camera looks down its -z, like the real one)
    cam.position.set(0, yC - lift * dist0, HZ + dist0);
    cam.lookAt(0, yC + lift * 20, HZ - 20);
    cam.updateMatrixWorld();

    const mat = new THREE.MeshBasicMaterial({ color: "#060403", side: THREE.DoubleSide, fog: false });
    const leafGeo = leafGeometry();
    const twigGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const maxLeaves = small ? 900 : 1500;
    const leaves = new THREE.InstancedMesh(leafGeo, mat, maxLeaves);
    const twigs = new THREE.InstancedMesh(twigGeo, mat, maxLeaves);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const qz = new THREE.Quaternion();
    const qt = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    const Z = new THREE.Vector3(0, 0, 1);
    const X = new THREE.Vector3(1, 0, 0);
    let nl = 0;
    let nt = 0;

    // where branches come from: mostly the sides, some from the top, a few from the bottom corners
    const branches = small ? 46 : 78;
    for (let b = 0; b < branches && nl < maxLeaves - 24; b++) {
      const d = 1.9 + r() * 1.6; // distance from the lens (depth layers → parallax within the frame)
      const hh = Math.tan(((FOV / 2) * PI) / 180) * d;
      const hw = hh * aspect;
      const short = Math.min(hh, hw * 1.4); // leaf scale follows the narrow side of the screen
      const pick = r();
      let x: number, y: number, ang: number, len: number;
      if (pick < 0.36) {
        x = -hw * 1.03;
        y = (r() * 2 - 1) * hh;
        ang = -PI / 2 + (r() - 0.5) * 1.3; // pointing right, into the frame
        len = hw * (0.16 + r() * 0.42);
      } else if (pick < 0.72) {
        x = hw * 1.03;
        y = (r() * 2 - 1) * hh;
        ang = PI / 2 + (r() - 0.5) * 1.3;
        len = hw * (0.16 + r() * 0.42);
      } else if (pick < 0.92) {
        x = (r() * 2 - 1) * hw;
        y = hh * 1.03;
        ang = PI + (r() - 0.5) * 1.2; // hanging down
        len = short * (0.12 + r() * 0.3);
      } else {
        x = (r() < 0.5 ? -1 : 1) * hw * (0.6 + r() * 0.5);
        y = -hh * 1.03;
        ang = (x < 0 ? -1 : 1) * (0.5 + r() * 0.4);
        len = short * (0.15 + r() * 0.3);
      }
      const bend = (r() - 0.5) * 1.4;
      const leafLen = short * (0.09 + r() * 0.07);
      const steps = 7 + Math.floor(r() * 7);
      let cx = x;
      let cy = y;
      let a = ang;
      for (let s = 0; s < steps && nl < maxLeaves - 2; s++) {
        const seg = len / steps;
        const nx = cx - Math.sin(a) * seg;
        const ny = cy + Math.cos(a) * seg;
        // the twig
        if (nt < maxLeaves) {
          p.set(cx, cy, -d);
          qz.setFromAxisAngle(Z, a);
          q.copy(cam.quaternion).multiply(qz);
          cam.localToWorld(p);
          m.compose(p, q, sc.set(short * 0.012 * (1 - (s / steps) * 0.6), seg * 1.05, 1));
          twigs.setMatrixAt(nt++, m);
        }
        // a pair of leaves, alternating, shrinking towards the tip
        const taper = 1 - (s / steps) * 0.45;
        for (const side of [-1, 1]) {
          if (r() < 0.12) continue;
          const la = a + side * (0.5 + r() * 0.6);
          p.set(nx, ny, -d + (r() - 0.5) * 0.08);
          qz.setFromAxisAngle(Z, la);
          qt.setFromAxisAngle(X, (r() - 0.5) * 1.1); // some leaves turn away (foreshortened)
          q.copy(cam.quaternion).multiply(qz).multiply(qt);
          cam.localToWorld(p);
          const L = leafLen * taper * (0.75 + r() * 0.5);
          m.compose(p, q, sc.set(L * (0.75 + r() * 0.3), L, L));
          leaves.setMatrixAt(nl++, m);
        }
        cx = nx;
        cy = ny;
        a += bend / steps;
      }
      // a leaf at the tip
      p.set(cx, cy, -d);
      qz.setFromAxisAngle(Z, a);
      q.copy(cam.quaternion).multiply(qz);
      cam.localToWorld(p);
      m.compose(p, q, sc.setScalar(leafLen * 0.8));
      leaves.setMatrixAt(nl++, m);
    }
    leaves.count = nl;
    twigs.count = nt;
    leaves.frustumCulled = twigs.frustumCulled = false;
    return { leaves, twigs };
  }, [aspect, small]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    g.visible = story.p < TL.pass;
    const t = state.clock.elapsedTime;
    // a breath of wind
    g.position.set(Math.sin(t * 0.5) * 0.006, Math.sin(t * 0.37 + 1) * 0.004, 0);
  });

  return (
    <group ref={group}>
      <primitive object={built.twigs} />
      <primitive object={built.leaves} />
    </group>
  );
}

/**
 * An invisible key light that rides with the camera, just above the top of the frame: it lights the hands,
 * the couple and the aisle (and casts their shadows) without any visible beam, glare or haze.
 */
function KeyLight({ shadows }: { shadows: boolean }) {
  const rig = useRef<THREE.Group>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const v = useMemo(() => ({ L: new THREE.Vector3(), T: new THREE.Vector3() }), []);

  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const g = rig.current;
    if (!g) return;
    g.position.copy(cam.position);
    g.quaternion.copy(cam.quaternion);
    const p = story.p;

    // lamp just above the frame, a little to the right, aimed down at what we're looking at
    const d = 1.4;
    const hh = Math.tan(((FOV / 2) * PI) / 180) * d;
    v.L.set(hh * 0.25, hh * 1.3, -d);
    const far = lerp(7.5, 10, aisleAt(p));
    v.T.set(0, -hh * 0.35 * (far / d), -far);
    target.position.copy(v.T);
    if (spot.current) {
      spot.current.position.copy(v.L);
      // keep the subject's exposure steady as the camera (and the lamp riding with it) moves in or out
      const k = aisleAt(p);
      const focus = _fp.set(0, lerp(0, FLOOR + 1.0, k), lerp(HZ, COUPLE_Z + AISLE_Z, k));
      const dist = g.localToWorld(_lw.copy(v.L)).distanceTo(focus);
      // the hands stay unlit silhouettes against the sun; the lamp comes up for the couple on the island
      const lit = SILHOUETTE ? lerp(0.03, 1, smooth(range(k, 0, 0.5))) : 1;
      spot.current.intensity = 10 * Math.pow(dist / 6.5, 1.6) * lit;
    }
  });

  return (
    <group ref={rig}>
      <spotLight
        ref={spot}
        target={target}
        angle={0.55}
        penumbra={0.9}
        decay={1.6}
        distance={40}
        color="#fff3e6"
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-camera-near={0.3}
        shadow-camera-far={45}
      />
      <primitive object={target} />
    </group>
  );
}

const _fp = new THREE.Vector3();
const _lw = new THREE.Vector3();

/* ============================================================ SEASCAPE */

/** Sea level: a little below the island the aisle stands on. */
const SEA = FLOOR - 1.0;
const SUNSET = {
  top: "#1e1418",
  mid: "#8a4626",
  low: "#e0661a",
  horizon: "#ff9a34",
  sun: "#fff0c2",
};
/** Direction to the low sun, straight ahead beyond the hands (shared by the sky and the sea's reflection). */
/** Height of the low sun above the horizon (radians): it sits right behind the joined hands. */
const SUN_EL = 0.14;
const SUN_DIR = new THREE.Vector3(0, Math.sin(SUN_EL), -Math.cos(SUN_EL));

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  float y = vDir.y;
  vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 0.06, y));
  c = mix(c, uMid, smoothstep(0.05, 0.22, y));
  c = mix(c, uTop, smoothstep(0.2, 0.6, y));
  c = mix(c, uHorizon * 0.55, smoothstep(0.0, -0.05, y)); // below the horizon (hidden by the sea)
  float s = max(dot(normalize(vDir), uSunDir), 0.0);
  // long, flat bands of cloud (projected onto a high cloud deck, so they stretch towards the horizon)
  vec2 cp = vec2(vDir.x, vDir.z) / max(y + 0.06, 0.02);
  float cl = fbm(cp * vec2(0.55, 1.6) + vec2(3.1, 7.4));
  cl = smoothstep(0.4, 0.68, cl) * smoothstep(0.02, 0.1, y) * (1.0 - smoothstep(0.45, 0.8, y));
  vec3 cloud = mix(vec3(0.07, 0.04, 0.045), uLow * 0.7, pow(s, 120.0) * 0.7); // dark, lit orange near the sun
  c = mix(c, cloud, cl * 0.7);
  c += uSun * (pow(s, 2400.0) * 6.0 + pow(s, 90.0) * 0.9 + pow(s, 8.0) * 0.18); // disc, glow, wide warmth
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SEA_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const SEA_FRAG = /* glsl */ `
varying vec3 vW;
uniform vec3 uDeep; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir;
uniform float uTime; uniform float uFogNear; uniform float uFogFar;
float wave(vec2 p) {
  return sin(p.x * 0.9 + uTime * 0.6) * 0.5 + sin(p.y * 1.3 - uTime * 0.8) * 0.5 + sin((p.x + p.y) * 2.7 + uTime * 1.3) * 0.25 + sin((p.x * 1.7 - p.y) * 4.3 - uTime * 1.9) * 0.15 + sin((p.y * 2.1 + p.x * 0.6) * 6.1 + uTime * 2.4) * 0.1;
}
void main() {
  vec2 q = vW.xz * 1.3;
  float e = 0.06;
  float hx = wave(q + vec2(e, 0.0)) - wave(q - vec2(e, 0.0));
  float hz = wave(q + vec2(0.0, e)) - wave(q - vec2(0.0, e));
  vec3 n = normalize(vec3(-hx * 0.07, 1.0, -hz * 0.3)); // mostly fore-and-aft tilt: the sun stretches into a narrow column, as in the clip
  vec3 v = normalize(vW - cameraPosition);
  vec3 r = reflect(v, n);
  float fres = pow(1.0 - max(dot(-v, n), 0.0), 3.0);
  vec3 c = mix(uDeep, uHorizon * 0.22, clamp(fres * 0.45, 0.0, 1.0));
  float s = max(dot(r, uSunDir), 0.0);
  c += uSun * (pow(s, 900.0) * 4.0 + pow(s, 160.0) * 0.3); // the glittering path of the sun on the water
  float d = length(vW - cameraPosition);
  c = mix(c, uHorizon, smoothstep(uFogNear, uFogFar, d));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Sunset over the sea (after the reference clip): a sky with the sun low on the horizon right behind the hands,
 * a sea with the sun's glitter path, the island where the aisle stands, and far islands melting into the haze.
 */
function Seascape({ small }: { small: boolean }) {
  const sky = useRef<THREE.Mesh>(null);
  const sea = useRef<THREE.ShaderMaterial>(null);
  const col = (c: string) => new THREE.Color(c);

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: {
          uTop: { value: col(SUNSET.top) },
          uMid: { value: col(SUNSET.mid) },
          uLow: { value: col(SUNSET.low) },
          uHorizon: { value: col(SUNSET.horizon) },
          uSun: { value: col(SUNSET.sun) },
          uSunDir: { value: SUN_DIR },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  );
  const seaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SEA_VERT,
        fragmentShader: SEA_FRAG,
        uniforms: {
          uDeep: { value: col("#0a0610") },
          uHorizon: { value: col(SUNSET.horizon) },
          uSun: { value: col(SUNSET.sun) },
          uSunDir: { value: SUN_DIR },
          uTime: { value: 0 },
          uFogNear: { value: 40 },
          uFogFar: { value: 300 },
        },
      }),
    [],
  );

  const built = useMemo(() => {
    const r = rng(314);
    const land = new THREE.MeshStandardMaterial({ color: "#1c1714", roughness: 1 });
    // the island the aisle stands on: flat on top, sloping down into the sea
    const island = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, FLOOR - 0.012],
          [9, FLOOR - 0.012],
          [11, FLOOR - 0.15],
          [14, FLOOR - 0.6],
          [16.5, SEA - 0.4],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
        64,
      ),
      land,
    );
    island.scale.set(1, 1, 1.15);
    island.position.set(0, 0, AISLE_Z - 2);

    // pines around the clearing (never on the aisle or in front of it)
    const n = small ? 50 : 90;
    const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7, 1), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true }), n * 3);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 1, 6), new THREE.MeshStandardMaterial({ color: "#120d0a", roughness: 1 }), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    let placed = 0;
    for (let guard = 0; placed < n && guard < n * 30; guard++) {
      const ang = r() * PI * 2;
      const rad = 5.5 + r() * 7;
      const x = Math.cos(ang) * rad;
      const z = AISLE_Z - 2 + Math.sin(ang) * rad * 1.1;
      if (Math.abs(x) < 5.2 && z > AISLE_Z - 10) continue; // the aisle and the view of it stay open
      if (Math.abs(x) < 3.2) continue; // a gap behind the aisle: the setting sun shines through it, between the hands
      const h = 3 + r() * 3.5; // low enough to stay under the hands and the sun in the first frame
      p.set(x, FLOOR + h * 0.18, z);
      m.compose(p, q.identity(), sc.set(0.8 + h * 0.04, h * 0.36, 0.8 + h * 0.04));
      trunks.setMatrixAt(placed, m);
      for (let k = 0; k < 3; k++) {
        const cr = (1.5 - k * 0.38) * (h / 9) * (0.85 + r() * 0.3);
        const ch = h * 0.4;
        p.set(x, FLOOR + h * 0.3 + k * h * 0.2 + ch / 2, z);
        q.setFromAxisAngle(up, r() * PI * 2);
        m.compose(p, q, sc.set(cr, ch, cr));
        crowns.setMatrixAt(placed * 3 + k, m);
        crowns.setColorAt(placed * 3 + k, c.setRGB(0.05 + r() * 0.02, 0.06 + r() * 0.03, 0.04 + r() * 0.02));
      }
      placed++;
    }
    crowns.count = placed * 3;
    trunks.count = placed;
    crowns.computeBoundingSphere();
    trunks.computeBoundingSphere();

    const islands: THREE.Mesh[] = [];
    // headlands round a bay, layer behind layer, each paler with distance (aerial perspective);
    // the middle stays open for the sun
    const ridges: [number, string, number, number][] = [
      [-310, "#c47a4c", 34, 1.3],
      [-240, "#93553b", 26, 2.7],
      [-180, "#5a3330", 19, 4.1],
      [-130, "#2a191b", 12, 5.6],
    ];
    for (const [z, color, hMax, seed] of ridges) {
      const gap = Math.abs(z) * 0.16;
      const shape = new THREE.Shape();
      const W = 520;
      shape.moveTo(-W, SEA - 1);
      for (let x = -W; x <= W; x += 4) {
        const bay = THREE.MathUtils.smoothstep(Math.abs(x), gap * 0.5, gap * 1.7);
        const n = 0.55 + 0.25 * Math.sin(x * 0.013 + seed) + 0.15 * Math.sin(x * 0.041 + seed * 2) + 0.05 * Math.sin(x * 0.13 + seed * 3);
        shape.lineTo(x, SEA - 1 + hMax * n * bay);
      }
      shape.lineTo(W, SEA - 1);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false }));
      mesh.position.z = z;
      islands.push(mesh);
    }
    // sea stacks standing in the water
    const rock = new THREE.MeshStandardMaterial({ color: "#1b1413", roughness: 1, flatShading: true });
    const stacks: [number, number, number, number][] = [
      [-17, -30, 2.4, 6],
      [13, -46, 1.8, 4.2],
      [-36, -84, 4, 10],
      [30, -100, 3, 7.5],
    ];
    for (const [x, z, w, h] of stacks) {
      const g = new THREE.CylinderGeometry(0.55, 1, 1, 9, 5);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        // a smooth function of the angle, so the seam's duplicated vertices stay together
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        const yy = pos.getY(i);
        const k = 0.86 + 0.12 * Math.sin(ang * 3 + yy * 5 + x) + 0.08 * Math.sin(ang * 7 - yy * 9 + z);
        pos.setXYZ(i, pos.getX(i) * k, yy, pos.getZ(i) * k);
      }
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, rock);
      mesh.scale.set(w, h, w);
      mesh.position.set(x, SEA + h / 2 - 0.4, z);
      islands.push(mesh);
    }
    return { island, crowns, trunks, islands };
  }, [small]);

  useFrame((state) => {
    if (sky.current) sky.current.position.copy(state.camera.position);
    if (sea.current) sea.current.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <group>
      <mesh ref={sky} material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[380, 48, 24]} />
      </mesh>
      <mesh rotation={[-PI / 2, 0, 0]} position={[0, SEA, -150]}>
        <planeGeometry args={[900, 700, 1, 1]} />
        <primitive object={seaMat} ref={sea} attach="material" />
      </mesh>
      <primitive object={built.island} />
      <primitive object={built.trunks} />
      <primitive object={built.crowns} />
      {built.islands.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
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
      camera={{ fov: FOV, near: 0.05, far: 900, position: [0, 0, CAM_D] }}
      gl={{ antialias: !small, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      resize={{ offsetSize: true, scroll: false }}
      aria-hidden
    >
      <Rig />
      <AdaptiveResolution max={maxDpr} />
      <KeyLight shadows={!small} />
      <Seascape small={small} />
      <Hands onReady={onReady} />
      <Foliage small={small} />
      <Petals count={petals} castShadows={false} />
      <Aisle />
    </Canvas>
  );
}

