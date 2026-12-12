// Zhang Heng — "The Ball That Felt an Earthquake" composition.
// three.js world (scene.tsx) + soundtrack (public/zhangheng/) +
// word captions sab ke oopar. Eratosthenes.tsx composer ki tarah:
//
// Post chain: InkPass (world ink only — cast NOINK hai, scene.tsx
// protectInk dekho) -> lens blur pre + main (thin-lens DOF; cInf/
// focus camera.ts camAt se) -> bloom (sirf emissive) + NEUTRAL tone
// mapping + colour grade (lights.ts gradeAt(u)), MSAA 4, antialias
// off. Ink DOF se pehle taake lines apni cheez ke saath blur hon;
// bloom DOF ke baad taake glow apne source ke saath defocus ho;
// grade display-referred hai, tone mapping ke baad aata hai.
//
// Root.tsx registration (integration agent): 
//   <Composition id="ZhangHeng" component={ZhangHeng}
//     durationInFrames={ZHANGHENG_FRAMES} fps={30} width={1080} height={1920} />
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { ZhangHengWorld, dofAt } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL } from "./beats";
import { gradeAt } from "./lights";
import { InkPass } from "../../videos/bridge/ink";
import { LensBlur } from "../../videos/bridge/lensblur";
import { GradeEffect, GRADES } from "../../videos/bridge/grade";
import type { GradeParams } from "../../videos/bridge/grade";

/** 59.0 s at 30 fps — soundtrack master clock hai (beats.ts TOTAL). */
export const ZHANGHENG_FRAMES = 1770;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Bloom sirf emissive sources ke liye (furnace munh, lantern, ball
 *  ki chamak). Cheval/Bridge se copy: MIP chain 1920 height par
 *  pinned taake glow size har output scale par frame-relative rahe;
 *  ADD blend HDR-safe hai; threshold 1.0 = lit stone/sky kabhi bloom
 *  nahi, sirf emissive > ~1 karta hai. */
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

/** lights.ts gradeAt(u) lagao. Preferred shapes: GRADES key
 *  ("day"|"golden"|"interior"|"night"|"lamp"), GradeParams, ya
 *  crossfade { a, b, t } / [a, b, t]. Adapter { params|grade|preset|
 *  key, amount } wrappers bhi qabool karta hai taake lights/paint
 *  agent ki shape detail composer ko na toray. Unknown shape par
 *  "day" fallback — chunk crash nahi hota. */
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

/** World + post chain. Per-frame fx updates useFrame priority 0 mein
 *  chalte hain: R3F subscribers ascending sort karta hai aur
 *  EffectComposer priority 1 par render karta hai, to yeh
 *  ZhangHengWorld ke camera pose karne ke BAAD (render body) aur
 *  scene graph commit honay ke baad chalta hai, composer ke draw se
 *  pehle. Frame ka pure function — chunk-safe. */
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
    // DOF seedha camera.ts se: cInf band + focus distance/point is
    // frame ke liye (scene.tsx dofAt view-axis distance naapta hai
    // agar focus point ki surat mein aaye).
    const dof = dofAt(u, f, camera as THREE.PerspectiveCamera);
    fx.lens.focus = dof.focus;
    fx.lens.cInf = dof.cInf;
    applyGrade(fx.grade, u);
  }, 0);
  return (
    <>
      <ZhangHengWorld />
      {post}
    </>
  );
};

export const ZhangHeng: React.FC = () => (
  <AbsoluteFill style={{ background: "#d8e2d4" }}>
    <Audio src={staticFile("zhangheng/soundtrack.mp3")} />
    <ThreeCanvas
      width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 42, near: 0.2, far: 900 /* lights sky dome */ }}
    >
      <Inner />
    </ThreeCanvas>
    {/* DOM overlay, canvas ke oopar sibling: captions ink/DOF/bloom/
        grade kabhi nahi dekhte aur shot ke saath fade nahi hote. */}
    <WordCaptions />
  </AbsoluteFill>
);
