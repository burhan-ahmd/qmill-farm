// Eratosthenes — Agent 6/6 integration: world assembly only.
// Parallel-agent APIs consumed here (contract in INTEGRATION.md):
//   beats.ts        TOTAL, FPS, BEATS, STATIONS        (TOTAL used for u)
//   characters3d.ts buildCast() -> { root, hero, scribe, update(frame, u, walking) }
//   environment.ts  buildEnvironment() -> { root, update(frame, u) }
//   camera.ts       heroX(u), camAt(u, frame) -> { pos, look, fov, cInf, focus },
//                   SHOTS, assertCameraStops()
//   lights.ts       makeLights() -> { group, update(u) }, gradeAt(u) (composer)
// Deterministic: every value below is a pure function of frame — no
// Math.random, no accumulated state — so any chunk machine renders the
// identical frame for the same frame number (INSTRUCTIONS.md golden rule).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { TOTAL } from "./beats";
import { buildCast } from "./characters3d";
import { buildEnvironment } from "./environment";
import { heroX, camAt, assertCameraStops } from "./camera";
import { makeLights } from "./lights";
import { NOINK, noInkFallback } from "../../videos/bridge/ink";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** camAt pos/look/focus may arrive as THREE.Vector3, [x,y,z] or {x,y,z}
 *  depending on the camera agent's final typing — accept all three so the
 *  integration does not break on a shape detail. Preferred: Vector3. */
export type VecLike = THREE.Vector3 | readonly [number, number, number] | { x: number; y: number; z: number };
const toVec = (v: VecLike, out: THREE.Vector3) => {
  if (Array.isArray(v)) return out.set(v[0], v[1], v[2]);
  const p = v as { x: number; y: number; z: number };
  return out.set(p.x, p.y, p.z);
};

const _pos = new THREE.Vector3(), _look = new THREE.Vector3(), _fwd = new THREE.Vector3(), _wp = new THREE.Vector3();

/** Pose the render camera from camera.ts for this exact frame. No drift is
 *  added here: camera.ts owns the always-moving lens (assertCameraStops
 *  framing maths must match what renders). */
export const poseCamera = (cam: THREE.PerspectiveCamera, u: number, frame: number) => {
  const k = camAt(u, frame);
  toVec(k.pos as VecLike, _pos);
  toVec(k.look as VecLike, _look);
  cam.position.copy(_pos);
  if (k.fov && Math.abs(cam.fov - k.fov) > 1e-4) { cam.fov = k.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(_look);
  // Cheval round-3 lesson: lookAt does not refresh matrixWorld, and the
  // composer's focus maths reads it — update now so DOF is exact this
  // frame, including a chunk's first frame.
  cam.updateMatrixWorld();
  return k;
};

/** DOF values for the composer, straight from camAt: cInf = CoC radius px
 *  at infinity (repo bands CU 15-16 / MS 10-12 / true wide 0), focus =
 *  view-axis distance in metres. focus may be a ready distance (preferred)
 *  or a world point, in which case the view-axis distance is measured. */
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

/** NOINK classification — the world ink pass must not touch the 3D cast.
 *  Characters carry their OWN ink hulls (BackSide shells from
 *  characters3d.ts); if they also entered the InkPass normal/depth render,
 *  the pass would draw a second ~5 px band inside every silhouette, crease
 *  lines across faces/clothes, and ink the hull shell itself. So the whole
 *  cast subtree goes on layer NOINK: InkPass enables that layer on the main
 *  camera, so cast still renders + casts shadows, is excluded from the ink
 *  world render, and the ink mask's main-depth test stops world lines
 *  painting over them (same contract as bridge cast.ts / Cheval cards).
 *  Environment keeps world ink, minus the things that must never be
 *  outlined: noInkFallback (depthWrite:false glows/haze, sprites/points/
 *  lines, customDepthMaterial cut-outs, alpha-tested basic cards) plus
 *  any alphaTest>0 material, any MeshBasicMaterial (unlit = sky disc,
 *  glow, card — never world geometry), and shadowless meshes high in the
 *  sky (cloud puffs / sun / halo). Side effect accepted (Cheval precedent):
 *  a future alpha-tested or unlit env card loses ink, never visibility.
 *  Run every frame: idempotent, one traversal, and it also catches any
 *  object an update() reveals/adds late. */
const protectInk = (castRoots: THREE.Object3D[], worldRoots: THREE.Object3D[]) => {
  // hero/scribe are separate groups NOT inside cast.root (characters3d
  // contract) — classify all three cast roots.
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

export const EratosthenesWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(() => {
    // Quality gate before first frame: camera stops must pass framing /
    // safe-area asserts (throws, or returns a non-empty error list).
    const gate = assertCameraStops() as unknown;
    if (Array.isArray(gate) && gate.length > 0) {
      throw new Error(`assertCameraStops failed:\n${gate.join("\n")}`);
    }
    const env = buildEnvironment();
    const cast = buildCast();
    const lights = makeLights();
    const root = new THREE.Group();
    // hero/scribe are NOT inside cast.root (characters3d contract: scene
    // positions/reparents them as they travel) — add them explicitly or
    // the two leads never render.
    root.add(env.root, cast.root, cast.hero, cast.scribe, lights.group);
    return { root, env, cast, lights };
  }, []);

  const u = clamp01(f / TOTAL);
  const { env, cast, lights } = built;

  // --- hero + scribe placement (scene owns root position; cast.update
  // owns pose/facing/expression and must not reset hero/scribe x/z) ---
  const hx = heroX(u);
  // Central-difference derivative over +/-2 frames: smooth at stop edges,
  // still a pure function of frame.
  const du = 2 / TOTAL;
  const dxPerFrame = (heroX(clamp01(u + du)) - heroX(clamp01(u - du))) / 4;
  const walking = Math.abs(dxPerFrame) > 0.0035; // > ~0.1 unit/s at 30 fps
  // Travel direction from a wider window so the scribe does not flip sides
  // during a brief stop; journey is expected monotonic, default +x.
  const dir = heroX(clamp01(u + 0.008)) - heroX(clamp01(u - 0.008)) < -0.001 ? -1 : 1;
  cast.hero.position.x = hx;
  cast.hero.position.z = 0;
  // Scribe trails behind-side of the hero, AWAY from camera (-z) so he
  // never occludes the hero (QA audit f85/f365/f505: camera-side BG
  // characters hid the hero). Wider x offset keeps both faces clear.
  cast.scribe.position.x = hx - dir * 1.45;
  cast.scribe.position.z = -0.45;

  // --- per-frame updates: same (frame, u) to everyone ---
  // cast.update camera-turn ke BAAD chalta hai (neeche), taake facing/look
  // is frame ke residual se banein — chunk ki pehli frame bhi wahi ho jo
  // sequential render mein hoti (deterministic, golden rule).
  env.update(f, u);
  lights.update(u);
  // lights rig owns fog (mutated in place by update); assign once.
  const fog = (lights as { fog?: THREE.Fog }).fog;
  if (fog && scene.fog !== fog) scene.fog = fog;

  protectInk([cast.root, cast.hero, cast.scribe], [env.root, lights.group]);

  // --- camera last, after the world is posed for this frame ---
  poseCamera(camera as THREE.PerspectiveCamera, u, f);

  // Pseudo-3D turn (reference technique): character front plane duniya mein
  // oriented hai, camera ghume to front side bhi ghoomti hai — poora
  // billboard NAHI (wahi flat-card feel deta tha). Body camera ki taraf
  // LAGGED/smoothed yaw se ghoomta hai (pichle frames ke camera angle ka
  // weighted average — pure function of frame, chunk-safe, jhatka nahi),
  // har character ka halka apna 3/4 offset hai, aur bacha hua residual
  // angle cast card ko jata hai: facing/look se chehra camera ki taraf
  // turn hota hai, moti cutout side-shade nazar aati hai.
  // Camera oopar/neeche ho to front plane halka pitch bhi karta hai
  // (reference high-angle shots mein cap ka top dikhta hai).
  const cam = camera as THREE.PerspectiveCamera;
  const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  // pichle camera positions (lag ke liye) — camAt pure hai, dobara call safe
  const lagFrames = [0, 4, 8, 12];
  const lagWeights = [0.42, 0.3, 0.18, 0.1];
  const lagCams = lagFrames.map((back) => {
    const bf = Math.max(0, f - back);
    const k = camAt(clamp01(bf / TOTAL), bf);
    return toVec(k.pos as VecLike, new THREE.Vector3());
  });
  cast.root.updateMatrixWorld(true);
  const turnChar = (o: THREE.Object3D, travelBias = 0) => {
    o.getWorldPosition(_wp);
    const desired = Math.atan2(cam.position.x - _wp.x, cam.position.z - _wp.z);
    let smoothed = 0;
    lagCams.forEach((cp, i) => {
      const yawThen = Math.atan2(cp.x - _wp.x, cp.z - _wp.z);
      smoothed += lagWeights[i] * (desired + wrapPi(yawThen - desired));
    });
    // har character ka sabit 3/4 offset (naam se deterministic, ±0.11 rad)
    let h = 7;
    for (let i = 0; i < o.name.length; i++) h = (h * 31 + o.name.charCodeAt(i)) >>> 0;
    const offset = ((h % 7) - 3) * 0.037 + travelBias;
    let bodyYaw = smoothed + offset;
    let residual = wrapPi(desired - bodyYaw);
    // camera bohat ghum jaye to body zyada tar saath ghoom jaye — peeth
    // camera ki taraf kabhi nahi, residual hamesha parhne layak 3/4 band mein
    const MAX_RESIDUAL = 0.62;
    if (Math.abs(residual) > MAX_RESIDUAL) {
      bodyYaw = desired - Math.sign(residual) * MAX_RESIDUAL;
      residual = Math.sign(residual) * MAX_RESIDUAL;
    }
    const dx = cam.position.x - _wp.x, dz = cam.position.z - _wp.z;
    const pitch = Math.max(-0.65, Math.min(0.65,
      Math.atan2(cam.position.y - (_wp.y + 1.05), Math.hypot(dx, dz))));
    o.rotation.y = bodyYaw;
    // residual angle cast card ko: facing/look/headTilt draw options se
    // chehra camera ki taraf turn hota hai (characters3d.ts applyTurn),
    // aur card pitch bhi wahin lagta hai — flat card wala feel nahi.
    const applyTurn = o.userData.applyTurn as ((r: number, p: number) => void) | undefined;
    applyTurn?.(residual, pitch);
  };
  // chalte hue hero/scribe ka jism safar ki simt halka 3/4, chehra camera par
  turnChar(cast.hero, walking ? dir * 0.13 : 0);
  turnChar(cast.scribe, walking ? dir * 0.13 : 0);
  for (const child of cast.root.children) turnChar(child);

  cast.update(f, u, walking);

  return <primitive object={built.root} dispose={null} />;
};
