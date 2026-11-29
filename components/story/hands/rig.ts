import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

/**
 * Poseable hand built from the WebXR "generic-hand" model (right hand).
 * Its joints are all siblings (not a parent chain), so finger curls are applied
 * with our own forward kinematics: each joint rotates everything distal to it.
 *
 * Bind space of the model: fingers point −Y, palm faces −X, thumb is on −Z.
 */

const CHAINS = {
  thumb: ["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"],
  index: ["index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"],
  middle: ["middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"],
  ring: ["ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"],
  pinky: ["pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"],
} as const;

export type Finger = keyof typeof CHAINS;
export type Pose = Record<Finger, [number, number, number]>;
export const FINGERS = Object.keys(CHAINS) as Finger[];

/** Centre of the wrist cross-section in bind space; the rig's root sits here. */
export const WRIST = new THREE.Vector3(0.018, 0.056, 0.0);

export const POSES: Record<"reach" | "grace" | "grip" | "heart" | "open", Pose> = {
  // an open hand, palm up, fingers softly curved — reaching out to receive the other hand
  open: { thumb: [0.0, 0.05, 0.06], index: [0.1, 0.16, 0.08], middle: [0.14, 0.2, 0.1], ring: [0.2, 0.24, 0.12], pinky: [0.26, 0.28, 0.14] },
  // half a heart: fingers curved into a "C", thumb swung across (see thumbOpp / thumbSpread)
  heart: { thumb: [0.05, 0.2, 0.25], index: [0.55, 0.95, 0.55], middle: [0.62, 1.0, 0.55], ring: [0.7, 1.0, 0.5], pinky: [0.78, 0.95, 0.45] },
  reach: { thumb: [0.05, 0.12, 0.1], index: [0.1, 0.14, 0.08], middle: [0.16, 0.2, 0.1], ring: [0.22, 0.25, 0.12], pinky: [0.28, 0.3, 0.14] },
  grace: { thumb: [0.0, 0.08, 0.12], index: [0.04, 0.08, 0.05], middle: [0.14, 0.2, 0.1], ring: [0.24, 0.3, 0.14], pinky: [0.34, 0.34, 0.16] },
  grip: { thumb: [0.12, 0.35, 0.3], index: [0.95, 1.05, 0.45], middle: [1.0, 1.1, 0.5], ring: [1.05, 1.1, 0.5], pinky: [1.1, 1.05, 0.45] },
};

export function mixPose(a: Pose, b: Pose, t: number, out: Pose) {
  for (const f of FINGERS) for (let i = 0; i < 3; i++) out[f][i] = a[f][i] + (b[f][i] - a[f][i]) * t;
  return out;
}
export const emptyPose = (): Pose => ({ thumb: [0, 0, 0], index: [0, 0, 0], middle: [0, 0, 0], ring: [0, 0, 0], pinky: [0, 0, 0] });

type Bind = { pos: THREE.Vector3; mat: THREE.Matrix4 };

const _M = new THREE.Matrix4();
const _R = new THREE.Matrix4();
const _T = new THREE.Matrix4();
const _P = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

export class HandRig {
  /** Place/rotate/scale this at the wrist. */
  root = new THREE.Group();
  /** Armature space container (offset so the wrist centre is at the root origin). */
  holder = new THREE.Group();
  mesh!: THREE.SkinnedMesh;
  private bones = new Map<string, THREE.Bone>();
  private bind = new Map<string, Bind>();
  private axes = new Map<Finger, THREE.Vector3>();
  /** Posed joint positions in armature (bind) space, refreshed by pose(). */
  posed = new Map<string, THREE.Vector3>();
  /** Fingertip positions in bind space (for the henna / nail shader). */
  tips: THREE.Vector3[] = [];
  /** Knuckle positions in bind space (for skin creases): 4×[MCP, PIP, DIP] + thumb [MCP, IP]. */
  knuckles: THREE.Vector3[] = [];
  /** Thumb opposition (swing across to the palm side) and spread (away from the fingers), radians. */
  thumbOpp = 0;
  thumbSpread = 0;
  /** Thumb adduction: tucks the thumb in alongside the index finger. */
  thumbAdd = 0;

  constructor(source: THREE.Object3D, material: THREE.Material) {
    const scene = cloneSkinned(source);
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone);
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) this.mesh = o as THREE.SkinnedMesh;
    });
    // Some exporters don't flag joints as Bones; fall back to names.
    if (this.bones.size === 0) {
      scene.traverse((o) => {
        if (/finger|thumb|wrist/.test(o.name) && !(o as THREE.Mesh).isMesh) this.bones.set(o.name, o as THREE.Bone);
      });
    }
    this.mesh.material = material;
    this.mesh.frustumCulled = false;

    this.holder.add(scene);
    this.holder.position.copy(WRIST).multiplyScalar(-1);
    this.root.add(this.holder);

    this.bones.forEach((b, name) => {
      this.bind.set(name, { pos: b.position.clone(), mat: new THREE.Matrix4().compose(b.position, b.quaternion, b.scale) });
      this.posed.set(name, b.position.clone());
    });

    const palm = new THREE.Vector3(-1, 0, 0);
    for (const f of FINGERS) {
      const chain = CHAINS[f];
      const base = this.bind.get(chain[1])!.pos;
      const tip = this.bind.get(chain[chain.length - 1])!.pos;
      const dir = tip.clone().sub(base).normalize();
      const n = f === "thumb" ? new THREE.Vector3(-1, 0, 0.5).normalize() : palm;
      this.axes.set(f, dir.clone().cross(n).normalize());
      this.tips.push(tip.clone());
    }
    for (const f of ["index", "middle", "ring", "pinky"] as const) for (let k = 1; k <= 3; k++) this.knuckles.push(this.bind.get(CHAINS[f][k])!.pos.clone());
    this.knuckles.push(this.bind.get(CHAINS.thumb[1])!.pos.clone(), this.bind.get(CHAINS.thumb[2])!.pos.clone());
  }

  pose(p: Pose) {
    for (const f of FINGERS) {
      const chain = CHAINS[f];
      const first = f === "thumb" ? 0 : 1; // first joint that rotates
      _M.identity();
      if (f === "thumb" && (this.thumbOpp || this.thumbSpread || this.thumbAdd)) {
        // swing the whole thumb about its base: tuck, opposition around the hand's long axis, then spread
        const base = this.bind.get(chain[0])!.pos;
        _T.makeTranslation(base.x, base.y, base.z);
        _P.makeTranslation(-base.x, -base.y, -base.z);
        _M.premultiply(_P);
        _R.makeRotationX(-this.thumbAdd);
        _M.premultiply(_R);
        _R.makeRotationY(this.thumbOpp);
        _M.premultiply(_R);
        _R.makeRotationZ(-this.thumbSpread);
        _M.premultiply(_R).premultiply(_T);
      }
      for (let j = first; j < chain.length; j++) {
        const name = chain[j];
        const b = this.bind.get(name)!;
        const k = j - first;
        if (k < 3) {
          _v.copy(b.pos).applyMatrix4(_M); // pivot, already moved by parents
          _a.copy(this.axes.get(f)!).transformDirection(_M);
          _R.makeRotationAxis(_a, p[f][k]);
          _T.makeTranslation(_v.x, _v.y, _v.z);
          _P.makeTranslation(-_v.x, -_v.y, -_v.z);
          _M.premultiply(_P).premultiply(_R).premultiply(_T);
        }
        const bone = this.bones.get(name)!;
        _R.multiplyMatrices(_M, b.mat).decompose(bone.position, _q, _s);
        bone.quaternion.copy(_q);
        this.posed.get(name)!.copy(b.pos).applyMatrix4(_M);
      }
    }
  }

  /** Centre + direction of a finger's proximal phalanx (for rings), in holder space. */
  ringFrame(finger: "ring" | "index", outPos: THREE.Vector3, outQuat: THREE.Quaternion) {
    const chain = CHAINS[finger];
    const a = this.posed.get(chain[1])!;
    const b = this.posed.get(chain[2])!;
    outPos.copy(a).lerp(b, 0.42);
    // basis: z along the finger (torus axis), x towards the back of the hand (where a stone sits)
    _v.copy(b).sub(a).normalize();
    _a.set(1, 0, 0).addScaledVector(_v, -_v.x).normalize();
    _s.crossVectors(_v, _a);
    _R.makeBasis(_a, _s, _v);
    outQuat.setFromRotationMatrix(_R);
    return outPos;
  }
}
