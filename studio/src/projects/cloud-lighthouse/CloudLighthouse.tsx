// The Lighthouse Above the Clouds — original fictional open-loops story.
// three.js world + soundtrack (public/cloud-lighthouse/) + word captions.
import React from "react";
import { AbsoluteFill, Audio, staticFile } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { CloudLighthouseWorld } from "./scene";
import { WordCaptions } from "./captions";
import { TOTAL } from "./beats";
export const CLOUD_LIGHTHOUSE_FRAMES = TOTAL;
export const CloudLighthouse: React.FC = () => (
  <AbsoluteFill style={{ background: "#1b2a52" }}>
    <Audio src={staticFile("cloud-lighthouse/soundtrack.mp3")} />
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 44, near: 0.2, far: 220 }}>
      <CloudLighthouseWorld />
    </ThreeCanvas>
    <WordCaptions />
  </AbsoluteFill>
);
