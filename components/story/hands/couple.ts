import * as THREE from "three";

/**
 * The couple standing in the middle of the aisle: bride (white ball gown, veil, bouquet) on the left,
 * groom (black suit) on the right, hand in hand and turned slightly towards each other.
 * Softly stylised (faces only suggested) and built from lathes/capsules, so it costs no download.
 */

const V2 = (r: number, y: number) => new THREE.Vector2(r, y);
const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg);

/** Push lathe vertices outward in soft vertical pleats, strongest near the hem; optionally drag a train out behind. */
function pleat(g: THREE.BufferGeometry, folds: number, depth: number, yTop: number, yBottom: number, train = 0) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x);
    const k = Math.min(1, Math.max(0, (yTop - y) / (yTop - yBottom)));
    const s = 1 + depth * k * (0.6 * Math.sin(a * folds) + 0.4 * Math.sin(a * folds * 2.3 + 1.3));
    let nz = z * s;
    // train: the back of the skirt spills out along the floor
    if (train > 0 && z < 0) nz -= train * k ** 3 * (-z / r);
    pos.setXYZ(i, x * s, y, nz);
  }
  g.computeVertexNormals();
  return g;
}

function head(skin: THREE.Material, hair: THREE.Material, r: number, style: "updo" | "short") {
  const g = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), skin);
  skull.scale.set(0.9, 1.1, 0.98);
  g.add(skull);
  // jaw / chin
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 24, 16), skin);
  jaw.scale.set(0.95, 0.8, 0.95);
  jaw.position.set(0, -r * 0.42, r * 0.12);
  g.add(jaw);
  // nose and ears suggest a face without drawing one
  const nose = new THREE.Mesh(new THREE.ConeGeometry(r * 0.13, r * 0.38, 10), skin);
  nose.rotation.x = Math.PI / 2 - 0.25;
  nose.position.set(0, -r * 0.08, r * 0.98);
  g.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 12, 10), skin);
    ear.scale.set(0.45, 1, 0.75);
    ear.position.set(s * r * 0.9, -r * 0.05, -r * 0.05);
    g.add(ear);
  }
  if (style === "updo") {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hair);
    cap.scale.set(0.93, 1.1, 1.02);
    cap.rotation.x = -0.42;
    cap.position.set(0, r * 0.06, -r * 0.06);
    g.add(cap);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 16, 12), hair);
      side.scale.set(0.6, 1, 1);
      side.position.set(s * r * 0.72, r * 0.18, -r * 0.25);
      g.add(side);
    }
    const bun = new THREE.Mesh(new THREE.TorusGeometry(r * 0.32, r * 0.2, 14, 24), hair);
    bun.position.set(0, r * 0.2, -r * 1.02);
    g.add(bun);
    // sparkling hairpiece
    const pin = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.55, r * 0.05, 8, 32, Math.PI * 1.1),
      new THREE.MeshStandardMaterial({ color: "#f3efe6", metalness: 1, roughness: 0.15 }),
    );
    pin.rotation.set(-0.9, 0, Math.PI * 0.95);
    pin.position.set(0, r * 0.5, -r * 0.62);
    g.add(pin);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hair);
    cap.scale.set(0.95, 0.95, 1.04);
    cap.rotation.x = -0.25;
    cap.position.set(0, r * 0.12, -r * 0.04);
    g.add(cap);
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(r * 0.6, 16, 12), hair);
    quiff.scale.set(1.3, 0.5, 0.9);
    quiff.position.set(r * 0.12, r * 0.78, r * 0.32);
    g.add(quiff);
  }
  return g;
}

export function buildCouple() {
  const group = new THREE.Group();
  const skinB = new THREE.MeshPhysicalMaterial({ color: "#C9906A", roughness: 0.55, sheen: 0.35, sheenColor: new THREE.Color("#c8604e") });
  const skinG = new THREE.MeshPhysicalMaterial({ color: "#A26B47", roughness: 0.55, sheen: 0.35, sheenColor: new THREE.Color("#c8604e") });
  const gown = new THREE.MeshPhysicalMaterial({
    color: "#FFFDF8",
    roughness: 0.5,
    sheen: 1,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color("#ffffff"),
    clearcoat: 0.15,
    side: THREE.DoubleSide,
  });
  const lace = new THREE.MeshPhysicalMaterial({ color: "#FBF6EC", roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color("#ffffff") });
  const suit = new THREE.MeshPhysicalMaterial({ color: "#121218", roughness: 0.72, sheen: 0.35, sheenColor: new THREE.Color("#4a4a60") });
  const satin = new THREE.MeshPhysicalMaterial({ color: "#16161d", roughness: 0.28, clearcoat: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: "#FAFAF7", roughness: 0.55 });
  const hairB = new THREE.MeshPhysicalMaterial({ color: "#2B1A12", roughness: 0.45, sheen: 0.6, sheenColor: new THREE.Color("#6b4a3a") });
  const hairG = new THREE.MeshPhysicalMaterial({ color: "#17100c", roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color("#4a3a30") });
  const veilMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.26, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false });
  const gold = new THREE.MeshStandardMaterial({ color: "#E8D3A3", metalness: 0.8, roughness: 0.3 });

  const limb = (r: number, len: number, mat: THREE.Material) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
  const handBall = (r: number, mat: THREE.Material) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    h.scale.set(0.8, 1.25, 0.55);
    return h;
  };

  /* ================================ bride */
  const bride = new THREE.Group();
  bride.position.set(-0.3, 0, 0);
  bride.rotation.y = 0.2;

  const skirt = new THREE.Mesh(
    pleat(
      lathe([
        [0.0, 0.0],
        [0.62, 0.0],
        [0.6, 0.05],
        [0.52, 0.2],
        [0.4, 0.42],
        [0.27, 0.68],
        [0.165, 0.9],
        [0.13, 0.97],
        [0.0, 0.97],
      ]),
      9,
      0.07,
      0.97,
      0,
      0.55,
    ),
    gown,
  );
  skirt.scale.set(1, 1, 1.05);
  bride.add(skirt);
  // a sheer overlay skirt for depth
  const overlay = new THREE.Mesh(
    pleat(
      lathe([
        [0.64, 0.02],
        [0.54, 0.22],
        [0.29, 0.66],
        [0.15, 0.95],
      ]),
      13,
      0.05,
      0.95,
      0,
      0.6,
    ),
    new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.35, roughness: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  );
  bride.add(overlay);
  const bodice = new THREE.Mesh(
    lathe([
      [0.0, 0.95],
      [0.13, 0.95],
      [0.118, 1.06],
      [0.125, 1.16],
      [0.145, 1.25],
      [0.15, 1.3],
      [0.128, 1.335],
      [0.0, 1.335],
    ]),
    lace,
  );
  bodice.scale.set(1, 1, 0.74);
  bride.add(bodice);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 8, 40), gold);
  sash.rotation.x = Math.PI / 2;
  sash.scale.set(1, 0.74, 1);
  sash.position.y = 1.03;
  bride.add(sash);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.155, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), skinB);
  shoulders.scale.set(1.08, 0.36, 0.66);
  shoulders.position.y = 1.325;
  bride.add(shoulders);
  const neckB = limb(0.036, 0.08, skinB);
  neckB.position.y = 1.425;
  bride.add(neckB);
  const headB = head(skinB, hairB, 0.088, "updo");
  headB.position.set(0, 1.565, 0.005);
  headB.rotation.set(0.05, 0.12, -0.06);
  bride.add(headB);
  // cathedral veil from the bun to the floor
  const veil = new THREE.Mesh(
    pleat(
      lathe(
        [
          [0.05, 0.0],
          [0.13, -0.18],
          [0.24, -0.55],
          [0.36, -1.0],
          [0.48, -1.45],
          [0.56, -1.62],
        ],
        40,
      ),
      7,
      0.06,
      0.0,
      -1.62,
    ),
    veilMat,
  );
  veil.position.set(0, 1.62, -0.11);
  veil.scale.set(1, 1, 0.5);
  bride.add(veil);
  // arms: left holds the bouquet, right reaches for the groom
  const upperL = limb(0.03, 0.22, skinB);
  upperL.position.set(-0.165, 1.2, 0.0);
  upperL.rotation.set(-0.15, 0, 0.12);
  const foreL = limb(0.027, 0.2, skinB);
  foreL.position.set(-0.13, 1.0, 0.1);
  foreL.rotation.set(-1.1, 0, -0.3);
  bride.add(upperL, foreL);
  const upperR = limb(0.03, 0.22, skinB);
  upperR.position.set(0.17, 1.2, 0.01);
  upperR.rotation.set(-0.05, 0, -0.12);
  const foreR = limb(0.027, 0.21, skinB);
  foreR.position.set(0.215, 0.97, 0.04);
  foreR.rotation.set(-0.15, 0, 0.3);
  bride.add(upperR, foreR);
  // cascading bouquet of roses with greenery
  const bouquet = new THREE.Group();
  const roseCols = ["#9E1328", "#B8203A", "#F2C1C4", "#FBF1E6", "#8E0F1E", "#E8A0A8"];
  const r0 = mulberry(5);
  for (let i = 0; i < 26; i++) {
    const a = r0() * Math.PI * 2;
    const rad = Math.sqrt(r0()) * 0.085;
    const drop = i > 17 ? (i - 17) * 0.03 : 0;
    const rose = new THREE.Mesh(
      new THREE.SphereGeometry(0.022 + r0() * 0.01, 12, 10),
      new THREE.MeshPhysicalMaterial({ color: roseCols[i % roseCols.length], roughness: 0.6, sheen: 1, sheenColor: new THREE.Color("#ffd0d8") }),
    );
    rose.scale.set(1, 0.8, 1);
    rose.position.set(Math.cos(a) * rad, 0.02 - drop + r0() * 0.02, Math.sin(a) * rad + drop * 0.4);
    bouquet.add(rose);
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: "#5E8C6A", roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), leafMat);
    const a = (i / 14) * Math.PI * 2;
    leaf.scale.set(1.8, 0.35, 0.8);
    leaf.position.set(Math.cos(a) * 0.1, -0.01 - (i % 3) * 0.02, Math.sin(a) * 0.1);
    leaf.rotation.set(0.3, -a, 0.2);
    bouquet.add(leaf);
  }
  bouquet.position.set(-0.07, 0.93, 0.19);
  bride.add(bouquet);
  group.add(bride);

  /* ================================ groom */
  const groom = new THREE.Group();
  groom.position.set(0.31, 0, 0);
  groom.rotation.y = -0.2;
  for (const s of [-1, 1]) {
    const leg = limb(0.072, 0.78, suit);
    leg.position.set(s * 0.09, 0.47, 0);
    leg.scale.set(1, 1, 0.9);
    groom.add(leg);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshPhysicalMaterial({ color: "#0b0b0e", roughness: 0.2, clearcoat: 1 }));
    shoe.scale.set(0.85, 0.45, 1.7);
    shoe.position.set(s * 0.09, 0.025, 0.05);
    groom.add(shoe);
  }
  const jacket = new THREE.Mesh(
    lathe([
      [0.0, 0.74],
      [0.19, 0.74],
      [0.192, 0.82],
      [0.178, 0.98],
      [0.19, 1.14],
      [0.225, 1.3],
      [0.235, 1.38],
      [0.2, 1.43],
      [0.12, 1.46],
      [0.0, 1.46],
    ]),
    suit,
  );
  jacket.scale.set(1, 1, 0.66);
  groom.add(jacket);
  // shirt front, collar and bow tie
  const vee = new THREE.Mesh(new THREE.CircleGeometry(0.09, 3), shirt);
  vee.rotation.z = -Math.PI / 2;
  vee.scale.set(2.1, 0.8, 1);
  vee.position.set(0, 1.31, 0.133);
  groom.add(vee);
  for (const s of [-1, 1]) {
    // satin peak lapels
    const lapel = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.24), satin);
    lapel.position.set(s * 0.055, 1.3, 0.136);
    lapel.rotation.set(-0.12, s * 0.35, s * 0.32);
    groom.add(lapel);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 12), satin);
    wing.rotation.z = (s * Math.PI) / 2;
    wing.position.set(s * 0.024, 1.415, 0.142);
    groom.add(wing);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), satin);
  knot.position.set(0, 1.415, 0.145);
  groom.add(knot);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.04, 24, 1, true), shirt);
  collar.position.y = 1.45;
  groom.add(collar);
  const square = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.03, 4), shirt);
  square.position.set(0.12, 1.29, 0.125);
  square.rotation.z = Math.PI;
  groom.add(square);
  const boutonniere = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 12, 10),
    new THREE.MeshPhysicalMaterial({ color: "#A3142A", roughness: 0.6, sheen: 1, sheenColor: new THREE.Color("#ffd0d8") }),
  );
  boutonniere.position.set(-0.115, 1.33, 0.125);
  groom.add(boutonniere);
  // jacket buttons
  for (const y of [0.98, 1.08]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), satin);
    b.position.set(0, y, 0.126);
    groom.add(b);
  }
  const neckG = limb(0.045, 0.05, skinG);
  neckG.position.y = 1.5;
  groom.add(neckG);
  const headG = head(skinG, hairG, 0.098, "short");
  headG.position.set(0, 1.655, 0.005);
  headG.rotation.set(0.02, -0.12, 0.05);
  groom.add(headG);
  // arms in sleeves with shirt cuffs and hands
  const upperGL = limb(0.052, 0.24, suit);
  upperGL.position.set(-0.235, 1.22, 0.0);
  upperGL.rotation.set(0, 0, -0.1);
  const foreGL = limb(0.046, 0.22, suit);
  foreGL.position.set(-0.27, 0.98, 0.04);
  foreGL.rotation.set(-0.15, 0, -0.32);
  const upperGR = limb(0.052, 0.24, suit);
  upperGR.position.set(0.24, 1.22, 0);
  upperGR.rotation.set(0, 0, 0.08);
  const foreGR = limb(0.046, 0.24, suit);
  foreGR.position.set(0.26, 0.97, 0.01);
  foreGR.rotation.set(0, 0, 0.05);
  groom.add(upperGL, foreGL, upperGR, foreGR);
  const cuffR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16), shirt);
  cuffR.position.set(0.265, 0.82, 0.01);
  groom.add(cuffR);
  const handGR = handBall(0.04, skinG);
  handGR.position.set(0.265, 0.77, 0.01);
  groom.add(handGR);
  group.add(groom);

  // joined hands between them
  const handB = handBall(0.034, skinB);
  handB.position.set(-0.035, 0.84, 0.08);
  handB.rotation.z = 0.5;
  const handG = handBall(0.04, skinG);
  handG.position.set(0.03, 0.83, 0.09);
  handG.rotation.z = -0.4;
  group.add(handB, handG);

  return group;
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
