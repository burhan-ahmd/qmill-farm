// "The Postman Who Built a Palace From One Stone" — Ferdinand Cheval, 1879-1912.
// Composer: three.js world (scene.tsx, 6-agent build) + soundtrack (voice + music
// + SFX, public/cheval/) + fredlorz-canon word captions above everything.
import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { ChevalWorld } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL } from "./story";

export const CHEVAL_FRAMES = TOTAL;

export const Cheval: React.FC = () => (
  <AbsoluteFill style={{ background: "#f6d9b8" }}>
    <Audio src={staticFile("cheval/soundtrack.mp3")} />
    <ThreeCanvas
      width={1080} height={1920} shadows
      gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 42, near: 0.2, far: 240 }}
    >
      <ChevalWorld />
    </ThreeCanvas>
    <WordCaptions />
  </AbsoluteFill>
);
