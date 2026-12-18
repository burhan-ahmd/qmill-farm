import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { ColdframeSmokeTest, SMOKE_FRAMES } from "./videos/bridge/SmokeTest";
import { Backwards, BACKWARDS_FRAMES } from "./projects/backwards/Backwards";
import { Cheval, CHEVAL_FRAMES } from "./projects/cheval/Cheval";
import { Eratosthenes, ERATOSTHENES_FRAMES } from "./projects/eratosthenes/Eratosthenes";
import { CharacterSheet, SHEET_W, SHEET_H } from "./projects/eratosthenes/CharacterSheet";
import { ZhangHeng, ZHANGHENG_FRAMES } from "./projects/zhangheng/ZhangHeng";
import { ZhangHengSheet, SHEET_W as ZH_SHEET_W, SHEET_H as ZH_SHEET_H } from "./projects/zhangheng/CharacterSheet";
import { CloudLighthouse, CLOUD_LIGHTHOUSE_FRAMES } from "./projects/cloud-lighthouse/CloudLighthouse";

// One <Composition> per short. Every project lives in its own folder: code + docs in
// src/projects/<name>/, only the binary assets staticFile() needs in public/<name>/
// (a Remotion constraint: staticFile serves from public/ only). Copy the template
// src/videos/bridge/ into the new project folder and register the composition here.
// Deleting a project = removing its two folders + its lines here. Done.
export const Root: React.FC = () => (
  <>
    {/* the proven original from the repo creator: the full 2,025-frame film + the look template */}
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    {/* distributed-render smoke test: the story's first 450 frames plus the committed 15 s soundtrack */}
    <Composition id="ColdframeSmokeTest" component={ColdframeSmokeTest} durationInFrames={SMOKE_FRAMES} fps={30} width={1080} height={1920} />
    {/* >>> PROJECT REGISTRATIONS — sync_project.ps1 appends here; wipe_project.ps1 resets the file <<< */}
    <Composition id="Backwards" component={Backwards} durationInFrames={BACKWARDS_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Cheval" component={Cheval} durationInFrames={CHEVAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* Golden Rule test clip: first 450 frames (15 s hook + 3 shots) for cloud quality gate before full render */}
    <Composition id="ChevalTest15" component={Cheval} durationInFrames={450} fps={30} width={1080} height={1920} />
    <Composition id="Eratosthenes" component={Eratosthenes} durationInFrames={ERATOSTHENES_FRAMES} fps={30} width={1080} height={1920} />
    {/* character sheet approval frame — saare 12 characters ek frame mein */}
    <Composition id="EratosthenesSheet" component={CharacterSheet} durationInFrames={1} fps={30} width={SHEET_W} height={SHEET_H} />
    <Composition id="ZhangHeng" component={ZhangHeng} durationInFrames={ZHANGHENG_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ZhangHengSheet" component={ZhangHengSheet} durationInFrames={1} fps={30} width={ZH_SHEET_W} height={ZH_SHEET_H} />
    <Composition id="CloudLighthouse" component={CloudLighthouse} durationInFrames={CLOUD_LIGHTHOUSE_FRAMES} fps={30} width={1080} height={1920} />
    {/* <<< END PROJECT REGISTRATIONS — wipe_project.ps1 resets the file <<< */}
  </>
);
