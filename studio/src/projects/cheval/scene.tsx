// "The Postman Who Built a Palace From One Stone" — Ferdinand Cheval, 1879-1912.
// Coordinator integration of the 6-agent build: characters.ts (16 unique cast),
// environment.ts (201-element Hauterives set, palace grows in 5 stages),
// story.ts (29 camera keys, always moving), captions/voice by Agent 5.
// Deterministic: every pose/value is a pure function of frame (chunk stitching).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { buildEnvironment, PALACE_REVEAL } from "./environment";
import { makeChar, poseChar } from "./characters";
import type { CharId, PropKind } from "./characters";
import { TOTAL, FPS, clamp01, smooth, lerp, track, chevalX, camAt, SKY } from "./story";
import type { Expr } from "./toon";
import { presetForU } from "./world";

type Actor = { m: THREE.Mesh; id: CharId; x: number; z: number; y?: number;
  from: number; to: number; expr: Expr; prop?: PropKind; side?: boolean; wave?: boolean; bob?: number };

const skyAt = (u: number) => {
  let i = 1;
  while (i < SKY.length - 1 && u > SKY[i][0]) i++;
  const [u0, c0] = SKY[i - 1], [u1, c1] = SKY[i];
  return new THREE.Color(c0).lerp(new THREE.Color(c1), smooth((u - u0) / Math.max(0.0001, u1 - u0)));
};

function buildCast(root: THREE.Group) {
  const cheval = makeChar(); root.add(cheval);
  const actors: Actor[] = [
    // village life, each figure unique (Agent 2 cast) — early beats
    { m: makeChar(), id: "baker", x: -46.2, z: -4.2, from: 0, to: 0.24, expr: "grin", prop: "bread", bob: 1 },
    { m: makeChar(), id: "villageWoman", x: -49.5, z: -3.4, from: 0, to: 0.24, expr: "shock", bob: 2 },
    { m: makeChar(), id: "boy", x: -43.6, z: -2.2, from: 0, to: 0.24, expr: "grin", wave: true, bob: 3 },
    { m: makeChar(), id: "teacher", x: -37.5, z: -4.0, from: 0.10, to: 0.40, expr: "neutral", prop: "book", bob: 4 },
    { m: makeChar(), id: "priest", x: -29.2, z: -4.4, from: 0.24, to: 0.46, expr: "neutral", bob: 5 },
    { m: makeChar(), id: "farmerOld", x: -20.5, z: -3.2, from: 0.30, to: 0.50, expr: "stern", bob: 6 },
    // family at cottage/garden
    { m: makeChar(), id: "claire", x: 6.2, z: -2.6, from: 0.27, to: 0.72, expr: "smile", prop: "basket", wave: true, bob: 7 },
    { m: makeChar(), id: "aliceChild", x: 10.4, z: -1.8, from: 0.37, to: 0.545, expr: "grin", prop: "flower", wave: true, bob: 8 },
    { m: makeChar(), id: "aliceTeen", x: 16.8, z: -2.4, from: 0.545, to: 0.625, expr: "smile", prop: "flower", bob: 9 },
    // neighbours at the garden fence — the "what is he building?" beat
    { m: makeChar(), id: "baker", x: 12.6, z: -3.6, from: 0.445, to: 0.64, expr: "shock", bob: 11 },
    { m: makeChar(), id: "villageWoman", x: 14.6, z: -3.9, from: 0.445, to: 0.64, expr: "stern", bob: 12 },
    { m: makeChar(), id: "farmerOld", x: 16.4, z: -3.6, from: 0.445, to: 0.64, expr: "nervous", bob: 13 },
    { m: makeChar(), id: "teacher", x: 18.2, z: -3.9, from: 0.445, to: 0.64, expr: "shock", prop: "book", bob: 14 },
    { m: makeChar(), id: "boy", x: 11.0, z: -3.2, from: 0.445, to: 0.64, expr: "grin", wave: true, bob: 15 },
    // refusal at the mairie
    { m: makeChar(), id: "mayor", x: 42.6, z: -4.6, y: 0.55, from: 0.76, to: 0.86, expr: "stern", prop: "scroll" },
    { m: makeChar(), id: "priest", x: 44.6, z: -4.8, y: 0.55, from: 0.76, to: 0.86, expr: "neutral", bob: 16 },
    // today: monument visitors, all modern, all different
    { m: makeChar(), id: "visitorCamera", x: 15.6, z: 1.6, from: 0.87, to: 1.01, expr: "grin", prop: "camera", bob: 17 },
    { m: makeChar(), id: "visitorPhone", x: 20.8, z: 2.2, from: 0.87, to: 1.01, expr: "grin", prop: "phone", bob: 18 },
    { m: makeChar(), id: "visitorGirl", x: 24.6, z: 1.4, from: 0.87, to: 1.01, expr: "smile", wave: true, bob: 19 },
  ];
  actors.forEach((a) => root.add(a.m));
  // pigeon running gag: hero stone -> garden -> palace top
  const pig = new THREE.Group();
  const grey = new THREE.MeshLambertMaterial({ color: "#8d99ae" });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), grey);
  body.scale.set(1.25, 0.95, 0.9); body.position.y = 0.18;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10),
    new THREE.MeshLambertMaterial({ color: "#5d7a8c" }));
  head.position.set(0.18, 0.32, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8),
    new THREE.MeshLambertMaterial({ color: "#e8a13a" }));
  beak.rotation.z = -Math.PI / 2; beak.position.set(0.3, 0.31, 0);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.14), grey);
  tail.position.set(-0.22, 0.24, 0); tail.rotation.z = 0.5;
  pig.add(body, head, beak, tail); root.add(pig);
  return { cheval, actors, pig };
}

const exprAt = (u: number): Expr =>
  u < 0.035 ? "neutral" : u < 0.14 ? "shock" : u < 0.29 ? "grin" : u < 0.52 ? "smile"
    : u < 0.625 ? "stern" : u < 0.685 ? "neutral" : u < 0.80 ? "grin"
    : u < 0.87 ? "shock" : u < 0.92 ? "neutral" : "relief";
const propAt = (u: number): PropKind =>
  u < 0.14 ? "letters" : u < 0.29 ? "stone" : u < 0.37 ? "trowel" : u < 0.46 ? "basket"
    : u < 0.52 ? "trowel" : u < 0.60 ? "lantern" : u < 0.63 ? "magazine"
    : u < 0.76 ? "trowel" : "none";

export const ChevalWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(() => {
    const env = buildEnvironment();
    const cast = buildCast(env.root);
    const cloudBase = env.dyn.clouds.map((c) => c.position.x);
    const birdBase = env.dyn.birds.map((b) => b.group.position.clone());
    return { ...env, ...cast, cloudBase, birdBase };
  }, []);
  const u = clamp01(f / TOTAL);
  const t = f / FPS;
  const d = built.dyn;
  const px = chevalX(u);
  const speed = Math.abs(chevalX(Math.min(1, u + 0.004)) - px);
  const walking = speed > 0.06;
  const phase = px * 0.42;

  // --- Cheval himself: young -> mid -> old, same man aging ---
  const id: CharId = u < 0.37 ? "chevalYoung" : u < 0.79 ? "chevalMid" : "chevalOld";
  poseChar(built.cheval, {
    id, expr: exprAt(u), mode: walking ? "march" : "stand",
    side: walking || u < 0.21, phase, prop: propAt(u), frame: f,
  });
  built.cheval.position.set(px, walking ? Math.abs(Math.sin(phase * Math.PI * 2)) * 0.05 : 0, 0);
  built.cheval.rotation.y = walking && chevalX(Math.min(1, u + 0.01)) < px ? Math.PI : 0;

  // --- supporting cast: bob/sway, never frozen ---
  for (const a of built.actors) {
    const on = u >= a.from && u <= a.to;
    a.m.visible = on;
    if (!on) continue;
    poseChar(a.m, { id: a.id, expr: a.expr, mode: "stand", side: a.side, prop: a.prop,
      wave: a.wave ? Math.sin(t * 5 + (a.bob ?? 0)) : undefined, frame: f });
    a.m.position.set(a.x, (a.y ?? 0) + Math.abs(Math.sin(t * 2.4 + (a.bob ?? 0) * 1.7)) * 0.045, a.z);
    a.m.rotation.z = Math.sin(t * 1.6 + a.x) * 0.015;
  }
  // pigeon: stone -> garden fence -> palace, payoff flutter at the end
  const pigX = track([[0, -51.2], [0.29, 9.5], [0.54, 19.5], [0.92, 26], [1, 26]], u);
  const pigY = u > 0.95 ? 8.6 + Math.sin(t * 3) * 0.3 : Math.abs(Math.sin(t * 5.4)) * 0.1;
  built.pig.position.set(pigX, pigY, u > 0.95 ? -6 : 1.8);
  built.pig.rotation.y = -0.6 + Math.sin(t * 1.3) * 0.3;

  // --- palace growth stages + reveals (voice-aligned fractions) ---
  d.palaceStages.forEach((g, i) => {
    const r = PALACE_REVEAL[i];
    const k = clamp01((u - r.from) / Math.max(0.0001, r.full - r.from));
    g.visible = u >= r.from;
    g.scale.y = 0.15 + 0.85 * smooth(k);
  });
  d.inscription.visible = u >= 0.685;
  d.monument.visible = u >= 0.87;
  const tombK = clamp01((u - 0.826) / 0.05);
  d.tomb.visible = u >= 0.826;
  d.tomb.scale.y = 0.2 + 0.8 * smooth(tombK);
  // dream ghost palace fades in/out around the dream beat
  const ghostK = smooth((u - 0.055) / 0.03) * (1 - smooth((u - 0.14) / 0.035));
  d.dreamGhost.visible = ghostK > 0.01;
  if (d.dreamGhost.visible) {
    d.dreamGhost.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (m && "opacity" in m) { m.transparent = true; m.opacity = 0.42 * ghostK; }
    });
    const s = 0.85 + 0.15 * ghostK;
    d.dreamGhost.scale.set(s, s, s);
  }
  // hero stone ring pulse: hook + callback
  const ringK = (u < 0.06 ? 1 - u / 0.06 : 0) + (u > 0.95 ? (u - 0.95) / 0.05 : 0);
  const ringMat = (d.heroStoneRing as THREE.Mesh).material as THREE.MeshBasicMaterial;
  ringMat.transparent = true;
  ringMat.opacity = clamp01(ringK) * (0.45 + 0.35 * Math.sin(t * 6));

  // --- living environment, all pure functions of t ---
  const night = smooth((u - 0.505) / 0.03) * (1 - smooth((u - 0.60) / 0.03));
  for (const l of d.lanterns) {
    l.glowMat.opacity = night * (0.30 + 0.08 * Math.sin(t * 7 + l.x));
    l.bulbMat.emissiveIntensity = 0.12 + night * 1.3;
    const s = 1 + night * 0.25 * Math.sin(t * 5 + l.z);
    l.glow.scale.set(s, s, s);
  }
  d.clouds.forEach((c, i) => { c.position.x = built.cloudBase[i] + Math.sin(t * 0.07 + i * 1.7) * 1.6; });
  if (d.waterTex) d.waterTex.offset.x = (t * 0.03) % 1;
  if (d.fountainJet) { d.fountainJet.scale.y = 0.85 + 0.3 * Math.sin(t * 4.2); d.fountainJet.visible = u >= 0.63; }
  if (d.clockMinute) d.clockMinute.rotation.z = -t * 0.5;
  if (d.clockHour) d.clockHour.rotation.z = -2.1 - t * 0.04;
  if (d.weathervane) d.weathervane.rotation.y = Math.sin(t * 0.7) * 0.8;
  d.flags.forEach((fl, i) => { fl.rotation.y = Math.sin(t * 3.1 + i * 2) * 0.28; });
  d.birds.forEach((b, i) => {
    const base = built.birdBase[i];
    b.group.position.set(base.x + Math.sin(t * 0.22 + b.phase) * 6,
      base.y + Math.sin(t * 0.9 + b.phase) * 0.7, base.z);
    b.wingL.rotation.z = Math.sin(t * 9 + b.phase) * 0.55;
    b.wingR.rotation.z = -Math.sin(t * 9 + b.phase) * 0.55;
  });
  d.sunflowerHeads.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.3 + i) * 0.06; });
  // seasons tint on tree crowns during the mail-route years
  const season = 0.5 + 0.5 * Math.sin(u * Math.PI * 10);
  const crownCol = new THREE.Color("#4c7a3d").lerp(new THREE.Color("#c98a3a"),
    u > 0.37 && u < 0.52 ? season * 0.7 : 0);
  d.crowns.forEach((c) => {
    const m = c.material as THREE.MeshLambertMaterial;
    if (m && m.color) m.color.copy(crownCol);
  });

  // --- per-place lighting preset (template rig): preset owns sky dome, fog,
  // two-tone/char uniforms, sun+hemi colour/intensity. Scene only animates
  // sun position/disc. Grade crossfades in Cheval.tsx around the same beats.
  scene.fog = d.setLightPreset(presetForU(u));
  scene.background = null; // sky dome mesh is the background
  const golden = smooth((u - 0.93) / 0.07);
  d.sun.position.set(px + lerp(14, -22, golden), lerp(24, 7, golden), 16);
  d.sun.target.position.set(px, 0, -2);
  d.sunDisc.position.set(px + lerp(46, 28, golden), lerp(17, 6.5, golden), -58);

  // --- camera: HERO-SIZE offset tracking (fix 2026-12-11) ---
  // The old surveyed ANCH path sat 6-19 units away looking at scenery, so
  // Cheval was tiny and foreground blocked the centre. Camera now rides
  // story.ts CAMS offsets relative to chevalX(u): distance to Cheval is
  // 3.5-5.8 in close/medium beats (body 45-85% of frame height), 6.1-7.4
  // in med-wide context beats (~33-43%), and only the dream reveal (0.070)
  // and final sunset (1.000) open to true wides (~27-30%, still findable).
  // Lens stays on the open lane (z = dz, 2.4-5.6; wides 7.0/7.5) with a side
  // dx for 3/4 depth, look target ON Cheval (lz<0 only to include palace /
  // mayor / inscription behind him), face in the upper ~65% clear of the
  // caption band. A tiny deterministic drift (pure function of t) keeps the
  // lens breathing between keys so it never sits still; amplitude 6cm is
  // far too small to break the hero-size framing. fov/roll used as authored
  // (no fov floor widening the close shots).
  const cam = camera as THREE.PerspectiveCamera;
  const k = camAt(u);
  cam.position.set(
    px + k.dx + Math.sin(t * 0.9) * 0.06,
    k.dy + Math.sin(t * 1.3 + 1.7) * 0.04,
    k.dz,
  );
  cam.fov = k.fov; cam.updateProjectionMatrix();
  cam.lookAt(px + k.lx, k.ly, k.lz);
  cam.rotation.z += k.roll;

  return <primitive object={built.root} dispose={null} />;
};
