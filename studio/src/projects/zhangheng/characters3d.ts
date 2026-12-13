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
//   - ACTIVITIES: rig.ts activityPose PRIMARY hai (ek hi system —
//     localActivity retire). Shot activity string override scene se
//     aati hai; na mile to per-character signature work cycle. Koi
//     idle khara nahi: stance stepping / walk / kaam har second.
//     Accessories cast.ts mein haathon se attached hain, per-arm
//     hold/reach/wave ke saath chalte hain (arm priority bug fix).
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
import type { FrontOpts } from "./toon";
import { CAST, FAT } from "./cast";
import { activityPose } from "./rig";
import type { Pose as RigPose } from "./rig";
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

/** Scene-owned world placement (x/z, world coords — scene PLACE_X jodta hai).
 *  activity/visible optional shot overrides (SHOT_CONTRACT). */
export type Placement = { x: number; z: number; activity?: string; visible?: boolean };

type Spec = { id: CastId; scale: number; /** blink/shake desync seed */ phase: number };

// Order matters: [0]=hero (zhangHeng), [1]=companion (scribeWoman),
// baqi 10. Placements/activities/visibility har frame shot se aate hain
// (update state); buildCast placements sirf initial jagah hain.
const SPECS: Spec[] = [
  { id: "zhangHeng", scale: 1.02, phase: 0 },
  { id: "scribeWoman", scale: 0.98, phase: 17 },
  { id: "emperor", scale: 1.14, phase: 31 },
  { id: "courtOfficial", scale: 1.04, phase: 43 },
  { id: "bronzeFounder", scale: 1.08, phase: 7 },
  { id: "apprenticeBoy", scale: 0.88, phase: 23 },
  { id: "servantGirl", scale: 0.92, phase: 53 },
  { id: "guard", scale: 1.1, phase: 67 },
  { id: "teaSeller", scale: 0.96, phase: 11 },
  { id: "marketWoman", scale: 0.98, phase: 37 },
  { id: "messenger", scale: 1.05, phase: 71 },
  { id: "farmerWitness", scale: 1.03, phase: 83 },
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
  phase: 1 / 24, look: 0.2, tilt: 1.2, headTilt: 1.2, wave: 0.2, waveL: 0.2,
  bend: 1.6, neckYaw: 0.12, neckPitch: 2, carry: 0.08, reach: 0.1, reachL: 0.1,
  holdL: 0.08, holdR: 0.08, propTiltL: 3, propTiltR: 3, stance: 0.05, swing: 0.1,
  teaStream: 0.1, hoeRest: 0.1,
  fat: 0.02, armSwing: 0.1, stride: 0.05, lift: 4, light: 0.05, seed: 1,
};

function snappedOpts(raw: FrontOpts): FrontOpts {
  const o: FrontOpts = { ...raw };
  delete o.shake; // tremor card transform par lagta hai, texture variants nahi banata
  for (const k of Object.keys(o) as (keyof FrontOpts)[]) if (o[k] === undefined) delete o[k];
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

// ---------------- rig activity (primary) + unit bridge ----------------
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export type CastState = {
  /** hero safar/cross par hai (scene activity se) */
  walking?: boolean;
  /** messenger gallop par hai */
  running?: boolean;
  /** ball-drop impact pulse 0..1: witnesses shock-react karte hain */
  drop?: number;
  /** shot placements (world x/z + activity): diya jaye to sirf inhi
   *  characters visible hain — shot mein nahi to hidden. Khali object
   *  = sab hidden (ECU insert). Undefined = legacy, sab visible. */
  placements?: Partial<Record<CastId, Placement>>;
  /** per-character shot activity override strings */
  activities?: Partial<Record<CastId, string>>;
  /** explicit visibility map ya list; placements se oopar jeet-ta hai */
  visible?: Partial<Record<CastId, boolean>> | CastId[];
};

/** rig normalized units -> renderer degrees (REDESIGN_ACTIVITIES §1.2):
 *  bend x26, neckPitch x24, baqi direct. swing instantaneous hai,
 *  armSwing multiplier neutral 1 (swing jeet-ta hai toon/cast mein). */
function rigToFront(pose: RigPose, id: CastId): FrontOpts {
  const { bobY: _bobY, swayZ: _swayZ, ...rest } = pose;
  return {
    ...rest,
    bend: clamp((pose.bend ?? 0) * 26, -60, 60),
    neckPitch: clamp((pose.neckPitch ?? 0) * 24, -45, 45),
    armSwing: 1,
    stride: pose.mode === "stand"
      ? Math.max(pose.stride ?? 0, (pose.stance ?? 0) * 0.9)
      : pose.stride,
    fat: FAT[id],
  };
}

type Rig = {
  spec: Spec; group: THREE.Group; card: THREE.Group;
  front: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  mid: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  residual: number; pitch: number;
};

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
  /** zhangHeng — root se bahar, scene shot placement par rakhta hai */
  hero: THREE.Group;
  /** scribeWoman — root se bahar, scene shot placement par rakhta hai */
  companion: THREE.Group;
  /** saare 12 groups id se */
  byId: Record<CastId, THREE.Group>;
  update: (frame: number, u: number, state?: boolean | CastState) => void;
};

/** cast.ts walay 12 characters, fat side-shade canvas cards mein
 *  (NO white border — silhouette dilation bilkul nahi, ink outline hi
 *  sab se bahar wala kinara hai). Initial placements scene deta hai;
 *  har frame update state shot placements+activities+visibility deta
 *  hai: jo shot mein nahi woh hidden, koi doosri jagah khada nahi
 *  nazar aata. */
export function buildCast(placements: Partial<Record<CastId, Placement>> = {}): Cast3D {
  const root = new THREE.Group();
  root.name = "zhanghengCast";
  const rigs = SPECS.map((spec) => buildRig(spec, placements[spec.id] ?? { x: 0, z: 0 }));
  for (const rig of rigs.slice(2)) root.add(rig.group);
  const byId = Object.fromEntries(rigs.map((r) => [r.spec.id, r.group])) as Record<CastId, THREE.Group>;

  const update = (frame: number, u: number, state: boolean | CastState = {}) => {
    const st: CastState = typeof state === "boolean" ? { walking: state } : state;
    const hasPlacements = st.placements !== undefined;
    for (const rig of rigs) {
      const s = rig.spec;
      const placement = st.placements?.[s.id];
      // visibility: explicit visible > placement.visible > placement
      // maujoodgi (placements diye gaye hon to ghair-maujood = hidden)
      let visible = true;
      if (hasPlacements) visible = !!placement;
      if (placement?.visible !== undefined) visible = placement.visible;
      if (Array.isArray(st.visible)) visible = st.visible.includes(s.id);
      else if (st.visible && st.visible[s.id] !== undefined) visible = !!st.visible[s.id];
      rig.group.visible = visible;
      if (placement) rig.group.position.set(placement.x, 0, placement.z);
      if (!visible) continue; // hidden cast texture cache bhi nahi khata

      const activity = st.activities?.[s.id] ?? placement?.activity;
      const pose = activityPose(s.id, frame / 30, frame, {
        walking: !!st.walking && (s.id === "zhangHeng" || s.id === "scribeWoman" || /walk|cross|stride/i.test(activity ?? "")),
        running: !!st.running && s.id === "messenger",
        drop: st.drop ?? 0,
        u,
        activity,
      });
      const opts = rigToFront(pose, s.id);
      // camera face-turn: residual -> neckYaw + facing + look (activity
      // gaze 0.7x rakha, camera jeet-ta hai — chehra lens ki taraf,
      // peeth kabhi camera ki taraf nahi), bulandi -> neckPitch.
      const r = rig.residual;
      opts.neckYaw = clamp((opts.neckYaw ?? 0) * 0.7 + r * 1.15, -1, 1);
      opts.neckPitch = clamp((opts.neckPitch ?? 0) - rig.pitch * 28, -45, 45);
      opts.facing = r > 0.12 ? 1 : r < -0.12 ? -1 : (pose.facing ?? 0);
      opts.look = clamp((opts.look ?? 0) * 0.7 + r * 1.3, -1, 1);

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
      // shake tremor: deterministic 17-23 Hz card jitter, seed-desynced
      const shake = pose.shake ?? 0;
      const jitter = shake * Math.sin(frame * 1.31 + s.phase * 2.7);
      rig.card.position.y = pose.bobY + shake * 0.006 * Math.sin(frame * 1.47 + s.phase);
      rig.card.rotation.z = pose.swayZ + jitter * 0.02;
      // camera bulandi ki taraf halka pitch (front plane jhuke)
      rig.card.rotation.x = -rig.pitch * 0.18;
    }
  };
  update(0, 0, {});
  return { root, hero: rigs[0].group, companion: rigs[1].group, byId, update };
}
