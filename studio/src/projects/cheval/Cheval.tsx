// "The Postman Who Built a Palace From One Stone" — Ferdinand Cheval, 1879-1912.
// Composer: three.js world (scene.tsx, 6-agent build) + soundtrack (voice + music
// + SFX, public/cheval/) + fredlorz-canon word captions above everything.
//
// Post chain (visual-fix pass, ported 1:1 from videos/bridge/Bridge.tsx Inner):
//   InkPass (world ink lines, own pass) -> lens blur pre + main (thin-lens DOF,
//   focus locked to Cheval) -> [bloom (emissive only) + NEUTRAL tone mapping +
//   colour grade by time of day] (one merged EffectPass), MSAA 4, antialias off.
// Ink runs before the DOF so lines blur with what they belong to; bloom after the
// DOF so lantern glows defocus with their source; the grade is display-referred,
// so it comes after tone mapping. Without this chain the 2D cards sat in a flat,
// un-inked, deep-focus world — the exact look Ustad Ji rejected.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { ChevalWorld } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL, clamp01, smooth, track, chevalX, camAt } from "./story";
import { InkPass, NOINK, noInkFallback } from "../../videos/bridge/ink";
import { LensBlur } from "../../videos/bridge/lensblur";
import { GradeEffect, GRADES } from "../../videos/bridge/grade";

export const CHEVAL_FRAMES = TOTAL;

/** Bloom for emissive sources only (lantern bulbs at night). Copied from Bridge.tsx:
 *  MIP chain pinned to 1920 height so the glow keeps its size relative to frame at
 *  any output scale; ADD blend is HDR-safe. Threshold 1.0 = sun disc / sky / lit
 *  stone never bloom, only emissiveIntensity > ~1 sources do. */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

/** Keep the 2D character cards (and sky furniture) out of the world ink pass.
 *  Bridge marks these NOINK at build time (cast.ts layers.set(NOINK) +
 *  customDepthMaterial; world.ts for sky/clouds/sun). Cheval's characters.ts /
 *  environment.ts do not — and noInkFallback alone does NOT catch the cards:
 *  makeChar is MeshLambertMaterial alphaTest 0.5, depthWrite true, no
 *  customDepthMaterial, so ink would draw a ~5 px black band inside every
 *  character silhouette and eat the drawn outline. Until the owning agents add
 *  the layer at build time (see INTEGRATION.md), classify here, every frame:
 *    - noInkFallback: depthWrite:false (glows, ghost, halo, ring), alpha-tested
 *      MeshBasicMaterial cards, customDepthMaterial, sprites/points/lines;
 *    - any alphaTest > 0 material: the character cards (only alpha-tested
 *      material in the project; future foliage/sign cards losing ink is fine);
 *    - any MeshBasicMaterial: unlit cards/glows/sun disc, never world geometry;
 *    - castShadow == receiveShadow == false above y=9: cloud puffs + sun/halo
 *      (the only such meshes up there; church spire/palace towers receive).
 *  Idempotent; layers persist on the built objects, so this is one cheap
 *  traversal per frame. Characters stay on the main camera via NOINK (InkPass
 *  enables the layer) and keep their shadows (shadow map tests main-camera
 *  layers), but are excluded from the ink normal/depth render, and the ink
 *  mask's main-depth test stops world lines painting over them. */
const protectCards = (scene: THREE.Scene) => {
  noInkFallback(scene);
  const wp = new THREE.Vector3();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.layers.mask === 1 << NOINK) return;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.Material[];
    const card = mats.some((x) => x && (x.alphaTest > 0 || (x as THREE.MeshBasicMaterial).isMeshBasicMaterial));
    const sky = !m.castShadow && !m.receiveShadow && m.getWorldPosition(wp).y > 9;
    if (card || sky) o.layers.set(NOINK);
  });
};

/** DOF strength (CoC radius px at 1080x1920 for infinity) by film fraction,
 *  repo bands (bridge/story.ts DOF): hook/CU 15-16, close-ups 12-14, MS 10-12,
 *  wides/aerials 0. ROUND-2 fix: the old 5-12 table was the bug — village
 *  fronts sit only ~2x the focus distance away, so CoC = cInf*(1-focus/depth)
 *  came out ~5 px and the background read deep-focus sharp on the test sheet.
 *  Keys sit on the story.ts CAMS beats (shot size per key); track()
 *  smoothersteps between them, so blur ramps with the camera glide and the
 *  two true wides hold a sharp plateau. Lensblur scales px by height/1920. */
const cInfAt = (u: number) => track([
  [0.000, 16], // hook ECU: stone/boot, lane + fronts fall off hard
  [0.035, 15], // hook close face
  [0.062, 0],  // crane-up into the dream reveal: sharp plateau...
  [0.078, 0],  // ...TRUE WIDE u0.070 all sharp (ghost palace readable)
  [0.105, 13], // over-shoulder close: spires soft behind him
  [0.140, 14], // pocket insert CU
  [0.175, 14], // wonder-face close
  [0.210, 11], // riverbank orbit MS
  [0.250, 12], // low dolly MS-close, fg rocks defocus
  [0.290, 11], // first-wall push-in MS
  [0.325, 14], // trowel ECU insert
  [0.370, 11], // mail-route low tracking MS
  [0.405, 10], // seasons crane med-wide
  [0.435, 10], // time-lapse orbit med-wide
  [0.460, 10], // neighbours MS (faces behind stay readable-soft)
  [0.500, 11], // lateral track MS
  [0.540, 14], // lantern-night close: lantern bokeh
  [0.575, 11], // night orbit MS
  [0.605, 14], // magazine top-down insert CU
  [0.630, 13], // Alice dawn close dolly
  [0.670, 10], // crane med-wide
  [0.710, 12], // inscription ECU
  [0.745, 10], // pull-back med-wide
  [0.790, 10], // mayor two-shot MS
  [0.825, 14], // refusal reaction close
  [0.860, 10], // tomb crane med-wide
  [0.895, 11], // tomb low orbit MS
  [0.920, 10], // monument med-wide
  [0.955, 11], // over-shoulder MS
  [0.985, 0],  // final sunset crane: sharp plateau...
  [1.000, 0],  // ...TRUE WIDE finale all sharp
], u);

type GradeKey = keyof typeof GRADES;
/** Grade by time of day (story.ts SKY): each stop is the preset in force from
 *  that fraction; switches crossfade over ±0.02 of the film (~1.2 s) because
 *  Cheval is one continuous move with no cuts to hide a pop in. */
const GRADE_STOPS: [number, GradeKey][] = [
  [0.000, "golden"], // 1879 dawn + dream violet
  [0.130, "day"],    // morning pocket -> riverbank -> garden
  [0.460, "golden"], // golden garden, neighbours
  [0.525, "lamp"],   // lantern night (scene night ramp 0.505-0.535)
  [0.620, "golden"], // Alice dawn grief, pale rose
  [0.700, "day"],    // clear inscription day, overcast mayor
  [0.850, "golden"], // tomb dusk mauve
  [0.910, "day"],    // monument daylight, today
  [0.965, "golden"], // sunset finale
];
const gradeAt = (fx: GradeEffect, u: number) => {
  let i = 0;
  while (i + 1 < GRADE_STOPS.length && u >= GRADE_STOPS[i + 1][0] - 0.02) i++;
  const [u0, key] = GRADE_STOPS[i];
  if (i === 0 || u >= u0 + 0.02) { fx.set(GRADES[key]); return; }
  fx.set(GRADES[GRADE_STOPS[i - 1][1]], GRADES[key], smooth((u - (u0 - 0.02)) / 0.04));
};

const fwd = new THREE.Vector3(), hero = new THREE.Vector3();

/** ChevalWorld + post chain. Per-frame fx updates run in useFrame priority 0:
 *  R3F sorts subscribers ascending and the EffectComposer renders at priority 1,
 *  so this runs after ChevalWorld has posed the camera for this exact frame
 *  (render body) and after the scene graph is committed (first frame of a
 *  render chunk included), but before the composer draws. Pure function of
 *  frame — chunk-safe. */
const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.golden, 1),
  }), [camera, scene]);
  useEffect(() => () => { fx.ink.dispose(); fx.lens.dispose(); }, [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {[
        <primitive key="ink" object={fx.ink} dispose={null} />,
        <primitive key="pre" object={fx.lens.pre} dispose={null} />,
        <primitive key="lens" object={fx.lens.main} dispose={null} />,
        <primitive key="bloom" object={fx.bloom} dispose={null} />,
        <primitive key="tone" object={fx.tone} dispose={null} />,
        <primitive key="grade" object={fx.grade} dispose={null} />,
      ]}
    </EffectComposer>
  ), [fx]);
  useFrame(() => {
    const u = clamp01(f / TOTAL);
    protectCards(scene);
    // thin-lens focus: distance along the view axis to Cheval's own plane
    // (x from story, z=0 lane), at eye height on face beats and at the
    // hands/prop height on inserts (camAt ly + 0.35, clamped to the eyes).
    // NOT the look target: lz<0 beats aim past him at the palace, which put
    // the focus plane behind him and halved the background CoC. He stays
    // sharp; fronts/palace/neighbours sit off his plane and take the blur.
    // If scene.tsx moves Cheval off z=0, update hero.z here (INTEGRATION.md).
    const cam = camera as THREE.PerspectiveCamera;
    cam.getWorldDirection(fwd);
    hero.set(chevalX(u), Math.min(1.65, Math.max(0.35, camAt(u).ly + 0.35)), 0);
    fx.lens.focus = Math.max(0.3, hero.sub(cam.position).dot(fwd));
    fx.lens.cInf = cInfAt(u);
    gradeAt(fx.grade, u);
  }, 0);
  return (
    <>
      <ChevalWorld />
      {post}
    </>
  );
};

export const Cheval: React.FC = () => (
  <AbsoluteFill style={{ background: "#b8d0ec" }}>
    <Audio src={staticFile("cheval/soundtrack.mp3")} />
    <ThreeCanvas
      width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 42, near: 0.2, far: 240 }}
    >
      <Inner />
    </ThreeCanvas>
    {/* DOM overlay, last child: captions never see ink/DOF/bloom/grade */}
    <WordCaptions />
  </AbsoluteFill>
);
