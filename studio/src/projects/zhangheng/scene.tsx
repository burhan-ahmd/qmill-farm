// Zhang Heng — scene integration (REDESIGN: 24 shots, 6 places).
// SHOT_CONTRACT.md ke mutabiq:
//   - shotAt(frame) hi master hai: placements / activities /
//     visibility sab shot.cast se. Jo cast shot mein nahi, hidden.
//   - Har place apna enclosed set hai (PLACE_X anchor), hard cut se
//     jagah badalti hai. Koi hero right-walk NAHI, koi travelling
//     jar NAHI — hero/companion bhi sirf shot placement par khade
//     hain, station-row safar retire ho gaya hai.
//   - Messenger: shot 16-17 gallop (running), shot 18 kneel/report.
//   - Ball: env har place ka jar + ball state frame se chalata hai
//     (shot1 tremble, girta nahi; release f748, land/CLANG f762,
//     us ke baad toad mein resting). Scene sirf pulse deta hai:
//     tremble pulse + clang ke baad reaction pulse cast/env ko.
//   - Camera camAt(u, frame) se exact pose — scene koi drift nahi
//     jodta, taake caption band (neeche ~69-82%) faces/props se
//     clear rahe; band mein sirf foreground blur/floor/dust hai
//     (shot design + camera gates is ke zimmedar hain).
// Parallel agents ke optional interfaces defensive hain: env
// setPlace/setBallState/placeGroups ho to use, na ho to skip;
// lights setPlace ya update(u, place, shot), warna group ko place
// anchor par shift; cast update ko placements+activities overrides
// state mein milte hain (purana state shape bhi saath hai).
// Deterministic: har value frame ka pure function — no Math.random,
// no accumulated state. Face-turn lag bhi shot ke andar hi rehta
// hai, hard cut ke paar purani jagah ka angle nahi aata.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { TOTAL } from "./beats";
import { buildCast } from "./characters3d";
import type { CastId, Placement } from "./characters3d";
import { buildEnvironment } from "./environment";
import { camAt, assertCameraStops } from "./camera";
import { makeLights } from "./lights";
import { shotAt, PLACE_X, SHOTS24 } from "./shots";
import type { PlaceId, ShotDef } from "./shots";
import { NOINK, noInkFallback } from "../../videos/bridge/ink";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Caption band (captions.tsx: centreY 1450/1920, card ~1320-1580).
// Scene is band mein koi prop/face nahi rakhta; framing camera
// gates ki hai, scene camAt pose ko chherta nahi.
export const CAPTION_BAND = { top: 0.6875, bottom: 0.823, centre: 0.755 } as const;

// ---------------- ball drop beat (frame-exact) ----------------
// Contract: shot1 tremble (flash-forward, fall nahi), release
// 24.92s = f748, land/CLANG 25.39s = f762, phir resting.
export const BALL_DROP = {
  fTremble: 700, // shot 10 mein tremble build (shot1 bhi tremble, fall nahi)
  fRelease: 748,
  fLand: 762,
  fSettle: 792,
  uTremble: 700 / TOTAL,
  uRelease: 748 / TOTAL,
  uLand: 762 / TOTAL,
  uSettle: 792 / TOTAL,
} as const;

/** Ball fall fraction frame se: 0 = jaw mein seated (shot1 tremble
 *  samet), 1 = toad mein resting. Fall mein slow-mo start (t^2.2),
 *  camera plunge ke saath sync. Pure function of frame. */
export const ballFallAtFrame = (frame: number): number => {
  if (frame <= BALL_DROP.fRelease) return 0;
  if (frame >= BALL_DROP.fLand) return 1;
  const t = (frame - BALL_DROP.fRelease) / (BALL_DROP.fLand - BALL_DROP.fRelease);
  return Math.pow(t, 2.2);
};
export const ballFallAt = (u: number): number => ballFallAtFrame(u * TOTAL);

/** Clang reaction pulse: land (f762) par 1, ~0.9s mein decay.
 *  Us se pehle 0 — sannata pehle, reaction baad mein. */
export const dropPulseAtFrame = (frame: number): number =>
  frame < BALL_DROP.fLand ? 0 : Math.exp(-(frame - BALL_DROP.fLand) / 16);
export const dropPulseAt = (u: number): number => dropPulseAtFrame(u * TOTAL);

/** Ball pulse env/cast ke liye: tremble par halki laraz, fall par
 *  darmiyani, land ke baad clang pulse. Shot ka ball state master
 *  hai — 'none'/'seated'/'resting' par tremble nahi banta. */
export const ballPulseAtFrame = (frame: number, ball: ShotDef["ball"]): number => {
  if (ball === "tremble") return 0.45 + 0.35 * Math.sin(frame * 2.4);
  if (ball === "falling") return frame >= BALL_DROP.fLand ? dropPulseAtFrame(frame) : 0.6;
  return dropPulseAtFrame(frame);
};

// Messenger gallop shots 16-17 (f1131-1287), phir shot 18 kneel.
export const MESSENGER_RUN = { u0: 1131 / TOTAL, u1: 1287 / TOTAL } as const;

// ---------------- initial placements ----------------
// buildCast ko har character ki pehli shot-appearance wali jagah
// do (world x = PLACE_X + local x); asal placement har frame
// shotAt se lagti hai, yeh sirf ibtidai hai.
export const PLACEMENTS: Partial<Record<CastId, Placement>> = (() => {
  const out: Partial<Record<CastId, Placement>> = {};
  for (const shot of SHOTS24) {
    const entries = Object.entries(shot.cast) as [string, { x: number; z: number } | undefined][];
    for (const [id, p] of entries) {
      if (p && !out[id as CastId]) {
        out[id as CastId] = { x: PLACE_X[shot.place] + p.x, z: p.z };
      }
    }
  }
  return out;
})();

// ---------------- defensive parallel-agent interfaces ----------------
type EnvLike = {
  root: THREE.Object3D;
  update: (frame: number, u: number, shot?: ShotDef) => void;
  setPlace?: (place: PlaceId, shot: ShotDef) => void;
  setBallState?: (ball: ShotDef["ball"], frame: number, pulse: number) => void;
  placeGroups?: Partial<Record<string, THREE.Object3D>>;
  stationGroups?: Partial<Record<string, THREE.Object3D>>;
};
type LightsLike = {
  group: THREE.Group;
  fog?: THREE.Fog;
  update: (u: number, frameOrPlace?: number | PlaceId, shot?: ShotDef) => void;
  setPlace?: (place: PlaceId, shot: ShotDef) => void;
};
type SceneCastState = {
  walking: boolean;
  running: boolean;
  drop: number;
  pulse: number;
  ball: ShotDef["ball"];
  place: PlaceId;
  shot: ShotDef;
  shotId: number;
  t01: number;
  placements: Partial<Record<CastId, Placement & { visible: boolean; activity: string }>>;
  activities: Partial<Record<CastId, string>>;
  visible: Partial<Record<CastId, boolean>>;
};

/** camAt pos/look/focus Vector3, [x,y,z] ya {x,y,z} — teeno qabool,
 *  taake camera agent ki final typing par integration na toote. */
export type VecLike = THREE.Vector3 | readonly [number, number, number] | { x: number; y: number; z: number };
const toVec = (v: VecLike, out: THREE.Vector3) => {
  if (Array.isArray(v)) return out.set(v[0], v[1], v[2]);
  const p = v as { x: number; y: number; z: number };
  return out.set(p.x, p.y, p.z);
};

const _pos = new THREE.Vector3(), _look = new THREE.Vector3(), _fwd = new THREE.Vector3(), _wp = new THREE.Vector3();

/** Render camera ko camera.ts ke is-frame pose par rakho. Koi drift
 *  nahi: always-moving lens + caption-band framing camera ki hai,
 *  assertCameraStops ki maths render se match rehni chahiye. */
export const poseCamera = (cam: THREE.PerspectiveCamera, u: number, frame: number) => {
  const k = camAt(u, frame);
  toVec(k.pos as VecLike, _pos);
  toVec(k.look as VecLike, _look);
  cam.position.copy(_pos);
  if (k.fov && Math.abs(cam.fov - k.fov) > 1e-4) { cam.fov = k.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(_look);
  cam.updateMatrixWorld(); // composer ki focus maths is frame exact ho
  return k;
};

/** DOF values composer ke liye, seedha camAt se. */
export const dofAt = (u: number, frame: number, cam: THREE.PerspectiveCamera) => {
  const k = camAt(u, frame);
  let focus: number;
  if (typeof k.focus === "number") {
    focus = k.focus;
  } else {
    cam.updateMatrixWorld();
    cam.getWorldDirection(_fwd);
    focus = toVec(k.focus as VecLike, _pos).sub(cam.position).dot(_fwd);
  }
  return {
    cInf: Math.max(0, Math.min(24, k.cInf ?? 0)),
    focus: Math.max(0.3, focus),
  };
};

/** NOINK classification — world ink pass cast ko na chhuye (cast ki
 *  apni ink outline texture mein hai). Environment ko world ink
 *  milta hai, siwaye alphaTest/basic cards + aasman ki cheezon ke.
 *  Har frame chalao: idempotent hai. */
const protectInk = (castRoots: THREE.Object3D[], worldRoots: THREE.Object3D[]) => {
  for (const castRoot of castRoots) castRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) {
      if (o.layers.mask !== 1 << NOINK) o.layers.set(NOINK);
    }
  });
  for (const envRoot of worldRoots) {
    noInkFallback(envRoot);
    envRoot.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.layers.mask === 1 << NOINK) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.Material[];
      const card = mats.some((x) => x && (x.alphaTest > 0 || (x as THREE.MeshBasicMaterial).isMeshBasicMaterial));
      const sky = !m.castShadow && !m.receiveShadow && m.getWorldPosition(_wp).y > 10;
      if (card || sky) o.layers.set(NOINK);
    });
  }
};

/** Activity override: messenger shot16-17 gallop, shot18 kneel —
 *  shot activity pehle se waisa ho to wahi, warna scene pakka
 *  karta hai taake gallop->kneel beat kabhi miss na ho. */
const activityFor = (shot: ShotDef, id: CastId, activity: string): string => {
  if (id === "messenger") {
    if (shot.id === 16 || shot.id === 17) {
      return /gallop|ride|horse|run/i.test(activity) ? activity : "gallop";
    }
    if (shot.id === 18) {
      return /kneel|bow|present|report/i.test(activity) ? activity : "kneel";
    }
  }
  return activity;
};

export const ZhangHengWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(() => {
    // Quality gate pehli frame se pehle (throw, ya error list).
    const gate = assertCameraStops() as unknown;
    if (Array.isArray(gate) && gate.length > 0) {
      throw new Error(`assertCameraStops failed:\n${gate.join("\n")}`);
    }
    const env = buildEnvironment() as unknown as EnvLike;
    const cast = buildCast(PLACEMENTS);
    const lights = makeLights() as unknown as LightsLike;
    const root = new THREE.Group();
    // hero/companion cast.root mein NAHI hain (characters3d
    // contract) — alag se jodo warna dono lead render nahi honge.
    root.add(env.root, cast.root, cast.hero, cast.companion, lights.group);
    return { root, env, cast, lights };
  }, []);

  const u = clamp01(f / TOTAL);
  const { env, cast, lights } = built;
  const { shot, t01 } = shotAt(f);
  const placeX = PLACE_X[shot.place];
  const pulse = ballPulseAtFrame(f, shot.ball);
  const drop = dropPulseAtFrame(f);

  // --- placements / activities / visibility shot.cast se ---
  // cast x local hai (PLACE_X se offset), z world z. Jo shot mein
  // nahi woh hidden — koi character doosri jagah khada nazar nahi
  // aata, hero bhi safar nahi karta, hard cut hi jagah badalta hai.
  const placements: SceneCastState["placements"] = {};
  const activities: SceneCastState["activities"] = {};
  const visible: SceneCastState["visible"] = {};
  for (const [id, obj] of Object.entries(cast.byId) as [CastId, THREE.Group][]) {
    const p = shot.cast[id];
    if (p) {
      const activity = activityFor(shot, id, p.activity);
      obj.visible = true;
      obj.position.set(placeX + p.x, 0, p.z);
      placements[id] = { x: placeX + p.x, z: p.z, visible: true, activity };
      activities[id] = activity;
      visible[id] = true;
    } else {
      obj.visible = false;
      visible[id] = false;
    }
  }
  const heroActivity = activities.zhangHeng ?? "";
  // Hero right-walk retire: walking sirf tab jab shot activity khud
  // walk/cross kahe (masalan market cross), position phir bhi shot
  // placement par rehti hai — jagah se jagah safar kabhi nahi.
  const walking = /walk|cross|stride/i.test(heroActivity);
  const running = (shot.id === 16 || shot.id === 17) && !!visible.messenger;

  // --- environment: place set + ball state, agar supported ho ---
  env.setPlace?.(shot.place, shot);
  env.setBallState?.(shot.ball, f, pulse);
  env.update(f, u, shot);
  if (!env.setPlace) {
    // Visibility fallback sirf tab jab env ne place groups diye hon
    // (naya interface); purana stationGroups ho to terrace key ki
    // maujoodgi hi naye env ki nishani hai, warna env ko chhodo.
    const groups = env.placeGroups
      ?? (env.stationGroups && "terrace" in env.stationGroups ? env.stationGroups : undefined);
    if (groups) {
      const key = shot.place === "westGate" && !groups.westGate ? "gate" : shot.place;
      for (const [k, g] of Object.entries(groups)) {
        if (g) g.visible = k === key;
      }
    }
  }

  // --- lights: preset place/time se, rig place anchor par ---
  lights.group.position.set(0, 0, 0);
  lights.setPlace?.(shot.place, shot);
  lights.update(u, f, shot); // frame + shot: preset place/time shot se
  // Agar lights ne khud ko place par nahi rakha (sun target place
  // anchor se door hai) to poora rig shift karo; rakha hai to
  // double offset kabhi nahi. Har frame reset se deterministic.
  lights.group.updateMatrixWorld(true);
  let sunTargetX: number | null = null;
  lights.group.traverse((o) => {
    const l = o as THREE.DirectionalLight;
    if (sunTargetX === null && l.isDirectionalLight && l.castShadow) {
      sunTargetX = l.target.getWorldPosition(_wp).x;
    }
  });
  if (sunTargetX !== null && Math.abs(sunTargetX - placeX) > 4.5) {
    lights.group.position.x = placeX - sunTargetX;
  }
  if (lights.fog && scene.fog !== lights.fog) scene.fog = lights.fog;

  protectInk([cast.root, cast.hero, cast.companion], [env.root, lights.group]);

  // --- camera aakhir mein, duniya pose honay ke baad ---
  poseCamera(camera as THREE.PerspectiveCamera, u, f);
  const cam = camera as THREE.PerspectiveCamera;

  // Pseudo-3D face turn: body camera ki taraf lagged/smoothed yaw
  // se ghoomta hai, residual cast card ko (neckYaw/facing/look).
  // Lag sirf isi shot ke frames se — hard cut par purani jagah ka
  // camera angle body ko nahi ghumata. Foreground shoulder wali
  // activity (emperor OTS) par residual bara rakha hai taake woh
  // blurred kandha rahe, camera ki taraf munh na kare.
  const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const lagFrames = [0, 4, 8, 12].filter((back) => f - back >= shot.f0);
  const lagWeightsAll = [0.42, 0.3, 0.18, 0.1];
  const lagCams = lagFrames.map((back) => {
    const bf = f - back;
    const k = camAt(clamp01(bf / TOTAL), bf);
    return toVec(k.pos as VecLike, new THREE.Vector3());
  });
  const lagWeightSum = lagFrames.reduce((s, _b, i) => s + lagWeightsAll[i], 0) || 1;
  cast.root.updateMatrixWorld(true);
  const turnChar = (o: THREE.Object3D, activity: string, travelBias = 0) => {
    o.getWorldPosition(_wp);
    const desired = Math.atan2(cam.position.x - _wp.x, cam.position.z - _wp.z);
    let smoothed = 0;
    lagCams.forEach((cp, i) => {
      const yawThen = Math.atan2(cp.x - _wp.x, cp.z - _wp.z);
      smoothed += (lagWeightsAll[i] / lagWeightSum) * (desired + wrapPi(yawThen - desired));
    });
    // har character ka sabit 3/4 offset (naam se deterministic)
    let h = 7;
    for (let i = 0; i < o.name.length; i++) h = (h * 31 + o.name.charCodeAt(i)) >>> 0;
    const offset = ((h % 7) - 3) * 0.037 + travelBias;
    let bodyYaw = smoothed + offset;
    let residual = wrapPi(desired - bodyYaw);
    const foreground = /shoulder|foreground|over.?shoulder|back/i.test(activity);
    const MAX_RESIDUAL = foreground ? 1.15 : 0.62;
    if (Math.abs(residual) > MAX_RESIDUAL) {
      bodyYaw = desired - Math.sign(residual) * MAX_RESIDUAL;
      residual = Math.sign(residual) * MAX_RESIDUAL;
    }
    const dx = cam.position.x - _wp.x, dz = cam.position.z - _wp.z;
    const pitch = clamp(
      Math.atan2(cam.position.y - (_wp.y + 1.05), Math.hypot(dx, dz)), -0.65, 0.65);
    o.rotation.y = bodyYaw;
    const applyTurn = o.userData.applyTurn as ((r: number, p: number) => void) | undefined;
    applyTurn?.(residual, pitch);
  };
  for (const [id, obj] of Object.entries(cast.byId) as [CastId, THREE.Group][]) {
    if (!visible[id]) continue;
    const bias = id === "messenger" && running ? 0.16
      : id === "zhangHeng" && walking ? 0.1 : 0;
    turnChar(obj, activities[id] ?? "", bias);
  }
  // cast.update camera-turn ke BAAD: facing/look is frame ke
  // residual se banein. State mein purana shape (walking/running/
  // drop) + naya placements/activities/visible override dono hain.
  const state: SceneCastState = {
    walking, running, drop, pulse,
    ball: shot.ball, place: shot.place, shot, shotId: shot.id, t01,
    placements, activities, visible,
  };
  (cast.update as (frame: number, u: number, state: SceneCastState) => void)(f, u, state);
  // Visibility scene ki hai: cast update ke baad bhi wahi rahe.
  for (const [id, obj] of Object.entries(cast.byId) as [CastId, THREE.Group][]) {
    obj.visible = !!visible[id];
  }

  return <primitive object={built.root} dispose={null} />;
};
