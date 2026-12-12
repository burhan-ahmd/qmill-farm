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
  // Scribe trails behind the hero, offset toward camera (+z) so he reads
  // beside/behind, never hidden directly behind the hero silhouette.
  cast.scribe.position.x = hx - dir * 1.15;
  cast.scribe.position.z = 0.55;

  // --- per-frame updates: same (frame, u) to everyone ---
  cast.update(f, u, walking);
  env.update(f, u);
  lights.update(u);
  // lights rig owns fog (mutated in place by update); assign once.
  const fog = (lights as { fog?: THREE.Fog }).fog;
  if (fog && scene.fog !== fog) scene.fog = fog;

  protectInk([cast.root, cast.hero, cast.scribe], [env.root, lights.group]);

  // --- camera last, after the world is posed for this frame ---
  poseCamera(camera as THREE.PerspectiveCamera, u, f);

  // 2D flat cast billboard: har character camera ki taraf yaw kare taake
  // flat card hamesha saaf parhe (reference style), duniya 3D rehti hai.
  const cam = camera as THREE.PerspectiveCamera;
  const faceCam = (o: THREE.Object3D) => {
    o.getWorldPosition(_wp);
    o.rotation.y = Math.atan2(cam.position.x - _wp.x, cam.position.z - _wp.z);
  };
  faceCam(cast.hero); faceCam(cast.scribe);
  for (const child of cast.root.children) faceCam(child);

  return <primitive object={built.root} dispose={null} />;
};
