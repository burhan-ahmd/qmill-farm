// Eratosthenes cast — REAL 3D characters in the house style (Ustad Ji override 2026-12-12).
// Same identity as the maujooda card cast: bean/gol sar (head H/W ~0.94, adults ~3.5
// head-heights), plum ink outline #241726, painted flat colours — but every part is true
// 3D geometry: sphere-ish bean head + jaw/cheeks, 3D nose/eyes/brows/mouth/ears, torso,
// upper/forearm/hand, thigh/shin/foot, layered chiton/robe (lathe garment + sash + belt +
// fold strips all the way round), 3D hair/beard masses, sandals. No flat cards anywhere:
// wide, close-up and orbit angles all hold up. Ink = inverted hull (BackSide, scaled) on
// every mesh; painted two-tone = MeshToonMaterial with a 3-step gradient map.
// Deterministic: seeded rng only, update(frame,u,walking) is a pure function of its inputs.
// No document/canvas use (gradient map is a DataTexture), so it runs headless under tsx.
import * as THREE from "three";

export const INK = "#241726";

/** Shared layout stations (world x). Hero + scribe travel between them (scene positions). */
export const STATIONS = { library: 0, obeliskPlaza: 16, desertCaravan: 32, syeneWell: 48, earthGlobe: 64 } as const;

// ---------- deterministic rng ----------
const rng = (seed: number) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
};

// ---------- materials: painted two-tone toon + plum ink hull ----------
const gradient = (() => {
  const d = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const matCache = new Map<string, THREE.MeshToonMaterial>();
const mat = (color: string) => {
  let m = matCache.get(color);
  if (!m) { m = new THREE.MeshToonMaterial({ color, gradientMap: gradient }); matCache.set(color, m); }
  return m;
};
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const shadowMat = new THREE.MeshBasicMaterial({ color: "#1a1020", transparent: true, opacity: 0.3, depthWrite: false });

/** darker painted shade of a colour (fold strips, under-layers) */
const shadeOf = (hex: string, f = 0.72) => "#" + new THREE.Color(hex).multiplyScalar(f).getHexString();
const tintOf = (hex: string, f = 0.25) => "#" + new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), f).getHexString();

type V3 = [number, number, number];
/** add a mesh + its inverted-hull ink outline. Geometry must be centred on its origin. */
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string,
  pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], ink = 1.055): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(...pos); m.rotation.set(...rot);
  if (ink > 0) {
    const hull = new THREE.Mesh(geo, inkMat);
    hull.scale.setScalar(ink);
    hull.name = "ink";
    m.add(hull);
  }
  parent.add(m);
  return m;
}
/** ellipsoid (bean masses: head, cheeks, belly, hair, fruit...) */
const ell = (p: THREE.Object3D, color: string, rx: number, ry: number, rz: number,
  pos: V3, rot: V3 = [0, 0, 0], ink = 1.055) => {
  const seg = Math.max(rx, ry, rz) > 0.14 ? 16 : 10;
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  g.scale(rx, ry, rz);
  return add(p, g, color, pos, rot, ink);
};
/** capsule along Y, centred (limbs, noses, brows, fold strips, staff...) */
const cap = (p: THREE.Object3D, color: string, r: number, len: number,
  pos: V3, rot: V3 = [0, 0, 0], ink = 1.07) =>
  add(p, new THREE.CapsuleGeometry(r, Math.max(0.001, len), 3, 8), color, pos, rot, ink);
const cyl = (p: THREE.Object3D, color: string, rTop: number, rBot: number, h: number,
  pos: V3, rot: V3 = [0, 0, 0], ink = 1.05, open = false) =>
  add(p, new THREE.CylinderGeometry(rTop, rBot, h, 12, 1, open), color, pos, rot, ink);
const box = (p: THREE.Object3D, color: string, w: number, h: number, d: number,
  pos: V3, rot: V3 = [0, 0, 0], ink = 1.06) =>
  add(p, new THREE.BoxGeometry(w, h, d), color, pos, rot, ink);
const cone = (p: THREE.Object3D, color: string, r: number, h: number,
  pos: V3, rot: V3 = [0, 0, 0], ink = 1.06) =>
  add(p, new THREE.ConeGeometry(r, h, 14), color, pos, rot, ink);
/** torus band lying in the XZ plane (belt, headband, turban wrap, collar) */
const band = (p: THREE.Object3D, color: string, r: number, tube: number,
  pos: V3, rot: V3 = [Math.PI / 2, 0, 0], ink = 1.08) =>
  add(p, new THREE.TorusGeometry(r, tube, 7, 20), color, pos, rot, ink);
/** lathe profile [[radius,y],...] bottom->top, flattened front-to-back by zScale */
function lathe(p: THREE.Object3D, color: string, pts: [number, number][], zScale = 0.8, ink = 1.04) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), 20);
  g.scale(1, 1, zScale);
  return add(p, g, color, [0, 0, 0], [0, 0, 0], ink);
}

// ---------- character spec: every field differs per character (no two alike) ----------
type Hair = "baldSides" | "curls" | "longBand" | "turban" | "bald" | "bunScarf" | "fringe"
  | "circlet" | "braid" | "smallTurban" | "cap" | "veilBun";
type Beard = "longPoint" | "none" | "short" | "square" | "moustache";
type Prop = "scroll" | "tablet" | "scrollBundle" | "staff" | "pot" | "basket" | "stick"
  | "spearShield" | "jarShoulder" | "sack" | "bucket" | "astrolabe";
type React = "wave" | "bow" | "salute" | "nod" | "raiseProp" | "clap" | "pointDown" | "hop" | "pointUp";

type Spec = {
  id: string; name: string; seed: number;
  x: number; z: number; yaw: number;          // station placement (hero/scribe: scene overrides)
  height: number; width: number; stoop: number; // qad / build / posture (rad)
  skin: string; cheek: string;
  headRx: number; headRy: number; jaw: number;  // bean head shape (jaw = chin mass size)
  nose: number; noseHook: number; eyeSize: number; eyeGap: number; brow: number;
  mouth: number; mouthY: number; freckles?: boolean;
  hair: Hair; hairColor: string; beard: Beard; beardColor: string;
  robe: string; trim: string; sash: string; hemY: number; hemFlare: number;
  bareChest?: boolean; sleeves: boolean; trousers?: string; belly: number;
  belt: string; sandal: string; prop: Prop;
  poseL: [number, number]; poseR: [number, number]; // base [shoulderX, elbowX] rad
  react: [number, number]; reactType: React; walkAmp: number;
};

// Cast: ancient Alexandria / Egypt ~240 BC. Qad, chehra, baal, kapde, rang — sab alag.
const CAST: Spec[] = [
  { id: "eratosthenes", name: "Eratosthenes (hero)", seed: 11, x: 0, z: 0, yaw: 0,
    height: 1.68, width: 0.98, stoop: 0.14, skin: "#e8b98a", cheek: "#e08a6a",
    headRx: 0.225, headRy: 0.27, jaw: 0.8, nose: 1.25, noseHook: 0.5, eyeSize: 0.85, eyeGap: 0.085, brow: 1.5,
    mouth: 0.8, mouthY: -0.13, hair: "baldSides", hairColor: "#f2ede2", beard: "longPoint", beardColor: "#f2ede2",
    robe: "#274a8f", trim: "#e8c45a", sash: "#1f7a8a", hemY: 0.16, hemFlare: 0.34,
    sleeves: true, belly: 0.9, belt: "#e8c45a", sandal: "#6a4a2e", prop: "scroll",
    poseL: [-0.55, -1.15], poseR: [0.08, -0.25], react: [0, 0], reactType: "wave", walkAmp: 0.85 },
  { id: "scribe", name: "Young scribe (larka)", seed: 23, x: 0.95, z: 0.15, yaw: 0,
    height: 1.3, width: 0.9, stoop: 0.03, skin: "#c98a5a", cheek: "#d97a52",
    headRx: 0.245, headRy: 0.24, jaw: 0.95, nose: 0.7, noseHook: -0.3, eyeSize: 1.3, eyeGap: 0.095, brow: 0.8,
    mouth: 1.25, mouthY: -0.115, freckles: true, hair: "curls", hairColor: "#1c1410", beard: "none", beardColor: "#1c1410",
    robe: "#e9b83a", trim: "#c23b2e", sash: "#c23b2e", hemY: 0.52, hemFlare: 0.27,
    sleeves: false, belly: 0.75, belt: "#c23b2e", sandal: "#8a5a34", prop: "tablet",
    poseL: [-0.7, -1.35], poseR: [0.05, -0.4], react: [0, 0], reactType: "clap", walkAmp: 1.15 },
  { id: "librarian", name: "Librarian aurat (Library, x=0)", seed: 37, x: -1.15, z: 1.0, yaw: 0.35,
    height: 1.79, width: 0.88, stoop: 0.02, skin: "#f0c8a0", cheek: "#e89a7a",
    headRx: 0.21, headRy: 0.275, jaw: 0.7, nose: 1.0, noseHook: 0.1, eyeSize: 1.05, eyeGap: 0.082, brow: 0.7,
    mouth: 0.95, mouthY: -0.135, hair: "longBand", hairColor: "#3a2418", beard: "none", beardColor: "#3a2418",
    robe: "#6b3a8f", trim: "#e8c45a", sash: "#e8c45a", hemY: 0.07, hemFlare: 0.37,
    sleeves: true, belly: 0.8, belt: "#e8c45a", sandal: "#c23b2e", prop: "scrollBundle",
    poseL: [-0.85, -1.5], poseR: [-0.85, -1.5], react: [0.02, 0.16], reactType: "nod", walkAmp: 0.8 },
  { id: "camelDriver", name: "Camel driver (caravan, x=32)", seed: 41, x: 32.9, z: 1.0, yaw: -0.3,
    height: 1.87, width: 0.8, stoop: 0.06, skin: "#9a6238", cheek: "#a86a42",
    headRx: 0.2, headRy: 0.28, jaw: 0.75, nose: 1.35, noseHook: 0.35, eyeSize: 0.9, eyeGap: 0.078, brow: 1.1,
    mouth: 0.85, mouthY: -0.14, hair: "turban", hairColor: "#f0e0c0", beard: "short", beardColor: "#241a14",
    robe: "#7a5230", trim: "#e08a2c", sash: "#c23b2e", hemY: 0.34, hemFlare: 0.3,
    sleeves: true, trousers: "#5a4030", belly: 0.7, belt: "#c23b2e", sandal: "#4a3426", prop: "staff",
    poseL: [0.1, -0.3], poseR: [-0.25, -0.35], react: [0.46, 0.6], reactType: "raiseProp", walkAmp: 0.9 },
  { id: "wellKeeper", name: "Syene well-keeper (x=48)", seed: 53, x: 48.9, z: 1.1, yaw: -0.35,
    height: 1.72, width: 1.22, stoop: 0.04, skin: "#7c4a2a", cheek: "#8a5636",
    headRx: 0.25, headRy: 0.25, jaw: 1.1, nose: 0.95, noseHook: -0.1, eyeSize: 0.95, eyeGap: 0.095, brow: 1.6,
    mouth: 1.05, mouthY: -0.125, hair: "bald", hairColor: "#7c4a2a", beard: "moustache", beardColor: "#1c1410",
    robe: "#f2ead8", trim: "#1f7a8a", sash: "#1f7a8a", hemY: 0.42, hemFlare: 0.36,
    bareChest: true, sleeves: false, belly: 1.0, belt: "#1f7a8a", sandal: "#6a4a2e", prop: "pot",
    poseL: [-0.35, -0.9], poseR: [0.08, -0.2], react: [0.66, 0.8], reactType: "pointDown", walkAmp: 0.85 },
  { id: "bazaarWoman", name: "Bazaar wali aurat (plaza, x=16)", seed: 67, x: 14.5, z: 1.5, yaw: 0.4,
    height: 1.62, width: 1.08, stoop: 0.02, skin: "#d99a68", cheek: "#e07a5a",
    headRx: 0.24, headRy: 0.245, jaw: 1.0, nose: 0.85, noseHook: 0, eyeSize: 1.15, eyeGap: 0.09, brow: 0.9,
    mouth: 1.15, mouthY: -0.12, hair: "bunScarf", hairColor: "#241a14", beard: "none", beardColor: "#241a14",
    robe: "#1f7a6b", trim: "#e08a2c", sash: "#e08a2c", hemY: 0.09, hemFlare: 0.4,
    sleeves: true, belly: 1.05, belt: "#e08a2c", sandal: "#c23b2e", prop: "basket",
    poseL: [-0.3, -1.0], poseR: [0.05, -0.3], react: [0.24, 0.38], reactType: "wave", walkAmp: 0.8 },
  // ---- background log (har ek bilkul alag) ----
  { id: "philosopher", name: "BG old Greek philosopher (Library)", seed: 71, x: 1.7, z: 0.55, yaw: -0.45,
    height: 1.58, width: 0.92, stoop: 0.24, skin: "#eec39a", cheek: "#e09a72",
    headRx: 0.23, headRy: 0.25, jaw: 0.9, nose: 1.1, noseHook: 0.2, eyeSize: 0.8, eyeGap: 0.08, brow: 1.2,
    mouth: 0.7, mouthY: -0.125, hair: "fringe", hairColor: "#b8b2a4", beard: "square", beardColor: "#c9c2b2",
    robe: "#efe4cc", trim: "#8a6a4a", sash: "#8a5a34", hemY: 0.2, hemFlare: 0.33,
    sleeves: true, belly: 0.95, belt: "#8a5a34", sandal: "#5a4030", prop: "stick",
    poseL: [0.1, -0.25], poseR: [-0.3, -0.4], react: [0.05, 0.18], reactType: "bow", walkAmp: 0.7 },
  { id: "guard", name: "BG Egyptian guard (plaza)", seed: 83, x: 17.9, z: 0.7, yaw: -0.25,
    height: 1.82, width: 1.05, stoop: 0.0, skin: "#8a5630", cheek: "#96603a",
    headRx: 0.215, headRy: 0.265, jaw: 0.95, nose: 1.0, noseHook: 0.15, eyeSize: 0.9, eyeGap: 0.082, brow: 1.3,
    mouth: 0.75, mouthY: -0.135, hair: "circlet", hairColor: "#14100c", beard: "none", beardColor: "#14100c",
    robe: "#f6f1e4", trim: "#e8c45a", sash: "#274a8f", hemY: 0.46, hemFlare: 0.32,
    bareChest: true, sleeves: false, belly: 0.85, belt: "#e8c45a", sandal: "#4a3426", prop: "spearShield",
    poseL: [-0.5, -0.7], poseR: [-0.15, -0.3], react: [0.26, 0.4], reactType: "salute", walkAmp: 0.85 },
  { id: "waterWoman", name: "BG water-carrier aurat (plaza)", seed: 97, x: 16.3, z: 2.1, yaw: 0.15,
    height: 1.66, width: 0.94, stoop: 0.05, skin: "#b97a4e", cheek: "#c9825a",
    headRx: 0.22, headRy: 0.26, jaw: 0.8, nose: 0.9, noseHook: 0.05, eyeSize: 1.1, eyeGap: 0.086, brow: 0.85,
    mouth: 1.0, mouthY: -0.13, hair: "braid", hairColor: "#1c1410", beard: "none", beardColor: "#1c1410",
    robe: "#b5493a", trim: "#f0e0c0", sash: "#33573f", hemY: 0.12, hemFlare: 0.36,
    sleeves: false, belly: 0.85, belt: "#33573f", sandal: "#8a5a34", prop: "jarShoulder",
    poseL: [0.08, -0.35], poseR: [-2.5, -0.9], react: [0.3, 0.44], reactType: "nod", walkAmp: 0.85 },
  { id: "merchant", name: "BG stout merchant (caravan)", seed: 103, x: 30.3, z: 1.8, yaw: 0.45,
    height: 1.57, width: 1.28, stoop: 0.03, skin: "#e0aa76", cheek: "#e08a62",
    headRx: 0.25, headRy: 0.24, jaw: 1.05, nose: 0.9, noseHook: -0.15, eyeSize: 0.95, eyeGap: 0.092, brow: 1.0,
    mouth: 1.1, mouthY: -0.118, hair: "smallTurban", hairColor: "#2f6b4f", beard: "moustache", beardColor: "#3a2a1e",
    robe: "#7a2e3a", trim: "#e8c45a", sash: "#e8c45a", hemY: 0.26, hemFlare: 0.42,
    sleeves: true, belly: 1.45, belt: "#3a2a1e", sandal: "#6a4a2e", prop: "sack",
    poseL: [-0.4, -0.8], poseR: [-0.4, -0.8], react: [0.5, 0.64], reactType: "clap", walkAmp: 0.75 },
  { id: "syeneChild", name: "BG Syene bacha (well)", seed: 113, x: 46.8, z: 1.9, yaw: 0.3,
    height: 1.16, width: 0.88, stoop: 0.0, skin: "#6e4026", cheek: "#7c4c30",
    headRx: 0.24, headRy: 0.235, jaw: 0.95, nose: 0.65, noseHook: -0.35, eyeSize: 1.35, eyeGap: 0.096, brow: 0.7,
    mouth: 1.3, mouthY: -0.11, hair: "cap", hairColor: "#100c08", beard: "none", beardColor: "#100c08",
    robe: "#f6f1e4", trim: "#c23b2e", sash: "#c23b2e", hemY: 0.5, hemFlare: 0.26,
    sleeves: false, belly: 0.7, belt: "#c23b2e", sandal: "#8a5a34", prop: "bucket",
    poseL: [-0.3, -0.7], poseR: [0.05, -0.3], react: [0.68, 0.82], reactType: "hop", walkAmp: 1.2 },
  { id: "astronomer", name: "BG old astronomer aurat (globe, x=64)", seed: 127, x: 64.9, z: 1.2, yaw: -0.4,
    height: 1.55, width: 0.96, stoop: 0.1, skin: "#f5d0ac", cheek: "#e89a7a",
    headRx: 0.225, headRy: 0.255, jaw: 0.8, nose: 1.05, noseHook: 0.3, eyeSize: 0.9, eyeGap: 0.082, brow: 0.8,
    mouth: 0.85, mouthY: -0.128, hair: "veilBun", hairColor: "#d8d2c4", beard: "none", beardColor: "#d8d2c4",
    robe: "#2c2a5e", trim: "#e8c45a", sash: "#7a4a9a", hemY: 0.08, hemFlare: 0.38,
    sleeves: true, belly: 0.9, belt: "#e8c45a", sandal: "#4a3a5e", prop: "astrolabe",
    poseL: [-0.6, -1.1], poseR: [0.05, -0.3], react: [0.84, 1.0], reactType: "pointUp", walkAmp: 0.7 },
];

// ---------- rig ----------
type Limb = { sh: THREE.Group; el: THREE.Group; hand: THREE.Group };
type Leg = { hip: THREE.Group; knee: THREE.Group };
type Rig = {
  spec: Spec; group: THREE.Group; body: THREE.Group; head: THREE.Group; chest: THREE.Mesh;
  shadow: THREE.Mesh; armL: Limb; armR: Limb; legL: Leg; legR: Leg;
  eyes: THREE.Mesh[]; pupils: THREE.Mesh[]; brows: THREE.Mesh[];
};
const grp = (p: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g;
};

function buildArm(body: THREE.Group, s: Spec, side: 1 | -1, shoulderY: number, shX: number): Limb {
  const upLen = s.height * 0.185, foLen = s.height * 0.165;
  const r = 0.052 * s.width + 0.012;
  const sh = grp(body, side * shX, shoulderY, 0);
  sh.rotation.z = side * 0.16; // arms hang slightly away from the robe
  if (s.sleeves) { // flared 3D sleeve cone over the upper arm
    const sl = cyl(sh, s.robe, r * 1.55, r * 2.15, upLen * 0.95, [0, -upLen * 0.42, 0]);
    sl.scale.z = 0.85;
    band(sh, s.trim, r * 2.0, 0.016, [0, -upLen * 0.86, 0]);
  }
  cap(sh, s.skin, r, upLen - r, [0, -upLen / 2, 0]);
  ell(sh, s.skin, r * 1.15, r * 1.15, r * 1.15, [0, -0.01, 0]); // shoulder ball
  const el = grp(sh, 0, -upLen, 0);
  cap(el, s.skin, r * 0.85, foLen - r, [0, -foLen / 2, 0]);
  ell(el, s.skin, r * 0.95, r * 0.95, r * 0.95, [0, 0, 0]); // elbow ball
  const hand = grp(el, 0, -foLen, 0);
  const hr = r * 1.25;
  ell(hand, s.skin, hr * 0.95, hr * 1.25, hr * 0.7, [0, -hr * 0.9, 0.01]); // palm
  ell(hand, s.skin, hr * 0.42, hr * 0.8, hr * 0.42, [-side * hr * 0.85, -hr * 0.8, hr * 0.35], [0, 0, side * 0.6]); // thumb
  for (let i = 0; i < 3; i++) // finger bumps
    ell(hand, s.skin, hr * 0.34, hr * 0.62, hr * 0.36, [(i - 1) * hr * 0.58, -hr * 2.0, 0.012]);
  return { sh, el, hand };
}

function buildLeg(body: THREE.Group, s: Spec, side: 1 | -1, hipY: number): Leg {
  const thigh = hipY * 0.52, shin = hipY * 0.48;
  const r = 0.062 * s.width + 0.014;
  const hip = grp(body, side * 0.105 * s.width, hipY, 0);
  cap(hip, s.trousers ?? s.skin, r, thigh - r, [0, -thigh / 2, 0]);
  const knee = grp(hip, 0, -thigh, 0);
  ell(knee, s.trousers ?? s.skin, r * 0.95, r * 0.95, r * 0.95, [0, 0, 0]);
  cap(knee, s.trousers ?? s.skin, r * 0.78, shin - r, [0, -shin / 2 + 0.02, 0]);
  // foot + sandal (sole, toe strap, ankle strap) pointing +Z
  const foot = grp(knee, 0, -shin + 0.052, 0.02);
  ell(foot, s.skin, 0.055, 0.035, 0.115, [0, 0, 0.045]);
  for (let i = 0; i < 3; i++) ell(foot, s.skin, 0.02, 0.018, 0.028, [(i - 1) * 0.038, -0.008, 0.155]);
  ell(foot, s.sandal, 0.068, 0.016, 0.145, [0, -0.032, 0.05]);
  box(foot, s.sandal, 0.11, 0.018, 0.035, [0, 0.028, 0.09], [-0.35, 0, 0]);
  box(foot, s.sandal, 0.03, 0.016, 0.12, [0, 0.03, 0.03], [0.25, 0, 0]);
  return { hip, knee };
}

function buildHead(body: THREE.Group, s: Spec, neckY: number): { head: THREE.Group; eyes: THREE.Mesh[]; pupils: THREE.Mesh[]; brows: THREE.Mesh[] } {
  const r = rng(s.seed);
  const head = grp(body, 0, neckY, 0);
  const cy = s.headRy * 0.82; // head centre above neck pivot
  const rz = s.headRx * 0.92;
  cyl(head, s.skin, 0.065, 0.075, 0.14, [0, 0.0, 0]); // neck
  // bean head: main sphere-ish mass + jaw/chin mass + cheeks (gol sar, fuller jaw)
  ell(head, s.skin, s.headRx, s.headRy, rz, [0, cy, 0]);
  ell(head, s.skin, s.headRx * 0.78 * s.jaw, s.headRy * 0.62, rz * 0.82, [0, cy - s.headRy * 0.52, rz * 0.14]);
  ell(head, s.skin, s.headRx * 0.42, s.headRy * 0.3, rz * 0.3, [0, cy + s.headRy * 0.62, rz * 0.45]); // brow shelf
  for (const side of [1, -1] as const) {
    ell(head, s.cheek, 0.055, 0.042, 0.03, [side * s.headRx * 0.58, cy - s.headRy * 0.28, rz * 0.78], [0, side * 0.5, 0], 1.04);
    ell(head, s.skin, 0.032, 0.055, 0.045, [side * (s.headRx + 0.012), cy - 0.01, 0]); // ear
    ell(head, shadeOf(s.skin, 0.8), 0.016, 0.032, 0.02, [side * (s.headRx + 0.038), cy - 0.01, 0.008], [0, 0, 0], 1.1);
  }
  if (s.freckles) for (const side of [1, -1] as const) for (let i = 0; i < 3; i++)
    ell(head, "#8a5630", 0.011, 0.011, 0.008, [side * (0.07 + i * 0.035), cy - s.headRy * 0.3 + (i % 2) * 0.02, rz * 0.92], [0, 0, 0], 1.15);
  // 3D nose: bridge capsule + tip ball, hook tilts the tip down/up
  const nz = rz * 0.96;
  cap(head, s.skin, 0.032 * s.nose, 0.09 * s.nose, [0, cy - s.headRy * 0.12, nz + 0.035 * s.nose],
    [Math.PI / 2 - 0.25 - s.noseHook * 0.35, 0, 0], 1.06);
  ell(head, tintOf(s.skin, 0.12), 0.04 * s.nose, 0.036 * s.nose, 0.04 * s.nose,
    [0, cy - s.headRy * (0.24 + s.noseHook * 0.06), nz + 0.085 * s.nose]);
  // eyes: white + pupil + glint, blink by scaling Y in update()
  const eyes: THREE.Mesh[] = [], pupils: THREE.Mesh[] = [], brows: THREE.Mesh[] = [];
  for (const side of [1, -1] as const) {
    const ex = side * s.eyeGap, ey = cy + s.headRy * 0.12, ez = rz * 0.9;
    const white = ell(head, "#fffaf0", 0.042 * s.eyeSize, 0.054 * s.eyeSize, 0.03, [ex, ey, ez], [0, side * 0.18, 0], 1.07);
    const pupil = ell(head, "#241726", 0.02 * s.eyeSize, 0.027 * s.eyeSize, 0.016, [ex, ey - 0.004, ez + 0.026], [0, 0, 0], 1.1);
    ell(head, "#ffffff", 0.008, 0.008, 0.006, [ex + 0.009, ey + 0.012, ez + 0.04], [0, 0, 0], 1.2);
    eyes.push(white); pupils.push(pupil);
    const browM = cap(head, s.beard === "none" ? s.hairColor : s.beardColor,
      0.014 * s.brow, 0.075, [ex, ey + 0.075 * s.eyeSize, ez + 0.012],
      [0.2, 0, Math.PI / 2 + side * (0.12 + r() * 0.1)], 1.1);
    brows.push(browM);
  }
  // mouth: 3D torus arc smile + lower lip
  const mw = 0.052 * s.mouth;
  add(head, new THREE.TorusGeometry(mw, 0.013, 8, 18, Math.PI * 0.85), "#8a4038",
    [0, cy + s.mouthY + mw * 0.55, rz * 0.88], [0.15, 0, Math.PI * 1.075], 1.12);
  ell(head, "#c96a5a", mw * 0.55, 0.016, 0.018, [0, cy + s.mouthY - 0.012, rz * 0.9], [0, 0, 0], 1.1);
  buildHairBeard(head, s, cy, rz, r);
  return { head, eyes, pupils, brows };
}

function buildHairBeard(head: THREE.Group, s: Spec, cy: number, rz: number, r: () => number) {
  const hc = s.hairColor, rx = s.headRx, ry = s.headRy;
  const capTop = (color: string, lift: number, back: number, sx = 1.04, sy = 1.02) =>
    ell(head, color, rx * sx, ry * sy, rz * 1.04, [0, cy + lift, -back]);
  switch (s.hair) {
    case "baldSides": // hero: bald crown (skin shows), white side/back masses + wisps
      ell(head, hc, rx * 0.5, ry * 0.75, rz * 0.55, [-rx * 0.82, cy + ry * 0.25, -rz * 0.3]);
      ell(head, hc, rx * 0.5, ry * 0.75, rz * 0.55, [rx * 0.82, cy + ry * 0.25, -rz * 0.3]);
      ell(head, hc, rx * 0.95, ry * 0.8, rz * 0.5, [0, cy + ry * 0.3, -rz * 0.72]);
      for (let i = 0; i < 5; i++) cap(head, hc, 0.016, 0.07, [(r() - 0.5) * rx, cy + ry * 0.98, (r() - 0.5) * rz], [r() - 0.5, 0, (r() - 0.5) * 1.4], 1.1);
      break;
    case "curls": // scribe: dense black curl cluster all over the crown/back
      capTop(hc, ry * 0.34, rz * 0.22);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, t = r() * 0.95;
        ell(head, i % 4 ? hc : shadeOf(hc, 1.9), 0.045 + r() * 0.02, 0.045 + r() * 0.02, 0.045,
          [Math.cos(a) * rx * Math.sin(t) * 1.02, cy + ry * (0.35 + Math.cos(t) * 0.72), Math.sin(a) * rz * Math.sin(t) - rz * 0.18]);
      }
      break;
    case "longBand": // librarian: long hair mass down the back + gold band + side locks + earrings
      capTop(hc, ry * 0.3, rz * 0.3);
      ell(head, hc, rx * 1.02, ry * 1.9, rz * 0.55, [0, cy - ry * 1.15, -rz * 0.78]);
      for (const side of [1, -1] as const) {
        cap(head, hc, 0.05, ry * 1.5, [side * rx * 0.92, cy - ry * 0.75, -rz * 0.15], [0.06, 0, side * 0.08]);
        ell(head, "#e8c45a", 0.02, 0.032, 0.02, [side * (rx + 0.02), cy - 0.11, 0.01]); // gold earring
      }
      band(head, "#e8c45a", rx * 1.0, 0.026, [0, cy + ry * 0.52, -rz * 0.08], [Math.PI / 2 - 0.32, 0, 0]);
      ell(head, "#e8c45a", 0.035, 0.035, 0.02, [0, cy + ry * 0.78, rz * 0.72]); // band jewel
      break;
    case "turban": { // camel driver: stacked wrap tori + knot + hanging tail cloth
      for (let i = 0; i < 3; i++)
        band(head, i === 1 ? "#e08a2c" : hc, rx * (1.06 - i * 0.1), 0.062 - i * 0.008,
          [0, cy + ry * (0.42 + i * 0.34), -rz * 0.05], [Math.PI / 2 + (i - 1) * 0.1, 0, (i - 1) * 0.12]);
      ell(head, hc, rx * 0.72, ry * 0.42, rz * 0.72, [0, cy + ry * 1.12, -rz * 0.05]);
      ell(head, "#e08a2c", 0.055, 0.07, 0.055, [rx * 0.85, cy + ry * 0.85, rz * 0.3]); // knot
      box(head, hc, 0.13, 0.42, 0.03, [-rx * 1.02, cy - ry * 0.55, -rz * 0.35], [0.1, 0.2, 0.12]); // tail
      break;
    }
    case "bald": // well-keeper: bare dome + painted shine patch
      ell(head, tintOf(s.skin, 0.35), rx * 0.42, ry * 0.2, rz * 0.42, [-rx * 0.3, cy + ry * 0.88, rz * 0.35], [0.4, 0, 0.3], 1.03);
      break;
    case "bunScarf": // bazaar woman: high bun + red scarf band + earrings + mole
      capTop(hc, ry * 0.32, rz * 0.26);
      ell(head, hc, 0.105, 0.105, 0.105, [0, cy + ry * 1.18, -rz * 0.4]);
      band(head, "#c23b2e", rx * 1.02, 0.04, [0, cy + ry * 0.48, -rz * 0.05], [Math.PI / 2 - 0.28, 0, 0]);
      for (const side of [1, -1] as const)
        band(head, "#e8c45a", 0.038, 0.011, [side * (rx + 0.025), cy - 0.1, 0.01], [0, Math.PI / 2, 0]);
      ell(head, "#3a2418", 0.013, 0.013, 0.01, [rx * 0.42, cy + s.mouthY + 0.045, rz * 0.92], [0, 0, 0], 1.15);
      break;
    case "fringe": // philosopher: grey fringe ring, bald top
      band(head, hc, rx * 1.0, 0.055, [0, cy + ry * 0.38, -rz * 0.12], [Math.PI / 2 - 0.18, 0, 0]);
      ell(head, hc, rx * 0.95, ry * 0.7, rz * 0.45, [0, cy + ry * 0.28, -rz * 0.75]);
      break;
    case "circlet": // guard: shaved black cap + gold circlet + broad gold collar
      capTop(hc, ry * 0.36, rz * 0.2, 1.02, 0.98);
      band(head, "#e8c45a", rx * 1.03, 0.022, [0, cy + ry * 0.55, -rz * 0.06], [Math.PI / 2 - 0.3, 0, 0]);
      band(head, "#e8c45a", 0.19, 0.045, [0, -0.1, 0.01]);
      band(head, "#274a8f", 0.215, 0.03, [0, -0.155, 0.01]);
      break;
    case "braid": { // water woman: blue head cloth + long segmented braid down the back
      capTop("#33573f", ry * 0.34, rz * 0.24);
      band(head, "#f0e0c0", rx * 1.0, 0.028, [0, cy + ry * 0.5, -rz * 0.06], [Math.PI / 2 - 0.3, 0, 0]);
      for (let i = 0; i < 6; i++)
        ell(head, hc, 0.055 - i * 0.005, 0.06, 0.055, [(i % 2 ? 1 : -1) * 0.028, cy - ry * 0.4 - i * 0.105, -rz * 0.95 - i * 0.012]);
      band(head, "#c23b2e", 0.045, 0.016, [0, cy - ry * 0.4 - 6 * 0.105, -rz * 1.02]);
      break;
    }
    case "smallTurban": // merchant: compact green turban + gold pin
      band(head, hc, rx * 1.05, 0.07, [0, cy + ry * 0.5, -rz * 0.05], [Math.PI / 2 - 0.12, 0, 0.08]);
      ell(head, hc, rx * 0.8, ry * 0.5, rz * 0.8, [0, cy + ry * 0.88, -rz * 0.05]);
      ell(head, "#e8c45a", 0.03, 0.045, 0.02, [rx * 0.35, cy + ry * 0.72, rz * 0.82]);
      break;
    case "cap": // Syene child: short black hair cap + one cowlick
      capTop(hc, ry * 0.38, rz * 0.2, 1.03, 0.95);
      cap(head, hc, 0.02, 0.09, [rx * 0.3, cy + ry * 1.12, rz * 0.3], [0.7, 0, -0.5], 1.1);
      break;
    case "veilBun": // astronomer: grey bun + indigo veil falling behind
      capTop(hc, ry * 0.34, rz * 0.26);
      ell(head, hc, 0.09, 0.09, 0.09, [0, cy + ry * 1.12, -rz * 0.45]);
      ell(head, "#3a3a7a", rx * 1.12, ry * 1.7, rz * 0.42, [0, cy - ry * 0.9, -rz * 0.92]);
      band(head, "#e8c45a", rx * 1.0, 0.02, [0, cy + ry * 0.56, -rz * 0.05], [Math.PI / 2 - 0.3, 0, 0]);
      break;
  }
  // ---- beard masses (front of jaw, never covering the mouth) ----
  const bc = s.beardColor;
  if (s.beard === "longPoint") { // hero: long white pointed beard to the chest
    ell(head, bc, rx * 0.82, ry * 0.85, rz * 0.55, [0, cy - ry * 0.95, rz * 0.42]);
    cone(head, bc, rx * 0.62, ry * 1.7, [0, cy - ry * 2.05, rz * 0.38], [Math.PI + 0.1, 0, 0]);
    for (const side of [1, -1] as const) {
      cap(head, bc, 0.045, ry * 1.1, [side * rx * 0.72, cy - ry * 1.05, rz * 0.4], [0.08, 0, side * 0.14]);
      cap(head, bc, 0.03, 0.11, [side * 0.055, cy + s.mouthY + 0.055, rz * 0.94], [0.3, 0, Math.PI / 2 + side * 0.55], 1.08); // moustache
    }
  } else if (s.beard === "square") {
    ell(head, bc, rx * 0.85, ry * 0.72, rz * 0.55, [0, cy - ry * 0.92, rz * 0.4]);
    box(head, bc, rx * 1.25, ry * 0.55, rz * 0.6, [0, cy - ry * 1.42, rz * 0.38], [0.08, 0, 0]);
  } else if (s.beard === "short") {
    ell(head, bc, rx * 0.84, ry * 0.66, rz * 0.52, [0, cy - ry * 0.88, rz * 0.42]);
    cone(head, bc, rx * 0.5, ry * 0.8, [0, cy - ry * 1.5, rz * 0.4], [Math.PI, 0, 0]);
  } else if (s.beard === "moustache") {
    for (const side of [1, -1] as const)
      cap(head, bc, 0.032, 0.12, [side * 0.062, cy + s.mouthY + 0.05, rz * 0.95], [0.25, 0, Math.PI / 2 + side * 0.7], 1.08);
  }
}

function buildProp(rig: { armL: Limb; armR: Limb; body: THREE.Group }, s: Spec, shoulderY: number) {
  const papyrus = "#f0e0c0", wood = "#8a5a34";
  const scroll = (p: THREE.Object3D, pos: V3, rot: V3, len = 0.42, r = 0.045) => {
    const g = grp(p, ...pos); g.rotation.set(...rot);
    cyl(g, papyrus, r, r, len, [0, 0, 0]);
    band(g, "#c23b2e", r + 0.004, 0.012, [0, 0, 0]);
    ell(g, wood, r * 0.7, 0.025, r * 0.7, [0, len / 2 + 0.015, 0]);
    ell(g, wood, r * 0.7, 0.025, r * 0.7, [0, -len / 2 - 0.015, 0]);
    return g;
  };
  switch (s.prop) {
    case "scroll": // hero: rolled scroll in left hand + unrolled flap with ink lines
      scroll(rig.armL.hand, [0, -0.1, 0.05], [0.5, 0, 0.9], 0.46, 0.05);
      box(rig.armL.hand, papyrus, 0.2, 0.26, 0.012, [0.05, -0.24, 0.1], [0.35, 0.2, 0.15]);
      for (let i = 0; i < 3; i++) box(rig.armL.hand, "#5a4a38", 0.14, 0.014, 0.006, [0.05, -0.17 - i * 0.06, 0.112], [0.35, 0.2, 0.15], 1.15);
      break;
    case "tablet": // scribe: wax tablet in left hand, stylus in right
      box(rig.armL.hand, wood, 0.24, 0.3, 0.035, [0.02, -0.14, 0.09], [0.5, 0.15, 0.1]);
      box(rig.armL.hand, "#e8d8ae", 0.19, 0.24, 0.012, [0.02, -0.135, 0.112], [0.5, 0.15, 0.1]);
      for (let i = 0; i < 4; i++) box(rig.armL.hand, "#5a4a38", 0.13 - (i % 2) * 0.04, 0.013, 0.006, [0.01, -0.07 - i * 0.05, 0.122], [0.5, 0.15, 0.1], 1.15);
      cap(rig.armR.hand, "#3a2a1e", 0.013, 0.16, [0, -0.1, 0.04], [0.9, 0, 0.4], 1.1);
      cone(rig.armR.hand, "#e8c45a", 0.016, 0.05, [0.035, -0.17, 0.1], [2.2, 0, 0.4], 1.1);
      break;
    case "scrollBundle": // librarian: three scrolls cradled across both arms
      scroll(rig.body, [-0.08, shoulderY - 0.42, 0.3], [0.25, 0.15, Math.PI / 2 - 0.18], 0.5, 0.05);
      scroll(rig.body, [0.1, shoulderY - 0.36, 0.32], [0.2, -0.1, Math.PI / 2 + 0.22], 0.46, 0.044);
      scroll(rig.body, [0.0, shoulderY - 0.5, 0.33], [0.3, 0, Math.PI / 2 + 0.05], 0.52, 0.047);
      break;
    case "staff": // camel driver: tall staff in right hand, knob + hanging gourd
      cap(rig.armR.hand, wood, 0.026, 1.3, [0, -0.1, 0.03], [0.06, 0, 0.05]);
      ell(rig.armR.hand, shadeOf(wood, 0.75), 0.045, 0.055, 0.045, [0.02, 0.58, 0.0]);
      ell(rig.armR.hand, "#c9a24a", 0.055, 0.075, 0.055, [0.09, 0.05, 0.03]);
      break;
    case "pot": { // well-keeper: clay ghara in left arm (lathe belly + neck + rim)
      const g = grp(rig.armL.hand, 0.02, -0.3, 0.1); g.rotation.z = 0.15;
      lathe(g, "#b56a42", [[0.02, -0.17], [0.13, -0.12], [0.165, 0.0], [0.11, 0.12], [0.065, 0.17], [0.085, 0.21]], 1);
      band(g, "#8a4a2c", 0.145, 0.018, [0, 0.03, 0]);
      ell(g, "#3d92da", 0.06, 0.015, 0.06, [0, 0.205, 0]); // water surface
      break;
    }
    case "basket": { // bazaar woman: fruit basket hanging from left forearm
      const g = grp(rig.armL.hand, 0, -0.34, 0.06);
      cyl(g, "#c9a24a", 0.19, 0.13, 0.22, [0, 0, 0], [0, 0, 0], 1.05, true);
      band(g, "#8a6a2c", 0.19, 0.02, [0, 0.11, 0]);
      band(g, "#8a6a2c", 0.155, 0.016, [0, -0.02, 0]);
      add(g, new THREE.TorusGeometry(0.16, 0.016, 8, 20, Math.PI), wood, [0, 0.1, 0], [0, 0, 0], 1.1);
      const fruits = ["#e08a2c", "#c23b2e", "#e9b83a", "#7a4a9a", "#e86a5a", "#5f9648"];
      fruits.forEach((c, i) => ell(g, c, 0.052, 0.052, 0.052,
        [Math.cos(i * 2.4) * 0.09, 0.13 + (i % 2) * 0.05, Math.sin(i * 2.4) * 0.09]));
      break;
    }
    case "stick": // philosopher: crook walking stick
      cap(rig.armR.hand, wood, 0.022, 1.0, [0, -0.16, 0.03], [0.05, 0, 0.04]);
      add(rig.armR.hand, new THREE.TorusGeometry(0.07, 0.02, 7, 14, Math.PI), wood, [0.0, 0.36, 0.03], [0, 0, -0.4], 1.1);
      break;
    case "spearShield": // guard: spear in right hand, round shield on left forearm
      cap(rig.armR.hand, wood, 0.02, 1.85, [0, 0.3, 0.02], [0.03, 0, 0.03]);
      cone(rig.armR.hand, "#e8c45a", 0.045, 0.24, [0.03, 1.34, 0.0], [0, 0, -0.03]);
      ell(rig.armL.el, "#b5493a", 0.24, 0.3, 0.045, [-0.16, -0.18, 0.1], [0.2, 0.5, 0]);
      ell(rig.armL.el, "#e8c45a", 0.07, 0.07, 0.05, [-0.24, -0.18, 0.14], [0.2, 0.5, 0]);
      break;
    case "jarShoulder": { // water woman: amphora resting on right shoulder
      const g = grp(rig.body, 0.3, shoulderY + 0.18, -0.02); g.rotation.z = -0.18;
      lathe(g, "#a85a38", [[0.03, -0.2], [0.13, -0.14], [0.155, 0.0], [0.09, 0.15], [0.055, 0.2], [0.075, 0.24]], 1);
      band(g, "#7a3f24", 0.135, 0.016, [0, 0.05, 0]);
      break;
    }
    case "sack": // merchant: coin pouch at belt + sack slung on back
      ell(rig.body, "#c9a24a", 0.09, 0.11, 0.07, [0.24, s.height * 0.52, 0.16]);
      band(rig.body, "#8a6a2c", 0.045, 0.016, [0.24, s.height * 0.52 + 0.1, 0.16]);
      ell(rig.body, "#9a8a68", 0.2, 0.26, 0.16, [-0.1, shoulderY - 0.28, -0.3], [0.15, 0, 0.2]);
      cap(rig.body, "#6a5a48", 0.025, 0.5, [0.05, shoulderY - 0.12, 0.14], [0.5, 0, 0.9]); // sling strap
      break;
    case "bucket": { // Syene child: small bucket in left hand with a fish tail sticking out
      const g = grp(rig.armL.hand, 0, -0.26, 0.05);
      cyl(g, wood, 0.13, 0.1, 0.2, [0, 0, 0], [0, 0, 0], 1.05, true);
      band(g, "#5a4030", 0.13, 0.016, [0, 0.1, 0]);
      add(g, new THREE.TorusGeometry(0.115, 0.013, 8, 18, Math.PI), "#5a4030", [0, 0.09, 0], [0, 0, 0], 1.1);
      cone(g, "#7ab8c9", 0.055, 0.14, [0.04, 0.16, 0], [0.5, 0, -0.7]); // fish tail
      break;
    }
    case "astrolabe": // astronomer: brass ring + cross bars in left hand
      add(rig.armL.hand, new THREE.TorusGeometry(0.13, 0.018, 8, 28), "#e8c45a", [0, -0.18, 0.1], [0.4, 0.3, 0], 1.08);
      box(rig.armL.hand, "#c9a24a", 0.24, 0.02, 0.014, [0, -0.18, 0.1], [0.4, 0.3, 0.5]);
      box(rig.armL.hand, "#c9a24a", 0.02, 0.24, 0.014, [0, -0.18, 0.1], [0.4, 0.3, 0.5]);
      ell(rig.armL.hand, "#e8c45a", 0.03, 0.03, 0.03, [0, -0.18, 0.12]);
      break;
  }
}

function buildCharacter(s: Spec): Rig {
  const r = rng(s.seed * 7 + 3);
  const group = new THREE.Group();
  group.name = s.id;
  group.position.set(s.x, 0, s.z);
  group.rotation.y = s.yaw;
  group.userData = { id: s.id, name: s.name, height: s.height };

  // contact shadow blob (stays on the ground while the body bobs)
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34 * s.width + 0.08, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.scale.set(1, 0.72, 1);
  shadow.name = "contactShadow";
  group.add(shadow);

  const body = grp(group);
  const hipY = s.height * 0.47, waistY = s.height * 0.57;
  const neckY = s.height - s.headRy * 1.82;
  const shoulderY = neckY - 0.05;
  const shX = 0.21 * s.width + 0.03;
  const waistR = 0.2 * s.width * (0.75 + s.belly * 0.3);
  const chestR = 0.235 * s.width;

  const legL = buildLeg(body, s, -1, hipY);
  const legR = buildLeg(body, s, 1, hipY);

  // ---- garment: lathe robe/chiton from hem to neck (or waist for bare chest) ----
  const topY = s.bareChest ? waistY + 0.06 : neckY + 0.02;
  const pts: [number, number][] = [
    [s.hemFlare, s.hemY],
    [s.hemFlare * 0.84, s.hemY + (waistY - s.hemY) * 0.45],
    [waistR, waistY],
  ];
  if (!s.bareChest) pts.push([chestR, shoulderY - 0.14], [chestR * 0.88, shoulderY + 0.02], [0.1, topY]);
  else pts.push([waistR * 0.98, topY]);
  lathe(body, s.robe, pts, 0.78);
  // under-layer peeking below the hem (layered cloth)
  lathe(body, shadeOf(s.robe, 0.78), [[s.hemFlare * 0.94, s.hemY - 0.045], [s.hemFlare * 0.9, s.hemY + 0.05]], 0.78);
  // painted fold strips all the way round the skirt (read from every orbit angle)
  const skirtLen = Math.max(0.12, waistY - s.hemY);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.3;
    const holder = grp(body, 0, waistY - 0.02, 0);
    holder.rotation.y = a;
    const midR = (waistR + s.hemFlare) / 2 * 0.97;
    cap(holder, shadeOf(s.robe, 0.74), 0.02, skirtLen * 0.82,
      [midR, -skirtLen * 0.46, 0], [0, 0, Math.atan2(s.hemFlare - waistR, skirtLen) * 0.9], 1.09);
  }
  // hem trim + belt + neckline trim
  const hemBand = band(body, s.trim, s.hemFlare * 0.99, 0.022, [0, s.hemY + 0.035, 0]);
  hemBand.scale.set(1, 0.78, 1);
  const belt = band(body, s.belt, waistR + 0.012, 0.032, [0, waistY + 0.01, 0]);
  belt.scale.set(1, 0.78, 1);
  ell(body, s.trim, 0.045, 0.045, 0.025, [0, waistY + 0.01, waistR * 0.8]); // belt knot/medallion
  if (!s.bareChest) {
    const neckBand = band(body, s.trim, 0.135, 0.024, [0, shoulderY + 0.03, 0.01], [Math.PI / 2 - 0.25, 0, 0]);
    neckBand.scale.set(1.25, 0.85, 1);
  }
  // diagonal sash wrapping the torso (tilted torus = wraps front AND back)
  const sash = add(body, new THREE.TorusGeometry(chestR * 1.02, 0.042, 8, 28), s.sash,
    [0, (waistY + shoulderY) / 2 - 0.02, 0], [Math.PI / 2, 0, 0.62], 1.07);
  sash.scale.set(1, 0.8, 1);
  // chest / belly masses
  const chest = ell(body, s.bareChest ? s.skin : s.robe,
    chestR * 0.96, (shoulderY - waistY) * 0.62, chestR * 0.74, [0, (waistY + shoulderY) / 2 + 0.03, 0.01]);
  if (s.bareChest) for (const side of [1, -1] as const)
    ell(body, tintOf(s.skin, 0.08), 0.085 * s.width, 0.07, 0.05, [side * 0.1 * s.width, shoulderY - 0.16, chestR * 0.62]);
  if (s.belly > 0.85) ell(body, s.robe, waistR * 0.95, 0.17 * s.belly, waistR * 0.72,
    [0, waistY - 0.05, waistR * 0.38]);
  if (s.id === "astronomer") for (let i = 0; i < 9; i++) { // gold stars on the indigo skirt
    const a = -1.1 + i * 0.28, y = s.hemY + 0.14 + (i % 3) * 0.16;
    const rad = s.hemFlare - (y - s.hemY) * 0.22;
    ell(body, "#e8c45a", 0.026, 0.026, 0.014, [Math.sin(a) * rad, y, Math.cos(a) * rad * 0.8], [0, a, 0], 1.12);
  }

  const armL = buildArm(body, s, -1, shoulderY, shX);
  const armR = buildArm(body, s, 1, shoulderY, shX);
  if (s.id === "wellKeeper") band(armR.sh, "#e8c45a", 0.088, 0.02, [0, -0.15, 0]); // gold armband
  const { head, eyes, pupils, brows } = buildHead(body, s, neckY);
  const rig: Rig = { spec: s, group, body, head, chest, shadow, armL, armR, legL, legR, eyes, pupils, brows };
  buildProp(rig, s, shoulderY);
  return rig;
}

// ---------- animation: pure function of (frame, u, walking); nothing frozen > 0.5 s ----------
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** gesture envelope over story progress u, with soft in/out */
const win = (u: number, a: number, b: number, fade = 0.035) =>
  smooth(a - fade, a + fade, u) * (1 - smooth(b - fade, b + fade, u));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function pose(rig: Rig, frame: number, u: number, walking: boolean) {
  const s = rig.spec;
  const t = frame / 30;
  const ph = s.seed * 1.618; // per-character phase so nobody moves in sync
  const isHero = s.id === "eratosthenes", isScribe = s.id === "scribe";
  const walk = walking && (isHero || isScribe);

  // --- base pose + idle life (breathing, sway, head wander) ---
  let bodyY = 0.02 + 0.008 * Math.sin(t * 1.7 + ph); // +2cm so sandal ink never dips under y=0
  let bodyPitch = s.stoop * 0.5 + 0.012 * Math.sin(t * 1.7 + ph);
  let bodyRoll = 0.02 * Math.sin(t * 0.9 + ph);
  let headPitch = s.stoop * 0.8 + 0.05 * Math.sin(t * 0.7 + ph * 2);
  let headYaw = 0.3 * Math.sin(t * 0.42 + ph) + 0.07 * Math.sin(t * 1.31 + ph * 3);
  let headRoll = 0.045 * Math.sin(t * 0.58 + ph * 1.7);
  let shLX = s.poseL[0] + 0.05 * Math.sin(t * 1.7 + ph);
  let elLX = s.poseL[1] + 0.04 * Math.sin(t * 1.3 + ph * 2);
  let shRX = s.poseR[0] - 0.05 * Math.sin(t * 1.7 + ph);
  let elRX = s.poseR[1] + 0.04 * Math.cos(t * 1.45 + ph);
  let shLZ = -0.16 - 0.03 * Math.sin(t * 0.9 + ph);
  let shRZ = 0.16 + 0.03 * Math.sin(t * 0.9 + ph);
  let elLZ = 0, elRZ = 0;
  let hipLX = 0.03 * Math.sin(t * 0.9 + ph), hipRX = -hipLX;
  let kneeL = 0.05, kneeR = 0.05;

  // --- walk cycle (hero + scribe travel between stations) ---
  if (walk) {
    const freq = isScribe ? 7.4 : 5.6;
    const p = t * freq + (isScribe ? 0.9 : 0);
    const amp = 0.58 * s.walkAmp;
    hipLX = Math.sin(p) * amp;
    hipRX = Math.sin(p + Math.PI) * amp;
    kneeL = 0.12 + 0.75 * Math.max(0, Math.sin(p - 0.7)) * s.walkAmp;
    kneeR = 0.12 + 0.75 * Math.max(0, Math.sin(p + Math.PI - 0.7)) * s.walkAmp;
    bodyY += Math.abs(Math.cos(p)) * (isScribe ? 0.055 : 0.04);
    bodyPitch += 0.07 + 0.02 * Math.sin(p * 2);
    bodyRoll += 0.035 * Math.sin(p);
    headPitch += 0.04 * Math.sin(p * 2 + 1);
    headYaw *= 0.35;
    shRX += Math.sin(p) * 0.5 * s.walkAmp;      // free arm counter-swings
    elRX += -0.25 - 0.15 * Math.sin(p);
    shLX += Math.sin(p + Math.PI) * 0.07;        // prop arm stays cradled, small bounce
    elLX += 0.06 * Math.sin(p * 2);
  }


  // --- signature ACTIVITY loop: har koi apna kaam karta nazar aaye (Ustad Ji) ---
  // Runs continuously under the u-window reactions (reactions blend over it).
  if (!walk) {
    const a = t + ph; // activity clock, per-character phase
    switch (s.id) {
      case "eratosthenes": { // scroll parhna + naapna: ungli satron par, phir naap ka ishara
        const read = 0.5 + 0.5 * Math.sin(a * 0.55);
        headPitch = lerp(0.08, 0.42, read) + 0.04 * Math.sin(a * 2.2);
        headYaw = lerp(0.25, -0.32, read);
        shRX = lerp(-1.35, -0.92, read) + 0.05 * Math.sin(a * 3.1);
        elRX = lerp(-0.1, -0.85, read) + 0.1 * Math.sin(a * 4.3); // ungli satar par phirti hai
        elRZ = 0.14 * Math.sin(a * 3.7);
        shLX += 0.06 * Math.sin(a * 0.55 + 1); elLX += 0.05 * Math.sin(a * 1.1);
        bodyPitch += 0.05 * read;
        break;
      }
      case "scribe": { // qalam chalana: tablet par musalsal likhai, kabhi sar utha kar sunna
        const listen = smooth(0.82, 0.95, 0.5 + 0.5 * Math.sin(a * 0.5));
        shRX = lerp(-0.95, -0.35, listen);
        elRX = lerp(-1.25 + 0.14 * Math.sin(a * 11), -0.7, listen);
        elRZ = (1 - listen) * 0.12 * Math.sin(a * 9.3);
        headPitch = lerp(0.52, 0.02, listen) + (1 - listen) * 0.03 * Math.sin(a * 5.5);
        headYaw = lerp(-0.18, -0.5, listen);
        bodyRoll += 0.02 * Math.sin(a * 2.75);
        break;
      }
      case "librarian": { // scrolls sambhalna: god mein tartib, kabhi shelf ki taraf haath
        const shelve = smooth(0.75, 0.92, 0.5 + 0.5 * Math.sin(a * 0.45));
        shLX = -0.85 + 0.1 * Math.sin(a * 1.6); elLX = -1.5 + 0.08 * Math.sin(a * 2.1);
        shRX = lerp(-0.85 + 0.1 * Math.sin(a * 1.6 + Math.PI), -2.3, shelve);
        elRX = lerp(-1.5 + 0.08 * Math.cos(a * 1.9), -0.25, shelve);
        headPitch = lerp(0.34 + 0.05 * Math.sin(a * 1.6), -0.25, shelve);
        headYaw = lerp(0.2 * Math.sin(a * 0.8), 0.35, shelve);
        bodyRoll += 0.025 * Math.sin(a * 1.6);
        break;
      }
      case "camelDriver": { // rassi kheenchna: peeche jhuk kar zor, qadam jamana
        const pull = 0.5 + 0.5 * Math.sin(a * 1.9);
        shLX = -1.25 + 0.35 * pull; elLX = -0.35 - 0.55 * pull; shLZ = -0.3;
        bodyPitch = lerp(0.16, -0.06, pull);
        hipLX = 0.22 - 0.1 * pull; hipRX = -0.18 + 0.08 * pull;
        kneeL = 0.18; kneeR = 0.3;
        headYaw = 0.45 + 0.12 * Math.sin(a * 0.95); headPitch = 0.1;
        shRX += 0.06 * Math.sin(a * 1.9); // lathi zameen par thapthapana
        bodyY += 0.015 * Math.sin(a * 3.8);
        break;
      }
      case "wellKeeper": { // paani bharna: jhukna, ghara uthana, rassi kheenchna
        const haul = 0.5 + 0.5 * Math.sin(a * 1.35);
        bodyPitch = lerp(0.5, 0.08, haul);
        kneeL = lerp(0.45, 0.1, haul); kneeR = lerp(0.5, 0.12, haul);
        shLX = lerp(-0.15, -0.8, haul); elLX = lerp(-0.35, -1.3, haul); // ghara upar
        shRX = -0.6 - 0.7 * Math.sin(a * 2.7); elRX = -0.5 - 0.6 * Math.cos(a * 2.7); // rassi baari baari
        headPitch = lerp(0.5, 0.05, haul);
        bodyY += -0.05 * (1 - haul);
        break;
      }
      case "bazaarWoman": { // bechna: graahak bulana, phal dikhana, tokri uthana
        const call = Math.sin(a * 2.3);
        shRX = -1.05 + 0.22 * call; elRX = -0.35 + 0.3 * Math.sin(a * 2.3 + 0.8); shRZ = 0.5;
        elRZ = 0.3 * Math.sin(a * 4.6); // haath se bulana
        shLX = -0.3 - 0.12 * (0.5 + 0.5 * Math.sin(a * 1.15)); elLX = -1.0 - 0.15 * Math.sin(a * 1.15);
        headPitch = 0.08 + 0.09 * Math.sin(a * 2.3 + 0.4);
        headYaw = 0.35 * Math.sin(a * 0.77);
        bodyRoll += 0.035 * Math.sin(a * 1.15);
        break;
      }
      case "philosopher": { // sochna/baat cheet: daarhi par haath, sar hilana, chhari thapthapana
        shRX = -0.75 + 0.08 * Math.sin(a * 1.8); elRX = -1.9 + 0.16 * Math.sin(a * 1.8); // haath daarhi tak
        headPitch = 0.3 + 0.1 * Math.sin(a * 1.8 + 0.6);
        headYaw = 0.3 * Math.sin(a * 0.6);
        shLX += 0.05 * Math.sin(a * 3.6);
        bodyPitch += 0.03 * Math.sin(a * 0.9);
        break;
      }
      case "guard": { // pehra: jagah par march, neza thapthapana, idhar udhar nazar
        const step = Math.sin(a * 3.4);
        hipLX = 0.16 * step; hipRX = -0.16 * step;
        kneeL = 0.1 + 0.25 * Math.max(0, Math.sin(a * 3.4 - 0.7));
        kneeR = 0.1 + 0.25 * Math.max(0, Math.sin(a * 3.4 + Math.PI - 0.7));
        bodyY += Math.abs(Math.cos(a * 3.4)) * 0.02;
        headYaw = 0.55 * Math.sin(a * 0.85); headPitch = -0.02;
        shRX += 0.07 * Math.abs(Math.sin(a * 3.4)); // neza zameen par
        bodyPitch = 0.0;
        break;
      }
      case "waterWoman": { // ghara uthaye chalna: tawazun ke saath qadam, azaad baazu jhoolna
        const step = Math.sin(a * 4.4);
        hipLX = 0.34 * step; hipRX = -0.34 * step;
        kneeL = 0.12 + 0.4 * Math.max(0, Math.sin(a * 4.4 - 0.7));
        kneeR = 0.12 + 0.4 * Math.max(0, Math.sin(a * 4.4 + Math.PI - 0.7));
        bodyY += Math.abs(Math.cos(a * 4.4)) * 0.03;
        bodyRoll += 0.05 * step;
        shLX = 0.08 + 0.4 * step; elLX = -0.35 - 0.15 * Math.sin(a * 4.4);
        headYaw = 0.12 * Math.sin(a * 1.1); headPitch = 0.04; // sar mustahkam, ghara sambhala
        break;
      }
      case "merchant": { // sikke ginna: ungliyon par hisaab, thaili ki taraf jhukna, hansi
        shLX = -0.85; elLX = -1.15 + 0.1 * Math.sin(a * 6.2); shLZ = -0.35;
        shRX = -0.85; elRX = -1.15 + 0.1 * Math.cos(a * 6.2); shRZ = 0.35;
        elLZ = 0.12 * Math.sin(a * 6.2); elRZ = -0.12 * Math.cos(a * 6.2);
        headPitch = 0.42 + 0.05 * Math.sin(a * 3.1);
        headYaw = 0.15 * Math.sin(a * 1.55);
        bodyY += 0.012 * Math.abs(Math.sin(a * 3.1)); // pait hilta hai
        break;
      }
      case "syeneChild": { // khelna: baalti jhulana, uchhalna, paani uchhalna
        const swing = Math.sin(a * 3.9);
        shLX = -0.3 + 0.45 * swing; elLX = -0.7 + 0.2 * Math.cos(a * 3.9);
        shRX = -0.4 + 0.5 * Math.sin(a * 3.9 + Math.PI); elRX = -0.5;
        bodyY += Math.abs(Math.sin(a * 3.9)) * 0.045;
        hipLX = 0.2 * swing; hipRX = -0.2 * swing;
        kneeL = 0.25; kneeR = 0.25;
        headYaw = 0.3 * Math.sin(a * 1.95); headPitch = 0.12 + 0.08 * Math.sin(a * 3.9);
        break;
      }
      case "astronomer": { // aasmaan naapna: astrolabe uthana, ungli se sitaron ka naqsha
        shLX = -1.35 + 0.12 * Math.sin(a * 0.7); elLX = -0.55 + 0.1 * Math.sin(a * 1.4);
        shRX = -2.2 + 0.35 * Math.sin(a * 0.7 + 1.2); elRX = -0.15;
        shRZ = 0.25 + 0.3 * Math.cos(a * 0.7); // ungli aasmaan mein ghoomti hai
        headPitch = -0.42 + 0.08 * Math.sin(a * 0.7);
        headYaw = 0.4 * Math.sin(a * 0.7 + 0.8);
        bodyPitch = -0.02;
        break;
      }
    }
  }

  // --- story gestures / reactions, blended by u-window envelopes ---
  const blendArmR = (k: number, shX: number, elX: number, shZ = shRZ, elZ = 0) => {
    shRX = lerp(shRX, shX, k); elRX = lerp(elRX, elX, k);
    shRZ = lerp(shRZ, shZ, k); elRZ = lerp(elRZ, elZ, k);
  };
  const blendArmL = (k: number, shX: number, elX: number, shZ = shLZ, elZ = 0) => {
    shLX = lerp(shLX, shX, k); elLX = lerp(elLX, elX, k);
    shLZ = lerp(shLZ, shZ, k); elLZ = lerp(elLZ, elZ, k);
  };

  if (isHero) {
    const explain = win(u, 0.06, 0.24);
    if (explain > 0) { // open-palm explaining to the scribe
      blendArmR(explain, -1.15 + 0.18 * Math.sin(t * 2.6), -0.45 + 0.2 * Math.sin(t * 2.6 + 1), 0.42);
      headYaw = lerp(headYaw, 0.45, explain);
      headPitch = lerp(headPitch, 0.12 + 0.06 * Math.sin(t * 2.6), explain);
    }
    const pointShadow = win(u, 0.3, 0.46);
    if (pointShadow > 0) { // ishara: saaye ki taraf (down at the obelisk shadow / well)
      blendArmR(pointShadow, -0.82 + 0.05 * Math.sin(t * 3.2), -0.04, 0.1);
      headPitch = lerp(headPitch, 0.58, pointShadow);
      headYaw = lerp(headYaw, 0.12, pointShadow);
      bodyPitch = lerp(bodyPitch, bodyPitch + 0.14, pointShadow);
    }
    const pointGlobe = win(u, 0.84, 1.02);
    if (pointGlobe > 0) { // aakhir mein globe ki taraf, arm high
      blendArmR(pointGlobe, -2.85 + 0.06 * Math.sin(t * 2.2), -0.05, 0.22);
      headPitch = lerp(headPitch, -0.42, pointGlobe);
      headYaw = lerp(headYaw, -0.1, pointGlobe);
      bodyPitch = lerp(bodyPitch, bodyPitch - 0.05, pointGlobe);
    }
  } else if (isScribe) {
    const write = Math.max(win(u, 0.32, 0.48), win(u, 0.7, 0.86));
    if (write > 0) { // tablet par likhna, sar jhuka hua, stylus scribble
      blendArmR(write, -0.95, -1.25 + 0.13 * Math.sin(t * 11), -0.05, 0.1 * Math.sin(t * 9.3));
      headPitch = lerp(headPitch, 0.52, write);
      headYaw = lerp(headYaw, -0.18, write);
    }
    const lookHero = Math.max(win(u, 0.06, 0.24), win(u, 0.84, 1.02));
    if (lookHero > 0 && write < 0.5) {
      headYaw = lerp(headYaw, -0.55, lookHero);
      headPitch = lerp(headPitch, u > 0.8 ? -0.35 : 0.02, lookHero);
    }
    const surprise = win(u, 0.47, 0.53, 0.015);
    if (surprise > 0) { // chhoti si hairat wali uchhal
      bodyY += surprise * Math.abs(Math.sin(t * 9)) * 0.07;
      blendArmR(surprise, -2.4, -0.4, 0.7);
      headPitch = lerp(headPitch, -0.18, surprise);
    }
  } else {
    const k = win(u, s.react[0], s.react[1], 0.04);
    if (k > 0) {
      headYaw = lerp(headYaw, 0, k); // sab hero ki taraf dekhein
      switch (s.reactType) {
        case "wave":
          blendArmR(k, -2.65, -0.35, 0.55, 0.55 * Math.sin(t * 7 + ph));
          headRoll = lerp(headRoll, 0.12 * Math.sin(t * 3.5), k);
          break;
        case "bow":
          bodyPitch = lerp(bodyPitch, 0.42, k);
          headPitch = lerp(headPitch, 0.4, k);
          blendArmR(k, 0.35, -0.15); blendArmL(k, 0.35, -0.15);
          break;
        case "salute":
          blendArmR(k, -2.25, -2.35, 0.35);
          headPitch = lerp(headPitch, -0.08, k);
          bodyPitch = lerp(bodyPitch, 0.0, k);
          break;
        case "nod":
          headPitch = lerp(headPitch, 0.3 + 0.16 * Math.sin(t * 4.2 + ph), k);
          if (s.id === "librarian") { // scrolls aage badhana
            blendArmL(k, -1.05, -1.25); blendArmR(k, -1.05, -1.25);
          }
          break;
        case "raiseProp": // camel driver lathi buland kare
          blendArmR(k, -2.75 + 0.08 * Math.sin(t * 2.8), -0.1, 0.3);
          headPitch = lerp(headPitch, -0.3, k);
          bodyY += k * Math.abs(Math.sin(t * 5.6)) * 0.02;
          break;
        case "clap": {
          const c = Math.sin(t * 8.5 + ph);
          blendArmL(k, -1.25, -0.55, -0.55 - 0.22 * c);
          blendArmR(k, -1.25, -0.55, 0.55 + 0.22 * c);
          bodyY += k * Math.abs(Math.sin(t * 8.5 + ph)) * 0.025;
          headPitch = lerp(headPitch, 0.08 + 0.07 * c, k);
          break;
        }
        case "pointDown": // well-keeper kuan ki taraf ishara, ghara uthaye
          blendArmR(k, -0.9 + 0.06 * Math.sin(t * 3.4), -0.05, 0.12);
          blendArmL(k, -0.75, -1.25);
          headPitch = lerp(headPitch, 0.55, k);
          bodyPitch = lerp(bodyPitch, bodyPitch + 0.12, k);
          break;
        case "hop": // bacha uchhle, dono baazu upar
          bodyY += k * Math.abs(Math.sin(t * 8.2 + ph)) * 0.11;
          blendArmL(k, -2.6, -0.3, -0.6); blendArmR(k, -2.6, -0.3, 0.6);
          kneeL = lerp(kneeL, 0.55, k); kneeR = lerp(kneeR, 0.55, k);
          headPitch = lerp(headPitch, -0.15, k);
          break;
        case "pointUp": // astronomer aasmaan/globe ki taraf
          blendArmR(k, -2.9 + 0.05 * Math.sin(t * 2.4), -0.04, 0.2);
          headPitch = lerp(headPitch, -0.45, k);
          break;
      }
    }
  }

  // --- apply ---
  rig.body.position.y = bodyY;
  rig.body.rotation.set(bodyPitch, 0.03 * Math.sin(t * 0.5 + ph), bodyRoll);
  rig.head.rotation.set(headPitch, headYaw, headRoll);
  rig.armL.sh.rotation.set(shLX, 0, shLZ);
  rig.armL.el.rotation.set(elLX, 0, elLZ);
  rig.armR.sh.rotation.set(shRX, 0, shRZ);
  rig.armR.el.rotation.set(elRX, 0, elRZ);
  rig.legL.hip.rotation.set(hipLX, 0, -0.035);
  rig.legR.hip.rotation.set(hipRX, 0, 0.035);
  rig.legL.knee.rotation.x = kneeL;
  rig.legR.knee.rotation.x = kneeR;
  const breathe = 1 + 0.022 * Math.sin(t * 1.7 + ph);
  rig.chest.scale.set(breathe, 1, breathe);
  const shScale = 1 - Math.max(0, bodyY) * 0.9;
  rig.shadow.scale.set(shScale, 0.72 * shScale, 1);

  // blink: har character ka apna period/offset, ~0.13 s ki jhapki
  const period = 2.6 + (s.seed % 5) * 0.37;
  const bt = (t + (s.seed % 7) * 0.53) % period;
  const blink = bt < 0.14 ? Math.sin((bt / 0.14) * Math.PI) : 0;
  const eyeY = 1 - 0.88 * blink;
  for (const e of rig.eyes) e.scale.y = eyeY;
  for (const p of rig.pupils) p.scale.y = eyeY;
}

export type Cast3D = {
  root: THREE.Group;
  hero: THREE.Group;
  scribe: THREE.Group;
  update: (frame: number, u: number, walking: boolean) => void;
};

/**
 * Build the full 3D cast. `hero` (Eratosthenes) and `scribe` are returned as separate
 * groups NOT added to `root` — the scene positions/reparents them as they travel the
 * stations. Everyone else stands in `root` at their station (see CHARACTERS.md).
 * Characters face +Z at yaw 0; origin at the soles, ground plane y=0.
 */
export function buildCast(): Cast3D {
  const root = new THREE.Group();
  root.name = "eratosthenesCast";
  const rigs = CAST.map(buildCharacter);
  const heroRig = rigs[0], scribeRig = rigs[1];
  // hero's pointing index finger (right hand) so the ishara reads in close-up
  cap(heroRig.armR.hand, heroRig.spec.skin, 0.02, 0.11, [0, -0.17, 0.03], [0.25, 0, 0], 1.1);
  for (const rig of rigs.slice(2)) root.add(rig.group);
  const update = (frame: number, u: number, walking: boolean) => {
    const uu = clamp01(u);
    for (const rig of rigs) pose(rig, frame, uu, walking);
  };
  update(0, 0, false);
  return { root, hero: heroRig.group, scribe: scribeRig.group, update };
}
