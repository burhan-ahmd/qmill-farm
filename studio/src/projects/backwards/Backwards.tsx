// "The Man Who Walked Backwards" — Plennie Wingo walked ~8,000 miles backwards (1931-32).
// Composer: three.js world (scene.tsx) + soundtrack (voice + music + SFX, public/backwards/)
// + fredlorz-canon word captions (captions.tsx, locked house style) above everything.
import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { BackwardsWorld } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL } from "./story";

export const BACKWARDS_FRAMES = TOTAL;

export const Backwards: React.FC = () => (
  <AbsoluteFill style={{ background: "#bfe0f2" }}>
    <Audio src={staticFile("backwards/soundtrack.mp3")} />
    <ThreeCanvas
      width={1080} height={1920} shadows
      gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.2, far: 220 }}
    >
      <BackwardsWorld />
    </ThreeCanvas>
    <WordCaptions />
  </AbsoluteFill>
);
