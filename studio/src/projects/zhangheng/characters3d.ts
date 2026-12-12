// Zhang Heng cast — cast.ts ke 12 toon.ts-style canvas bean-head
// characters (har ek unique costume/accessories) 3D duniya mein
// canvas-texture cards hain, Eratosthenes characters3d.ts ki tarah,
// LEKIN is film ka lock mukhtalif hai:
//   - NO WHITE BORDER: silhouette dilation BILKUL nahi hai. Character
//     seedha texture canvas par draw hota hai — na offscreen
//     silhouette, na safed stamps, na sticker kinara. (Eratosthenes
//     wala BORDER_R / BORDER_STAMPS / destination-in wala saara code
//     yahan jaan-boojh kar ghayab hai.)
//   - FAT SIDE-SHADE EXTRUSION: har character cast.ts FAT default
//     (0.15–0.85, rig-details spec) (toon.ts
//     wider torso/head/limbs) + card halka x-scale, aur peeche DO
//     stepped side-shade silhouette layers motay z-offset par, har
//     layer pichli se halki bari aur gehri rangat wali. Camera ghume
//     to character ke peeche gehri plum extrusion band nazar aata
//     hai — moti cutout, flat kagaz wala feel nahi, aur safed
//     kinara bhi nahi: side-shade character ki apni silhouette hai,
//     material rang se multiply ho kar gehri ho jati hai.
//   - CANVAS PADDING: design canvas 600x1000 ke gird PAD_X/PAD_TOP/
//     PAD_BOT margins taake oonchay props (guard ka neza, emperor ka
//     taaj, messenger ka banner) clip na hon; card geometry usi
//     hisaab se bari, lekin design origin (x=300 centre, soles
//     y=975) local (0,0) par hi rehta hai — ground y=0 same.
//   - ACTIVITIES: har character ki apni unique full-motion activity
//     neeche localActivity() mein hai (walk/bend/carry/neck/reach/
//     wave sab animated, koi frozen nahi). rig.ts par inhisaar nahi —
//     woh abhi Eratosthenes ids rakhta hai. Accessories cast.ts mein
//     haathon se attached hain, is liye carry/reach mein saath chalte
//     hain.
//   - CAMERA FACE-TURN: scene.tsx lagged yaw ke baad residual angle
//     applyTurn() se aata hai -> neckYaw + facing + look (aur camera
//     bulandi -> neckPitch), chehra camera ke saath turn hota hai,
//     peeth kabhi camera ki taraf nahi.
// API: buildCast(placements?) -> { root, hero, companion, byId, update }
// hero (zhangHeng) + companion (scribeWoman) root se bahar hain —
// scene.tsx unhein heroX(u) ke saath safar karata hai. Baqi 10 root
// mein, scene ki di hui station placements par. Origin pairon ke
// neeche, ground y=0, munh +Z. Deterministic: har value frame ka
// pure function hai; texture cache ke liye opts pehle quantization
// grid par SNAP hote hain, taake chunk machine kahin se bhi shuru
// kare, usi frame ki texture bilkul wahi bane (koi seam/flicker nahi).
import * as THREE from "three";
import { Pen } from "./toon";
import type { FrontOpts, Expr } from "./toon";
import { CAST, FAT } from "./cast";
import { untone } from "./lights";

/** Station x anchors (SCRIPT.md / beats.ts / ENVIRONMENT_A+B):
 *  0 palace court, 16 bronze workshop, 32 jar hall / observatory,
 *  48 market, 64 west gate + messenger road.
 *  NOTE: CAMERA.md inhi x ko mukhtalif naam deta hai (0 observatory,
 *  32 court, 48 seismoscope hall) — placement beats/SCRIPT par hai,
 *  kyunke beats.ts + dono ENVIRONMENT docs usi par mutafiq hain. */
export const STATIONS = {
  palaceCourt: 0,
  bronzeWorkshop: 16,
  jarHall: 32,
  market: 48,
  westGate: 64,
} as const;

export type CastId = keyof typeof CAST;

/** Scene-owned world placement (x/z); scale/fat/activity yahan ke spec mein. */
export type Placement = { x: number; z: number };

type Spec = {
  id: CastId; scale: number;
  // fat cast.ts FAT[id] se aata hai (rig-details default per character)
  /** activity cycle length in frames + phase offset (har ek alag) */
  cycle: number; phase: number;
  /** u-windows jahan character react karta hai (expression badalta hai);
   *  beats.ts fractions: ball clang u 0.4186–0.4689 @x32, officials
   *  laugh u 0.4689–0.6379, messenger u 0.6379–0.7712, vindication
   *  u 0.8480–1.0 */
  reacts: [number, number, Expr][];
};

// Order matters: [0]=hero (zhangHeng), [1]=companion (scribeWoman),
// baqi 10 station walay. Har station par 2 static characters —
// scene.tsx placements deta hai (do depth lanes, aapas mein >2.6 m).
const SPECS: Spec[] = [
  { id: "zhangHeng", scale: 1.02, cycle: 150, phase: 0,
    reacts: [[0.0734, 0.1667, "smile"], [0.435, 0.5, "shock"], [0.4689, 0.6379, "nervous"], [0.848, 1.0, "relief"]] },
  { id: "scribeWoman", scale: 0.98, cycle: 108, phase: 17,
    reacts: [[0.0734, 0.1667, "smile"], [0.435, 0.5, "shock"], [0.848, 1.0, "relief"]] },
  { id: "emperor", scale: 1.14, cycle: 210, phase: 31,
    reacts: [[0.0734, 0.1667, "smile_closed"], [0.848, 1.0, "relief"]] },
  { id: "courtOfficial", scale: 1.04, cycle: 96, phase: 43,
    reacts: [[0.4689, 0.6379, "laugh"], [0.848, 1.0, "relief"]] },
  { id: "bronzeFounder", scale: 1.08, cycle: 84, phase: 7,
    reacts: [[0.1667, 0.3124, "grin"]] },
  { id: "apprenticeBoy", scale: 0.88, cycle: 72, phase: 23,
    reacts: [[0.1667, 0.3124, "laugh"]] },
  { id: "servantGirl", scale: 0.92, cycle: 120, phase: 53,
    reacts: [[0.435, 0.52, "shock"], [0.848, 1.0, "smile"]] },
  { id: "guard", scale: 1.1, cycle: 144, phase: 67,
    reacts: [[0.435, 0.5, "shock"]] },
  { id: "teaSeller", scale: 0.96, cycle: 132, phase: 11,
    reacts: [[0.4689, 0.6379, "laugh"]] },
  { id: "marketWoman", scale: 0.98, cycle: 90, phase: 37,
    reacts: [[0.4689, 0.6379, "laugh"]] },
  { id: "messenger", scale: 1.05, cycle: 78, phase: 71,
    reacts: [[0.6379, 0.7712, "nervous"], [0.848, 1.0, "relief"]] },
  { id: "farmerWitness", scale: 1.03, cycle: 126, phase: 83,
    reacts: [[0.6379, 0.7712, "shock"], [0.848, 1.0, "relief"]] },
];

export const CAST_IDS: CastId[] = SPECS.map((s) => s.id);

// ---------------- padded canvas + card geometry ----------------
// Design space 600x1000 (centre x=300, soles y=975) ke gird margins:
// PAD_TOP oonchay props (neza/taaj/banner) ke liye, PAD_X wave/reach/
// bend mein bahar jate haath/props ke liye, PAD_BOT talwon ke neeche
// side-shade extrusion ke liye. Border ke liye koi margin nahi —
// border hai hi nahi.
const SU = 0.00216; // metres per design unit: adult ~1.68 m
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

/** Character seedha padded canvas par — NO silhouette, NO dilation,
 *  NO white border. Sirf cast.ts ki apni ink outline hai jo design
 *  mein pehle se hai; us ke bahar kuch nahi joda jata. */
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

  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  g.setTransform(k, 0, 0, k, PAD_X * k, PAD_TOP * k);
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

export type CastState = {
  /** hero + companion safar par hain (scene heroX derivative se) */
  walking?: boolean;
  /** messenger road par daud raha hai (scene arrival window se) */
  running?: boolean;
  /** ball-drop impact pulse 0..1 (scene BALL_DROP se): 0 = kuch nahi,
   *  1 = clang ka lamha, phir decay — witnesses isi par react karte hain */
  drop?: number;
};

type Pose = { opts: FrontOpts; bobY: number; swayZ: number };

/** Har character ki unique full-motion activity — bend/carry/reach/
 *  neck/wave/walk sab animated, koi frozen nahi. `u` story fraction
 *  hai (finale bow / messenger arrival jaise beat-locked poses ke
 *  liye), `drop` ball clang ka pulse. */
function localActivity(rig: Rig, frame: number, u: number, state: CastState): Pose {
  const s = rig.spec;
  const walking = !!state.walking;
  const drop = clamp(state.drop ?? 0, 0, 1);
  const t = ((frame + s.phase) % s.cycle) / s.cycle; // 0..1 activity cycle
  const w = Math.sin(TAU * t);
  const opts: FrontOpts = {};
  let bobY = 0.008 * Math.sin(TAU * t * 2 + s.phase); // saans/idle bob
  let swayZ = 0.012 * w; // halka weight-shift

  switch (s.id) {
    case "zhangHeng":
      // jar pesh karta / naapta hai: jhuk kar dragon ki taraf ishara,
      // phir seedha ho kar court ko samjhata hai; clang par sar
      // toad ki taraf jhuk jata hai
      opts.bend = 7 + 7 * Math.sin(TAU * t);
      opts.neckPitch = 8 + 10 * Math.sin(TAU * t + 0.7) + drop * 16;
      opts.reach = 0.6 * Math.max(0, Math.sin(TAU * t + 2.4));
      opts.look = 0.6 * Math.sin(TAU * t + 1.2);
      if (walking) {
        opts.mode = "stroll"; opts.phase = (frame % 36) / 36;
        opts.armSwing = 0.85; opts.stride = 1.0; opts.bend = 3;
        opts.reach = 0; opts.carry = 0.35; // scroll saath safar karta hai
      } else opts.mode = "stand";
      break;
    case "scribeWoman":
      // bamboo slips par likhti hai: carry + jhukao + qalam ki tez
      // harkat, beech beech mein sar utha kar sunti hai
      opts.carry = 0.62 + 0.08 * Math.sin(TAU * t * 3);
      opts.bend = 11 + 4 * Math.sin(TAU * t * 3) - 6 * Math.max(0, Math.sin(TAU * t + 4));
      opts.neckPitch = 15 + 5 * Math.sin(TAU * t * 3 + 0.5) - 10 * Math.max(0, Math.sin(TAU * t + 4)) + drop * 10;
      opts.tilt = 2.0 * Math.sin(TAU * t * 3 + 0.6);
      if (walking) {
        opts.mode = "march"; opts.phase = (frame % 30) / 30;
        opts.armSwing = 0.25; opts.stride = 0.95; opts.bend = 5;
      } else opts.mode = "stand";
      break;
    case "emperor":
      // shaahi sakoon: dheere sar ghuma kar court scan karta hai,
      // halki si nod, aasteen wala haath kabhi kabhi uthta hai
      opts.neckYaw = 0.5 * Math.sin(TAU * t);
      opts.neckPitch = 2 + 4 * Math.sin(TAU * t * 2 + 1);
      opts.bend = 2 + 2 * Math.sin(TAU * t * 2);
      opts.reach = 0.35 * Math.max(0, Math.sin(TAU * t + 3.2));
      swayZ = 0.005 * w;
      opts.mode = "stand";
      break;
    case "courtOfficial":
      // pehle shak/hansi: jhuk kar hansta, sar nafi mein hilata,
      // haath se taal deta hai; finale (u>0.848) mein gehra bow
      if (u > 0.848) {
        opts.bend = 24 + 5 * Math.sin(TAU * t * 2);
        opts.neckPitch = 18 + 4 * Math.sin(TAU * t * 2 + 0.5);
        opts.carry = 0.55; // haath bandhe hue, izzat se
      } else {
        opts.bend = 9 * Math.max(0, Math.sin(TAU * t * 2));
        opts.neckYaw = 0.65 * Math.sin(TAU * t * 2 + 0.4);
        opts.neckPitch = 5 * Math.sin(TAU * t * 2 + 0.9);
        opts.wave = 0.7 * Math.sin(TAU * t * 2 + 2.0);
        bobY += 0.012 * Math.abs(Math.sin(TAU * t * 2));
      }
      opts.mode = "stand";
      break;
    case "bronzeFounder":
      // hathora / pour: gehra jhukao, zor se reach, sar neeche
      // kaam par, har chot par jism uchhalta hai
      opts.bend = 14 + 12 * Math.max(0, Math.sin(TAU * t * 2));
      opts.reach = 0.8 - 0.45 * Math.max(0, Math.sin(TAU * t * 2 + 0.6));
      opts.neckPitch = 14 + 7 * Math.sin(TAU * t * 2 + 0.4);
      bobY += 0.016 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "apprenticeBoy":
      // bhaari bronze hissa uthaye idhar udhar: carry + stroll-in-
      // place, kabhi jhuk kar zameen se uthata hai
      opts.mode = "stroll"; opts.phase = (frame % 32) / 32;
      opts.armSwing = 0.3; opts.stride = 0.95;
      opts.carry = 0.68 + 0.1 * Math.sin(TAU * t * 2);
      opts.bend = 6 + 14 * Math.max(0, Math.sin(TAU * t + 3.6));
      opts.neckPitch = 8 * Math.sin(TAU * t * 2) - 6;
      bobY += 0.02 * Math.abs(Math.sin(TAU * t * 2));
      break;
    case "servantGirl":
      // tray/lantern sambhal kar chalti hai: balance tilt ke khilaf
      // headTilt; ball clang par startled hop + jar ki taraf sar
      opts.mode = "stroll"; opts.phase = (frame % 44) / 44;
      opts.armSwing = 0.3; opts.stride = 0.8;
      opts.carry = 0.58 + 0.06 * Math.sin(TAU * t);
      opts.tilt = 2.2 * Math.sin(TAU * t);
      opts.headTilt = -2.2 * Math.sin(TAU * t);
      opts.bend = 3 - drop * 7;
      opts.neckYaw = 0.35 * Math.sin(TAU * t + 1) + drop * 0.75; // jar centre us ke daayein hai
      opts.neckPitch = 4 + drop * 8;
      bobY += drop * 0.09; // clang par uchhal
      break;
    case "guard":
      // pehra: march-in-place, neza wala haath sakht, nazar scan;
      // clang par sar jar ki taraf snap hota hai
      opts.mode = "march"; opts.phase = (frame % 40) / 40; opts.lift = 26;
      opts.armSwing = 0.55; opts.stride = 1.12;
      opts.neckYaw = 0.8 * Math.sin(TAU * t) - drop * 0.85; // jar centre us ke baayein hai
      opts.look = 0.9 * Math.sign(Math.sin(TAU * t)) - drop * 0.6;
      opts.bend = -2 + drop * 5;
      swayZ = 0.006 * w;
      break;
    case "teaSeller":
      // chai daalta / graahak bulata hai: bend + carry kettle,
      // beech mein wave se bulawa
      opts.carry = 0.5 + 0.14 * Math.sin(TAU * t * 2);
      opts.bend = 10 + 6 * Math.sin(TAU * t * 2);
      opts.neckPitch = 12 + 6 * Math.sin(TAU * t * 2 + 1);
      opts.wave = Math.max(0, Math.sin(TAU * t + 4.2)) * Math.sin(TAU * t * 4);
      bobY += 0.01 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "marketWoman":
      // graahak ko awaaz deti hai: wave + jhuk kar salaam-ish bow,
      // tokri carry, khushi se jhoolti hai
      opts.wave = Math.sin(TAU * t * 2);
      opts.carry = 0.42;
      opts.bend = 8 * Math.max(0, Math.sin(TAU * t * 2 + 2.2));
      opts.neckPitch = 6 * Math.sin(TAU * t * 2 + 0.8);
      opts.neckYaw = 0.45 * Math.sin(TAU * t);
      bobY += 0.014 * Math.abs(Math.sin(TAU * t * 2));
      opts.mode = "stand";
      break;
    case "messenger":
      // road par daud (scene position bhi aage badhata hai), phir
      // gate par report pesh karte hue gehra bow, sar utha kar khabar
      if (state.running) {
        opts.mode = "march"; opts.phase = (frame % 18) / 18; opts.lift = 44;
        opts.armSwing = 1.3; opts.stride = 1.35;
        opts.bend = 13; opts.neckPitch = -5;
        opts.carry = 0.3; // report scroll seene se laga
        bobY += 0.03 * Math.abs(Math.sin(TAU * (frame % 18) / 18));
      } else if (u > 0.74) {
        opts.bend = 26 + 6 * Math.sin(TAU * t * 2);
        opts.carry = 0.72; // report dono haathon mein pesh
        opts.neckPitch = 14 - 16 * Math.max(0, Math.sin(TAU * t + 2.6)); // bow -> sar utha kar bolta hai
        opts.mode = "stand";
      } else {
        opts.mode = "march"; opts.phase = (frame % 24) / 24;
        opts.armSwing = 1.0; opts.stride = 1.15; opts.bend = 8;
        opts.neckPitch = -4;
      }
      break;
    case "farmerWitness":
      // kaanpti zameen ki taraf ishara, phir jhuk kar daraar dekhta
      // hai; kudali kandhe par carry rehti hai
      opts.reach = 0.85 * Math.max(0, Math.sin(TAU * t + 1.2));
      opts.bend = 16 * Math.max(0, Math.sin(TAU * t + 3.4));
      opts.neckPitch = 12 * Math.sin(TAU * t + 0.6);
      opts.neckYaw = 0.55 * Math.sin(TAU * t + 2.0);
      opts.carry = 0.3;
      bobY += 0.01 * Math.sin(TAU * t);
      opts.mode = "stand";
      break;
  }
  return { opts, bobY, swayZ };
}

function buildRig(spec: Spec, placement: Placement): Rig {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(placement.x, 0, placement.z);
  group.scale.setScalar(spec.scale);

  const card = new THREE.Group();
  group.add(card);

  // Fat volume: card halka chaura (x-scale centre se, ground origin wahi)
  const fat = FAT[spec.id];
  const xScale = 1 + fat * 0.09;
  // Peeche do stepped side-shade silhouettes motay offset par: camera
  // ghume to character ke peeche gehri plum extrusion band nazar
  // aata hai (moti cutout, flat kagaz nahi). Koi safed border nahi —
  // yeh layers character ki apni silhouette hain, material rang se
  // multiply ho kar gehri side-shade ban jati hain. Har layer pichli
  // se halki bari hai taake kinara stepped extrusion ki tarah parhe.
  const backMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#382a40"),
  });
  const back = new THREE.Mesh(cardGeo, backMat);
  back.position.z = -(0.066 + fat * 0.055); // fat 0.15..0.85 -> -0.074..-0.113
  back.scale.set(xScale * 1.055, 1.016, 1);
  card.add(back);

  const midMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color("#5f4a68"),
  });
  const mid = new THREE.Mesh(cardGeo, midMat);
  mid.position.z = -(0.032 + fat * 0.03); // fat 0.15..0.85 -> -0.037..-0.058
  mid.scale.set(xScale * 1.028, 1.008, 1);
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
  /** zhangHeng — root se bahar, scene heroX(u) par position karta hai */
  hero: THREE.Group;
  /** scribeWoman — root se bahar, scene hero ke peeche-side rakhta hai */
  companion: THREE.Group;
  /** saare 12 groups id se (scene messenger waghera ko hila sakta hai) */
  byId: Record<CastId, THREE.Group>;
  update: (frame: number, u: number, state?: boolean | CastState) => void;
};

/** cast.ts walay 12 characters, fat side-shade canvas cards mein
 *  (NO white border). placements scene.tsx deta hai — har station
 *  par 2 static, hero/companion safar par. Placement na mile to
 *  character origin par khada hota hai (scene hamesha deta hai). */
export function buildCast(placements: Partial<Record<CastId, Placement>> = {}): Cast3D {
  const root = new THREE.Group();
  root.name = "zhanghengCast";
  const rigs = SPECS.map((spec) => buildRig(spec, placements[spec.id] ?? { x: 0, z: 0 }));
  for (const rig of rigs.slice(2)) root.add(rig.group);
  const byId = Object.fromEntries(rigs.map((r) => [r.spec.id, r.group])) as Record<CastId, THREE.Group>;

  const update = (frame: number, u: number, state: boolean | CastState = {}) => {
    const st: CastState = typeof state === "boolean" ? { walking: state } : state;
    for (const rig of rigs) {
      const s = rig.spec;
      const { opts, bobY, swayZ } = localActivity(rig, frame, u, st);
      opts.blink = blinkAt(frame, s.phase + 3);
      for (const [u0, u1, expr] of s.reacts) {
        if (u >= u0 && u <= u1) opts.expr = expr; // kahani ka reaction beat
      }
      // fat hamesha spec wala, activity jo bhi de
      opts.fat = FAT[s.id];
      // camera face-turn: residual -> neckYaw + facing + look, camera
      // bulandi -> neckPitch (camera oopar = sar oopar = neckPitch -).
      // Planned turn ka zor: residual ko 1.15x se neck mein daala
      // jata hai taake chehra hamesha lens ki taraf parha jaye.
      const r = rig.residual;
      opts.neckYaw = clamp((opts.neckYaw ?? 0) + r * 1.15, -1, 1);
      opts.neckPitch = clamp((opts.neckPitch ?? 0) - rig.pitch * 28, -45, 45);
      opts.facing = r > 0.12 ? 1 : r < -0.12 ? -1 : 0;
      opts.look = clamp((opts.look ?? 0) + r * 1.3, -1, 1);

      const hiRes = s.id === "zhangHeng" || s.id === "scribeWoman" || s.id === "messenger";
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
  update(0, 0, {});
  return { root, hero: rigs[0].group, companion: rigs[1].group, byId, update };
}
