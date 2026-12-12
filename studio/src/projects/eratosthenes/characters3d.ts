// Eratosthenes cast — Ustad Ji ki bheji hui cast.ts (toon.ts style canvas
// bean-head figures, har ek unique costume/accessories) 3D duniya mein
// canvas-texture cards hain. Is round ki upgrades:
//   - FAT 3D: har character ko fat 0.35–0.5 (toon.ts wider torso/head/
//     limbs) + card halka x-scale, aur peeche DO stepped side-shade
//     silhouette layers motay offset par — camera ghume to cutout ki
//     moti side nazar aati hai, flat kagaz wala feel nahi.
//   - WHITE BORDER: texture canvas mein silhouette dilation — character
//     pehle offscreen, uski safed silhouette 16 offsets (radius ~6.5
//     design units) par stamp, phir character oopar. Sticker jaisa
//     prominent safed kinara har character ke gird.
//   - CANVAS PADDING: design canvas 600x1000 ke gird PAD_X/PAD_TOP/
//     PAD_BOT margins taake border aur oonchay props (guard ka neza
//     y≈-215, astronomer ka disc y≈-244) clip na hon; card geometry
//     usi hisaab se bari, lekin design origin (x=300 centre, soles
//     y=975) local (0,0) par hi rehta hai — positions/ground same.
//   - FULL MOTION: rig.ts activityPose(id, t, frame, walking) primary
//     pose library hai (bend/neckYaw/neckPitch/carry/reach/armSwing/
//     stride sab); agar woh throw/junk de to neeche wali local activity
//     fallback hai (woh bhi naye opts use karti hai). Accessories cast.ts
//     mein haathon se attached hain, is liye carry/reach mein saath chalte
//     hain.
//   - CAMERA FACE-TURN: scene.tsx lagged yaw ke baad residual angle
//     applyTurn() se aata hai -> neckYaw + facing + look (aur camera
//     bulandi -> neckPitch), chehra camera ke saath turn hota hai,
//     peeth kabhi camera ki taraf nahi.
// API wahi: buildCast() -> { root, hero, scribe, update(frame,u,walking) }
// hero/scribe root se bahar (scene position karta hai), baqi root mein.
// Origin pairon ke neeche, ground y=0, munh +Z. Positions bilkul wahi
// (koi kisi ke peeche nahi chhupta). Deterministic: har value frame ka
// pure function hai; texture cache ke liye opts pehle quantization grid
// par SNAP hote hain, taake chunk machine kahin se bhi shuru kare, usi
// frame ki texture bilkul wahi bane (koi seam/flicker nahi).
import * as THREE from "three";
import { Pen } from "./toon";
import type { FrontOpts, Expr } from "./toon";
import { CAST } from "./cast";
import { activityPose } from "./rig";
import { untone } from "./lights";

export const STATIONS = { library: 0, obeliskPlaza: 16, desertCaravan: 32, syeneWell: 48, earthGlobe: 64 } as const;

type CastId = keyof typeof CAST;
type Spec = {
  id: CastId; x: number; z: number; scale: number;
  /** fat 0.35–0.5: toon.ts body widening + card x-scale/side-shade motai */
  fat: number;
  /** activity cycle length in frames + phase offset (har ek alag) */
  cycle: number; phase: number;
  /** u-window jahan character react karta hai (expression badalta hai) */
  react: [number, number]; reactExpr: Expr;
};

// Positions: hero lane (z=0, x=heroX) se hat kar, aapas mein >1.4 m faasla,
// foreground walay (z>0) hero stops se x mein door — koi kisi ke peeche
// nahi chhupta, wide city shot mein sab ki activity parhti hai. (UNCHANGED)
const SPECS: Spec[] = [
  { id: "eratosthenes", x: 0, z: 0, scale: 1.0, fat: 0.42, cycle: 150, phase: 0, react: [0.84, 1.0], reactExpr: "smile" },
  { id: "scribeBoy", x: 0.95, z: 0.15, scale: 1.0, fat: 0.35, cycle: 96, phase: 13, react: [0.84, 1.0], reactExpr: "laugh" },
  { id: "librarian", x: 2.6, z: -1.15, scale: 1.06, fat: 0.4, cycle: 132, phase: 29, react: [0.02, 0.16], reactExpr: "smile_closed" },
  { id: "philosopher", x: -3.1, z: 0.35, scale: 1.18, fat: 0.45, cycle: 180, phase: 47, react: [0.05, 0.18], reactExpr: "relief" },
  { id: "bazaarWoman", x: 13.1, z: 0.35, scale: 0.97, fat: 0.44, cycle: 84, phase: 7, react: [0.24, 0.38], reactExpr: "laugh" },
  { id: "waterWoman", x: 17.7, z: -0.9, scale: 0.99, fat: 0.38, cycle: 126, phase: 59, react: [0.3, 0.44], reactExpr: "smile" },
  { id: "guard", x: 19.3, z: -1.55, scale: 1.08, fat: 0.46, cycle: 144, phase: 71, react: [0.26, 0.4], reactExpr: "neutral" },
  { id: "merchant", x: 29.1, z: 0.35, scale: 1.02, fat: 0.5, cycle: 108, phase: 19, react: [0.5, 0.64], reactExpr: "laugh" },
  { id: "camelDriver", x: 34.6, z: -1.0, scale: 1.11, fat: 0.44, cycle: 120, phase: 83, react: [0.46, 0.6], reactExpr: "neutral" },
  { id: "syeneChild", x: 45.1, z: 0.35, scale: 0.9, fat: 0.36, cycle: 72, phase: 31, react: [0.68, 0.82], reactExpr: "laugh" },
  { id: "wellKeeper", x: 50.8, z: -1.35, scale: 1.03, fat: 0.42, cycle: 114, phase: 97, react: [0.66, 0.8], reactExpr: "grin" },
  { id: "astronomer", x: 61.1, z: 0.35, scale: 1.16, fat: 0.4, cycle: 156, phase: 103, react: [0.84, 1.0], reactExpr: "relief" },
];

// ---------------- padded canvas + card geometry ----------------
// Design space 600x1000 (centre x=300, soles y=975) ke gird margins:
// PAD_TOP oonchay props (neza/disc y≈-245 tak) + border ke liye,
// PAD_X wave/reach/bend mein bahar jate haath/props + border ke liye,
// PAD_BOT talwon ke neeche border ke liye.
const SU = 0.00216; // metres per design unit (bridge cast.ts): adult ~1.68 m
const PAD_X = 90, PAD_TOP = 300, PAD_BOT = 40;
const DW = 600 + 2 * PAD_X; // 780 design units wide
const DH = 1000 + PAD_TOP + PAD_BOT; // 1340 design units tall
const cardGeo = (() => {
  const g = new THREE.PlaneGeometry(DW * SU, DH * SU);
  // UV poora padded canvas hai; design x=300 canvas ke centre (PAD_X
  // symmetric) par hai is liye x-offset 0, aur soles (design y=975,
  // canvas y=975+PAD_TOP) local y=0 par aayein is liye y-offset yeh:
  g.translate(0, (975 + PAD_TOP - DH / 2) * SU, 0);
  return g;
})();

// ---------------- texture cache (snapped/quantized options) ----------------
// Har numeric opt apni grid par snap hota hai PEHLE, phir key banti hai
// aur wahi snapped opts draw hote hain — chunk-safe determinism.
const SNAP: Partial<Record<keyof FrontOpts, number>> = {
  phase: 1 / 24, look: 0.2, tilt: 1.2, headTilt: 1.2, wave: 0.2,
  bend: 1.6, neckYaw: 0.12, neckPitch: 2, carry: 0.08, reach: 0.1,
  fat: 0.02, armSwing: 0.1, stride: 0.05, lift: 4, light: 0.05, seed: 1,
};

function snappedOpts(raw: FrontOpts): FrontOpts {
  const o: FrontOpts = { ...raw };
  for (const k of Object.keys(SNAP) as (keyof FrontOpts)[]) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) {
      const step = SNAP[k]!;
      (o as Record<string, unknown>)[k] = Math.round(v / step) * step + 0; // +0: -0 khatam
    }
  }
  if (typeof o.phase === "number") o.phase = ((o.phase % 1) + 1) % 1;
  if (typeof o.blink === "number") o.blink = Math.max(0, Math.min(1, Math.round(o.blink / 0.25) * 0.25));
  if (o.blink === false) delete o.blink;
  if (Array.isArray(o.prop)) o.prop = [o.prop[0], Math.round(o.prop[1] / 0.05) * 0.05];
  return o;
}

function optsKey(id: CastId, o: FrontOpts, hiRes: boolean): string {
  const parts: string[] = [id, hiRes ? "H" : "L"];
  for (const k of Object.keys(o).sort()) {
    const v = (o as Record<string, unknown>)[k];
    if (v === undefined || v === null) continue;
    parts.push(`${k}=${Array.isArray(v) ? v.join(",") : String(v)}`);
  }
  return parts.join("|");
}

type TexEntry = { tex: THREE.CanvasTexture };
const texCache = new Map<string, TexEntry>();
const MAX_TEX = 320;

// Scratch offscreens (reuse; sirf texture banate waqt, frame state nahi)
let scratchChar: HTMLCanvasElement | null = null;
let scratchSil: HTMLCanvasElement | null = null;
function scratch(which: "char" | "sil", w: number, h: number): HTMLCanvasElement {
  let cv = which === "char" ? scratchChar : scratchSil;
  if (!cv) {
    cv = document.createElement("canvas");
    if (which === "char") scratchChar = cv; else scratchSil = cv;
  }
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return cv;
}

const BORDER_R = 6.5; // design units — prominent lekin "little" safed kinara
const BORDER_STAMPS = 16;

function textureFor(id: CastId, rawOpts: FrontOpts, hiRes: boolean): THREE.CanvasTexture {
  const opts = snappedOpts(rawOpts);
  const key = optsKey(id, opts, hiRes);
  const hit = texCache.get(key);
  if (hit) { // LRU touch
    texCache.delete(key); texCache.set(key, hit);
    return hit.tex;
  }
  const k = hiRes ? 1.25 : 0.95; // px per design unit
  const W = Math.round(DW * k), H = Math.round(DH * k);

  // 1) character offscreen (padded design space)
  const charCv = scratch("char", W, H);
  const cg = charCv.getContext("2d")!;
  cg.setTransform(1, 0, 0, 1, 0, 0);
  cg.clearRect(0, 0, W, H);
  cg.setTransform(k, 0, 0, k, PAD_X * k, PAD_TOP * k);
  CAST[id](new Pen(cg), opts);

  // 2) safed silhouette: alpha threshold taake cast.ts ka halka ground
  //    shadow (alpha 0.2) safed puddle na ban jaye — destination-in
  //    khud par do dafa alpha ko a^3 kar deta hai (0.2 -> 0.008, solid
  //    1 -> 1), phir source-in se rang safed.
  const silCv = scratch("sil", W, H);
  const sg = silCv.getContext("2d")!;
  sg.setTransform(1, 0, 0, 1, 0, 0);
  sg.globalCompositeOperation = "source-over";
  sg.clearRect(0, 0, W, H);
  sg.drawImage(charCv, 0, 0);
  sg.globalCompositeOperation = "destination-in";
  sg.drawImage(charCv, 0, 0);
  sg.drawImage(charCv, 0, 0);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "#ffffff";
  sg.fillRect(0, 0, W, H);
  sg.globalCompositeOperation = "source-over";

  // 3) asal texture: silhouette dilation stamps (circle radius BORDER_R)
  //    + centre, phir character oopar.
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const rPx = BORDER_R * k;
  g.drawImage(silCv, 0, 0);
  for (let i = 0; i < BORDER_STAMPS; i++) {
    const a = (i / BORDER_STAMPS) * Math.PI * 2;
    g.drawImage(silCv, Math.cos(a) * rPx, Math.sin(a) * rPx);
  }
  g.drawImage(charCv, 0, 0);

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

// ---------------- per-character activity ----------------
const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const frac = (x: number) => x - Math.floor(x);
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

type Rig = {
  spec: Spec; group: THREE.Group; card: THREE.Group;
  front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  mid: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  residual: number; pitch: number;
};

type Pose = { opts: FrontOpts; bobY: number; swayZ: number };

/** Local fallback activity (rig.ts primary hai): har character ki unique
 *  full-motion activity naye opts ke saath — bend/carry/reach/neck/
 *  armSwing/stride sab animated, koi frozen nahi. */
function localActivity(rig: Rig, frame: number, walking: boolean): Pose {
  const s = rig.spec;
  const t = ((frame + s.phase) % s.cycle) / s.cycle; // 0..1 activity cycle
  const w = Math.sin(TAU * t);
  const opts: FrontOpts = {};
  let bobY = 0.008 * Math.sin(TAU * t * 2 + s.phase); // saans/idle bob
  let swayZ = 0.012 * w; // halka weight-shift

  switch (s.id) {
    case "eratosthenes":
      // naapta hai: jhuk kar saaya dekhta, phir seedha ho kar ishara
      opts.bend = 9 + 9 * Math.sin(TAU * t);
      opts.neckPitch = 10 + 12 * Math.sin(TAU * t + 0.7);
      opts.reach = 0.55 * Math.max(0, Math.sin(TAU * t + 2.4));
      opts.look = 0.6 * Math.sin(TAU * t + 1.2);
      if (walking) { opts.mode = "stroll"; opts.phase = (frame % 36) / 36; opts.armSwing = 0.9; opts.stride = 1.0; opts.bend = 3; opts.reach = 0; }
      else opts.mode = "stand";
      break;
    case "scribeBoy":
      // takhti pakde likhta hai: carry + jhukao + qalam ki tez harkat
      opts.carry = 0.55 + 0.08 * Math.sin(TAU * t * 3);
      opts.bend = 12 + 4 * Math.sin(TAU * t * 3);
      opts.neckPitch = 16 + 5 * Math.sin(TAU * t * 3 + 0.5);
      opts.tilt = 2.2 * Math.sin(TAU * t * 3 + 0.6);
      if (walking) { opts.mode = "march"; opts.phase = (frame % 30) / 30; opts.armSwing = 0.25; opts.stride = 0.95; opts.bend = 5; }
      else opts.mode = "stand";
      break;
    case "librarian":
      // scrolls seene se lagaye, idhar udhar dekh kar samjhati hai
      opts.carry = 0.72 + 0.1 * Math.sin(TAU * t * 2);
      opts.neckYaw = 0.55 * Math.sin(TAU * t);
      opts.neckPitch = 4 + 6 * Math.sin(TAU * t * 2 + 1);
      opts.bend = 4 + 3 * Math.sin(TAU * t * 2);
      opts.mode = "stand";
      break;
    case "philosopher":
      // soch mein dheere jhoolta, kabhi peeche kabhi aage jhukta
      opts.bend = 7 * Math.sin(TAU * t + 1.1);
      opts.neckPitch = -6 + 8 * Math.sin(TAU * t + 2);
      opts.reach = 0.3 * Math.sin(TAU * t);
      opts.tilt = 2.6 * w;
      opts.mode = "stand";
      break;
    case "bazaarWoman":
      // graahak ko bulati hai: wave + jhuk kar salaam-ish bow cycle
      opts.wave = Math.sin(TAU * t * 2);
      opts.bend = 8 * Math.max(0, Math.sin(TAU * t * 2 + 2.2));
      opts.neckPitch = 6 * Math.sin(TAU * t * 2 + 0.8);
      bobY += 0.014 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "waterWoman":
      // sar par ghara balance: sambhal kar chalti, ek haath ghare ki taraf
      opts.mode = "stroll"; opts.phase = (frame % 48) / 48;
      opts.armSwing = 0.35; opts.stride = 0.8;
      opts.reach = 0.65 + 0.15 * Math.sin(TAU * t);
      opts.tilt = 2.0 * Math.sin(TAU * t);
      opts.headTilt = -2.0 * Math.sin(TAU * t);
      opts.bend = 2;
      break;
    case "guard":
      // pehra: march-in-place, neza wala haath sakht, nazar scan karti
      opts.mode = "march"; opts.phase = (frame % 40) / 40; opts.lift = 26;
      opts.armSwing = 0.55; opts.stride = 1.12;
      opts.neckYaw = 0.8 * Math.sin(TAU * t);
      opts.look = 0.9 * Math.sign(Math.sin(TAU * t));
      opts.bend = -2;
      swayZ = 0.006 * w;
      break;
    case "merchant":
      // sikke ginta hai: thaili carry, jhuk kar ginti, khushi se jhoolta
      opts.carry = 0.5 + 0.12 * Math.sin(TAU * t * 2);
      opts.bend = 11 + 5 * Math.sin(TAU * t * 2);
      opts.neckPitch = 15 + 6 * Math.sin(TAU * t * 2 + 1);
      bobY += 0.01 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "camelDriver":
      // rassi kheenchta hai: peeche jhuk kar zor, phir dheela
      opts.bend = -6 - 11 * Math.max(0, Math.sin(TAU * t));
      opts.reach = 0.75 - 0.35 * Math.max(0, Math.sin(TAU * t));
      opts.neckPitch = 8 * Math.sin(TAU * t + 0.5);
      bobY += 0.01 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
    case "syeneChild":
      // uchhalta koodta bacha, baalti carry, haath oopar
      opts.carry = 0.42;
      opts.bend = 6 * Math.sin(TAU * t * 2);
      opts.neckPitch = -8 + 8 * Math.sin(TAU * t * 2);
      bobY += 0.055 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "wellKeeper":
      // ghara uthata hai: gehra jhukao, carry ke saath seedha khada
      opts.bend = 20 * Math.max(0, Math.sin(TAU * t));
      opts.carry = 0.25 + 0.55 * Math.max(0, Math.sin(TAU * t + 2.6));
      opts.neckPitch = 12 * Math.sin(TAU * t + 1);
      bobY += 0.012 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
    case "astronomer":
      // aasmaan dekhta hai: sar oopar, sitaaron ki taraf reach
      opts.neckPitch = -17 + 6 * Math.sin(TAU * t);
      opts.bend = -5 + 3 * Math.sin(TAU * t);
      opts.reach = 0.6 + 0.3 * Math.sin(TAU * t + 1.4);
      opts.look = 0.5 * Math.sin(TAU * t + 2.4);
      opts.mode = "stand";
      break;
  }
  return { opts, bobY, swayZ };
}

/** rig.ts pose library primary: activityPose(id, t=seconds, frame,
 *  walking) flat FrontOpts+bobY/swayZ deta hai (per-character offset rig
 *  ke andar hai). Throw/junk par local fallback (per-call, koi stateful
 *  flag nahi — chunk determinism mehfooz).
 *  UNIT BRIDGE: rig contract normalized hai (bend -0.4..1, neckPitch
 *  -1..1, armSwing instantaneous -1..1) jabke toon.ts bend/neckPitch
 *  DEGREES aur armSwing walk-swing MULTIPLIER leta hai — yahan convert
 *  karte hain, warna bend/nod nazar hi na aate. |value|>1.2 ho to
 *  degrees samajh kar waisa hi chhor dete hain (rig kabhi degrees par
 *  aa jaye to bhi sahi). */
function rigActivity(rig: Rig, frame: number, walking: boolean): Pose {
  const s = rig.spec;
  try {
    const raw = activityPose(s.id, frame / 30, frame, walking) as
      | (FrontOpts & { opts?: FrontOpts; bobY?: number; swayZ?: number })
      | null
      | undefined;
    if (!raw || typeof raw !== "object") throw new Error("rig pose missing");
    const opts: FrontOpts = { ...(raw.opts ?? raw) };
    delete (opts as Record<string, unknown>).bobY;
    delete (opts as Record<string, unknown>).swayZ;
    delete (opts as Record<string, unknown>).opts;
    if (typeof opts.bend === "number" && Math.abs(opts.bend) <= 1.2) opts.bend *= 26;
    if (typeof opts.neckPitch === "number" && Math.abs(opts.neckPitch) <= 1.2) opts.neckPitch *= 24;
    if (opts.mode === "march" || opts.mode === "stroll") {
      // instantaneous armSwing = sin(2π·phase)·amplitude; toon ko
      // amplitude multiplier chahiye (carry-damped swing bhi mehfooz)
      if (typeof opts.armSwing === "number") {
        const sn = Math.sin(TAU * (opts.phase ?? 0));
        opts.armSwing = Math.abs(sn) > 0.35 ? clamp(opts.armSwing / sn, 0, 1.6) : 1;
      }
    } else {
      // stand/sit/fall mein toon inhein ignore karta hai — cache key se
      // hatao taake aik jaisi tasveer ki duplicate textures na banein
      delete opts.phase; delete opts.armSwing; delete opts.stride; delete opts.lift;
    }
    const bobY = typeof raw.bobY === "number" && Number.isFinite(raw.bobY) ? clamp(raw.bobY, -0.03, 0.14) : 0;
    const swayZ = typeof raw.swayZ === "number" && Number.isFinite(raw.swayZ) ? clamp(raw.swayZ, -0.09, 0.09) : 0;
    return { opts, bobY, swayZ };
  } catch {
    return localActivity(rig, frame, walking);
  }
}

function buildRig(spec: Spec): Rig {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.x, 0, spec.z);
  group.scale.setScalar(spec.scale);

  const card = new THREE.Group();
  group.add(card);

  // Fat volume: card halka chaura (x-scale centre se, ground origin wahi)
  const xScale = 1 + spec.fat * 0.09;
  // Peeche do stepped side-shade silhouettes motay offset par: camera
  // ghume to safed border ke peeche lavender -> dark plum extrusion
  // band nazar aata hai (moti cutout, flat kagaz nahi). Texture ka safed
  // border material rang se multiply ho kar inhi rangon mein dikhta hai.
  const backMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#32253f"),
  });
  const back = new THREE.Mesh(cardGeo, backMat);
  back.position.z = -(0.064 + spec.fat * 0.052); // ~-0.082..-0.090 (pehle -0.038)
  back.scale.set(xScale * 1.04, 1.012, 1);
  card.add(back);

  const midMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#5a476e"),
  });
  const mid = new THREE.Mesh(cardGeo, midMat);
  mid.position.z = -(0.03 + spec.fat * 0.028); // ~-0.040..-0.044
  mid.scale.set(xScale * 1.022, 1.006, 1);
  card.add(mid);

  const frontMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: untone("#fafafa"),
  });
  const front = new THREE.Mesh(cardGeo, frontMat);
  front.scale.set(xScale, 1, 1);
  front.castShadow = true;
  front.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, alphaTest: 0.5, side: THREE.DoubleSide,
  });
  card.add(front);

  const rig: Rig = { spec, group, card, front, mid, back, residual: 0, pitch: 0 };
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

/** Ustad Ji ki cast.ts walay 12 characters, fat white-border canvas cards
 *  mein. hero/scribe root se bahar (scene position karta hai). */
export function buildCast(): Cast3D {
  const root = new THREE.Group();
  root.name = "eratosthenesCast";
  const rigs = SPECS.map(buildRig);
  for (const rig of rigs.slice(2)) root.add(rig.group);

  const update = (frame: number, u: number, walking: boolean) => {
    for (const rig of rigs) {
      const s = rig.spec;
      const { opts, bobY, swayZ } = rigActivity(rig, frame, walking);
      // blink/expression: rig ne na diye hon to yahan se; react window
      // mein expression hamesha react wala (kahani ka reaction beat)
      if (opts.blink === undefined) opts.blink = blinkAt(frame, s.phase + 3);
      if (u >= s.react[0] && u <= s.react[1]) opts.expr = s.reactExpr;
      // fat hamesha spec wala (0.35–0.5), rig jo bhi de
      opts.fat = s.fat;
      // camera face-turn: residual -> neckYaw + facing + look, camera
      // bulandi -> neckPitch (camera oopar = sar oopar = neckPitch -)
      const r = rig.residual;
      opts.neckYaw = clamp((opts.neckYaw ?? 0) + r * 1.15, -1, 1);
      opts.neckPitch = clamp((opts.neckPitch ?? 0) - rig.pitch * 28, -45, 45);
      opts.facing = r > 0.12 ? 1 : r < -0.12 ? -1 : 0;
      opts.look = clamp((opts.look ?? 0) + r * 1.3, -1, 1);

      const hiRes = s.id === "eratosthenes" || s.id === "scribeBoy";
      const tex = textureFor(s.id, opts, hiRes);
      if (rig.front.material.map !== tex) {
        for (const m of [rig.front, rig.mid, rig.back]) {
          m.material.map = tex;
          m.material.needsUpdate = true;
        }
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
