// SET B — THE TWO WARDS, Vienna 1847 (Semmelweis agent 5/24).
// Spec: environment/v2/set-B-wards.md (panels B1/B2). One shared ward geometry ("the hospital's bones":
// arched windows, iron bedsteads, columns, barrel vault, back door) + two redress/relight passes:
//   doctors  = Clinic 1, cold green-grey, fogged glass, limp curtains, snuffed candle, tally 18 / 100
//   midwives = Clinic 2, warm cream, sun shafts, tied-back curtains, rocking cradle, tally 2 / 100
// Same camera for both = the before/after rhyme. A viewer must know the clinic with the signs covered.
//
// COORDINATES (metres, y up, camera/front of ward at +z looking down the aisle toward -z):
//   room x -3.6..3.6, z -11 (back wall, door + clinic sign + hero tally) .. 3.2 (open cutaway front),
//   walls to y 3.9, vault peak y ~4.68. Central aisle x -1.45..1.45 is kept clear of solids
//   (runner/cat/dust are dressing only). Beds head-to-wall, footboards to the aisle so BED plates and
//   FEVER / WELL clipboards face the aisle. Hero beds: BED 4 left z=-1.75, BED 7 right z=-1.75.
//   Tally board is on the back wall right of the door (not the right wall as in the panel sketch) so
//   18 / 100 vs 2 / 100 reads at phone size in the wide; the pinned mortality chart is on the right wall.
//   Desk foreground right [2.72, 0, 2.45]; cradle beside BED 4; wash stand foreground left.
// Cast is NOT built here (character agents own it) — SET_B_LAYOUT.marks gives standing/lying positions.
// Self-contained (react + three only, own toon ramp matching engine look) so the coordinator can drop
// this file into src/videos/<story>/ without import surgery. Deterministic: all motion from prop `f`
// (30 fps frame), seeded pseudo-random only, materials/geometries cached module-level like Piggly set.tsx.
import React from 'react';
import * as THREE from 'three';

export type WardVariant = 'doctors' | 'midwives';
type V3 = [number, number, number];
type Box = [number, number, number, number, number, number, string]; // solids.ts format: [x0,x1,y0,y1,z0,z1,name]

export const SET_B_LAYOUT = {
  room: {x: [-3.6, 3.6], z: [-11, 3.2], wallH: 3.9, vaultPeak: 4.68},
  aisle: {x: [-1.45, 1.45], z: [-10.4, 3.2]},              // keep cast paths inside this; no solids intrude
  beds: [ // centre, plate, side (-1 windows/left, +1 right)
    {plate: 'BED 1', side: -1, z: 1.55}, {plate: 'BED 4', side: -1, z: -1.75},
    {plate: 'BED 2', side: -1, z: -5.05}, {plate: 'BED 6', side: -1, z: -8.35},
    {plate: 'BED 7', side: 1, z: -1.75}, {plate: 'BED 9', side: 1, z: -5.05},
    {plate: 'BED 11', side: 1, z: -8.35},
  ],
  windows: {wall: 'left', z: [1.55, -1.75, -5.05, -8.35], sillY: 1.45, archTopY: 3.78},
  door: {centre: [-0.2, 0, -11] as V3, w: 1.1, h: 2.55, fanlight: {doctors: 'I', midwives: 'II'}},
  tally: {centre: [2.42, 2.35, -10.9] as V3, w: 2.05, h: 2.3, doctors: '18 / 100', midwives: '2 / 100'},
  clinicSign: {centre: [-0.35, 3.42, -10.9] as V3, w: 3.3, h: 0.62},
  desk: {centre: [2.72, 0, 2.45] as V3, ry: -0.32},
  cradle: {centre: [-1.98, 0, -2.95] as V3},
  washStand: {centre: [-2.95, 0, 2.72] as V3},
  marks: { // cast marks [x, y, z]; y = floor for standing, mattress top (~0.78) for lying/sitting in bed
    doctors: {
      semmelweis: [-0.35, 0, -0.55] as V3,        // centre aisle, notes up toward tally
      nurseAtDesk: [1.8, 0, 2.5] as V3,
      feverMotherBed4: [-3.0, 0.78, -1.75] as V3, // flat, damp cloth on pillow
      turnedMotherBed2: [-3.0, 0.78, -5.05] as V3,
      emptyBed1: [-2.5, 0.78, 1.55] as V3,        // NO cast: empty made bed = death implied
    },
    midwives: {
      midwife: [0.05, 0, 0.35] as V3,             // centre aisle with folded linen
      standingMother: [-1.0, 0, 1.55] as V3,      // braid + baby, rocking sway
      sittingMotherBed4: [-3.05, 0.78, -1.75] as V3,
      sittingMotherBed2: [-3.05, 0.78, -5.05] as V3,
      nurseAtDesk: [1.8, 0, 2.5] as V3,
    },
  },
} as const;

// ---------- solids (Piggly solids.ts convention; openings genuinely open, no waivers) ----------
const bedSolid = (side: number, z: number, plate: string): Box =>
  [Math.min(side * 1.5, side * 3.5), Math.max(side * 1.5, side * 3.5), 0, 1.32, z - 0.52, z + 0.52, `ward ${plate}`];
const SHARED_SOLIDS: Box[] = [
  [-3.7, -3.55, 0, 3.9, -11, 3.2, 'ward wall W (windows)'],
  [3.55, 3.7, 0, 3.9, -11, 3.2, 'ward wall E'],
  [-3.6, -0.78, 0, 3.9, -11.12, -10.95, 'ward back wall W'],
  [0.38, 3.6, 0, 3.9, -11.12, -10.95, 'ward back wall E'],
  [-0.78, 0.38, 2.55, 3.9, -11.12, -10.95, 'ward back door header'],
  ...SET_B_LAYOUT.beds.map((b) => bedSolid(b.side, b.z, b.plate)),
  // cast-iron columns between bays, just outside the footboards (aisle x -1.45..1.45 stays clear)
  ...[-1, 1].flatMap((s) => [-0.1, -3.4, -6.7].map((z): Box =>
    [s * 1.62 - 0.11, s * 1.62 + 0.11, 0, 3.9, z - 0.11, z + 0.11, `ward column ${s < 0 ? 'W' : 'E'} ${z}`])),
  [2.05, 3.45, 0, 0.92, 1.95, 2.95, 'ward nurse/midwife desk'],
  [2.55, 3.5, 0, 1.85, 0.15, 1.05, 'ward screen divider'],
  [-2.35, -1.62, 0, 0.85, -3.4, -2.5, 'ward cradle'],
  [-3.35, -2.55, 0, 0.95, 2.35, 3.1, 'ward wash jug stand'],
  [-2.6, -1.95, 0, 0.55, -0.85, -0.2, 'ward stool BED 4'],
  [1.95, 2.6, 0, 0.55, -0.85, -0.2, 'ward stool BED 7'],
  [-2.6, -1.95, 0, 0.55, 2.45, 3.1, 'ward stool foreground L'],
  [1.95, 2.6, 0, 0.55, -4.1, -3.45, 'ward stool BED 9'],
  [1.95, 2.65, 0, 1.1, -6.45, -5.85, 'ward chair + shawl (doctors)'],
];
export const SET_B_SOLIDS: Record<WardVariant, Box[]> = {doctors: SHARED_SOLIDS, midwives: SHARED_SOLIDS};
export const SET_B_LOGIC_SOLIDS: Box[] = SHARED_SOLIDS.filter((b) => b[2] < 1.0);
export const SET_B_SIGNS: Record<WardVariant, string[]> = {
  doctors: ['FIRST MATERNITY CLINIC · Prof. Klein — Division I', 'CHILD-BED FEVER — 18 / 100 (18 red X)',
    'SILENCE · Ruhe', 'NO VISITORS', 'DEATHS (mortality chart)', 'BED 4', 'BED 7', 'FEVER (clipboard)',
    'CHLORINA', 'CAMPHOR', 'fanlight I'],
  midwives: ['SECOND MATERNITY CLINIC · The Midwives — Division II', 'CHILD-BED FEVER — 2 / 100 (2 red X)',
    'SILENCE · Ruhe', 'MOTHERS + BABIES WELL ✓', 'RECOVERY (chart)', 'BED 4', 'BED 7', 'WELL ✓ (clipboard)',
    'CHLORINA', 'CAMPHOR', 'fanlight II'],
};

// ---------- shared geometry + cached materials (Piggly set.tsx pattern) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CYLT = new THREE.CylinderGeometry(0.62, 1, 1, 16),
  SPH = new THREE.SphereGeometry(1, 14, 10), CIRC = new THREE.CircleGeometry(1, 24),
  HALF = new THREE.CircleGeometry(1, 24, 0, Math.PI),
  CONE = new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, true),
  TORUS = new THREE.TorusGeometry(1, 0.16, 8, 20),
  ARCH = new THREE.TorusGeometry(1, 0.03, 8, 28, Math.PI);
const RAMP = (() => { // engine LOOK_RAMP values, duplicated so this part is drop-in
  const d = new Uint8Array([74, 76, 102, 255, 128, 128, 150, 255, 198, 196, 204, 255, 240, 238, 238, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 5, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
const matCache = new Map<string, THREE.Material>();
const col = (c: string, ds = false) => { const k = `col:${c}:${ds ? 'ds' : ''}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial(
    {gradientMap: RAMP, color: c, side: ds ? THREE.DoubleSide : THREE.FrontSide}));
  return matCache.get(k)!; };
const basic = (c: string, op = 1) => { const k = `bas:${c}:${op}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial(
    {color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: THREE.DoubleSide}));
  return matCache.get(k)!; };
/** canvas-texture material, cached by `key` — callers MUST fold drawn state (variant, number, wording) into the key */
const painted = (key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void,
  o: {rep?: [number, number]; basic?: boolean; ds?: boolean} = {}) => {
  if (!matCache.has(key)) {
    if (typeof document === 'undefined') matCache.set(key, col('#c9b48e'));
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
      matCache.set(key, o.basic
        ? new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide})
        : new THREE.MeshToonMaterial({gradientMap: RAMP, map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide})); }
  }
  return matCache.get(key)!;
};
const plaque = (lines: [string, number, string?][], bg: string, border: string) => {
  const key = `plq:${bg}:${border}:${lines.map((l) => l.join('/')).join('|')}`;
  return painted(key, 1024, 512, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    g.lineWidth = 26; g.strokeStyle = border; g.strokeRect(13, 13, 998, 486);
    g.lineWidth = 8; g.strokeRect(52, 52, 920, 408);
    const tot = lines.reduce((a, l) => a + l[1], 0); let y = 41; const H = 430;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, wt, c] of lines) { const lh = (H * wt) / tot; let fs = lh * 0.84;
      g.font = `900 ${fs}px ${FONT}`;
      while (g.measureText(t).width > 840 && fs > 8) { fs *= 0.94; g.font = `900 ${fs}px ${FONT}`; }
      g.fillStyle = c ?? INK; g.fillText(t, 512, y + lh / 2 + 2); y += lh; }
  });
};
// per-frame driven mats (single instance each, mutated deterministically from f)
const gutterMat = new THREE.MeshBasicMaterial({color: '#ffb85a', transparent: true, opacity: 0.25});
const flameMat = new THREE.MeshBasicMaterial({color: '#ffd76a', transparent: true, opacity: 0.95});
const glassMat = new THREE.MeshBasicMaterial({color: '#cfe4e2', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide});

// ---------- tiny builders (flat toon + ink trim, offsets >= 0.01, never coplanar) ----------
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; sh?: boolean}> = ({m, p, s, r, sh = true}) =>
  <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Pl: React.FC<{m: THREE.Material; p: V3; s: [number, number]; r?: V3}> = ({m, p, s, r}) =>
  <mesh geometry={PLANE} material={m} position={p} scale={[s[0], s[1], 1]} rotation={r} receiveShadow />;
const Cy: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; tap?: boolean; sh?: boolean}> = ({m, p, s, r, tap, sh = true}) =>
  <mesh geometry={tap ? CYLT : CYL} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Sp: React.FC<{m: THREE.Material; p: V3; s: V3; sh?: boolean}> = ({m, p, s, sh = true}) =>
  <mesh geometry={SPH} material={m} position={p} scale={s} castShadow={sh} receiveShadow />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.014, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
/** framed sign: ink backing board + printed face offset in front (local +z) */
const Sg: React.FC<{mat: THREE.Material; p: V3; ry?: number; w: number; h: number; rz?: number}> = ({mat, p, ry = 0, w, h, rz = 0}) => (
  <group position={p} rotation={[0, ry, rz]}>
    <Bx m={col(INK)} p={[0, 0, -0.02]} s={[w + 0.07, h + 0.07, 0.03]} sh={false} />
    <Pl m={mat} p={[0, 0, 0.005]} s={[w, h]} />
  </group>
);
const rnd = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// ---------- palettes: same bones, opposite dressing ----------
const PAL = {
  doctors: {wall: '#a9b0a2', wallD: '#8d968a', vault: '#97a093', wains: '#55665c', wainsD: '#43534a',
    floor: '#7d6f5c', floorD: '#5f5344', curtain: '#b9bcae', curtainD: '#9a9e8f', iron: '#33383c',
    column: '#6d7a72', wood: '#5d4630', woodD: '#42301f', sheet: '#d8d8ce', pillow: '#cfd0c4',
    accent: '#a62b25', brass: '#8a713f', plant: '#6a7a52', pot: '#8a5a44'},
  midwives: {wall: '#f2e3c2', wallD: '#e4d0a6', vault: '#ecd9b4', wains: '#7a8c60', wainsD: '#62734c',
    floor: '#b08a5e', floorD: '#8a683f', curtain: '#f6ecd4', curtainD: '#e2cfa8', iron: '#3c4148',
    column: '#efe0c0', wood: '#7a5636', woodD: '#5a3e24', sheet: '#fbf4e2', pillow: '#fff8ea',
    accent: '#b84a5a', brass: '#c9a24a', plant: '#4a7a3c', pot: '#b06a48'},
} as const;
type Pal = (typeof PAL)[WardVariant];

// ---------- painted surfaces ----------
const floorMat = (v: WardVariant) => painted(`floor:${v}`, 512, 512, (g) => {
  const p = PAL[v], r = rnd(v === 'doctors' ? 31 : 47);
  g.fillStyle = p.floor; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6; i++) { // wide planks running down the ward
    g.fillStyle = i % 2 ? p.floor : p.floorD; g.globalAlpha = i % 2 ? 1 : 0.55;
    g.fillRect(i * 86, 0, 86, 512); g.globalAlpha = 1;
    g.fillStyle = 'rgba(36,23,38,.55)'; g.fillRect(i * 86, 0, 4, 512);
    g.fillRect(i * 86, (i * 173) % 512, 86, 4); // butt joints, staggered
    for (let k = 0; k < 7; k++) { // grain + knots
      g.strokeStyle = `rgba(60,42,24,${0.12 + r() * 0.15})`; g.lineWidth = 2; g.beginPath();
      const x = i * 86 + 10 + r() * 66; g.moveTo(x, 0); g.bezierCurveTo(x + 6, 170, x - 6, 340, x + 3, 512); g.stroke();
      if (r() < 0.6) { g.strokeStyle = 'rgba(50,34,18,.6)'; g.beginPath();
        g.ellipse(i * 86 + 18 + r() * 50, r() * 512, 6, 9, 0, 0, 7); g.stroke(); } }
  }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(36,23,38,${r() * 0.08})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
}, {rep: [3, 6]});
const tallyMat = (v: WardVariant) => painted(`tally:${v}`, 768, 840, (g) => {
  const doc = v === 'doctors', n = doc ? 18 : 2;
  g.fillStyle = doc ? '#e6e2d2' : '#fbf2dc'; g.fillRect(0, 0, 768, 840);
  g.lineWidth = 16; g.strokeStyle = doc ? '#4a3a28' : '#6a4a2c'; g.strokeRect(8, 8, 752, 824);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
  g.font = `900 58px ${FONT}`; g.fillText('CHILD-BED FEVER', 384, 72);
  g.font = `900 168px ${FONT}`; g.fillStyle = doc ? '#a62b25' : '#3f7a3a';
  g.fillText(doc ? '18 / 100' : '2 / 100', 384, 208);
  g.font = `700 44px ${FONT}`; g.fillStyle = '#5a5244';
  g.fillText(doc ? 'mothers lost' : 'mothers lost — few', 384, 312);
  g.strokeStyle = '#a62b25'; g.lineCap = 'round';
  if (doc) { g.lineWidth = 17; // exactly 18 X: 3 rows of 6
    for (let i = 0; i < n; i++) { const x = 108 + (i % 6) * 110, y = 432 + Math.floor(i / 6) * 128;
      g.beginPath(); g.moveTo(x - 34, y - 38); g.lineTo(x + 34, y + 38);
      g.moveTo(x + 34, y - 38); g.lineTo(x - 34, y + 38); g.stroke(); } }
  else { g.lineWidth = 24; // exactly 2 X, large and lonely
    for (const x of [268, 500]) { g.beginPath(); g.moveTo(x - 52, 408); g.lineTo(x + 52, 512);
      g.moveTo(x + 52, 408); g.lineTo(x - 52, 512); g.stroke(); }
    g.strokeStyle = '#3f7a3a'; g.lineWidth = 10; g.beginPath(); // low flat line = babies live
    g.moveTo(90, 648); g.bezierCurveTo(260, 632, 420, 660, 678, 640); g.stroke();
    g.font = `900 56px ${FONT}`; g.fillStyle = '#3f7a3a'; g.fillText('✓ babies live', 384, 740); }
  for (const [x, y] of [[44, 44], [724, 44]]) { g.beginPath(); g.arc(x, y, 15, 0, 7);
    g.fillStyle = '#a62b25'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); } // pins
});
const chartMat = (v: WardVariant) => painted(`chart:${v}`, 640, 760, (g) => {
  const doc = v === 'doctors';
  g.fillStyle = '#f2ecd8'; g.fillRect(0, 0, 640, 760);
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, 630, 750);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
  g.font = `900 74px ${FONT}`; g.fillText(doc ? 'DEATHS' : 'RECOVERY', 320, 78);
  g.font = `700 36px ${FONT}`; g.fillStyle = doc ? '#a62b25' : '#3f7a3a';
  g.fillText(doc ? 'WASHING?' : 'mothers + babies', 320, 142);
  g.strokeStyle = 'rgba(90,82,68,.4)'; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(80, 210 + i * 84); g.lineTo(570, 210 + i * 84); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 6; g.beginPath();
  g.moveTo(80, 200); g.lineTo(80, 640); g.lineTo(570, 640); g.stroke();
  g.strokeStyle = doc ? '#a62b25' : '#3f7a3a'; g.lineWidth = 13; g.lineJoin = 'round'; g.beginPath();
  if (doc) { g.moveTo(90, 600); g.lineTo(210, 520); g.lineTo(300, 545); g.lineTo(420, 380); g.lineTo(555, 235); }
  else { g.moveTo(90, 590); g.bezierCurveTo(240, 565, 400, 600, 555, 575); }
  g.stroke();
  g.fillStyle = doc ? '#a62b25' : '#3f7a3a';
  for (const [x, y] of doc ? [[90, 600], [210, 520], [420, 380], [555, 235]] : [[90, 590], [320, 585], [555, 575]]) {
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  g.fillStyle = '#8a7f68'; for (let i = 0; i < 3; i++) g.fillRect(90, 672 + i * 26, 380 - i * 70, 10);
  g.beginPath(); g.arc(320, 34, 16, 0, 7); g.fillStyle = '#a62b25'; g.fill();
  g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
});
const ledgerMat = (v: WardVariant) => painted(`ledger:${v}`, 640, 440, (g) => {
  const doc = v === 'doctors', r = rnd(doc ? 7 : 13);
  g.fillStyle = '#f6efda'; g.fillRect(0, 0, 640, 440);
  g.fillStyle = 'rgba(36,23,38,.35)'; g.fillRect(316, 0, 8, 440); // spine fold
  for (const x0 of [28, 348]) for (let i = 0; i < 11; i++) {
    const y = 42 + i * 36;
    g.strokeStyle = 'rgba(110,100,80,.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0, y + 12); g.lineTo(x0 + 264, y + 12); g.stroke();
    g.fillStyle = 'rgba(50,46,60,.75)'; g.fillRect(x0 + 4, y, 90 + r() * 90, 8);
    if (doc && r() < 0.55) { g.strokeStyle = '#a62b25'; g.lineWidth = 6; // red marks
      g.beginPath(); g.moveTo(x0 + 228, y - 4); g.lineTo(x0 + 248, y + 14);
      g.moveTo(x0 + 248, y - 4); g.lineTo(x0 + 228, y + 14); g.stroke(); }
    if (!doc) { g.strokeStyle = '#3a6a9a'; g.lineWidth = 6; // neat blue ticks
      g.beginPath(); g.moveTo(x0 + 226, y + 4); g.lineTo(x0 + 238, y + 14); g.lineTo(x0 + 258, y - 8); g.stroke(); } }
});
const labelMat = (word: string, tint: string) => painted(`label:${word}`, 384, 256, (g) => {
  g.fillStyle = '#f6efda'; g.fillRect(0, 0, 384, 256);
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, 374, 246);
  g.fillStyle = tint; g.fillRect(20, 22, 344, 44);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
  let fs = 76; g.font = `900 ${fs}px ${FONT}`;
  while (g.measureText(word).width > 330 && fs > 10) { fs *= 0.94; g.font = `900 ${fs}px ${FONT}`; }
  g.fillText(word, 192, 140);
  g.fillStyle = '#8a7f68'; g.fillRect(72, 196, 240, 10); g.fillRect(112, 220, 160, 10);
});
const clipboardMat = (v: WardVariant) => painted(`clip:${v}`, 384, 480, (g) => {
  const doc = v === 'doctors';
  g.fillStyle = '#f6efda'; g.fillRect(0, 0, 384, 480);
  g.lineWidth = 10; g.strokeStyle = INK; g.strokeRect(5, 5, 374, 470);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 84px ${FONT}`; g.fillStyle = doc ? '#a62b25' : '#3f7a3a';
  g.fillText(doc ? 'FEVER' : 'WELL ✓', 192, 92);
  const r = rnd(doc ? 3 : 5);
  for (let i = 0; i < 7; i++) { const y = 176 + i * 40;
    g.fillStyle = 'rgba(50,46,60,.7)'; g.fillRect(36, y, 180 + r() * 80, 10);
    g.strokeStyle = doc ? '#a62b25' : '#3f7a3a'; g.lineWidth = 7; g.beginPath();
    if (doc) { g.moveTo(312, y - 6); g.lineTo(338, y + 16); g.moveTo(338, y - 6); g.lineTo(312, y + 16); }
    else { g.moveTo(306, y + 4); g.lineTo(320, y + 16); g.lineTo(344, y - 10); }
    g.stroke(); }
});
const blanketMat = (base: string, stripe: string) => painted(`blanket:${base}:${stripe}`, 256, 256, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = stripe; for (let y = 18; y < 256; y += 64) g.fillRect(0, y, 256, 16);
  const r = rnd(19); for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(36,23,38,${r() * 0.07})`; g.fillRect(r() * 256, r() * 256, 3, 3); }
}, {rep: [1.6, 1.6]});
const glassMatPainted = (v: WardVariant) => painted(`window:${v}`, 512, 768, (g) => {
  const doc = v === 'doctors', r = rnd(doc ? 23 : 29);
  const grad = g.createLinearGradient(0, 0, 0, 768);
  if (doc) { grad.addColorStop(0, '#aeb8b2'); grad.addColorStop(1, '#8d9a94'); }
  else { grad.addColorStop(0, '#8fc4e8'); grad.addColorStop(0.7, '#c8e4f2'); grad.addColorStop(1, '#f6e2b8'); }
  g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
  if (!doc) { g.fillStyle = 'rgba(255,244,200,.95)'; g.beginPath(); g.arc(408, 118, 52, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const [x, y, s] of [[110, 130, 1], [300, 210, 0.7], [150, 300, 0.55]]) {
      g.beginPath(); g.ellipse(x, y, 74 * s, 24 * s, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(x + 44 * s, y + 8, 52 * s, 18 * s, 0, 0, 7); g.fill(); } }
  // Vienna rooftops + spire silhouette (grey/no birds vs warm/birds)
  g.fillStyle = doc ? 'rgba(84,94,92,.85)' : 'rgba(150,104,84,.9)';
  let x = -10; while (x < 512) { const w = 70 + r() * 90, h = 130 + r() * 150;
    g.fillRect(x, 768 - h, w, h);
    g.beginPath(); g.moveTo(x - 6, 768 - h); g.lineTo(x + w / 2, 768 - h - 46); g.lineTo(x + w + 6, 768 - h); g.fill();
    g.fillStyle = doc ? 'rgba(200,208,200,.35)' : 'rgba(255,236,180,.85)';
    for (let wy = 768 - h + 26; wy < 730; wy += 42) for (let wx = x + 12; wx < x + w - 14; wx += 30)
      if (r() < 0.6) g.fillRect(wx, wy, 13, 19);
    g.fillStyle = doc ? 'rgba(84,94,92,.85)' : 'rgba(150,104,84,.9)'; x += w + 8; }
  g.beginPath(); g.moveTo(352, 768); g.lineTo(380, 300); g.lineTo(394, 210); g.lineTo(408, 300); g.lineTo(436, 768); g.fill(); // spire
  if (!doc) { g.strokeStyle = 'rgba(36,23,38,.8)'; g.lineWidth = 5; g.lineCap = 'round';
    for (const [bx, by, s] of [[120, 240, 1], [190, 190, 0.75], [300, 150, 0.6]]) {
      g.beginPath(); g.moveTo(bx - 22 * s, by); g.quadraticCurveTo(bx - 8 * s, by - 13 * s, bx, by);
      g.quadraticCurveTo(bx + 8 * s, by - 13 * s, bx + 22 * s, by); g.stroke(); } }
  if (doc) { // condensation fog + drip streaks
    g.fillStyle = 'rgba(226,232,226,.42)'; g.fillRect(0, 0, 512, 768);
    for (let k = 0; k < 46; k++) { const dx = r() * 512, dy = r() * 560, len = 50 + r() * 190;
      g.strokeStyle = `rgba(240,246,240,${0.35 + r() * 0.4})`; g.lineWidth = 3 + r() * 3;
      g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + (r() - 0.5) * 8, dy + len); g.stroke();
      g.beginPath(); g.arc(dx, dy + len, 5, 0, 7); g.fillStyle = 'rgba(240,246,240,.65)'; g.fill(); }
    g.fillStyle = 'rgba(210,220,214,.5)'; g.fillRect(0, 690, 512, 78); }
});
const runnerMat = painted('runner', 256, 512, (g) => {
  g.fillStyle = '#a8544e'; g.fillRect(0, 0, 256, 512);
  const cols = ['#e8d6b4', '#7a8c60', '#e8d6b4', '#5a6a8a'];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(18 + i * 8, 0, 5, 512); g.fillRect(256 - 23 - i * 8, 0, 5, 512); });
  for (let y = 30; y < 512; y += 86) { g.fillStyle = 'rgba(232,214,180,.8)';
    g.beginPath(); g.moveTo(128, y); g.lineTo(168, y + 26); g.lineTo(128, y + 52); g.lineTo(88, y + 26); g.fill(); }
  const r = rnd(37); for (let k = 0; k < 700; k++) { g.fillStyle = `rgba(36,23,38,${r() * 0.09})`; g.fillRect(r() * 256, r() * 512, 3, 3); }
}, {rep: [1, 5]});
const printMat = painted('motherprint', 384, 480, (g) => { // mother-and-child print (midwives)
  g.fillStyle = '#faf2de'; g.fillRect(0, 0, 384, 480);
  g.lineWidth = 12; g.strokeStyle = '#7a5a34'; g.strokeRect(6, 6, 372, 468);
  g.fillStyle = '#f2c8a8'; g.beginPath(); g.arc(168, 150, 62, 0, 7); g.fill();
  g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#6a4632'; g.beginPath(); g.arc(168, 122, 64, Math.PI, 0); g.fill(); // hair
  g.fillStyle = '#b84a5a'; g.beginPath(); g.moveTo(84, 470); g.quadraticCurveTo(96, 250, 168, 226);
  g.quadraticCurveTo(252, 250, 268, 470); g.fill(); g.stroke();
  g.fillStyle = '#f6d8b8'; g.beginPath(); g.arc(248, 300, 40, 0, 7); g.fill(); g.stroke(); // baby
  g.fillStyle = '#a8c8b8'; g.beginPath(); g.ellipse(232, 368, 62, 44, -0.4, 0, 7); g.fill(); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.arc(146, 152, 6, 0, 7); g.arc(192, 152, 6, 0, 7); g.arc(248, 298, 5, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(168, 172, 20, 0.25, Math.PI - 0.25); g.stroke();
});
const floralMat = painted('floral', 256, 256, (g) => { // screen / tieback fabric (midwives)
  g.fillStyle = '#f2e6cc'; g.fillRect(0, 0, 256, 256);
  const r = rnd(41);
  for (let k = 0; k < 26; k++) { const x = r() * 256, y = r() * 256;
    g.fillStyle = '#7a8c60'; g.beginPath(); g.ellipse(x + 14, y + 10, 13, 6, 0.7, 0, 7); g.fill();
    g.fillStyle = ['#d87a8a', '#e8a8b4', '#c95a6e'][k % 3];
    for (let pt = 0; pt < 5; pt++) { const a = (pt / 5) * Math.PI * 2;
      g.beginPath(); g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 8, 0, 7); g.fill(); }
    g.fillStyle = '#f2c23a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
}, {rep: [1.4, 2], ds: true});

// ---------- dressing components ----------
/** pleated curtain panel, local +z face, hangs from y=0 down `h`; droop = uneven limp hem */
const Curtain: React.FC<{w: number; h: number; m: THREE.Material; mD: THREE.Material; droop?: number; sway?: number}> =
  ({w, h, m, mD, droop = 0, sway = 0}) => {
    const n = Math.max(4, Math.round(w / 0.11));
    return <group rotation={[0, 0, sway]}>{Array.from({length: n}, (_, i) => {
      const x = -w / 2 + ((i + 0.5) * w) / n, hh = h - droop * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.3)));
      return <Bx key={i} m={i % 2 ? mD : m} p={[x, -hh / 2, (i % 2 ? 0.028 : -0.012)]}
        s={[w / n + 0.012, hh, 0.035]} r={[0, (i % 2 ? 0.22 : -0.22), 0]} sh={false} />; })}
      <Bx m={mD} p={[0, -0.035, 0.01]} s={[w, 0.07, 0.05]} sh={false} /></group>; // gathered header
  };
const Plant: React.FC<{p: Pal; wilted: boolean; flowers?: boolean; s?: number}> = ({p, wilted, flowers, s = 1}) => (
  <group scale={[s, s, s]}>
    <Cy m={col(p.pot)} p={[0, 0.09, 0]} s={[0.11, 0.18, 0.11]} tap />
    <Cy m={col(p.pot)} p={[0, 0.19, 0]} s={[0.125, 0.035, 0.125]} sh={false} />
    <Cy m={col('#4a3826')} p={[0, 0.2, 0]} s={[0.1, 0.02, 0.1]} sh={false} />
    {Array.from({length: wilted ? 6 : 9}, (_, i) => { const a = (i / 9) * Math.PI * 2 + i * 0.7;
      const droop = wilted ? 0.85 + (i % 3) * 0.22 : 0.25 + (i % 3) * 0.14;
      const tip: V3 = [Math.cos(a) * (wilted ? 0.24 : 0.17), wilted ? 0.24 : 0.52 - (i % 3) * 0.06, Math.sin(a) * (wilted ? 0.24 : 0.17)];
      return <group key={i}>
        <Tb a={[0, 0.2, 0]} b={tip} r={0.011} m={col(wilted ? '#7a7a4e' : p.plant)} />
        <Sp m={col(wilted ? '#8a8a58' : p.plant)} p={tip} s={[0.075, 0.028, 0.045]} sh={false} />
        {flowers && i % 2 === 0 && <Sp m={col(i % 4 ? '#d87a8a' : '#f2c23a')} p={[tip[0], tip[1] + 0.05, tip[2]]}
          s={[0.045, 0.045, 0.045]} sh={false} />}
        <Sp m={col(wilted ? '#76764c' : p.plant)} p={[tip[0] * 0.55, 0.2 + (tip[1] - 0.2) * 0.55 + droop * 0.02, tip[2] * 0.55]}
          s={[0.055, 0.022, 0.036]} sh={false} /></group>; })}
    {!wilted && <Sp m={col('#5d8a48')} p={[0, 0.5, 0]} s={[0.09, 0.11, 0.09]} sh={false} />}
  </group>
);
const Flowers: React.FC<{jar?: boolean}> = ({jar = true}) => (
  <group>
    {jar && <Cy m={glassMat} p={[0, 0.09, 0]} s={[0.065, 0.18, 0.065]} sh={false} />}
    {jar && <Cy m={col('#9ab8a8')} p={[0, 0.05, 0]} s={[0.058, 0.09, 0.058]} sh={false} />}
    {[[-0.09, 0.42, 0.02, '#d87a8a'], [0.02, 0.5, -0.03, '#e86a7a'], [0.1, 0.4, 0.04, '#f2c23a'],
      [-0.03, 0.36, 0.09, '#f2e3c2'], [0.07, 0.46, -0.08, '#c95a6e']].map(([x, y, z, c], i) => <group key={i}>
      <Tb a={[0, 0.14, 0]} b={[x as number, y as number, z as number]} r={0.009} m={col('#4a7a3c')} />
      {Array.from({length: 5}, (_, pt) => { const a = (pt / 5) * Math.PI * 2;
        return <Sp key={pt} m={col(c as string)} p={[(x as number) + Math.cos(a) * 0.04, (y as number) + Math.sin(a) * 0.04, z as number]}
          s={[0.036, 0.036, 0.02]} sh={false} />; })}
      <Sp m={col('#f2c23a')} p={[x as number, y as number, (z as number) + 0.015]} s={[0.024, 0.024, 0.024]} sh={false} />
    </group>)}
  </group>
);
/** arched window, local +z face, centre at sill+1.15; variant decides glass/curtains/plant */
const WindowUnit: React.FC<{v: WardVariant; p: Pal; f: number; open?: boolean; plant?: boolean}> = ({v, p, f, open, plant}) => {
  const doc = v === 'doctors', sway = Math.sin(f * 0.045) * (doc ? 0.006 : 0.02);
  return <group>
    <Bx m={col(p.wallD)} p={[0, 1.12, -0.07]} s={[1.66, 2.5, 0.1]} sh={false} />{/* deep reveal */}
    <Pl m={glassMatPainted(v)} p={[0, 0.92, -0.015]} s={[1.34, 1.86]} />
    <mesh geometry={HALF} material={glassMatPainted(v)} position={[0, 1.85, -0.015]} scale={[0.67, 0.67, 1]} />
    {/* frame + 3x4 divided lights */}
    {[-0.7, 0.7].map((x) => <Bx key={x} m={col(doc ? '#6a7268' : '#f8efD8'.toLowerCase())} p={[x, 0.95, 0.01]} s={[0.09, 1.95, 0.07]} sh={false} />)}
    <mesh geometry={ARCH} material={col(doc ? '#6a7268' : '#f8efd8')} position={[0, 1.85, 0.01]} scale={[0.7, 0.7, 1]} />
    {[-0.225, 0.225].map((x) => <Bx key={x} m={col(doc ? '#5c665e' : '#e8d8b4')} p={[x, 1.12, 0.015]} s={[0.045, 2.2, 0.045]} sh={false} />)}
    {[0.46, 0.93, 1.4, 1.85].map((y) => <Bx key={y} m={col(doc ? '#5c665e' : '#e8d8b4')} p={[0, y, 0.015]} s={[1.36, 0.045, 0.045]} sh={false} />)}
    <Bx m={col(doc ? '#7c867c' : '#efe0c0')} p={[0, -0.04, 0.09]} s={[1.72, 0.09, 0.26]} />{/* stone sill */}
    {doc && <Pl m={basic('#dfe8e2', 0.35)} p={[0.3, -0.12, 0.16]} s={[0.7, 0.16]} r={[-Math.PI / 2.4, 0, 0]} />}{/* drip-wet sill */}
    {open && <group position={[-0.34, 0.02, 0.03]} rotation={[0, 0.62, 0]}>{/* one sash open (midwives) */}
      <Bx m={col('#f8efd8')} p={[0.34, 0.44, 0]} s={[0.68, 0.88, 0.04]} sh={false} />
      <Pl m={glassMat} p={[0.34, 0.44, 0.03]} s={[0.56, 0.76]} />
      <Sp m={col(p.brass)} p={[0.62, 0.44, 0.06]} s={[0.03, 0.03, 0.03]} sh={false} /></group>}
    {/* curtain rail + rings */}
    <Tb a={[-0.98, 2.42, 0.16]} b={[0.98, 2.42, 0.16]} r={0.018} m={col(p.brass)} />
    {[-1.02, 1.02].map((x) => <Sp key={x} m={col(p.brass)} p={[x, 2.42, 0.16]} s={[0.045, 0.045, 0.045]} sh={false} />)}
    {Array.from({length: 9}, (_, i) => <mesh key={i} geometry={TORUS} material={col(p.brass)}
      position={[-0.88 + i * 0.22, 2.4, 0.16]} scale={0.032} />)}
    {doc ? <>
      {/* limp, half-drawn: panels sag over the outer glass, uneven hems */}
      <group position={[-0.52, 2.4, 0.17]}><Curtain w={0.78} h={2.34} m={col(p.curtain, true)} mD={col(p.curtainD, true)} droop={0.34} sway={sway} /></group>
      <group position={[0.58, 2.4, 0.17]}><Curtain w={0.66} h={2.26} m={col(p.curtain, true)} mD={col(p.curtainD, true)} droop={0.42} sway={-sway} /></group>
    </> : <>
      {/* tied back with ribbon bows: gathered bundles at the sides, glass clear */}
      {[-1, 1].map((s) => <group key={s} position={[s * 0.84, 2.4, 0.17]}>
        <Cy m={col(p.curtain)} p={[0, -0.62, 0]} s={[0.15, 1.24, 0.11]} tap />
        <Cy m={col(p.curtainD)} p={[s * 0.03, -1.62, 0.02]} s={[0.19, 0.85, 0.13]} tap />
        <Bx m={col(p.curtain)} p={[0, -0.06, 0]} s={[0.3, 0.14, 0.16]} sh={false} />
        <mesh geometry={TORUS} material={col('#b84a5a')} position={[0, -1.22, 0.05]} scale={[0.13, 0.09, 0.09]} rotation={[Math.PI / 2.4, 0, 0]} />
        {[-1, 1].map((b) => <Cy key={b} m={col('#c95a6e')} p={[b * 0.11, -1.18, 0.12]} s={[0.07, 0.16, 0.03]}
          r={[0, 0, b * 1.15]} tap sh={false} />)}
        <Tb a={[0, -1.26, 0.12]} b={[0.05, -1.52, 0.14]} r={0.016} m={col('#b84a5a')} /></group>)}
    </>}
    {plant && <group position={[-0.42, 0.01, 0.14]}><Plant p={p} wilted={doc} flowers={!doc} s={0.92} /></group>}
    {!doc && plant && <group position={[0.48, 0.01, 0.15]}>{/* watering can on sill */}
      <Cy m={col('#5a8a7a')} p={[0, 0.11, 0]} s={[0.11, 0.22, 0.11]} tap />
      <Tb a={[-0.08, 0.06, 0]} b={[-0.3, 0.2, 0]} r={0.022} m={col('#5a8a7a')} />
      <Cy m={col('#4a7a6a')} p={[-0.32, 0.22, 0]} s={[0.055, 0.05, 0.055]} r={[0, 0, 0.7]} tap sh={false} />
      <mesh geometry={TORUS} material={col('#4a7a6a')} position={[0.12, 0.16, 0]} scale={0.085} rotation={[0, Math.PI / 2, 0]} />
    </group>}
  </group>;
};
type BedDress = {plate: string; blanket: string; stripe?: string; state: 'empty' | 'fever' | 'turned' | 'sitting' | 'made';
  pillows: number; shawl?: string; clipboard?: boolean; babyClothes?: boolean; dampCloth?: boolean; privacy?: 'half' | 'tied'};
/** iron bedstead, local: head x=-0.95, foot x=+0.95 (footboard/plate/clipboard face +x, toward the aisle) */
const Bed: React.FC<{v: WardVariant; p: Pal; d: BedDress; hero?: boolean}> = ({v, p, d, hero}) => {
  const doc = v === 'doctors', iron = col(p.iron), bl = d.stripe ? blanketMat(d.blanket, d.stripe) : col(d.blanket);
  const rumple = d.state === 'fever' || d.state === 'turned' || d.state === 'sitting';
  return <group>
    {[-0.95, 0.95].map((x) => [-0.46, 0.46].map((z) => <group key={`${x}_${z}`}>
      <Cy m={iron} p={[x, (x < 0 ? 1.3 : 1.02) / 2 + 0.06, z]} s={[0.032, x < 0 ? 1.3 : 1.02, 0.032]} />
      <Sp m={col(p.brass)} p={[x, (x < 0 ? 1.42 : 1.14), z]} s={[0.055, 0.055, 0.055]} sh={false} />{/* finial */}
      <mesh geometry={TORUS} material={iron} position={[x, 0.055, z]} scale={0.055} rotation={[0, Math.PI / 2, 0]} />{/* castor */}
    </group>))}
    {[-0.95, 0.95].map((x) => <group key={x}>{/* barred head/foot boards */}
      <Tb a={[x, x < 0 ? 1.34 : 1.06, -0.46]} b={[x, x < 0 ? 1.34 : 1.06, 0.46]} r={0.026} m={iron} />
      <Tb a={[x, 0.34, -0.46]} b={[x, 0.34, 0.46]} r={0.02} m={iron} />
      {[-0.34, -0.23, -0.115, 0, 0.115, 0.23, 0.34].map((z) =>
        <Cy key={z} m={iron} p={[x, (x < 0 ? 0.84 : 0.7), z]} s={[0.014, x < 0 ? 1.0 : 0.72, 0.014]} sh={false} />)}
    </group>)}
    {[-0.46, 0.46].map((z) => <Tb key={z} a={[-0.95, 0.36, z]} b={[0.95, 0.36, z]} r={0.022} m={iron} />)}
    <Bx m={col(doc ? '#c4c6ba' : '#f2e8d2')} p={[0, 0.52, 0]} s={[1.86, 0.24, 0.92]} />{/* mattress */}
    <Bx m={col(p.sheet)} p={[-0.1, 0.655, 0]} s={[1.7, 0.05, 0.96]} sh={false} />{/* sheet, overhang */}
    {Array.from({length: d.pillows}, (_, i) => <group key={i} position={[-0.68 + i * 0.07, 0.74 + i * 0.13, (i - (d.pillows - 1) / 2) * 0.06]}
      rotation={[0, (i - 1) * 0.08, d.state === 'sitting' ? -0.34 : -0.1]}>
      <Sp m={col(p.pillow)} p={[0, 0, 0]} s={[0.3, 0.11, 0.36]} />
      <Bx m={col(doc ? '#b8baaC'.toLowerCase() : '#efe0c4')} p={[0.24, 0, 0]} s={[0.05, 0.16, 0.62]} sh={false} /></group>)}
    {d.dampCloth && <Bx m={col('#aebfc2')} p={[-0.66, 0.87, 0]} s={[0.34, 0.035, 0.3]} r={[0, 0.14, -0.08]} sh={false} />}
    {/* blanket over foot 62%, folded top edge; rumpled mounds vs flat made bed */}
    <Bx m={bl} p={[0.34, 0.68, 0]} s={[1.18, 0.13, 0.98]} />
    <Cy m={bl} p={[-0.26, 0.73, 0]} s={[0.07, 0.98, 0.07]} r={[Math.PI / 2, 0, 0]} sh={false} />
    {rumple && [[-0.05, 0.76, -0.18, 0.42], [0.3, 0.78, 0.14, 0.5], [0.62, 0.74, -0.1, 0.36]].map(([x, y, z, s], i) =>
      <Sp key={i} m={bl} p={[x, y, z]} s={[s, 0.11, 0.34]} sh={false} />)}
    {d.state === 'empty' && <>
      <Bx m={col(p.sheet)} p={[-0.34, 0.72, 0]} s={[0.42, 0.045, 0.94]} r={[0, 0, 0.1]} sh={false} />{/* sheet turned down */}
      <Bx m={col('#8a9296')} p={[0.62, 0.8, 0]} s={[0.52, 0.11, 0.72]} />{/* folded grey blanket */}
      <Bx m={col('#79838a')} p={[0.62, 0.875, 0]} s={[0.46, 0.05, 0.66]} sh={false} /></>}
    {d.shawl && <group position={[0.88, 0.78, 0.18]} rotation={[0, 0.12, 0]}>
      <Bx m={col(d.shawl)} p={[0, 0, 0]} s={[0.3, 0.07, 0.58]} sh={false} />
      {[-0.24, -0.12, 0, 0.12, 0.24].map((z) => <Tb key={z} a={[0.16, -0.02, z]} b={[0.2, -0.2, z]} r={0.008} m={col(d.shawl as string)} />)}
    </group>}
    {d.babyClothes && <group position={[0.72, 0.79, -0.3]}>
      <Bx m={col('#fbf4e2')} p={[0, 0.03, 0]} s={[0.3, 0.06, 0.26]} sh={false} />
      <Bx m={col('#b8d8c8')} p={[0.02, 0.09, 0]} s={[0.26, 0.06, 0.22]} r={[0, 0.16, 0]} sh={false} />
      <Bx m={col('#f2c8d0')} p={[-0.01, 0.15, 0]} s={[0.22, 0.06, 0.19]} r={[0, -0.1, 0]} sh={false} /></group>}
    {/* enamel plate + chart clipboard on the footboard, facing the aisle */}
    <Sg mat={plaque([[d.plate, 1, INK]], doc ? '#e2e0d0' : '#fbf2dc', doc ? '#55665c' : '#7a8c60')}
      p={[1.0, 0.94, 0]} ry={Math.PI / 2} w={hero ? 0.58 : 0.44} h={hero ? 0.29 : 0.22} />
    {d.clipboard && <group position={[1.02, 0.58, 0.24]} rotation={[0.08, Math.PI / 2, 0]}>
      <Bx m={col(p.wood)} p={[0, 0, -0.015]} s={[0.34, 0.44, 0.025]} sh={false} />
      <Pl m={clipboardMat(v)} p={[0, -0.015, 0.005]} s={[0.3, 0.39]} />
      <Bx m={col(p.brass)} p={[0, 0.22, 0.01]} s={[0.13, 0.05, 0.03]} sh={false} /></group>}
    {d.privacy && <group>{/* privacy curtain rail around the bay */}
      <Tb a={[-0.9, 2.18, 0.62]} b={[1.02, 2.18, 0.62]} r={0.016} m={col(p.brass)} />
      <Tb a={[1.02, 2.18, 0.62]} b={[1.02, 2.18, -0.62]} r={0.016} m={col(p.brass)} />
      <Cy m={col(p.iron)} p={[1.02, 1.09, 0.62]} s={[0.02, 2.18, 0.02]} sh={false} />
      {Array.from({length: 8}, (_, i) => <mesh key={i} geometry={TORUS} material={col(p.brass)}
        position={[-0.78 + i * 0.25, 2.16, 0.62]} scale={0.03} rotation={[0, Math.PI / 2, 0]} />)}
      {d.privacy === 'half'
        ? <group position={[0.45, 2.16, 0.63]} rotation={[0, Math.PI / 2, 0]}>
            <Curtain w={1.15} h={1.72} m={col(p.curtain, true)} mD={col(p.curtainD, true)} droop={0.22} /></group>
        : <group position={[-0.82, 2.16, 0.63]}>{/* tied open, floral tieback */}
            <Cy m={floralMat} p={[0, -0.8, 0]} s={[0.14, 1.6, 0.12]} tap />
            <mesh geometry={TORUS} material={col('#b84a5a')} position={[0, -1.05, 0.04]} scale={[0.13, 0.09, 0.09]} rotation={[Math.PI / 2.4, 0, 0]} />
          </group>}
    </group>}
  </group>;
};
const Stool: React.FC<{p: Pal; book?: boolean; mug?: 'cold' | 'steam' | null; flowers?: boolean; f?: number}> =
  ({p, book, mug, flowers, f = 0}) => (
  <group>
    <Cy m={col(p.wood)} p={[0, 0.46, 0]} s={[0.24, 0.05, 0.24]} />
    {[0.7, 2.2, 3.8, 5.3].map((a) => <Tb key={a} a={[Math.cos(a) * 0.17, 0.45, Math.sin(a) * 0.17]}
      b={[Math.cos(a) * 0.21, 0, Math.sin(a) * 0.21]} r={0.02} m={col(p.woodD)} />)}
    <mesh geometry={TORUS} material={col(p.woodD)} position={[0, 0.16, 0]} scale={0.19} rotation={[Math.PI / 2, 0, 0]} />
    {book && <group position={[0.02, 0.5, 0]} rotation={[0, 0.4, 0]}>
      <Bx m={col('#7a3a3a')} p={[0, 0.025, 0]} s={[0.24, 0.05, 0.32]} sh={false} />
      <Bx m={col('#f2ecd8')} p={[0.012, 0.028, 0]} s={[0.22, 0.04, 0.3]} sh={false} />
      <Bx m={col('#3a5a6a')} p={[-0.03, 0.075, 0.02]} s={[0.2, 0.045, 0.27]} r={[0, -0.22, 0]} sh={false} /></group>}
    {mug && <group position={[-0.05, 0.49, 0.04]}>
      <Cy m={col('#eef0ea')} p={[0, 0.055, 0]} s={[0.055, 0.11, 0.055]} tap sh={false} />
      <Cy m={col(mug === 'cold' ? '#cbbfa4' : '#8a5a34')} p={[0, 0.112, 0]} s={[0.048, 0.012, 0.048]} sh={false} />
      <mesh geometry={TORUS} material={col('#eef0ea')} position={[0.065, 0.055, 0]} scale={0.035} />
      {mug === 'steam' && [0, 1, 2].map((i) => { const t = ((f * 0.014 + i / 3) % 1);
        return <Sp key={i} m={basic('#ffffff', 0.4 * (1 - t))} p={[Math.sin(t * 7 + i) * 0.03, 0.16 + t * 0.3, 0]}
          s={[0.025 + t * 0.04, 0.05 + t * 0.06, 0.025]} sh={false} />; })}
    </group>}
    {flowers && <group position={[0.03, 0.49, -0.02]}><Flowers /></group>}
  </group>
);
const Slippers: React.FC<{neat: boolean; c: string}> = ({neat, c}) => (
  <group>
    <group position={[-0.09, 0.035, 0]} rotation={[0, neat ? 0.05 : 0.5, 0]}>
      <Sp m={col(c)} p={[0, 0, 0]} s={[0.075, 0.04, 0.15]} sh={false} />
      <Bx m={col('#e8dcc2')} p={[0, -0.028, 0]} s={[0.13, 0.02, 0.28]} sh={false} /></group>
    <group position={[0.1, neat ? 0.035 : 0.06, neat ? 0.01 : 0.09]} rotation={neat ? [0, -0.04, 0] : [0, -0.7, 2.75]}>
      <Sp m={col(c)} p={[0, 0, 0]} s={[0.075, 0.04, 0.15]} sh={false} />
      <Bx m={col('#e8dcc2')} p={[0, -0.028, 0]} s={[0.13, 0.02, 0.28]} sh={false} /></group>
  </group>
);
const Cradle: React.FC<{v: WardVariant; p: Pal; f: number}> = ({v, p, f}) => {
  const doc = v === 'doctors', rock = doc ? 0 : Math.sin(f * 0.11) * 0.085;
  return <group>
    {[-0.42, 0.42].map((z) => <group key={z}>{/* rocker stands */}
      <Tb a={[-0.34, 0.06, z]} b={[0, 0.0, z]} r={0.022} m={col(p.woodD)} />
      <Tb a={[0, 0.0, z]} b={[0.34, 0.06, z]} r={0.022} m={col(p.woodD)} />
      <Tb a={[-0.2, 0.03, z]} b={[0, 0.52, z]} r={0.02} m={col(p.wood)} />
      <Tb a={[0.2, 0.03, z]} b={[0, 0.52, z]} r={0.02} m={col(p.wood)} /></group>)}
    <group position={[0, 0.52, 0]} rotation={[0, 0, rock]}>
      <group position={[0, -0.52, 0]}>
        {/* wicker basket: tapered shell + woven bands + rim */}
        <Cy m={col(doc ? '#a88a62' : '#c09a68')} p={[0, 0.62, 0]} s={[0.34, 0.34, 0.52]} tap />
        {[0.5, 0.62, 0.74].map((y) => <mesh key={y} geometry={TORUS} material={col(p.woodD)}
          position={[0, y, 0]} scale={[0.31 + (y - 0.5) * 0.22, 0.47 + (y - 0.5) * 0.22, 1]} rotation={[Math.PI / 2, 0, 0]} />)}
        {Array.from({length: 10}, (_, i) => { const a = (i / 10) * Math.PI * 2;
          return <Tb key={i} a={[Math.cos(a) * 0.24, 0.46, Math.sin(a) * 0.38]}
            b={[Math.cos(a) * 0.36, 0.8, Math.sin(a) * 0.54]} r={0.011} m={col(p.wood)} />; })}
        <Sp m={col(doc ? '#d8d8ce' : '#fbf4e2')} p={[0, 0.8, 0]} s={[0.3, 0.09, 0.46]} sh={false} />{/* bedding */}
        <Sp m={col(doc ? '#b9c2c4' : '#b8d8c8')} p={[0, 0.85, 0.1]} s={[0.24, 0.09, 0.32]} sh={false} />{/* baby bundle */}
        <Sp m={col('#f6d8b8')} p={[0, 0.9, -0.26]} s={[0.085, 0.085, 0.085]} sh={false} />{/* tiny face */}
        <Sp m={col('#f6d8b8')} p={[0.14, 0.9, -0.05]} s={[0.04, 0.04, 0.04]} sh={false} />{/* fist */}
        <mesh geometry={ARCH} material={col(p.wood)} position={[0, 0.78, -0.44]} scale={[0.34, 0.34, 1]} />{/* hood hoop */}
      </group>
    </group>
    {!doc && [-1, 1].map((s) => <mesh key={s} geometry={ARCH} material={basic('#b84a5a', 0.55)}
      position={[s * 0.52, 0.3, 0]} scale={[0.2, 0.2, 1]} rotation={[0, Math.PI / 2, s > 0 ? 0.5 : Math.PI - 0.5]} />)}{/* motion arcs */}
  </group>;
};
const Bottle: React.FC<{word: string; tint: string; glass: string; h?: number}> = ({word, tint, glass, h = 0.34}) => (
  <group>
    <Cy m={col(glass)} p={[0, h / 2, 0]} s={[0.075, h, 0.075]} />
    <Cy m={col(glass)} p={[0, h + 0.045, 0]} s={[0.032, 0.1, 0.032]} tap sh={false} />
    <Cy m={col('#c8a878')} p={[0, h + 0.11, 0]} s={[0.034, 0.045, 0.034]} sh={false} />{/* cork */}
    <Pl m={labelMat(word, tint)} p={[0, h * 0.52, 0.078]} s={[0.13, 0.17]} />
  </group>
);
const Candle: React.FC<{v: WardVariant; f: number}> = ({v, f}) => {
  const doc = v === 'doctors';
  flameMat.opacity = 0.82 + Math.sin(f * 0.7) * 0.13;
  return <group>
    <Cy m={col('#8a713f')} p={[0, 0.015, 0]} s={[0.085, 0.03, 0.085]} sh={false} />
    <Cy m={col('#f2ecd8')} p={[0, 0.11, 0]} s={[0.032, 0.17, 0.032]} sh={false} />
    <Sp m={col('#e8dfc8')} p={[0.03, 0.16, 0.01]} s={[0.014, 0.05, 0.014]} sh={false} />{/* wax drip */}
    {doc ? <group>{/* snuffed: black wick + animated smoke curl */}
      <Tb a={[0, 0.195, 0]} b={[0.012, 0.23, 0]} r={0.005} m={col(INK)} />
      {Array.from({length: 7}, (_, i) => { const t = i / 6, drift = Math.sin(f * 0.05 + t * 5) * 0.05 * t;
        return <Sp key={i} m={basic('#9aa29c', 0.5 - t * 0.38)}
          p={[0.02 + drift + t * 0.1, 0.26 + t * 0.42, Math.cos(f * 0.04 + t * 4) * 0.03 * t]}
          s={[0.02 + t * 0.055, 0.045 + t * 0.05, 0.02 + t * 0.04]} sh={false} />; })}
    </group> : <group>{/* lit in glass chimney, daytime-trimmed */}
      <Cy m={glassMat} p={[0, 0.24, 0]} s={[0.055, 0.24, 0.055]} tap sh={false} />
      <Sp m={flameMat} p={[0, 0.245 + Math.sin(f * 0.7) * 0.006, 0]} s={[0.02, 0.045, 0.02]} sh={false} />
      <Sp m={basic('#fff2c0', 0.9)} p={[0, 0.232, 0]} s={[0.011, 0.024, 0.011]} sh={false} />
    </group>}
  </group>;
};
const Lamp: React.FC<{v: WardVariant; p: Pal; f: number; gutter?: boolean}> = ({v, p, f, gutter}) => {
  const doc = v === 'doctors';
  if (gutter) gutterMat.opacity = 0.14 + Math.max(0, Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1)) * 0.55;
  return <group>
    {Array.from({length: 6}, (_, i) => <mesh key={i} geometry={TORUS} material={col(p.iron)}
      position={[0, -i * 0.11, 0]} scale={0.04} rotation={[0, (i % 2) * Math.PI / 2, 0]} />)}{/* chain links */}
    <mesh geometry={CONE} material={col(doc ? '#5c665e' : p.brass)} position={[0, -0.78, 0]} scale={[0.34, 0.24, 0.34]} castShadow />
    <Cy m={col(doc ? '#4a524c' : '#a8843c')} p={[0, -0.62, 0]} s={[0.07, 0.12, 0.07]} tap sh={false} />
    <Sp m={gutter ? gutterMat : basic(doc ? '#8d968a' : '#e8dcc0', doc ? 0.85 : 0.95)}
      p={[0, -0.92, 0]} s={[0.075, 0.1, 0.075]} sh={false} />
    <mesh geometry={TORUS} material={col(doc ? '#5c665e' : p.brass)} position={[0, -1.02, 0]} scale={0.09} />
  </group>
};

const Desk: React.FC<{v: WardVariant; p: Pal; f: number}> = ({v, p, f}) => {
  const doc = v === 'doctors';
  return <group>
    <Bx m={col(p.wood)} p={[0, 0.44, 0]} s={[1.5, 0.8, 0.72]} />
    <Bx m={col(p.woodD)} p={[0, 0.875, 0]} s={[1.62, 0.07, 0.84]} />{/* worn / polished top */}
    {[-0.48, 0, 0.48].map((x) => <group key={x}>{/* drawer fronts + knobs */}
      <Bx m={col(p.woodD)} p={[x, 0.58, 0.375]} s={[0.4, 0.34, 0.03]} sh={false} />
      <Sp m={col(p.brass)} p={[x, 0.58, 0.41]} s={[0.03, 0.03, 0.03]} sh={false} /></group>)}
    <Bx m={col(p.woodD)} p={[0, 0.16, 0.375]} s={[1.34, 0.2, 0.03]} sh={false} />
    {/* open ledger: ruled entries + red marks (doctors) / blue ticks (midwives) */}
    <group position={[-0.28, 0.925, 0.1]} rotation={[0, 0.14, 0]}>
      <Bx m={col('#6a4632')} p={[0, 0, 0]} s={[0.62, 0.035, 0.44]} sh={false} />
      <Pl m={ledgerMat(v)} p={[0, 0.025, 0]} s={[0.58, 0.4]} r={[-Math.PI / 2, 0, 0]} /></group>
    <group position={[0.42, 0.91, -0.2]}><Bottle word="CHLORINA" tint="#3a6a5a" glass={doc ? '#7a9a8a' : '#8ab8a0'} /></group>
    <group position={[0.64, 0.91, -0.14]}><Bottle word="CAMPHOR" tint="#8a5a2c" glass={doc ? '#a89a7a' : '#c8b088'} h={0.29} /></group>
    <group position={[0.18, 0.91, 0.22]}>{/* brass hand-bell */}
      <mesh geometry={CONE} material={col(p.brass)} position={[0, 0.055, 0]} scale={[0.085, 0.11, 0.085]} castShadow />
      <Sp m={col(p.brass)} p={[0, 0.125, 0]} s={[0.028, 0.028, 0.028]} sh={false} />
      {!doc && <Sp m={basic('#fff2c0', 0.85)} p={[-0.03, 0.07, 0.05]} s={[0.018, 0.03, 0.012]} sh={false} />}</group>
    <group position={[-0.68, 0.91, -0.18]}>{/* inkwell + pen */}
      <Cy m={col(p.iron)} p={[0, 0.035, 0]} s={[0.055, 0.07, 0.055]} sh={false} />
      <Cy m={col(p.brass)} p={[0, 0.075, 0]} s={[0.04, 0.015, 0.04]} sh={false} />
      <Tb a={[0.02, 0.07, 0]} b={[0.26, 0.1, -0.08]} r={0.009} m={col(p.woodD)} />
      <Sp m={col(p.brass)} p={[0.27, 0.1, -0.085]} s={[0.018, 0.018, 0.018]} sh={false} /></group>
    <group position={[0.52, 0.93, 0.24]} rotation={[0, -0.5, 0]}>{/* Pinard horn + thermometer case */}
      <Cy m={col(p.wood)} p={[0, 0.05, 0]} s={[0.055, 0.16, 0.055]} r={[Math.PI / 2.3, 0, 0]} tap sh={false} />
      <Bx m={col('#5a3e24')} p={[-0.22, 0.02, 0.05]} s={[0.24, 0.04, 0.07]} sh={false} />
      <Bx m={col(p.brass)} p={[-0.22, 0.045, 0.05]} s={[0.05, 0.015, 0.075]} sh={false} /></group>
    {doc
      ? <group position={[-0.62, 0.91, 0.24]}><Candle v={v} f={f} /></group> /* snuffed, smoke curl */
      : <group position={[-0.66, 0.91, -0.02]}>{/* folded white linen stack + lit candle */}
          {[0, 1, 2].map((i) => <Bx key={i} m={col(i % 2 ? '#f2e8d2' : '#fbf4e2')}
            p={[0, 0.045 + i * 0.085, 0]} s={[0.42 - i * 0.03, 0.08, 0.34]} r={[0, (i - 1) * 0.07, 0]} sh={false} />)}
          <group position={[0.02, 0.28, -0.24]}><Candle v={v} f={f} /></group></group>}
    {doc && <group position={[0.05, 0.925, -0.26]} rotation={[0, -0.3, 0]}>{/* loose death notes */}
      <Bx m={col('#e6e2d2')} p={[0, 0.012, 0]} s={[0.34, 0.024, 0.44]} sh={false} />
      <Pl m={clipboardMat(v)} p={[0, 0.028, 0]} s={[0.3, 0.4]} r={[-Math.PI / 2, 0, 0]} /></group>}
  </group>
};
const ScreenDivider: React.FC<{v: WardVariant; p: Pal}> = ({v, p}) => {
  const doc = v === 'doctors';
  return <group>{[-0.52, 0, 0.52].map((x, i) => (
    <group key={x} position={[x, 0, i === 1 ? 0.1 : 0]} rotation={[0, (i - 1) * (doc ? 0.5 : 0.34), doc && i === 2 ? 0.045 : 0]}>
      <Bx m={col(p.wood)} p={[0, 0.92, 0]} s={[0.54, 1.84, 0.045]} />
      <Pl m={doc ? col('#b9bcae', true) : floralMat} p={[0, 0.95, 0.035]} s={[0.44, 1.62]} />
      <Pl m={doc ? col('#a8ab9c', true) : floralMat} p={[0, 0.95, -0.035]} s={[0.44, 1.62]} r={[0, Math.PI, 0]} />
      {[-0.2, 0.2].map((dx) => <Cy key={dx} m={col(p.woodD)} p={[dx, 0.05, 0]} s={[0.035, 0.1, 0.035]} sh={false} />)}
    </group>))}</group> // doctors: one panel askew; midwives: straight, floral
};
const CoatHooks: React.FC<{v: WardVariant; p: Pal}> = ({v, p}) => {
  const doc = v === 'doctors';
  return <group>
    <Bx m={col(p.wood)} p={[0, 0, 0]} s={[1.25, 0.14, 0.05]} sh={false} />
    {[-0.45, -0.15, 0.15, 0.45].map((x) => <group key={x}>
      <Tb a={[x, 0, 0.03]} b={[x, 0.07, 0.14]} r={0.014} m={col(p.brass)} />
      <Sp m={col(p.brass)} p={[x, 0.08, 0.15]} s={[0.028, 0.028, 0.028]} sh={false} /></group>)}
    {doc ? <>
      <group position={[-0.32, -0.02, 0.1]}>{/* student coat */}
        <Cy m={col('#3c4650')} p={[0, -0.48, 0]} s={[0.24, 0.92, 0.13]} tap />
        {[-1, 1].map((s) => <Tb key={s} a={[s * 0.2, -0.18, 0]} b={[s * 0.3, -0.72, 0.03]} r={0.055} m={col('#343e46')} />)}
        <Bx m={col('#e8e4d4')} p={[0, -0.3, 0.12]} s={[0.16, 0.4, 0.03]} sh={false} /></group>
      <group position={[0.3, -0.02, 0.1]}>{/* hanging apron */}
        <Bx m={col('#d8d8ce')} p={[0, -0.42, 0]} s={[0.42, 0.8, 0.04]} sh={false} />
        <Bx m={col('#c4c6ba')} p={[0, -0.55, 0.035]} s={[0.24, 0.24, 0.02]} sh={false} />
        <Tb a={[-0.14, -0.02, 0]} b={[0, 0.1, 0]} r={0.012} m={col('#d8d8ce')} />
        <Tb a={[0.14, -0.02, 0]} b={[0, 0.1, 0]} r={0.012} m={col('#d8d8ce')} /></group>
    </> : <>
      {[-0.34, 0.02].map((x, i) => <group key={x} position={[x, -0.02, 0.1]}>{/* shawls */}
        <Bx m={col(i ? '#c97a84' : '#7a9a8a')} p={[0, -0.4, 0]} s={[0.36, 0.76, 0.05]} r={[0, 0, i ? 0.05 : -0.04]} sh={false} />
        {[-0.14, -0.05, 0.05, 0.14].map((dx) => <Tb key={dx} a={[dx, -0.78, 0.02]} b={[dx, -0.94, 0.02]} r={0.008}
          m={col(i ? '#c97a84' : '#7a9a8a')} />)}</group>)}
      <group position={[0.42, -0.02, 0.1]}>{/* midwife's spare apron */}
        <Bx m={col('#fbf4e2')} p={[0, -0.42, 0]} s={[0.42, 0.8, 0.04]} sh={false} />
        <Bx m={col('#efe0c4')} p={[0, -0.55, 0.035]} s={[0.24, 0.24, 0.02]} sh={false} /></group>
    </>}
  </group>
};
const WashStand: React.FC<{v: WardVariant; p: Pal}> = ({v, p}) => {
  const doc = v === 'doctors';
  return <group>
    <Bx m={col(p.wood)} p={[0, 0.82, 0]} s={[0.78, 0.06, 0.58]} />
    {[-0.32, 0.32].map((x) => [-0.22, 0.22].map((z) =>
      <Cy key={`${x}_${z}`} m={col(p.woodD)} p={[x, 0.4, z]} s={[0.028, 0.8, 0.028]} />))}
    <Bx m={col(p.woodD)} p={[0, 0.18, 0]} s={[0.68, 0.04, 0.48]} sh={false} />
    <group position={[-0.18, 0.85, 0]}>{/* wash jug */}
      <Sp m={col(doc ? '#d4d8d2' : '#f4f6f0')} p={[0, 0.16, 0]} s={[0.16, 0.19, 0.16]} />
      <Cy m={col(doc ? '#d4d8d2' : '#f4f6f0')} p={[0, 0.36, 0]} s={[0.09, 0.12, 0.09]} tap sh={false} />
      <mesh geometry={TORUS} material={col(doc ? '#c0c6c0' : '#e2e8e0')} position={[0.17, 0.24, 0]} scale={0.09} />
      <Tb a={[-0.12, 0.3, 0]} b={[-0.24, 0.4, 0]} r={0.028} m={col(doc ? '#d4d8d2' : '#f4f6f0')} /></group>
    <group position={[0.24, 0.85, 0.05]}>{/* bowl, water sparkle in midwives' */}
      <Cy m={col(doc ? '#c8cec8' : '#eef2ea')} p={[0, 0.07, 0]} s={[0.19, 0.14, 0.19]} tap />
      <Cy m={basic(doc ? '#7c8a8c' : '#a8d0e0', 0.9)} p={[0, 0.145, 0]} s={[0.165, 0.015, 0.165]} sh={false} />
      {!doc && [[-0.07, 0.03], [0.05, -0.05], [0.1, 0.07]].map(([x, z], i) =>
        <Sp key={i} m={basic('#ffffff', 0.95)} p={[x, 0.16, z]} s={[0.02, 0.008, 0.02]} sh={false} />)}</group>
    <Bx m={col(doc ? '#c9cabe' : '#fbf4e2')} p={[0.05, 0.62, 0.31]} s={[0.3, 0.42, 0.035]} r={[0.06, 0, 0]} sh={false} />{/* towel */}
    <Cy m={col(p.brass)} p={[-0.15, 0.24, 0]} s={[0.14, 0.12, 0.14]} tap sh={false} />{/* ewer below */}
  </group>
};
const Cat: React.FC<{f: number}> = ({f}) => { // midwives only: asleep on the runner edge
  const breathe = 1 + Math.sin(f * 0.06) * 0.03, tail = Math.sin(f * 0.09) * 0.06;
  return <group>
    <Sp m={col('#8a7a6a')} p={[0, 0.11, 0]} s={[0.3 * breathe, 0.13 * breathe, 0.24]} />
    <Sp m={col('#9a8a76')} p={[0.24, 0.13, 0.1]} s={[0.13, 0.11, 0.12]} />
    {[-0.06, 0.06].map((dz) => <Cy key={dz} m={col('#8a7a6a')} p={[0.22, 0.25, 0.1 + dz]}
      s={[0.045, 0.09, 0.045]} r={[dz * 2, 0, -0.15]} tap sh={false} />)}
    <Sp m={col('#e8c8c0')} p={[0.35, 0.1, 0.1]} s={[0.045, 0.035, 0.05]} sh={false} />
    {[-0.03, 0.05].map((dz) => <Tb key={dz} a={[0.33, 0.16, 0.1 + dz]} b={[0.38, 0.155, 0.1 + dz]} r={0.006} m={col(INK)} />)}
    <Tb a={[-0.26, 0.08, -0.08]} b={[-0.42, 0.06, 0.08]} r={0.032} m={col('#7a6a5a')} />
    <Tb a={[-0.42, 0.06, 0.08]} b={[-0.3, 0.07 + tail, 0.26]} r={0.026} m={col('#8a7a6a')} />
    <Sp m={col('#6a5a4a')} p={[-0.3, 0.07 + tail, 0.26]} s={[0.04, 0.035, 0.04]} sh={false} />
    {[0.16, -0.05].map((x) => <Sp m={col('#9a8a76')} p={[x, 0.045, 0.22]} s={[0.09, 0.04, 0.06]} sh={false} />)}
    <Sp m={basic('#ffffff', 0.55)} p={[0.48, 0.34 + Math.sin(f * 0.06) * 0.03, 0.1]} s={[0.035, 0.05, 0.02]} sh={false} />
  </group>
};

export type WardProps = {f?: number; position?: V3; rotationY?: number};
const Ward: React.FC<{v: WardVariant} & WardProps> = ({v, f = 0, position = [0, 0, 0], rotationY = 0}) => {
  const doc = v === 'doctors', p = PAL[v];
  const beds: (BedDress & {side: number; z: number; hero?: boolean})[] = doc ? [
    {plate: 'BED 1', side: -1, z: 1.55, state: 'empty', blanket: '#7c8a94', stripe: '#5f6e78', pillows: 1},
    {plate: 'BED 4', side: -1, z: -1.75, hero: true, state: 'fever', blanket: '#6e7c88', stripe: '#54626e', pillows: 1, dampCloth: true, clipboard: true},
    {plate: 'BED 2', side: -1, z: -5.05, state: 'turned', blanket: '#7c8478', stripe: '#a8b0a8', pillows: 1, privacy: 'half'},
    {plate: 'BED 6', side: -1, z: -8.35, state: 'made', blanket: '#808a90', pillows: 1},
    {plate: 'BED 7', side: 1, z: -1.75, hero: true, state: 'made', blanket: '#74828c', stripe: '#5c6a74', pillows: 1, clipboard: true, shawl: '#8a7a6a'},
    {plate: 'BED 9', side: 1, z: -5.05, state: 'turned', blanket: '#6e7a72', stripe: '#98a29a', pillows: 1},
    {plate: 'BED 11', side: 1, z: -8.35, state: 'made', blanket: '#7c8a94', pillows: 1},
  ] : [
    {plate: 'BED 1', side: -1, z: 1.55, state: 'sitting', blanket: '#c97a84', stripe: '#f2e3c2', pillows: 2, shawl: '#f2e3c2', babyClothes: true},
    {plate: 'BED 4', side: -1, z: -1.75, hero: true, state: 'sitting', blanket: '#d88a92', stripe: '#fbf2dc', pillows: 2, shawl: '#f6ecd4', clipboard: true, babyClothes: true},
    {plate: 'BED 2', side: -1, z: -5.05, state: 'sitting', blanket: '#e8d8b8', stripe: '#c97a84', pillows: 2, privacy: 'tied'},
    {plate: 'BED 6', side: -1, z: -8.35, state: 'made', blanket: '#b8c8a8', stripe: '#f2e3c2', pillows: 2},
    {plate: 'BED 7', side: 1, z: -1.75, hero: true, state: 'sitting', blanket: '#f0dfc0', stripe: '#d88a92', pillows: 2, clipboard: true, shawl: '#c97a84'},
    {plate: 'BED 9', side: 1, z: -5.05, state: 'sitting', blanket: '#a8c0a0', stripe: '#fbf2dc', pillows: 2},
    {plate: 'BED 11', side: 1, z: -8.35, state: 'made', blanket: '#e8c8c8', stripe: '#fbf2dc', pillows: 2},
  ];
  const dust = Array.from({length: 38}, (_, i) => { const r = rnd(100 + i * 7)();
    return {x: -3.1 + r * 3.4, y: 0.7 + ((i * 37) % 10) / 10 * 2.6, z: 2.2 - ((i * 53) % 12) * 0.95, s: 0.012 + (i % 4) * 0.006}; });
  return <group position={position} rotation={[0, rotationY, 0]}>
    {/* ---- shell: floor, walls, wainscot, picture rail, skirting ---- */}
    <Pl m={floorMat(v)} p={[0, 0, -3.9]} s={[7.2, 14.2]} r={[-Math.PI / 2, 0, 0]} />
    <Bx m={col(p.wall)} p={[-3.64, 1.95, -3.9]} s={[0.1, 3.9, 14.2]} sh={false} />
    <Bx m={col(p.wallD)} p={[3.64, 1.95, -3.9]} s={[0.1, 3.9, 14.2]} sh={false} />
    <Bx m={col(p.wall)} p={[-2.19, 1.95, -11.04]} s={[2.82, 3.9, 0.1]} sh={false} />
    <Bx m={col(p.wall)} p={[1.99, 1.95, -11.04]} s={[3.22, 3.9, 0.1]} sh={false} />
    <Bx m={col(p.wall)} p={[-0.2, 3.22, -11.04]} s={[1.16, 1.36, 0.1]} sh={false} />
    {[-1, 1].map((s) => <group key={s}>
      <Bx m={col(p.wains)} p={[s * 3.56, 0.66, -3.9]} s={[0.07, 1.32, 14.2]} sh={false} />
      <Bx m={col(p.wainsD)} p={[s * 3.53, 1.35, -3.9]} s={[0.1, 0.07, 14.2]} sh={false} />
      <Bx m={col(p.wainsD)} p={[s * 3.54, 0.07, -3.9]} s={[0.09, 0.14, 14.2]} sh={false} />
      {Array.from({length: 8}, (_, i) => <Bx key={i} m={col(p.wainsD)} p={[s * 3.52, 0.66, 2.4 - i * 1.78]}
        s={[0.035, 1.08, 0.07]} sh={false} />)}
      <Bx m={col(p.wallD)} p={[s * 3.55, 3.08, -3.9]} s={[0.06, 0.06, 14.2]} sh={false} />{/* picture rail */}
      {[1.1, -2.4, -5.9].map((z) => <Bx key={z} m={basic(doc ? '#5c665e' : '#c8b088', doc ? 0.5 : 0.35)}
        p={[s * 3.51, 1.52, z]} s={[0.02, 0.09, 0.62]} sh={false} />)}{/* hand-height scuffs */}
    </group>)}
    <Bx m={col(p.wains)} p={[-2.19, 0.66, -10.96]} s={[2.82, 1.32, 0.07]} sh={false} />
    <Bx m={col(p.wains)} p={[1.99, 0.66, -10.96]} s={[3.22, 1.32, 0.07]} sh={false} />
    {/* ---- barrel vault: curved strips + rib arcs ---- */}
    {Array.from({length: 13}, (_, i) => { const x = -3.48 + i * 0.58, a = (x / 3.6) * 1.35;
      const y = 3.9 + 0.78 * Math.cos(a), slope = Math.atan(-0.78 * Math.sin(a) * 1.35 / 3.6);
      return <Bx key={i} m={col(i % 2 ? p.vault : p.wallD)} p={[x, y, -3.9]} s={[0.62, 0.05, 14.2]} r={[0, 0, slope]} sh={false} />; })}
    {[2.9, -0.7, -4.0, -7.3, -10.5].map((z) => <mesh key={z} geometry={ARCH} material={col(p.wallD)}
      position={[0, 3.88, z]} scale={[3.58, 0.84, 1]} />)}
    {doc && <group>{/* cobweb, vault corner back-right */}
      {[0, 0.5, 1.0, 1.5].map((a) => <Tb key={a} a={[3.55, 3.85, -10.9]}
        b={[3.55 - Math.cos(a) * 0.85, 3.85 - Math.sin(a) * 0.85, -10.88]} r={0.004} m={col('#d8dcd4')} />)}
      {[0.3, 0.55, 0.8].map((r) => <Tb key={r} a={[3.55 - r, 3.85, -10.88]} b={[3.55, 3.85 - r, -10.88]} r={0.004} m={col('#d8dcd4')} />)}
    </group>}
    {/* ---- windows (left wall) + damp stains / sun ---- */}
    {SET_B_LAYOUT.windows.z.map((z, i) => <group key={z} position={[-3.56, 1.45, z]} rotation={[0, Math.PI / 2, 0]}>
      <WindowUnit v={v} p={p} f={f + i * 17} open={!doc && i === 1} plant={i < 3} /></group>)}
    {doc && SET_B_LAYOUT.windows.z.map((z) => <Pl key={z} m={basic('#6a7a6e', 0.4)}
      p={[-3.51, 1.05, z]} s={[1.5, 0.85]} r={[0, Math.PI / 2, 0]} />)}
    {!doc && [-0.85, -2.05].map((z) => <group key={z}>{/* raking sun shafts + floor pools */}
      <Pl m={basic('#ffdf9e', 0.08)} p={[-1.95, 1.72, z + 0.25]} s={[4.1, 1.3]} r={[0, 0.1, -0.68]} />
      <Pl m={basic('#ffe9b8', 0.05)} p={[-1.8, 1.5, z + 0.62]} s={[3.8, 0.85]} r={[0, -0.08, -0.68]} />
      <mesh geometry={CIRC} material={basic('#ffdf9e', 0.34)} position={[-0.75, 0.02, z + 0.75]}
        scale={[1.25, 0.62, 1]} rotation={[-Math.PI / 2, 0, 0.35]} /></group>)}
    {doc && <Pl m={basic('#cfe0da', 0.08)} p={[-1.95, 1.72, -1.5]} s={[4.1, 1.3]} r={[0, 0.1, -0.68]} />}
    {!doc && [0, 1].map((i) => { const t = ((f * 0.004 + i * 0.47) % 1); // birds past the glass
      return <group key={i} position={[-3.48, 2.95 - i * 0.34 + Math.sin(f * 0.12 + i * 2) * 0.05, 2.4 - t * 7]}>
        {[-1, 1].map((s) => <Tb key={s} a={[0, 0, 0]} b={[0, 0.07 + Math.sin(f * 0.55 + i) * 0.05, s * 0.16]} r={0.012} m={col(INK)} />)}
      </group>; })}
    {/* ---- columns between bays ---- */}
    {[-1, 1].flatMap((s) => [-0.1, -3.4, -6.7].map((z) => (
      <group key={`${s}_${z}`} position={[s * 1.62, 0, z]}>
        <Cy m={col(p.column)} p={[0, 1.95, 0]} s={[0.105, 3.9, 0.105]} />
        <Bx m={col(p.column)} p={[0, 0.14, 0]} s={[0.34, 0.28, 0.34]} />
        <Cy m={col(p.wallD)} p={[0, 3.62, 0]} s={[0.19, 0.22, 0.19]} tap />
        <Bx m={col(p.column)} p={[0, 3.82, 0]} s={[0.4, 0.16, 0.4]} />
        {[0.6, 2.2, 3.8, 5.4].map((a) => <Tb key={a} a={[Math.cos(a) * 0.108, 0.35, Math.sin(a) * 0.108]}
          b={[Math.cos(a) * 0.108, 3.5, Math.sin(a) * 0.108]} r={0.011} m={col(p.wallD)} />)}{/* fluting */}
        {doc && [[0.09, 1.1, 0.05], [-0.06, 2.3, 0.09], [0.04, 0.55, -0.09]].map(([x, y, zz], i) =>
          <Bx key={i} m={col('#8d968a')} p={[x, y, zz]} s={[0.07, 0.14, 0.05]} sh={false} />)}{/* chipped paint */}
      </group>)))}
    {/* ---- hanging oil lamps (doctors: 2 unlit, 1 guttering; midwives: polished, daylight-off) ---- */}
    {[1.2, -3.2, -7.6].map((z, i) => <group key={z} position={[0, 4.52, z]}>
      <Lamp v={v} p={p} f={f} gutter={doc && i === 1} /></group>)}
    {/* ---- beds + per-bay dressing (never cloned: blanket/pillows/stool/slippers/shawl rotate by bay) ---- */}
    {beds.map((b) => <group key={b.plate} position={[b.side * 2.5, 0, b.z]} rotation={[0, b.side < 0 ? 0 : Math.PI, 0]}>
      <Bed v={v} p={p} d={b} hero={b.hero} /></group>)}
    <group position={[-2.28, 0, -0.52]}><Stool p={p} mug={doc ? 'cold' : 'steam'} f={f} /></group>
    <group position={[2.28, 0, -0.52]}><Stool p={p} book={!doc} flowers={!doc} mug={doc ? 'cold' : null} f={f} /></group>
    <group position={[-2.28, 0, 2.78]}><Stool p={p} flowers={!doc} book={doc} /></group>
    <group position={[2.28, 0, -3.78]}><Stool p={p} book={!doc} mug={doc ? null : 'steam'} f={f} /></group>
    <group position={[-1.95, 0, -0.62]} rotation={[0, 0.4, 0]}><Slippers neat={!doc} c={doc ? '#6a6e72' : '#c97a84'} /></group>
    <group position={[1.95, 0, -2.85]} rotation={[0, -0.3, 0]}><Slippers neat={!doc} c={doc ? '#5c665e' : '#7a9a8a'} /></group>
    <group position={[-1.98, 0, -2.95]}><Cradle v={v} p={p} f={f} /></group>
    {doc && <group position={[2.5, 0, -0.95]}>{/* chamber pot discreet under BED 7 */}
      <Cy m={col('#d4d8d2')} p={[0, 0.11, 0]} s={[0.17, 0.22, 0.17]} tap />
      <mesh geometry={TORUS} material={col('#c0c6c0')} position={[0.18, 0.14, 0]} scale={0.07} /></group>}
    {doc && <group position={[2.3, 0, -6.15]} rotation={[0, -0.5, 0]}>{/* chair, shawl dropped over back */}
      <Bx m={col(p.wood)} p={[0, 0.46, 0]} s={[0.46, 0.05, 0.44]} />
      {[-0.19, 0.19].map((x) => [-0.18, 0.18].map((z) =>
        <Cy key={`${x}_${z}`} m={col(p.woodD)} p={[x, 0.23, z]} s={[0.024, 0.46, 0.024]} />))}
      {[-0.19, 0.19].map((x) => <Cy key={x} m={col(p.wood)} p={[x, 0.78, -0.2]} s={[0.024, 0.68, 0.024]} />)}
      <Bx m={col(p.wood)} p={[0, 1.02, -0.2]} s={[0.44, 0.09, 0.04]} sh={false} />
      <Bx m={col('#7a6a72')} p={[0.05, 0.82, -0.2]} s={[0.34, 0.52, 0.06]} r={[0.1, 0, 0.14]} sh={false} /></group>}
    {/* ---- desk, screen, hooks, wash stand ---- */}
    <group position={SET_B_LAYOUT.desk.centre as unknown as V3} rotation={[0, SET_B_LAYOUT.desk.ry, 0]}>
      <Desk v={v} p={p} f={f} /></group>
    <group position={[3.02, 0, 0.6]} rotation={[0, Math.PI / 2 + 0.18, 0]}><ScreenDivider v={v} p={p} /></group>
    <group position={[3.52, 2.05, -7.0]} rotation={[0, -Math.PI / 2, 0]}><CoatHooks v={v} p={p} /></group>
    <group position={SET_B_LAYOUT.washStand.centre as unknown as V3} rotation={[0, 0.35, 0]}>
      <WashStand v={v} p={p} /></group>
    {doc
      ? <mesh geometry={CIRC} material={basic('#4a4238', 0.45)} position={[-2.7, 0.015, 2.15]}
          scale={[0.62, 0.42, 1]} rotation={[-Math.PI / 2, 0, 0.4]} /> /* splash-darkened boards */
      : <group position={[0.92, 0, 0.95]} rotation={[0, 0.5, 0]}><Cat f={f} /></group>}
    {/* ---- floor dressing: worn path (doctors) vs striped runner (midwives) ---- */}
    {doc
      ? <Pl m={basic('#c9bfa8', 0.26)} p={[0, 0.012, -3.6]} s={[1.75, 12.6]} r={[-Math.PI / 2, 0, 0]} />
      : <Pl m={runnerMat} p={[0, 0.015, -3.6]} s={[1.5, 12.6]} r={[-Math.PI / 2, 0, 0]} />}
    {/* ---- back wall: clinic sign, door + fanlight, silence, hero tally ---- */}
    <Sg mat={plaque(doc
        ? [['FIRST MATERNITY CLINIC', 1.15], ['Prof. Klein — Division I', 0.62, '#5a5244']]
        : [['SECOND MATERNITY CLINIC', 1.15], ['The Midwives — Division II', 0.62, '#5a5244']],
        doc ? '#e2e0d0' : '#fbf2dc', doc ? '#43534a' : '#7a8c60')}
      p={SET_B_LAYOUT.clinicSign.centre as unknown as V3} w={3.3} h={0.62} />
    <Sg mat={tallyMat(v)} p={SET_B_LAYOUT.tally.centre as unknown as V3} w={2.05} h={2.3} />
    <Sg mat={plaque([['SILENCE', 1.1], ['Ruhe', 0.6, '#5a5244']], doc ? '#e2e0d0' : '#fbf2dc', doc ? '#43534a' : '#7a8c60')}
      p={[-1.95, 2.82, -10.9]} w={1.05} h={0.55} />
    {!doc && <group position={[-1.32, 2.98, -10.84]}><Flowers jar={false} /></group>}{/* pinned flower softens it */}
    <group>{/* arched back door */}
      <Bx m={col(p.woodD)} p={[-0.82, 1.28, -10.94]} s={[0.12, 2.56, 0.1]} sh={false} />
      <Bx m={col(p.woodD)} p={[0.42, 1.28, -10.94]} s={[0.12, 2.56, 0.1]} sh={false} />
      <mesh geometry={ARCH} material={col(p.woodD)} position={[-0.2, 2.56, -10.94]} scale={[0.62, 0.62, 1]} />
      <mesh geometry={HALF} material={basic(doc ? '#9aa89e' : '#ffe2a8', doc ? 0.9 : 0.95)}
        position={[-0.2, 2.56, -10.97]} scale={[0.56, 0.56, 1]} />
      {[-0.2].map((x) => <Bx key={x} m={col(p.woodD)} p={[x, 2.82, -10.94]} s={[0.045, 0.56, 0.05]} sh={false} />)}
      <Sg mat={plaque([[doc ? 'I' : 'II', 1]], doc ? '#e2e0d0' : '#fbf2dc', p.woodD)}
        p={[-0.2, 2.78, -10.9]} w={0.34} h={0.3} />
      <group position={[-0.75, 0, -10.93]} rotation={[0, doc ? 0 : -0.3, 0]}>{/* midwives: open a crack */}
        <Bx m={col(doc ? '#4a5a50' : '#5a7a4e')} p={[0.55, 1.26, 0]} s={[1.1, 2.52, 0.07]} />
        {[0.62, 1.28, 1.94].map((y) => <Bx key={y} m={col(doc ? '#3e4e44' : '#4e6a42')}
          p={[0.55, y, 0.05]} s={[0.82, 0.52, 0.03]} sh={false} />)}
        <Sp m={col(p.brass)} p={[0.98, 1.28, 0.09]} s={[0.05, 0.05, 0.05]} sh={false} />
        <Bx m={col(p.brass)} p={[0.98, 1.12, 0.06]} s={[0.07, 0.16, 0.03]} sh={false} /></group>
      {doc
        ? <Bx m={basic('#14181a', 0.9)} p={[-0.2, 0.025, -10.88]} s={[1.08, 0.05, 0.04]} sh={false} /> /* dark gap under door */
        : <Pl m={basic('#ffdf9e', 0.4)} p={[0.28, 0.02, -10.45]} s={[0.85, 1.1]} r={[-Math.PI / 2, 0, 0.25]} />}
      <Sg mat={doc
          ? plaque([['NO VISITORS', 1, '#a62b25']], '#e2e0d0', '#43534a')
          : plaque([['MOTHERS + BABIES', 1], ['WELL ✓', 0.85, '#3f7a3a']], '#fbf2dc', '#7a8c60')}
        p={doc ? [-0.2, 1.78, -10.86] : [-1.95, 2.05, -10.9]} w={doc ? 0.92 : 1.25} h={doc ? 0.34 : 0.52}
        rz={doc ? 0 : -0.03} />
    </group>
    {/* ---- right wall: mortality/recovery chart, print, cracks ---- */}
    <group position={[3.52, 2.35, -4.05]} rotation={[0, -Math.PI / 2, 0]}>
      <Sg mat={chartMat(v)} p={[0, 0, 0]} w={1.12} h={1.33} rz={doc ? 0.015 : -0.01} />
      <Pl m={col('#e8e0c8', true)} p={[0.46, -0.58, 0.06]} s={[0.24, 0.24]} r={[-0.7, 0.5, 0.4]} />{/* curling corner */}
      <Sp m={col('#a62b25')} p={[0, 0.62, 0.05]} s={[0.035, 0.035, 0.035]} sh={false} /></group>
    {!doc && <Sg mat={printMat} p={[3.52, 2.4, -0.1]} ry={-Math.PI / 2} w={0.72} h={0.9} />}
    {doc && <group>{/* wall cracks, right + back */}
      {[[3.52, 3.3, -2.2, 3.52, 2.75, -2.05], [3.52, 2.75, -2.05, 3.52, 2.3, -2.22], [3.52, 2.3, -2.22, 3.52, 1.9, -2.1],
        [-3.0, 3.5, -10.92, -2.88, 2.95, -10.92], [-2.88, 2.95, -10.92, -3.02, 2.5, -10.92]].map(([ax, ay, az, bx, by, bz], i) =>
        <Tb key={i} a={[ax, ay, az]} b={[bx, by, bz]} r={0.008} m={col('#6a7268')} />)}
    </group>}
    {/* ---- foreground parallax: curtain edge right (bed-foot bottom-left is BED 1) ---- */}
    <group position={[3.32, 3.62, 2.95]} rotation={[0, -0.55, 0]}>
      <Curtain w={0.9} h={2.75} m={col(p.curtain, true)} mD={col(p.curtainD, true)}
        droop={doc ? 0.3 : 0.05} sway={Math.sin(f * 0.04) * (doc ? 0.005 : 0.018)} /></group>
    <Tb a={[2.75, 3.66, 3.18]} b={[3.6, 3.66, 2.72]} r={0.018} m={col(p.brass)} />
    {/* ---- dust motes: cold grey (doctors) / gold in the shafts (midwives) ---- */}
    {dust.map((d, i) => <Sp key={i} m={basic(doc ? '#cfd4cc' : '#ffd98a', doc ? 0.35 : 0.6)}
      p={[d.x + Math.sin(f * 0.03 + i * 1.7) * 0.08, d.y + Math.sin(f * 0.021 + i * 2.3) * 0.07, d.z]}
      s={[d.s, d.s, d.s]} sh={false} />)}
  </group>;
};


/** cast/prop anchors (alias of layout marks + hero dressing) for stage/takes integration */
export const SET_B_ANCHORS = {
  tally: SET_B_LAYOUT.tally.centre, clinicSign: SET_B_LAYOUT.clinicSign.centre,
  door: SET_B_LAYOUT.door.centre, desk: SET_B_LAYOUT.desk.centre,
  cradle: SET_B_LAYOUT.cradle.centre, washStand: SET_B_LAYOUT.washStand.centre,
  bed4: [-2.5, 0.78, -1.75] as V3, bed7: [2.5, 0.78, -1.75] as V3,
  marks: SET_B_LAYOUT.marks,
} as const;
/** suggested framings (9:16, caption band bottom ~12%: tally/plates/faces stay above it) */
export const SET_B_CAMERA = {
  wide: {pos: [0, 2.05, 7.6] as V3, target: [0, 1.55, -4.2] as V3},       // both clinics, same camera = rhyme
  tally: {pos: [0.55, 2.2, -6.6] as V3, target: [2.42, 2.35, -10.9] as V3}, // 18 / 100 vs 2 / 100 hero read
  bed4: {pos: [-0.35, 1.45, 0.7] as V3, target: [-2.7, 0.9, -1.75] as V3},  // fever / sitting mother + cradle
  desk: {pos: [0.7, 1.7, 4.6] as V3, target: [2.72, 1.0, 2.45] as V3},      // ledger, CHLORINA/CAMPHOR, candle
} as const;

/** B1 — Doctors' ward, Clinic 1: cold, fogged, snuffed candle, tally 18 / 100. */
export const DoctorsWard: React.FC<WardProps> = (props) => <Ward v="doctors" {...props} />;
/** B2 — Midwives' ward, Clinic 2: warm, sun shafts, rocking cradle, tally 2 / 100. */
export const MidwivesWard: React.FC<WardProps> = (props) => <Ward v="midwives" {...props} />;
/** Set B entry point: same bones, redress by variant. `f` = 30 fps frame for lamps/cradle/dust/cat. */
export const SetB: React.FC<{variant: WardVariant} & WardProps> = ({variant, ...props}) =>
  <Ward v={variant} {...props} />;
export default SetB;
