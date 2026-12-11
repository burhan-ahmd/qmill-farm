// Cheval world rig — adapted from bridge/world.ts (2026-12-11 template redirect).
// Bridge world.ts itself is bridge-story posing logic (cast/story/ink imports, bridge
// geometry) and cannot be copied verbatim into another film; what transfers is the
// LOOK machinery, kept here 1:1 in behaviour: 5-stop elevation sky shader written as
// tone-map-inverted linear values (shade.untone), per-place LIGHTS/LOOK presets
// driving the two-tone uniforms (warm lit / cool shade), sun+hemi rig values, fog =
// horizon colour, NOINK layer for sky/clouds/sun so the ink pass never outlines them.
// environment.ts builds the set with paint/build/props; scene.tsx drives mood by u
// through dyn.setLightPreset(name) (see PLACE_LIGHTS) — sun position/intensity
// animation stays in scene.tsx, preset owns colour/shade/sky/fog values.
import * as THREE from "three";
import { LIGHTS, LOOK } from "./lights";
import type { LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";

/** ink-pass exclusion layer (bridge/ink.ts NOINK = 3; Cheval.tsx InkPass enables it) */
export const NOINK = 3;

export type LightName = keyof typeof LIGHTS;

/** per-place light preset (SKILL: every place its own mood). scene.tsx: call
 *  dyn.setLightPreset(presetForU(u)) — or hard-code by beat:
 *  village/fields/cottage/mairie/monument = day, riverbank + Alice dawn +
 *  cemetery/tomb dusk = golden, lantern building night = lamp (warm practical
 *  pool; use "night" instead if the moonlit-blue read is preferred on stills),
 *  any future interior = interior. Crossfade by calling at beat boundaries;
 *  Cheval.tsx grade already crossfades ±0.02u around the same beats. */
export const PLACE_LIGHTS: Record<string, LightName> = {
  village: "day", fields: "day", riverbank: "golden", cottage: "day",
  palaceDay: "day", palaceNight: "lamp", aliceDawn: "golden",
  mairie: "day", cemetery: "golden", monument: "day", interior: "interior",
};
export const presetForU = (u: number): LightName =>
  u < 0.14 ? "golden"            // hook/dream dawn
  : u < 0.29 ? "day"             // village + fields
  : u < 0.37 ? "golden"          // riverbank stone
  : u < 0.505 ? "day"            // cottage/garden/walls
  : u < 0.62 ? "lamp"            // lantern-light building night
  : u < 0.70 ? "golden"          // Alice dawn
  : u < 0.826 ? "day"            // inscription / mairie refusal
  : u < 0.92 ? "golden"          // tomb dusk
  : u < 0.965 ? "day"            // monument today
  : "golden";                    // final sunset

/** 5-stop sky dome (bridge/world.ts shader verbatim): colours by elevation,
 *  untone()-inverted so the on-screen sky matches LOOK targets after the
 *  NEUTRAL tone map + grade in Cheval.tsx. */
export const makeSkyDome = () => {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() },
      c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() },
      c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() },
    },
    vertexShader:
      "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(240, 40, 20), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.layers.set(NOINK);
  mesh.position.set(0, 0, -20);
  const setPreset = (name: LightName) => {
    const look = LOOK[name];
    look.sky.c.forEach((c, i) =>
      untone(c, (mat.uniforms[`c${i}`] as { value: THREE.Color }).value));
    const e = look.sky.e.slice(1).map((d) => (d * Math.PI) / 180);
    (mat.uniforms.e as { value: THREE.Vector4 }).value.set(e[0], e[1], e[2], e[3]);
  };
  setPreset("day");
  return { mesh, mat, setPreset };
};

/** drive every two-tone uniform + sun/hemi values from a LIGHTS/LOOK preset
 *  (bridge/world.ts update() light section). Returns fog params for the scene.
 *  Sun position is NOT touched: scene.tsx keeps its travelling-sun animation;
 *  az/el in the preset document the intended key direction per place. */
export const applyLightPreset = (
  name: LightName,
  sun?: THREE.DirectionalLight,
  hemi?: THREE.HemisphereLight,
  sky?: ReturnType<typeof makeSkyDome>,
): { preset: LightPreset; fog: THREE.Fog } => {
  const L = LIGHTS[name], look = LOOK[name];
  TONE.uLitCol.value.set(...L.lit);
  TONE.uShadeCol.value.set(...L.shade);
  TONE.uShadeLift.value.set(...L.lift);
  TONE.uLambert.value = L.lambert;
  TONE.uSideK.value = L.sideK;
  TONE.uTerm.value = L.term;
  TONE.uBounce.value.set(...look.bounce);
  TONE.uSat.value = look.sat;
  CHAR.uCharTint.value.set(...L.charTint);
  CHAR.uCharShade.value = L.charShade;
  CHAR.uGrad.value = L.charGrad;
  CHAR.uBodyGrad.value = L.bodyGrad;
  CHAR.uSideTint.value.set(...L.sideTint);
  if (sun) {
    sun.color.set(L.sunCol);
    sun.intensity = L.sunI;
    sun.shadow.bias = L.bias;
    sun.shadow.normalBias = L.normalBias;
  }
  if (hemi) {
    hemi.color.set(L.sky);
    hemi.groundColor.set(L.ground);
    hemi.intensity = L.hemiI;
  }
  sky?.setPreset(name);
  // fog = horizon colour (untone-inverted like the sky), preset depth range
  const fog = new THREE.Fog(0x000000, L.fogNear, L.fogFar);
  untone(L.fog, fog.color);
  return { preset: L, fog };
};

/** soft contact-shadow disc under a prop/character (SKILL: contact shadow under
 *  every prop; complements the real directional shadow map). */
export const contactShadow = (x: number, z: number, r: number, y = 0.06) => {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 20),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#2a2438"), transparent: true, opacity: 0.28, depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.layers.set(NOINK);
  m.renderOrder = 1;
  return m;
};
