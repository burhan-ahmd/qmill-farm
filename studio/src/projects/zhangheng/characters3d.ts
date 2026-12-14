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
//     wider torso/head/limbs) + card halka x-scale, aur peeche TEEN
//     stepped side-shade silhouette layers gehray z-offset par
//     (kul ~0.11–0.15 m motai), har layer pichli se halki bari,
//     halki si screen-right khiski hui aur gehri rangat wali.
//     Front-on sirf patli si right-side shade sliver (toon light
//     left se hai) — uniform halo/border NAHI banta; camera ghume
//     to peeche graduated plum extrusion band khulta hai — moti
//     cutout, flat kagaz wala feel nahi, aur safed kinara bhi
//     nahi: side-shade character ki apni silhouette hai, material
//     rang se multiply ho kar gehri ho jati hai.
//   - READABILITY: SU +6% aur chotay characters ke spec scale
//     barhaye (wide shot mein chehra/activity parhi jaye), texture
//     resolution upar, aur alphaTest 0.5 -> 0.26 taake mipmap mein
//     patli stick limbs/props wide shot mein ghayab na hon (0.2
//     alpha wala contact-shadow ellipse phir bhi discard rehta
//     hai, solid blob nahi banta).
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
// Scale readability pass: chotay/youth builds ko upar uthaya taake
// wide shot mein bhi activity parhi jaye; relative qad (emperor/
// guard oonchay, apprentice/servant chotay) barqarar hai.
const SPECS: Spec[] = [
  { id: "zhangHeng", scale: 1.03, phase: 0 },
  { id: "scribeWoman", scale: 1.0, phase: 17 },
  { id: "emperor", scale: 1.32, phase: 31 }, // v6.1 fix12: scene CAST_SCALE se sync
  { id: "courtOfficial", scale: 1.05, phase: 43 },
  { id: "bronzeFounder", scale: 1.09, phase: 7 },
  { id: "apprenticeBoy", scale: 0.93, phase: 23 },
  { id: "servantGirl", scale: 0.97, phase: 53 },
  { id: "guard", scale: 1.11, phase: 67 },
  { id: "teaSeller", scale: 1.0, phase: 11 },
  { id: "marketWoman", scale: 1.01, phase: 37 },
  { id: "messenger", scale: 1.06, phase: 71 },
  { id: "farmerWitness", scale: 1.04, phase: 83 },
];

export const CAST_IDS: CastId[] = SPECS.map((s) => s.id);

// ---------------- padded canvas + card geometry ----------------
// Design space 600x1000 (centre x=300, soles y=975) ke gird margins:
// PAD_TOP oonchay props (neza/taaj/banner) ke liye, PAD_X wave/reach/
// bend mein bahar jate haath/props ke liye, PAD_BOT talwon ke neeche
// side-shade extrusion ke liye. Border ke liye koi margin nahi —
// border hai hi nahi.
const SU = 0.00229; // metres per design unit: adult ~1.78 m (+6% readability; camera HERO.height 1.68 se sync darkaar)
const PAD_X = 125, PAD_TOP = 300, PAD_BOT = 60; // PAD_X/BOT barhaye: hoe blade/fan/tray reach+bend+propTilt extremes clip na hon
const DW = 600 + 2 * PAD_X; // 850 design units wide
const DH = 1000 + PAD_TOP + PAD_BOT; // 1360 design units tall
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
// Snap grid bareek ki hai: purani moti grid choti activity harkat
// (look/reach/swing) ko quantize kar ke kha jati thi aur motion
// steppy lagta tha. Grid phir bhi deterministic hai (chunk-safe).
const SNAP: Partial<Record<keyof FrontOpts, number>> = {
  phase: 1 / 36, look: 0.12, tilt: 0.8, headTilt: 0.8, wave: 0.12, waveL: 0.12,
  bend: 1.0, neckYaw: 0.08, neckPitch: 1.5, carry: 0.06, reach: 0.06, reachL: 0.06,
  holdL: 0.06, holdR: 0.06, propTiltL: 2, propTiltR: 2, stance: 0.04, swing: 0.06,
  teaStream: 0.1, hoeRest: 0.1, bowK: 0.06, rideK: 0.06, // bow/ride channel: warna cache galat texture dega
  fat: 0.02, armSwing: 0.1, stride: 0.04, lift: 4, light: 0.05, seed: 1,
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
const MAX_TEX = 224; // bareek snap + bari texture: GPU cache hadd mein rakho (miss = wahi deterministic redraw)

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
  const k = hiRes ? 1.35 : 1.1; // px per design unit (close-up chehra/props crisp, wide mein ink moti)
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
 *  bend x26, neckPitch x24 (spec bridge, nahi chheda). Baqi activity
 *  amplitude integration yahan barhai hai taake wide/medium shot
 *  mein kaam parha jaye: stride/stance/swing/reach/wave/propTilt/
 *  tilt halka boost, lekin carry/hold NAHI (haath prop grip par
 *  rehne chahiye, overshoot grip todta hai). swing instantaneous
 *  hai, armSwing multiplier neutral 1 (swing jeet-ta hai toon mein). */
function rigToFront(pose: RigPose, id: CastId): FrontOpts {
  const { bobY: _bobY, swayZ: _swayZ, ...rest } = pose;
  const stance = clamp((pose.stance ?? 0) * 1.3, 0, 1);
  return {
    ...rest,
    bend: clamp((pose.bend ?? 0) * 32, -60, 60),
    neckPitch: clamp((pose.neckPitch ?? 0) * 30, -45, 45),
    armSwing: 1,
    stance,
    swing: clamp((pose.swing ?? pose.armSwing ?? 0) * 1.22, -1.4, 1.4),
    reach: clamp((pose.reach ?? 0) * 1.15, -1, 1),
    reachL: clamp((pose.reachL ?? 0) * 1.15, -1, 1),
    ...(pose.wave !== undefined ? { wave: clamp(pose.wave * 1.1, -1, 1) } : {}),
    ...(pose.waveL !== undefined ? { waveL: clamp(pose.waveL * 1.1, -1, 1) } : {}),
    propTiltL: clamp((pose.propTiltL ?? 0) * 1.18, -85, 85),
    propTiltR: clamp((pose.propTiltR ?? 0) * 1.18, -85, 85),
    tilt: clamp((pose.tilt ?? 0) * 1.15, -16, 16),
    headTilt: clamp((pose.headTilt ?? 0) * 1.15, -18, 18),
    stride: pose.mode === "stand"
      ? Math.max(pose.stride ?? 0, stance * 1.05)
      : clamp((pose.stride ?? 0) * 1.15, 0, 1.65),
    fat: FAT[id],
  };
}

type CardMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
type Rig = {
  spec: Spec; group: THREE.Group; card: THREE.Group;
  front: CardMesh;
  /** peeche ki graduated side-shade extrusion layers (front se door ki tartib) */
  shades: CardMesh[];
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
  const xScale = 1 + fat * 0.12;
  // Peeche TEEN graduated side-shade silhouettes gehray z-offset par
  // (kul motai fat 0.15 par ~0.11 m, 0.85 par ~0.15 m). Har layer
  // pichli se bohat halki bari (perspective ki talafi) aur halki si
  // screen-right khiski hui hai: front-on sirf patli right sliver
  // dikhti hai (toon light left se — volume parha jata hai), charon
  // taraf uniform halo/border NAHI banta. Camera ghume to graduated
  // plum extrusion band khulta hai (moti cutout, flat kagaz nahi).
  // Koi safed border nahi — layers character ki apni silhouette
  // hain, material rang se multiply ho kar gehri side-shade banti
  // hain. alphaTest front se ooncha rakha taake shade front se
  // bahar phail kar kinara na banaye.
  const SHADE_LAYERS = [
    { z: 0.03 + fat * 0.02, sx: 1.01, sy: 1.003, dx: 0.006, color: "#6b5578" },
    { z: 0.062 + fat * 0.04, sx: 1.022, sy: 1.006, dx: 0.012, color: "#4a3757" },
    { z: 0.098 + fat * 0.062, sx: 1.036, sy: 1.01, dx: 0.018, color: "#2e2138" },
  ];
  const shades: CardMesh[] = [];
  for (const layer of [...SHADE_LAYERS].reverse()) { // gehri layer pehle add (draw tartib saaf)
    const mat = new THREE.MeshBasicMaterial({
      alphaTest: 0.34, side: THREE.DoubleSide, color: new THREE.Color(layer.color),
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.position.set(layer.dx, 0, -layer.z);
    mesh.scale.set(xScale * layer.sx, layer.sy, 1);
    card.add(mesh);
    shades.unshift(mesh);
  }

  // alphaTest 0.26: mipmap mein patli limbs/props wide shot mein
  // zinda rahein; cast.ts ka 0.2-alpha contact shadow phir bhi
  // discard (solid blob nahi), aur AA kinara ink rang ka hai —
  // safed border phir bhi nahi banta.
  const frontMat = new THREE.MeshBasicMaterial({
    alphaTest: 0.26, side: THREE.DoubleSide, color: untone("#fafafa"),
  });
  const front = new THREE.Mesh(cardGeo, frontMat);
  front.scale.set(xScale, 1, 1);
  front.castShadow = true;
  front.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, alphaTest: 0.4, side: THREE.DoubleSide,
  });
  card.add(front);

  const rig: Rig = { spec, group, card, front, shades, residual: 0, pitch: 0 };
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
      // camera face-turn: residual -> neckYaw + facing + look. Activity
      // gaze 0.55x rakha, camera jeet-ta hai — chehra lens ki taraf,
      // peeth kabhi camera ki taraf nahi. facing ab neckYaw ki hadd
      // (±0.35) se banta hai, chotay residual par flip/pop nahi hota.
      // LEKIN foreground/shoulder/back activity (OTS kandha) par turn
      // jaan-boojh kar damp hai: woh blurred kandha/peeth hi rahe,
      // camera ki taraf munh na kare (scene wahan residual bara deta
      // hai, purana code use bhi full face-turn bana deta tha).
      const foreground = /shoulder|foreground|over.?shoulder|back/i.test(activity ?? "");
      const turnGain = foreground ? 0.12 : 1;
      const r = rig.residual * turnGain;
      opts.neckYaw = clamp((opts.neckYaw ?? 0) * (foreground ? 1 : 0.55) + r * 0.8, -1, 1);
      opts.neckPitch = clamp((opts.neckPitch ?? 0) - rig.pitch * 18 * turnGain, -45, 45);
      opts.facing = pose.facing ?? 0;
      opts.look = clamp((opts.look ?? 0) * (foreground ? 1 : 0.55) + r * 0.8, -1, 1);

      const hiRes = s.id === "zhangHeng" || s.id === "scribeWoman" || s.id === "messenger"
        || s.id === "emperor" || s.id === "guard" || s.id === "bronzeFounder";
      const tex = textureFor(s.id, opts, hiRes);
      if (rig.front.material.map !== tex) {
        for (const m of [rig.front, ...rig.shades]) {
          m.material.map = tex;
          m.material.needsUpdate = true;
        }
        const dm = rig.front.customDepthMaterial as THREE.MeshDepthMaterial;
        dm.map = tex; dm.needsUpdate = true;
      }
      // activity amplitude card par: bob upar zyada (hop/step parha
      // jaye), neeche crouch halka (pair zameen mein na dhansein),
      // sway 1.35x hadd ke andar. Sab frame ka pure function hai.
      const bob = pose.bobY >= 0 ? pose.bobY * 1.3 : pose.bobY * 1.12;
      // shake tremor: deterministic card jitter, seed-desynced
      const shake = pose.shake ?? 0;
      const jitter = shake * Math.sin(frame * 1.31 + s.phase * 2.7);
      rig.card.position.x = shake * 0.004 * Math.sin(frame * 1.73 + s.phase * 1.9);
      rig.card.position.y = bob + shake * 0.009 * Math.sin(frame * 1.47 + s.phase);
      rig.card.rotation.z = clamp(pose.swayZ * 1.35, -0.09, 0.09) + jitter * 0.028;
      // camera bulandi ki taraf halka pitch (front plane jhuke)
      rig.card.rotation.x = clamp(-rig.pitch * 0.22 * turnGain, -0.16, 0.16);
    }
  };
  update(0, 0, {});
  return { root, hero: rigs[0].group, companion: rigs[1].group, byId, update };
}
