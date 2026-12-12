// Eratosthenes — composer (Agent 6/6 integration).
// three.js world (scene.tsx) + soundtrack (public/eratosthenes/) +
// fredlorz-canon word captions above everything (INSTRUCTIONS.md rule 8).
//
// Post chain, ported 1:1 from cheval/Cheval.tsx (itself Bridge.tsx Inner):
//   InkPass (world ink only — cast is NOINK, see scene.tsx protectInk)
//   -> lens blur pre + main (thin-lens DOF; cInf/focus from camera.ts camAt)
//   -> bloom (emissive only) + NEUTRAL tone mapping + colour grade
//      (gradeAt(u) from lights.ts), MSAA 4, antialias off.
// Ink runs before DOF so lines blur with what they belong to; bloom after
// DOF so glows defocus with their source; grade is display-referred, so it
// comes after tone mapping.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { EratosthenesWorld, dofAt } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL } from "./beats";
import { gradeAt } from "./lights";
import { InkPass } from "../../videos/bridge/ink";
import { LensBlur } from "../../videos/bridge/lensblur";
import { GradeEffect, GRADES } from "../../videos/bridge/grade";
import type { GradeParams } from "../../videos/bridge/grade";

export const ERATOSTHENES_FRAMES = TOTAL;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Bloom for emissive sources only (sun disc edge, well glint, lamp).
 *  Copied from Cheval.tsx/Bridge.tsx: MIP chain pinned to 1920 height so
 *  glow size is frame-relative at any output scale; ADD blend is HDR-safe;
 *  threshold 1.0 = lit stone/sky never bloom, only emissive > ~1 does. */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

type GradeKey = keyof typeof GRADES;
const isGradeParams = (v: unknown): v is GradeParams =>
  !!v && typeof v === "object" && Array.isArray((v as GradeParams).ky);
const asParams = (v: unknown): GradeParams | undefined =>
  isGradeParams(v) ? v
    : typeof v === "string" && v in GRADES ? GRADES[v as GradeKey]
    : undefined;

/** Apply lights.ts gradeAt(u). Preferred return shapes (INTEGRATION.md):
 *  a GRADES key ("day"|"golden"|"interior"|"night"|"lamp"), a GradeParams,
 *  or a crossfade { a, b, t } / [a, b, t] of keys-or-params. The adapter
 *  also accepts { params|grade|preset|key, amount } wrappers so a shape
 *  detail in the parallel lights agent cannot break the composer.
 *  Unknown shape falls back to "day" rather than crashing a chunk. */
const applyGrade = (fx: GradeEffect, u: number) => {
  const g = gradeAt(u) as unknown;
  let amount: number | undefined;
  const setAmount = () => {
    if (amount === undefined) return;
    const uniforms = (fx as unknown as { uniforms?: Map<string, { value: number }> }).uniforms;
    const slot = uniforms?.get("gradeAmount");
    if (slot) slot.value = amount;
  };
  const direct = asParams(g);
  if (direct) {
    fx.set(direct);
    // paint.ts Grade = GradeParams + amount: honour the amount too.
    const amt = (g as { amount?: unknown }).amount;
    if (typeof amt === "number") { amount = amt; setAmount(); }
    return;
  }
  if (Array.isArray(g) && g.length >= 2) {
    const a = asParams(g[0]), b = asParams(g[1]);
    if (a && b) { fx.set(a, b, clamp01(typeof g[2] === "number" ? g[2] : 0)); return; }
    if (a) { fx.set(a); return; }
  }
  if (g && typeof g === "object") {
    const o = g as Record<string, unknown>;
    if (typeof o.amount === "number") amount = o.amount;
    if (typeof o.strength === "number") amount = o.strength;
    const a = asParams(o.a ?? o.from ?? o.p ?? o.params ?? o.grade ?? o.preset ?? o.key);
    const b = asParams(o.b ?? o.to ?? o.q);
    const t = o.t ?? o.k ?? o.blend;
    if (a && b) { fx.set(a, b, clamp01(typeof t === "number" ? t : 0)); setAmount(); return; }
    if (a) { fx.set(a); setAmount(); return; }
  }
  fx.set(GRADES.day);
};

/** World + post chain. Per-frame fx updates run in useFrame priority 0:
 *  R3F sorts subscribers ascending and EffectComposer renders at priority
 *  1, so this runs after EratosthenesWorld has posed the camera for this
 *  exact frame (render body) and after the scene graph is committed
 *  (first frame of a render chunk included), but before the composer
 *  draws. Pure function of frame — chunk-safe. */
const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 1),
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
    // DOF straight from camera.ts: cInf band + focus distance/point for
    // this frame (scene.tsx dofAt measures view-axis distance if needed).
    const dof = dofAt(u, f, camera as THREE.PerspectiveCamera);
    fx.lens.focus = dof.focus;
    fx.lens.cInf = dof.cInf;
    applyGrade(fx.grade, u);
  }, 0);
  return (
    <>
      <EratosthenesWorld />
      {post}
    </>
  );
};

export const Eratosthenes: React.FC = () => (
  <AbsoluteFill style={{ background: "#cfe0ea" }}>
    <Audio src={staticFile("eratosthenes/soundtrack.mp3")} />
    <ThreeCanvas
      width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 42, near: 0.2, far: 900 /* lights sky dome r=420 */ }}
    >
      <Inner />
    </ThreeCanvas>
    {/* DOM overlay, sibling above the canvas: captions never see
        ink/DOF/bloom/grade and never fade with a shot (rule 8). */}
    <WordCaptions />
  </AbsoluteFill>
);
