// Eratosthenes cast — Ustad Ji ki bheji hui cast.ts (doosre AI agent se
// banayi, 146-line behtar version) asal characters hain: toon.ts style
// canvas-drawn bean-head figures, har ek unique costume/accessories ke
// saath (design cast.ts mein hai, yahan bilkul nahi badla gaya).
// Yeh file unhein 3D duniya mein canvas-texture cards bana kar rakhti hai:
//   - moti cutout side-shade (peeche dark silhouette card) taake flat
//     kagaz wala feel na ho; camera ghume to side nazar aati hai
//   - scene.tsx body ko lagged/smoothed yaw se camera ki taraf ghumata
//     hai aur residual angle yahan applyTurn() se aata hai: facing/look/
//     headTilt draw options badalte hain, yani chehra camera ke saath
//     turn hota hai, peeth kabhi camera ki taraf nahi hoti
//   - har character ki unique activity animated hai (blink, expression,
//     wave/nod/sway/hop/pull), koi frozen nahi, koi doosre ke peeche
//     chhupa nahi (positions station par phaili hui, hero lane saaf)
// API wahi: buildCast() -> { root, hero, scribe, update(frame,u,walking) }
// hero/scribe root se bahar (scene position karta hai), baqi root mein.
// Origin pairon ke neeche, ground y=0, munh +Z. Deterministic: har value
// frame ka pure function hai, texture cache quantized options par hai.
import * as THREE from "three";
import { Pen } from "./toon";
import type { FrontOpts, Expr } from "./toon";
import { CAST } from "./cast";
import { untone } from "./lights";

export const STATIONS = { library: 0, obeliskPlaza: 16, desertCaravan: 32, syeneWell: 48, earthGlobe: 64 } as const;

type CastId = keyof typeof CAST;
type Spec = {
  id: CastId; x: number; z: number; scale: number;
  /** activity cycle length in frames + phase offset (har ek alag) */
  cycle: number; phase: number;
  /** u-window jahan character react karta hai (expression badalta hai) */
  react: [number, number]; reactExpr: Expr;
};

// Positions: hero lane (z=0, x=heroX) se hat kar, aapas mein >1.4 m faasla,
// foreground walay (z>0) hero stops se x mein door — koi kisi ke peeche
// nahi chhupta, wide city shot mein sab ki activity parhti hai.
const SPECS: Spec[] = [
  { id: "eratosthenes", x: 0, z: 0, scale: 1.0, cycle: 150, phase: 0, react: [0.84, 1.0], reactExpr: "smile" },
  { id: "scribeBoy", x: 0.95, z: 0.15, scale: 1.0, cycle: 96, phase: 13, react: [0.84, 1.0], reactExpr: "laugh" },
  { id: "librarian", x: 2.6, z: -1.15, scale: 1.06, cycle: 132, phase: 29, react: [0.02, 0.16], reactExpr: "smile_closed" },
  { id: "philosopher", x: -3.1, z: 0.35, scale: 1.18, cycle: 180, phase: 47, react: [0.05, 0.18], reactExpr: "relief" },
  { id: "bazaarWoman", x: 13.1, z: 0.35, scale: 0.97, cycle: 84, phase: 7, react: [0.24, 0.38], reactExpr: "laugh" },
  { id: "waterWoman", x: 17.7, z: -0.9, scale: 0.99, cycle: 126, phase: 59, react: [0.3, 0.44], reactExpr: "smile" },
  { id: "guard", x: 19.3, z: -1.55, scale: 1.08, cycle: 144, phase: 71, react: [0.26, 0.4], reactExpr: "neutral" },
  { id: "merchant", x: 29.1, z: 0.35, scale: 1.02, cycle: 108, phase: 19, react: [0.5, 0.64], reactExpr: "laugh" },
  { id: "camelDriver", x: 34.6, z: -1.0, scale: 1.11, cycle: 120, phase: 83, react: [0.46, 0.6], reactExpr: "neutral" },
  { id: "syeneChild", x: 45.1, z: 0.35, scale: 0.9, cycle: 72, phase: 31, react: [0.68, 0.82], reactExpr: "laugh" },
  { id: "wellKeeper", x: 50.8, z: -1.35, scale: 1.03, cycle: 114, phase: 97, react: [0.66, 0.8], reactExpr: "grin" },
  { id: "astronomer", x: 61.1, z: 0.35, scale: 1.16, cycle: 156, phase: 103, react: [0.84, 1.0], reactExpr: "relief" },
];

// ---------------- canvas texture cache (quantized options) ----------------
const SU = 0.00216; // metres per design unit (bridge cast.ts): adult ~1.68 m
const cardGeo = (() => {
  const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU);
  g.translate(0, (975 - 500) * SU, 0); // soles (y=975) at local y=0
  return g;
})();

type TexEntry = { tex: THREE.CanvasTexture };
const texCache = new Map<string, TexEntry>();
const MAX_TEX = 260;

function textureFor(id: CastId, opts: FrontOpts, hiRes: boolean): THREE.CanvasTexture {
  const q = (v: number | undefined, step: number) =>
    v === undefined ? "" : String(Math.round(v / step));
  const key = [
    id, hiRes ? "H" : "L", opts.expr ?? "", opts.mode ?? "",
    q(opts.phase, 1 / 24), q(opts.look, 0.25), opts.blink ? "b" : "",
    q(opts.tilt, 1.5), q(opts.headTilt, 1.5), q(opts.wave, 0.25),
    opts.facing ?? 0,
  ].join("|");
  const hit = texCache.get(key);
  if (hit) { // LRU touch
    texCache.delete(key); texCache.set(key, hit);
    return hit.tex;
  }
  const k = hiRes ? 1.5 : 1.2;
  const cv = document.createElement("canvas");
  cv.width = Math.round(600 * k); cv.height = Math.round(1000 * k);
  const g = cv.getContext("2d")!;
  g.setTransform(k, 0, 0, k, 0, 0);
  CAST[id](new Pen(g), opts);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  texCache.set(key, { tex });
  if (texCache.size > MAX_TEX) {
    const oldest = texCache.keys().next().value as string;
    texCache.get(oldest)?.tex.dispose();
    texCache.delete(oldest);
  }
  return tex;
}

// ---------------- per-character activity (unique, animated) ----------------
const TAU = Math.PI * 2;
/** deterministic blink: 4-frame lid, gap 0.6–2.2 s, har character alag */
function blinkAt(frame: number, seed: number): boolean {
  let s = -Math.floor(40 * frac(seed * 0.37));
  for (let n = 0; s <= frame && n < 400; n++) {
    const d = frame - s;
    if (d >= 0 && d < 4) return d === 1 || d === 2;
    s += 18 + Math.floor(48 * frac(seed * 1.7 + n * 0.618));
  }
  return false;
}
const frac = (x: number) => x - Math.floor(x);

type Rig = {
  spec: Spec; group: THREE.Group; card: THREE.Group;
  front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  residual: number; pitch: number; lastKey: string;
};

function activityOpts(rig: Rig, frame: number, u: number, walking: boolean): { opts: FrontOpts; bobY: number; swayZ: number } {
  const s = rig.spec;
  const t = ((frame + s.phase) % s.cycle) / s.cycle; // 0..1 activity cycle
  const w = Math.sin(TAU * t);
  const opts: FrontOpts = { blink: blinkAt(frame, s.phase + 3) };
  let bobY = 0.008 * Math.sin(TAU * t * 2 + s.phase); // saans/idle bob
  let swayZ = 0.012 * w; // halka weight-shift
  const reacting = u >= s.react[0] && u <= s.react[1];
  if (reacting) opts.expr = s.reactExpr;

  switch (s.id) {
    case "eratosthenes":
      // naapta/sochta hai: sar jhuka kar saaye ki taraf, phir oopar
      opts.headTilt = 4.5 * Math.sin(TAU * t);
      opts.look = 0.6 * Math.sin(TAU * t + 1.2);
      opts.tilt = 1.6 * w;
      if (walking) { opts.mode = "stroll"; opts.phase = (frame % 36) / 36; }
      else opts.mode = "stand";
      break;
    case "scribeBoy":
      // likhta hai: tez chhota sar-jhukao + qalam wali harkat ka sway
      opts.headTilt = 5 + 2.5 * Math.sin(TAU * t * 3);
      opts.tilt = 2.2 * Math.sin(TAU * t * 3 + 0.6);
      opts.look = 0.4;
      if (walking) { opts.mode = "march"; opts.phase = (frame % 30) / 30; }
      else opts.mode = "stand";
      break;
    case "librarian":
      // scrolls sambhalti, sar hila kar samjhati hai
      opts.headTilt = 3.5 * Math.sin(TAU * t * 2);
      opts.look = 0.7 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
    case "philosopher":
      // dheere dheere jhoolta, soch mein
      opts.tilt = 2.6 * w;
      opts.headTilt = -3 + 2 * Math.sin(TAU * t + 2);
      opts.mode = "stand";
      break;
    case "bazaarWoman":
      // graahak ko haath hila kar bulati hai
      opts.wave = Math.sin(TAU * t * 2);
      opts.headTilt = 3 * Math.sin(TAU * t * 2 + 0.8);
      bobY += 0.014 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "waterWoman":
      // sar par ghara balance karti, sambhal kar sway
      opts.tilt = 2.0 * Math.sin(TAU * t);
      opts.headTilt = -2.0 * Math.sin(TAU * t);
      opts.mode = "stroll"; opts.phase = (frame % 48) / 48;
      break;
    case "guard":
      // pehra: sakht khada, halka march-in-place, nazar idhar udhar
      opts.look = Math.sign(Math.sin(TAU * t)) * 0.9;
      opts.mode = "march"; opts.phase = (frame % 40) / 40; opts.lift = 26;
      swayZ = 0.006 * w;
      break;
    case "merchant":
      // sikke ginta hai: sar neeche, khushi se jhoolta
      opts.headTilt = 6 + 2 * Math.sin(TAU * t * 2);
      opts.tilt = 2.4 * Math.sin(TAU * t * 2 + 1);
      bobY += 0.01 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "camelDriver":
      // rassi kheenchta hai: peeche jhuk kar zor, cycle mein
      opts.tilt = -3.2 - 2.6 * Math.max(0, Math.sin(TAU * t));
      opts.headTilt = 3 * Math.sin(TAU * t + 0.5);
      bobY += 0.01 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
    case "syeneChild":
      // uchhalta koodta bacha
      bobY += 0.055 * Math.abs(Math.sin(TAU * t * 2));
      opts.headTilt = 4 * Math.sin(TAU * t * 2);
      opts.mode = "stand";
      break;
    case "wellKeeper":
      // ghara uthata hai: jhukta, phir seedha
      opts.tilt = 3.4 * Math.max(0, Math.sin(TAU * t));
      opts.headTilt = 3 * Math.sin(TAU * t + 1);
      bobY += 0.012 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
    case "astronomer":
      // aasmaan dekhta hai: sar oopar, nazar sitaaron par
      opts.headTilt = -5 + 2.5 * Math.sin(TAU * t);
      opts.look = 0.5 * Math.sin(TAU * t + 2.4);
      opts.mode = "stand";
      break;
  }
  // camera-turn: residual angle -> facing/look (chehra camera ki taraf)
  const r = rig.residual;
  opts.facing = r > 0.16 ? 1 : r < -0.16 ? -1 : 0;
  opts.look = Math.max(-1, Math.min(1, (opts.look ?? 0) + r * 1.4));
  return { opts, bobY, swayZ };
}

function buildRig(spec: Spec): Rig {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.x, 0, spec.z);
  group.scale.setScalar(spec.scale);

  const card = new THREE.Group();
  group.add(card);

  // peeche dark silhouette: moti cutout ki side-shade (flat feel khatam)
  const backMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#3d2f47"),
  });
  const back = new THREE.Mesh(cardGeo, backMat);
  back.position.z = -0.038;
  back.scale.set(1.018, 1.008, 1);
  card.add(back);

  const frontMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: untone("#f4f4f4"),
  });
  const front = new THREE.Mesh(cardGeo, frontMat);
  front.castShadow = true;
  front.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide,
  });
  card.add(front);

  const rig: Rig = { spec, group, card, front, back, residual: 0, pitch: 0, lastKey: "" };
  // scene.tsx camera-turn yahan deta hai (lagged yaw ke baad ka residual)
  group.userData.applyTurn = (residual: number, pitch: number) => {
    rig.residual = residual; rig.pitch = pitch;
  };
  return rig;
}

export type Cast3D = {
  root: THREE.Group;
  hero: THREE.Group;
  scribe: THREE.Group;
  update: (frame: number, u: number, walking: boolean) => void;
};

/** Ustad Ji ki cast.ts walay 12 characters, canvas cards mein.
 *  hero/scribe root se bahar (scene position karta hai). */
export function buildCast(): Cast3D {
  const root = new THREE.Group();
  root.name = "eratosthenesCast";
  const rigs = SPECS.map(buildRig);
  for (const rig of rigs.slice(2)) root.add(rig.group);

  const update = (frame: number, u: number, walking: boolean) => {
    for (const rig of rigs) {
      const { opts, bobY, swayZ } = activityOpts(rig, frame, u, walking);
      const hiRes = rig.spec.id === "eratosthenes" || rig.spec.id === "scribeBoy";
      const tex = textureFor(rig.spec.id, opts, hiRes);
      if (rig.front.material.map !== tex) {
        rig.front.material.map = tex;
        rig.front.material.needsUpdate = true;
        rig.back.material.map = tex;
        rig.back.material.needsUpdate = true;
        const dm = rig.front.customDepthMaterial as THREE.MeshDepthMaterial;
        dm.map = tex; dm.needsUpdate = true;
      }
      rig.card.position.y = bobY;
      rig.card.rotation.z = swayZ;
      // camera bulandi ki taraf halka pitch (front plane jhuke)
      rig.card.rotation.x = -rig.pitch * 0.18;
    }
  };
  update(0, 0, false);
  return { root, hero: rigs[0].group, scribe: rigs[1].group, update };
}
