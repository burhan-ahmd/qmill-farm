// Piggly Wiggly set: 1916 Memphis grocery (turnstile, baskets, one-way aisles, checkout) + rival Smith's
// Grocery cutaway at x=12 + downtown street. Zone map + sign list: project/env/ENV.md.
// Fix round A (set dressing): ThingsView/Meter wiring + shot-gated redress overlays, all visual only
// (no new solids, paths untouched): bank over Smith's cutaway (twist/crash), unfinished pink palace
// over the west neighbours (pinkpalace), modern supermarket aisle/checkout (punchline).
// Coordinates + gating documented in project/env/ENV-ADDENDUM-A.md.
import React from 'react';
import * as THREE from 'three';
import {LOOK_RAMP as ramp, lookToon, type Tod} from '../../engine/look/look';
import {drawPlaque} from '../../engine/look/draw';
import {shotAt} from '../../engine/core/clock';
import {useMats, Set, Extras, type Mats} from '../../engine/kits/grocery/store';
import {Town, StreetClock} from '../../engine/kits/downtown/town';
import {Car, Meter, ThingsView} from '../../engine/kits/downtown/street';
import type {Stage} from './stage';
import {PropsB} from './props_b';   // Agent 13 set dressing B: band/pops/animated bits (ENV-ADDENDUM-B.md)
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'piggly/voice.wav', bed: 'piggly/bed.wav'};
export const useSetData = () => useMats();
type P = {d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};
type V3 = [number, number, number];

// ---------- frame math (identity timeline, 30 fps; word times from timeline.ts) ----------
const F30 = (s: number) => Math.round(s * 30);
const cl01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = cl01(t); return t * t * (3 - 2 * t); };
const seg = (f: number, a: number, b: number) => ease((f - a) / Math.max(1, b - a));
const BORROWED = F30(40.899), LEAPT = F30(43.62), TWFOUR = F30(45.503), FIVE = F30(47.563),
  COLLAPSED = F30(48.578), PINK = F30(51.222), PALACE = F30(51.493), IDEA = F30(57.782);

// ---------- shared geometry + cached materials (cache keys include drawn state) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CYLT = new THREE.CylinderGeometry(0.62, 1, 1, 16),
  SPH = new THREE.SphereGeometry(1, 14, 10), CIRC = new THREE.CircleGeometry(1, 24),
  CONE = new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, true), TORUS = new THREE.TorusGeometry(1, 0.16, 8, 20);
const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
const matCache = new Map<string, THREE.Material>();
const col = (c: string, gloss = 0) => { const k = `col:${c}:${gloss}`;
  if (!matCache.has(k)) matCache.set(k, lookToon({color: c}, gloss)); return matCache.get(k)!; };
const basic = (c: string) => { const k = `bas:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({color: c})); return matCache.get(k)!; };
/** canvas-texture material, cached by `key` — callers MUST fold any drawn state (number, wording) into the key */
const painted = (key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void,
  o: {rep?: [number, number]; basic?: boolean; alpha?: boolean; ds?: boolean} = {}) => {
  if (!matCache.has(key)) {
    if (typeof document === 'undefined') matCache.set(key, col('#c9b48e'));
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
      matCache.set(key, o.basic
        ? new THREE.MeshBasicMaterial({map: t, transparent: !!o.alpha, alphaTest: o.alpha ? 0.08 : 0, side: THREE.DoubleSide})
        : new THREE.MeshToonMaterial({gradientMap: ramp, map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide})); }
  }
  return matCache.get(key)!;
};
const plaque = (lines: [string, number, string?][], bg: string, border: string) => {
  const key = `plq:${bg}:${border}:${lines.map((l) => l.join('/')).join('|')}`;
  if (!matCache.has(key)) matCache.set(key, typeof document === 'undefined' ? col(bg)
    : new THREE.MeshToonMaterial({gradientMap: ramp, map: drawPlaque(lines, {w: 1024, h: 512, bg, border, inner: border})}));
  return matCache.get(key)!;
};
// dynamic scanner laser (opacity driven per frame; single instance, punchline only)
const laserMat = new THREE.MeshBasicMaterial({color: '#ff2a2a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide});
const glassMat = new THREE.MeshBasicMaterial({color: '#bfe0e8', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide});
const creamDS = new THREE.MeshToonMaterial({gradientMap: ramp, color: '#f4ecd6', side: THREE.DoubleSide});

// ---------- tiny builders (flat toon + ink backing/trim, offsets >= 0.01, never coplanar) ----------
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
/** framed sign: ink backing board + printed face offset 0.02 in front (local +z) */
const Sg: React.FC<{mat: THREE.Material; p: V3; ry?: number; w: number; h: number}> = ({mat, p, ry = 0, w, h}) => (
  <group position={p} rotation={[0, ry, 0]}>
    <Bx m={col(INK)} p={[0, 0, -0.02]} s={[w + 0.07, h + 0.07, 0.03]} sh={false} />
    <Pl m={mat} p={[0, 0, 0.005]} s={[w, h]} />
  </group>
);

// ---------- BANK redress (twist + crash): Smith's cutaway becomes the loan office ----------
const tickerMat = (n: number, down: boolean) => painted(`ticker:${n}:${down ? 'down' : 'up'}`, 1024, 512, (g) => {
  g.fillStyle = '#1e2a26'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 484);
  g.strokeStyle = 'rgba(246,231,180,.16)'; g.lineWidth = 2;
  for (let y = 150; y < 480; y += 44) { g.beginPath(); g.moveTo(40, y); g.lineTo(984, y); g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#e9b64a'; g.font = `900 54px ${FONT}`; g.fillText('PIGGLY WIGGLY SHARES', 512, 74);
  g.fillStyle = down ? '#e8483a' : '#7ee08a'; g.font = `900 230px ${FONT}`;
  g.fillText(`$${n}`, 512, 268);
  // chalk trend arrow + fake tape rows
  g.strokeStyle = down ? '#e8483a' : '#7ee08a'; g.lineWidth = 16; g.lineJoin = 'round'; g.beginPath();
  if (down) { g.moveTo(120, 180); g.lineTo(300, 300); g.lineTo(470, 250); g.lineTo(700, 420); }
  else { g.moveTo(120, 420); g.lineTo(320, 320); g.lineTo(500, 360); g.lineTo(720, 190); }
  g.stroke();
  g.fillStyle = 'rgba(246,231,180,.75)'; g.font = `700 34px ${FONT}`; g.textAlign = 'left';
  g.fillText('PW  ' + n + (down ? '  DOWN' : '  UP'), 56, 462);
  g.textAlign = 'right';
  g.fillText(down ? 'EXCHANGE CLOSED' : 'SHORTS SQUEEZED', 968, 462);
  if (down) { g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 5; g.beginPath();
    g.moveTo(430, 130); g.lineTo(520, 240); g.lineTo(470, 330); g.lineTo(580, 450); g.stroke(); }   // crack
});
const noticeMat = (state: 'approved' | 'due' | 'fivedays') => painted(`notice:${state}`, 512, 340, (g) => {
  g.fillStyle = state === 'fivedays' ? '#f6e3d8' : '#f4ecd6'; g.fillRect(0, 0, 512, 340);
  g.lineWidth = 12; g.strokeStyle = state === 'fivedays' ? '#b2391f' : INK; g.strokeRect(8, 8, 496, 324);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = INK; g.font = `900 44px ${FONT}`; g.fillText('MEMPHIS BANK', 256, 58);
  g.fillStyle = state === 'approved' ? '#2e5a4a' : '#b2391f'; g.font = `900 76px ${FONT}`;
  g.fillText(state === 'approved' ? 'LOAN' : state === 'due' ? 'LOAN DUE' : '5 DAYS', 256, 150);
  g.fillText(state === 'approved' ? 'APPROVED' : state === 'due' ? 'ON DEMAND' : 'TO PAY', 256, 232);
  g.fillStyle = '#9a917c'; for (let i = 0; i < 3; i++) g.fillRect(70, 282 + i * 18, 372 - i * 60, 8);
  g.beginPath(); g.arc(430, 272, 34, 0, 7); g.fillStyle = '#b2391f'; g.fill();
  g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
});
const paperMat = painted('bankpaper', 256, 340, (g) => {
  g.fillStyle = '#fbf3e0'; g.fillRect(0, 0, 256, 340); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(4, 4, 248, 332);
  g.fillStyle = '#b2391f'; g.fillRect(18, 16, 220, 34);
  g.fillStyle = '#fff'; g.font = `900 26px ${FONT}`; g.textAlign = 'center'; g.fillText('SHARE LOAN', 128, 42);
  g.fillStyle = '#9a917c'; for (let i = 0; i < 9; i++) g.fillRect(22, 72 + i * 24, 212 - (i % 3) * 44, 9);
  g.beginPath(); g.arc(196, 292, 26, 0, 7); g.fillStyle = '#b2391f'; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
}, {ds: true});
const drawerMat = painted('drawers', 256, 256, (g) => {
  g.fillStyle = '#2e4638'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3; i++) { g.fillStyle = '#38543f'; g.fillRect(14, 14 + i * 80, 228, 66);
    g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(14, 14 + i * 80, 228, 66);
    g.fillStyle = '#e9d79a'; g.fillRect(88, 26 + i * 80, 80, 22); g.strokeRect(88, 26 + i * 80, 80, 22);
    g.fillStyle = '#c9a24a'; g.fillRect(108, 56 + i * 80, 40, 8); }
});
const Bank: React.FC<{f: number; shot: string}> = ({f, shot}) => {
  const crash = shot === 'crash';
  const fall = crash ? seg(f, COLLAPSED, COLLAPSED + 22) : 0;
  const climb = crash ? seg(f, LEAPT, TWFOUR) : 0;
  const price = Math.round(39 + 85 * climb);
  const slide = shot === 'twist' ? seg(f, BORROWED, BORROWED + 18) : 1;
  const notice = shot === 'twist' ? 'approved' : f >= FIVE ? 'fivedays' : 'due';
  const stampDip = crash ? Math.max(0, 1 - Math.abs(f - FIVE) / 6) : 0;
  const woodD = col('#4a2c1c'), brass = col('#c9a24a', 1), iron = col('#2e2a33'), cream = col('#f4ecd6'),
    green = col('#234639'), panel = col('#2c3a34'), felt = col('#2e5a4a');
  // deterministic falling papers (collapse only)
  const papers = Array.from({length: 14}, (_, i) => {
    const r1 = ((i * 37) % 10) / 10, r2 = ((i * 53) % 10) / 10, r3 = ((i * 29) % 10) / 10;
    const t = cl01((f - COLLAPSED - i * 1.5) / 34);
    const x = 10.9 + r1 * 2.3 + Math.sin(t * 9 + i * 2.1) * 0.16 * (1 - t);
    const y = (2.1 + r2 * 0.8) * (1 - t * t) + (r3 < 0.5 ? 1.17 : 0.04) * t * t;
    const z = 0.1 + r3 * 1.5;
    return {p: [x, y, z] as V3, r: [t * (4 + r1 * 5) + i, i * 1.3 + t * 3, Math.sin(t * 11 + i) * 0.7] as V3};
  });
  return (<group>
    {/* cover grocery back shelves + SMITH'S sign: panel segments around the ticker-board window
        (board centre [12,2.55,-1.35] per camera PROPS; panels at z=-0.92, in front of shelves/sign) */}
    <Bx m={panel} p={[12, 1.02, -0.92]} s={[4.0, 2.05, 0.06]} />
    <Bx m={panel} p={[10.42, 2.62, -0.92]} s={[0.85, 1.18, 0.06]} />
    <Bx m={panel} p={[13.58, 2.62, -0.92]} s={[0.85, 1.18, 0.06]} />
    <Bx m={panel} p={[12, 3.14, -0.92]} s={[4.0, 0.16, 0.06]} />
    <Bx m={brass} p={[12, 2.06, -0.88]} s={[4.0, 0.05, 0.04]} sh={false} />
    {[10.62, 13.38].map((x) => <group key={x}>
      <Bx m={col('#3a4a42')} p={[x, 1.55, -0.78]} s={[0.3, 3.1, 0.22]} />
      <Bx m={brass} p={[x, 3.02, -0.78]} s={[0.42, 0.14, 0.3]} /><Bx m={brass} p={[x, 0.1, -0.78]} s={[0.42, 0.2, 0.3]} />
      {[-0.07, 0.07].map((dx) => <Bx key={dx} m={panel} p={[x + dx, 1.55, -0.66]} s={[0.035, 2.7, 0.02]} sh={false} />)}
    </group>)}
    {/* ticker board: climbing $39 -> $124 on 'leapt'..'twenty-four', tumbles on 'collapsed' */}
    <group position={[12 - 0.32 * fall, 2.02 - 0.3 * fall * fall, -1.3]} rotation={[0.18 * fall, 0, -0.52 * fall]}>
      <Bx m={woodD} p={[0, 0.53, -0.03]} s={[2.42, 1.16, 0.06]} />
      <Pl m={tickerMat(price, fall > 0)} p={[0, 0.53, 0.012]} s={[2.3, 1.05]} />
      <Bx m={brass} p={[0, 1.14, 0]} s={[2.46, 0.06, 0.08]} sh={false} />
      {[-1.05, 1.05].map((x) => <Sp key={x} m={brass} p={[x, 1.2, 0]} s={[0.045, 0.045, 0.045]} sh={false} />)}
    </group>
    {/* side-wall bank posters covering ASK THE CLERK / CREDIT GIVEN (offset 0.04 inward) */}
    <Sg mat={plaque([['MEMPHIS BANK', 1.1, '#f6e7b4'], ['LOANS ON SHARES', 0.65, '#e9b64a']], '#234639', '#e9b64a')}
      p={[13.93, 2.0, 0.9]} ry={-Math.PI / 2} w={1.5} h={0.75} />
    <Sg mat={plaque([['PIGGLY WIGGLY', 1.1, '#f6e7b4'], ['SHARES · $39', 0.65, '#e9b64a']], '#3a4a5a', '#e9b64a')}
      p={[10.07, 2.0, 0.9]} ry={Math.PI / 2} w={1.5} h={0.75} />
    {/* loan-desk front covering PLEASE WAIT YOUR TURN + felt runner over the counter top */}
    <Bx m={woodD} p={[12, 0.58, 1.0]} s={[1.7, 0.78, 0.04]} />
    <Sg mat={plaque([['LOAN DESK', 1.2, '#f6e7b4'], ['MEMPHIS BANK', 0.6, '#e9b64a']], '#234639', '#e9b64a')}
      p={[12, 0.58, 1.04]} w={1.5} h={0.62} />
    <Bx m={felt} p={[12, 1.13, 0.65]} s={[3.55, 0.03, 0.72]} sh={false} />
    <Bx m={brass} p={[12, 1.135, 1.0]} s={[3.55, 0.035, 0.03]} sh={false} />
    {/* desk dressing: paper stacks (cover ledger/candy), sliding loan papers, inkwell + pen */}
    {[[11.15, 0.62, 0.12], [11.95, 0.72, -0.08], [12.35, 0.45, 0.3]].map(([x, z, ry], i) => <group key={i} position={[x, 1.15, z]} rotation={[0, ry, 0]}>
      <Bx m={cream} p={[0, 0.035, 0]} s={[0.44, 0.07, 0.56]} sh={false} />
      <Pl m={paperMat} p={[0, 0.075, 0]} s={[0.4, 0.52]} r={[-Math.PI / 2, 0, 0]} />
    </group>)}
    <group position={[11.65 + 0.75 * slide, 1.16, 0.68]} rotation={[0, 0.1 - 0.16 * slide, 0]}>
      <Bx m={cream} p={[0, 0.012, 0]} s={[0.42, 0.024, 0.54]} sh={false} />
      <Pl m={paperMat} p={[0, 0.028, 0]} s={[0.38, 0.5]} r={[-Math.PI / 2, 0, 0]} />
    </group>
    <group position={[12.62, 1.15, 0.92]}>
      <Cy m={iron} p={[0, 0.035, 0]} s={[0.055, 0.07, 0.055]} /><Cy m={brass} p={[0, 0.075, 0]} s={[0.04, 0.015, 0.04]} sh={false} />
      <Tb a={[0.02, 0.07, 0]} b={[0.24, 0.1, -0.1]} r={0.009} m={woodD} /><Sp m={brass} p={[0.25, 0.1, -0.11]} s={[0.018, 0.018, 0.018]} sh={false} />
    </group>
    {/* banker's lamp (green shade, warm bulb) left of desk */}
    <group position={[10.72, 1.15, 0.42]}>
      <Cy m={brass} p={[0, 0.02, 0]} s={[0.11, 0.04, 0.11]} /><Cy m={brass} p={[0, 0.2, 0]} s={[0.018, 0.36, 0.018]} />
      <mesh geometry={CONE} material={col('#1e6a4a')} position={[0, 0.42, 0]} scale={[0.24, 0.16, 0.24]} castShadow />
      <Sp m={basic('#ffe9a8')} p={[0, 0.36, 0]} s={[0.045, 0.045, 0.045]} sh={false} />
    </group>
    {/* coin stacks + candlestick telephone */}
    {[11.5, 11.62].map((x, i) => <Cy key={x} m={col('#e9b64a', 1)} p={[x, 1.19 + i * 0.015, 0.95]} s={[0.045, 0.07 + i * 0.03, 0.045]} sh={false} />)}
    <group position={[13.0, 1.15, 0.95]}>
      <Cy m={iron} p={[0, 0.02, 0]} s={[0.07, 0.04, 0.07]} /><Cy m={iron} p={[0, 0.16, 0]} s={[0.016, 0.28, 0.016]} />
      <Cy m={iron} p={[0, 0.33, 0]} s={[0.035, 0.07, 0.035]} tap /><Tb a={[0.05, 0.12, 0]} b={[0.14, 0.2, 0.05]} r={0.01} m={iron} />
      <Cy m={iron} p={[0.15, 0.21, 0.06]} s={[0.04, 0.05, 0.04]} r={[0.6, 0, 0]} />
    </group>
    {/* ticker-tape machine (covers the grocery scale) + curling tape to the desk edge */}
    <group position={[12.78, 1.15, 0.52]}>
      <Bx m={woodD} p={[0, 0.14, 0]} s={[0.46, 0.28, 0.42]} />
      <Bx m={brass} p={[0, 0.3, 0]} s={[0.48, 0.045, 0.44]} sh={false} />
      <Sp m={glassMat} p={[0, 0.38, 0]} s={[0.17, 0.15, 0.17]} sh={false} />
      <Cy m={iron} p={[0, 0.36, 0]} s={[0.07, 0.12, 0.07]} />
      {[-0.12, 0, 0.12].map((x) => <Sp key={x} m={brass} p={[x, 0.1, 0.22]} s={[0.025, 0.025, 0.025]} sh={false} />)}
    </group>
    {Array.from({length: 9}, (_, i) => { const t = i / 8;
      const flutter = crash && f > LEAPT && f < COLLAPSED ? Math.sin(f * 0.9 + i * 1.4) * 0.012 : 0;
      return <Pl key={i} m={creamDS} p={[12.85 + t * 0.55, 1.52 - t * t * 0.42 + flutter, 0.72 + t * 0.34]}
        s={[0.09, 0.14]} r={[-0.4 - t * 1.1, 0.5, 0.15]} />; })}
    <Cy m={cream} p={[13.45, 1.17, 1.12]} s={[0.14, 0.035, 0.14]} sh={false} />
    {/* safe (covers coffee grinder) with dial + handle */}
    <group position={[13.38, 1.15, 0.6]}>
      <Bx m={col('#2c3438')} p={[0, 0.31, 0]} s={[0.56, 0.62, 0.52]} />
      <Bx m={iron} p={[0, 0.31, 0.27]} s={[0.46, 0.52, 0.03]} sh={false} />
      <mesh geometry={CIRC} material={brass} position={[-0.1, 0.38, 0.295]} scale={0.07} />
      <Tb a={[0.13, 0.31, 0.3]} b={[0.13, 0.31, 0.38]} r={0.014} m={brass} />
      <Tb a={[0.05, 0.31, 0.38]} b={[0.21, 0.31, 0.38]} r={0.012} m={brass} />
    </group>
    {/* stamp notice standing at [12,1.35,0.75] (5 DAYS placard slams in front of it) + stamp prop */}
    <group position={[12, 1.15, 0.72]} rotation={[-0.1, 0, 0]}>
      <Bx m={woodD} p={[0, 0.02, 0]} s={[0.8, 0.04, 0.16]} sh={false} />
      <Bx m={woodD} p={[0, 0.22, -0.03]} s={[0.82, 0.5, 0.03]} sh={false} />
      <Pl m={noticeMat(notice as 'approved' | 'due' | 'fivedays')} p={[0, 0.22, -0.01]} s={[0.76, 0.46]} />
    </group>
    <group position={[12.48, 1.15 - 0.05 * stampDip, 0.95]}>
      <Bx m={woodD} p={[0, 0.025, 0]} s={[0.16, 0.05, 0.1]} /><Cy m={woodD} p={[0, 0.09, 0]} s={[0.025, 0.09, 0.025]} />
      <Sp m={col('#b2391f')} p={[0, 0.15, 0]} s={[0.04, 0.035, 0.04]} />
    </group>
    {/* filing cabinets over the customer-side barrels + paper bundles over sacks/crates */}
    {[[10.45, 1.55], [13.6, 1.5]].map(([x, z]) => <group key={x} position={[x, 0, z]}>
      <Bx m={green} p={[0, 0.46, 0]} s={[0.76, 0.92, 0.76]} />
      <Pl m={drawerMat} p={[0, 0.46, 0.39]} s={[0.68, 0.84]} />
      <Bx m={cream} p={[0.1, 0.96, 0]} s={[0.4, 0.08, 0.5]} r={[0, 0.2, 0]} sh={false} />
    </group>)}
    <Bx m={cream} p={[10.52, 0.3, 2.9]} s={[0.8, 0.6, 0.7]} /><Bx m={col('#e2d6ba')} p={[10.52, 0.68, 2.9]} s={[0.66, 0.16, 0.56]} r={[0, 0.15, 0]} />
    <Bx m={cream} p={[13.47, 0.32, 2.83]} s={[0.82, 0.64, 0.72]} /><Bx m={iron} p={[13.47, 0.66, 2.83]} s={[0.84, 0.04, 0.14]} sh={false} />
    {/* falling papers on collapse */}
    {crash && f >= COLLAPSED && papers.map((q, i) =>
      <Pl key={i} m={i % 3 ? creamDS : paperMat} p={q.p} s={[0.24, 0.32]} r={q.r} />)}
  </group>);
};

// ---------- PINK PALACE redress (pinkpalace): unfinished pink-marble facade over west neighbours ----------
const marbleMat = (w: number, h: number) => painted(`marble:${w.toFixed(1)}x${h.toFixed(1)}`, 1024, 1024, (g) => {
  g.fillStyle = '#e8a8b4'; g.fillRect(0, 0, 1024, 1024);
  let s = 41; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
    const x = c * 256 + (r % 2) * 128 - 128, y = r * 128;
    g.fillStyle = ['#edaeb8', '#e29cae', '#f0bcc2', '#dd93a6'][Math.floor(rnd() * 4)];
    g.fillRect(x + 3, y + 3, 250, 122);
    if (rnd() < 0.14) { g.fillStyle = '#b8a898'; g.fillRect(x + 3, y + 3, 250, 122); }   // unfinished / unclad block
    g.strokeStyle = 'rgba(255,240,244,.55)'; g.lineWidth = 3;
    for (let v = 0; v < 3; v++) { g.beginPath(); let vx = x + rnd() * 256, vy = y;
      g.moveTo(vx, vy); while (vy < y + 128) { vy += 26; vx += (rnd() - 0.5) * 60; g.lineTo(vx, vy); } g.stroke(); }
  }
  g.strokeStyle = 'rgba(90,50,60,.55)'; g.lineWidth = 5;
  for (let r = 0; r <= 8; r++) { g.beginPath(); g.moveTo(0, r * 128); g.lineTo(1024, r * 128); g.stroke(); }
}, {rep: [Math.max(0.4, w / 2.4), Math.max(0.4, h / 2.4)]});
const Palace: React.FC<{f: number}> = ({f}) => {
  const close = seg(f, PALACE, PALACE + 14);
  const settle = close >= 1 ? Math.sin(Math.min(1, (f - PALACE - 14) / 10) * Math.PI) * 0.02 : 0;
  const gateA = 1.12 * (1 - close) + settle;
  const pink = col('#e8a8b4'), pinkD = col('#cf8296'), cream = col('#f2e3c0'), iron = col('#2e2a33'),
    wood = col('#9a6a3c'), woodD = col('#6e4a2a'), dark = col('#241c26'), grey = col('#a8a098');
  const FZ = 5.45;   // facade plane, in front of HARDWARE/BARBER fronts + awnings (tips z<=5.37)
  const win = (x: number, y: number, w: number, h: number, boarded = false) => <group key={`${x}_${y}`} position={[x, y, FZ + 0.02]}>
    <Bx m={cream} p={[0, 0, -0.01]} s={[w + 0.16, h + 0.16, 0.04]} sh={false} />
    <Pl m={dark} p={[0, 0, 0.02]} s={[w, h]} />
    <mesh geometry={CIRC} material={dark} position={[0, h / 2, 0.02]} scale={[w / 2, w / 2, 1]} />
    <Bx m={cream} p={[0, -h / 2 - 0.1, 0.03]} s={[w + 0.3, 0.08, 0.1]} sh={false} />
    {boarded && [-0.3, 0, 0.3].map((dy, i) => <Bx key={dy} m={wood} p={[0, dy * h, 0.05]} s={[w + 0.24, 0.16, 0.03]} r={[0, 0, i % 2 ? 0.16 : -0.13]} sh={false} />)}
  </group>;
  const gateLeaf = (side: 1 | -1) => (
    <group position={[side < 0 ? -14.2 : -12.9, 0, FZ + 0.07]} rotation={[0, side * gateA, 0]}>
      <group position={[-side * 0.325, 0, 0]}>
        {[0.25, 1.25, 2.25].map((y) => <Bx key={y} m={iron} p={[0, y, 0]} s={[0.65, 0.06, 0.04]} />)}
        {[-0.28, -0.14, 0, 0.14, 0.28].map((dx) => <Cy key={dx} m={iron} p={[dx, 1.25, 0]} s={[0.016, 2.5, 0.016]} />)}
        {[-0.28, -0.14, 0, 0.14, 0.28].map((dx) => <Cy key={'s' + dx} m={col('#c9a24a', 1)} p={[dx, 2.58, 0]} s={[0.03, 0.16, 0.03]} tap />)}
        <mesh geometry={TORUS} material={iron} position={[0, 1.55, 0.03]} scale={0.13} />
      </group>
    </group>
  );
  // keys: banker hand -> handover on 'pink' -> hanging at the gate lock after 'palace'
  const hand = seg(f, PINK - 4, PALACE + 2), toGate = seg(f, PALACE + 2, PALACE + 16);
  const kx = (-12.12 + (-13.18 + 12.12) * hand) * (1 - toGate) + -13.55 * toGate;
  const ky = (1.22 - 0.08 * hand) * (1 - toGate) + 1.08 * toGate;
  const kz = (6.05 + 0.1 * hand) * (1 - toGate) + (FZ + 0.16) * toGate;
  const swing = Math.sin(f * 0.35) * 0.18;
  return (<group>
    {/* facade segments around the gate opening (x -14.2..-12.9, y 0..2.6), centre [-14,3.0,4.12] target */}
    <Bx m={marbleMat(2.1, 6.2)} p={[-15.25, 3.1, FZ]} s={[2.1, 6.2, 0.14]} />
    <Bx m={marbleMat(1.2, 6.2)} p={[-12.3, 3.1, FZ]} s={[1.2, 6.2, 0.14]} />
    <Bx m={marbleMat(1.3, 3.6)} p={[-13.55, 4.4, FZ]} s={[1.3, 3.6, 0.14]} />
    {[-16.32, -11.68].map((x) => <Bx key={x} m={pinkD} p={[x, 3.1, 4.85]} s={[0.16, 6.2, 1.35]} />)}
    <Bx m={dark} p={[-13.55, 1.3, FZ - 0.18]} s={[1.3, 2.6, 0.06]} sh={false} />
    <Bx m={cream} p={[-13.55, 2.72, FZ + 0.04]} s={[1.7, 0.24, 0.2]} />
    {[-14.32, -12.78].map((x) => <group key={x}><Bx m={pink} p={[x, 1.35, FZ + 0.05]} s={[0.24, 2.7, 0.24]} />
      <Sp m={cream} p={[x, 2.82, FZ + 0.05]} s={[0.17, 0.13, 0.17]} /></group>)}
    {/* steps, entablature, stepped unfinished pediment + loose top blocks */}
    <Bx m={grey} p={[-13.55, 0.07, FZ + 0.42]} s={[1.9, 0.14, 0.85]} /><Bx m={grey} p={[-13.55, 0.19, FZ + 0.3]} s={[1.7, 0.12, 0.6]} />
    <Bx m={cream} p={[-14, 5.98, FZ + 0.1]} s={[4.9, 0.34, 0.34]} />
    <Bx m={pink} p={[-14, 6.38, FZ + 0.02]} s={[3.4, 0.46, 0.2]} /><Bx m={pink} p={[-14.2, 6.82, FZ + 0.02]} s={[2.2, 0.44, 0.2]} />
    <Bx m={pinkD} p={[-14.45, 7.24, FZ + 0.02]} s={[1.1, 0.42, 0.2]} r={[0, 0, 0.03]} />
    {[[-15.9, 6.38, 0.5], [-15.25, 6.34, 0.42], [-12.05, 6.36, 0.46]].map(([x, y, w], i) =>
      <Bx key={i} m={i === 1 ? grey : pink} p={[x, y, FZ + 0.02]} s={[w, 0.42, 0.22]} r={[0, 0, (i - 1) * 0.04]} />)}
    {/* columns (east one unfinished, capital on the ground) */}
    {[[-16.0, 5.55], [-14.85, 5.55], [-12.35, 5.55], [-11.95, 3.7]].map(([x, h]) => <group key={x} position={[x, 0, FZ + 0.34]}>
      <Bx m={cream} p={[0, 0.14, 0]} s={[0.52, 0.28, 0.52]} />
      <Cy m={pink} p={[0, 0.28 + h / 2, 0]} s={[0.21, h, 0.21]} tap />
      {h > 5 && <Bx m={cream} p={[0, 0.42 + h, 0]} s={[0.56, 0.28, 0.56]} />}
      {h <= 5 && <Cy m={grey} p={[0, 0.28 + h + 0.05, 0]} s={[0.2, 0.1, 0.2]} />}
    </group>)}
    <Bx m={cream} p={[-11.45, 0.22, FZ + 0.75]} s={[0.56, 0.44, 0.56]} r={[0.4, 0.3, 0.2]} />
    {win(-15.45, 1.75, 0.85, 1.7, true)}{win(-12.25, 1.75, 0.7, 1.7)}
    {win(-15.45, 4.15, 0.95, 2.0)}{win(-13.55, 4.15, 0.95, 2.0)}{win(-12.25, 4.15, 0.7, 2.0, true)}
    {/* half-covered carved plaque + draped tarp on the unfinished east corner */}
    <Sg mat={plaque([['SAUNDERS', 1.1, '#7a3a4a']], '#f0bcc2', '#7a3a4a')} p={[-13.55, 3.18, FZ + 0.06]} w={1.5} h={0.42} />
    <Pl m={col('#2f6f73')} p={[-12.0, 5.35, FZ + 0.22]} s={[1.15, 1.5]} r={[0.12, -0.18, 0.1]} />
    {/* scaffolding: poles clear of Saunders (-13.55,6.2) / banker (-11.9,6.0), planks, brace, ladder */}
    {[-16.1, -15.0, -12.15, -11.8].map((x) => <Cy key={x} m={woodD} p={[x, 2.9, FZ + 0.62]} s={[0.04, 5.8, 0.04]} />)}
    {[2.35, 4.65].map((y) => <group key={y}>
      <Bx m={wood} p={[-14.55, y, FZ + 0.55]} s={[3.3, 0.07, 0.42]} />
      <Bx m={wood} p={[-12.0, y, FZ + 0.55]} s={[0.9, 0.07, 0.42]} />
      <Tb a={[-16.1, y + 0.5, FZ + 0.62]} b={[-11.8, y + 0.5, FZ + 0.62]} r={0.025} m={woodD} />
    </group>)}
    <Tb a={[-16.1, 0.1, FZ + 0.62]} b={[-15.0, 2.35, FZ + 0.62]} r={0.022} m={woodD} />
    <Tb a={[-12.15, 2.4, FZ + 0.62]} b={[-11.8, 4.65, FZ + 0.62]} r={0.022} m={woodD} />
    <group position={[-15.65, 0, FZ + 0.85]} rotation={[-0.18, 0, 0]}>
      {[-0.19, 0.19].map((x) => <Tb key={x} a={[x, 0, 0]} b={[x, 4.9, 0]} r={0.024} m={wood} />)}
      {[0.4, 0.95, 1.5, 2.05, 2.6, 3.15, 3.7, 4.25].map((y) => <Tb key={y} a={[-0.19, y, 0]} b={[0.19, y, 0]} r={0.015} m={wood} />)}
    </group>
    {/* pulley + hanging marble block, swaying gently */}
    <Tb a={[-15.0, 5.75, FZ + 0.62]} b={[-15.0, 5.05, FZ + 0.95]} r={0.012} m={iron} />
    <group position={[-15.0, 5.05, FZ + 0.95]} rotation={[Math.sin(f * 0.22) * 0.05, 0, Math.sin(f * 0.17) * 0.04]}>
      <Tb a={[0, 0, 0]} b={[0, -0.55, 0]} r={0.01} m={iron} />
      <Bx m={pink} p={[0, -0.85, 0]} s={[0.72, 0.55, 0.4]} />
      <Tb a={[-0.36, -0.58, 0]} b={[0.36, -0.58, 0]} r={0.012} m={iron} />
    </group>
    {/* tarp over the HARDWARE blade sign (x -10.6) so TOOLS does not read in the palace wide */}
    <Pl m={col('#3a7a72')} p={[-10.6, 6.15, FZ + 0.08]} s={[1.25, 2.7]} r={[0.05, 0.1, 0.04]} />
    <Tb a={[-11.2, 7.5, FZ]} b={[-10.0, 7.5, FZ]} r={0.02} m={woodD} />
    {/* gate leaves (close on 'palace') + chain/padlock once shut */}
    {gateLeaf(-1)}{gateLeaf(1)}
    {close > 0.85 && <group position={[-13.55, 1.28, FZ + 0.14]}>
      <mesh geometry={TORUS} material={iron} scale={[0.16, 0.1, 0.1]} rotation={[0.4, 0, 0]} />
      <Bx m={col('#c9a24a', 1)} p={[0, -0.14, 0.02]} s={[0.13, 0.16, 0.05]} />
      <Cy m={iron} p={[0, -0.05, 0.02]} s={[0.045, 0.07, 0.03]} r={[Math.PI / 2, 0, 0]} />
    </group>}
    {/* keys prop at the handover zone, then at the lock */}
    <group position={[kx, ky, kz]} rotation={[0, 0.4, swing]}>
      <mesh geometry={TORUS} material={col('#c9a24a', 1)} scale={0.055} />
      {[0.5, -0.45].map((a, i) => <group key={i} rotation={[0, 0, a]} position={[0, -0.05, 0]}>
        <Cy m={col('#c9a24a', 1)} p={[0, -0.07, 0]} s={[0.011, 0.14, 0.011]} sh={false} />
        <Bx m={col('#c9a24a', 1)} p={[0.025, -0.13, 0]} s={[0.05, 0.03, 0.012]} sh={false} />
        <Bx m={col('#c9a24a', 1)} p={[0.02, -0.09, 0]} s={[0.04, 0.025, 0.012]} sh={false} />
      </group>)}
    </group>
    {/* rubble, leaning marble slabs, buckets, wheelbarrow */}
    {[[-15.9, 5.95, 0.34], [-15.45, 6.05, 0.24], [-12.0, 6.0, 0.28], [-11.6, 5.9, 0.2]].map(([x, z, r], i) =>
      <Sp key={i} m={i % 2 ? grey : pinkD} p={[x, r * 0.45, z]} s={[r, r * 0.62, r * 0.85]} />)}
    <Bx m={pink} p={[-16.05, 0.75, FZ + 0.55]} s={[0.85, 1.5, 0.09]} r={[-0.28, 0.15, 0]} />
    <Bx m={cream} p={[-15.55, 0.6, FZ + 0.62]} s={[0.7, 1.2, 0.09]} r={[-0.3, -0.1, 0]} />
    {[[-14.75, 6.15], [-12.45, 6.2]].map(([x, z]) => <Cy key={x} m={iron} p={[x, 0.16, z]} s={[0.17, 0.32, 0.17]} tap />)}
    <group position={[-15.15, 0, 6.55]} rotation={[0, 0.5, 0]}>
      <Bx m={col('#5a7a4a')} p={[0, 0.42, 0]} s={[0.95, 0.3, 0.6]} />
      <Sp m={grey} p={[0, 0.6, 0]} s={[0.4, 0.16, 0.26]} />
      <Cy m={iron} p={[0.52, 0.2, 0]} s={[0.2, 0.06, 0.2]} r={[Math.PI / 2, 0, 0]} />
      {[-0.22, 0.22].map((z) => <Tb key={z} a={[-0.4, 0.42, z]} b={[-0.85, 0.55, z]} r={0.018} m={woodD} />)}
      {[-0.22, 0.22].map((z) => <Tb key={'l' + z} a={[-0.35, 0.3, z]} b={[-0.35, 0, z]} r={0.018} m={iron} />)}
    </group>
  </group>);
};

// ---------- MODERN redress (punchline): bright supermarket aisle + scanner checkout ----------
const modernShelfMat = painted('modern-shelf', 1024, 384, (g) => {
  g.fillStyle = '#eef2f4'; g.fillRect(0, 0, 1024, 384);
  const cols = ['#e8483a', '#f2992a', '#2a9ac5', '#3fae5a', '#f2d23a', '#9a5ac5', '#e86aa8', '#2ac5b8'];
  let s = 97; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 4; row++) { const y = row * 96;
    let x = 8;
    while (x < 980) { const w = 52 + rnd() * 56, h = 58 + rnd() * 18, c = cols[Math.floor(rnd() * cols.length)];
      g.fillStyle = c; g.fillRect(x, y + 84 - h, w, h);
      g.lineWidth = 4; g.strokeStyle = INK; g.strokeRect(x, y + 84 - h, w, h);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(x + w / 2, y + 84 - h / 2, w * 0.3, h * 0.24, 0, 0, 7); g.fill();
      g.fillStyle = INK; g.fillRect(x + w * 0.28, y + 78 - h, w * 0.44, 7);
      x += w + 7; }
    g.fillStyle = '#c8d2d8'; g.fillRect(0, y + 84, 1024, 12);
    g.fillStyle = '#f2d23a'; g.fillRect(0, y + 84, 1024, 5);
    g.fillStyle = INK; g.font = `900 17px ${FONT}`; g.textAlign = 'left';
    for (let x2 = 26; x2 < 1000; x2 += 128) g.fillText('$' + (1 + Math.floor(rnd() * 8)) + '.99', x2, y + 94);
  }
}, {rep: [2.2, 1]});
const beltMat = painted('belt', 512, 128, (g) => {
  g.fillStyle = '#26262e'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#3a3a44'; for (let x = 0; x < 512; x += 36) g.fillRect(x, 0, 16, 128);
  g.fillStyle = '#f2d23a'; g.fillRect(0, 4, 512, 7); g.fillRect(0, 117, 512, 7);
}, {rep: [2, 1]});
const screenMat = (total: boolean) => painted(`pos:${total ? 'total' : 'ready'}`, 512, 384, (g) => {
  g.fillStyle = '#123a4a'; g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#2ac5b8'; g.fillRect(0, 0, 512, 74);
  g.fillStyle = '#fff'; g.font = `900 42px ${FONT}`; g.textAlign = 'center'; g.fillText('PIGGLY WIGGLY', 256, 52);
  g.font = `900 64px ${FONT}`; g.fillStyle = total ? '#7ee08a' : '#cfe8f2';
  g.fillText(total ? '$3.49' : 'SCAN ITEM', 256, 185);
  g.font = `700 34px ${FONT}`; g.fillStyle = '#9fc4d8';
  g.fillText(total ? 'THANK YOU!' : 'SELF-SERVICE', 256, 258);
  g.fillStyle = '#f2d23a'; g.fillRect(96, 300, 320, 44);
  g.fillStyle = INK; g.font = `900 30px ${FONT}`; g.fillText(total ? 'PAY HERE' : 'AISLE 1 · CEREAL', 256, 332);
});
const promoMat = painted('promo', 512, 512, (g) => {
  g.fillStyle = '#e8483a'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#f2d23a'; g.beginPath(); g.arc(256, 210, 150, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
  g.fillStyle = INK; g.textAlign = 'center'; g.font = `900 92px ${FONT}`; g.fillText('NEW!', 256, 245);
  g.fillStyle = '#fff'; g.font = `900 64px ${FONT}`; g.fillText('2 FOR $5', 256, 440);
});
const Modern: React.FC<{f: number}> = ({f}) => {
  const white = col('#f4f7f8'), teal = col('#128a9a'), yellow = col('#f2d23a'), iron = col('#2e2a33'),
    cream = col('#fbf3e0');
  const beep = f >= IDEA ? Math.max(0, 1 - (f - IDEA) / 12) : f >= IDEA - 6 ? 0.18 : 0;
  laserMat.opacity = 0.85 * beep;
  const panel = (x: number, ry: number, z0: number, z1: number, key: string) => <group key={key}>
    <Bx m={white} p={[x, 1.12, (z0 + z1) / 2]} s={[0.05, 1.95, z1 - z0]} sh={false} />
    <Pl m={modernShelfMat} p={[x + (ry > 0 ? 0.035 : -0.035), 1.12, (z0 + z1) / 2]} s={[z1 - z0, 1.85]} r={[0, ry, 0]} />
    <Bx m={teal} p={[x, 2.16, (z0 + z1) / 2]} s={[0.09, 0.14, z1 - z0]} sh={false} />
    <Bx m={yellow} p={[x + (ry > 0 ? 0.045 : -0.045), 0.22, (z0 + z1) / 2]} s={[0.03, 0.09, z1 - z0]} sh={false} />
  </group>;
  return (<group>
    {/* modern shelving/packaging overlays on both centre-aisle faces + side-aisle outer faces
        (visual only: panels sit on the gondola faces, aisle width/paths unchanged) */}
    {panel(-1.1, Math.PI / 2, -9.2, -2.35, 'cw')}
    {panel(1.1, -Math.PI / 2, -9.2, -2.35, 'ce')}
    {panel(2.02, Math.PI / 2, -7.2, -3.2, 'eo')}
    {panel(-2.02, -Math.PI / 2, -7.2, -3.2, 'wo')}
    {/* 3D pop-out bright packs + yellow price strips along the centre-aisle shelf edges */}
    {[-1, 1].map((sx) => Array.from({length: 11}, (_, i) => {
      const z = -2.8 - i * 0.58, c = ['#e8483a', '#2a9ac5', '#3fae5a', '#f2992a', '#9a5ac5'][(i + (sx > 0 ? 2 : 0)) % 5];
      return <group key={`${sx}_${i}`}>
        <Bx m={col(c)} p={[sx * 1.02, 1.72, z]} s={[0.13, 0.3, 0.34]} sh={false} />
        <Bx m={yellow} p={[sx * 0.98, 1.52, z]} s={[0.03, 0.07, 0.3]} sh={false} />
      </group>;
    }))}
    {/* hanging modern aisle signs + sale tags */}
    {[[-3.6, 'AISLE 1', 'CEREAL'], [-6.4, 'AISLE 2', 'SNACKS']].map(([z, a, b]) => <group key={a as string} position={[0, 2.48, z as number]}>
      <Bx m={teal} p={[0, 0, 0]} s={[1.5, 0.44, 0.04]} sh={false} />
      {[0.03, -0.03].map((dz) => <Pl key={dz} m={plaque([[a as string, 1.1, '#ffffff'], [b as string, 0.7, '#f2d23a']], '#128a9a', '#f2d23a')}
        p={[0, 0, dz]} s={[1.42, 0.38]} r={dz < 0 ? [0, Math.PI, 0] : undefined} />)}
      {[-0.6, 0.6].map((x) => <Tb key={x} a={[x, 0.22, 0]} b={[x, 1.05, 0]} r={0.009} m={iron} />)}
    </group>)}
    {[[-1.0, 1.95, -4.4], [1.0, 1.95, -5.6], [-1.0, 1.95, -7.4]].map(([x, y, z], i) =>
      <Pl key={i} m={plaque([['SALE', 1, '#b2391f'], ['2 FOR $5', 0.8, '#241726']], '#f2d23a', '#b2391f')}
        p={[x, y, z]} s={[0.42, 0.3]} r={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0.06]} />)}
    {/* ceiling light strips + glossy modern floor strip down the centre aisle */}
    {[-3, -6, -9].map((z) => <group key={z}>
      <Bx m={white} p={[0, 3.48, z]} s={[1.7, 0.07, 0.34]} sh={false} />
      <Bx m={basic('#eaf6ff')} p={[0, 3.43, z]} s={[1.56, 0.03, 0.24]} sh={false} />
    </group>)}
    <Pl m={col('#dfe8ec')} p={[0, 0.016, -5.6]} s={[2.05, 7.4]} r={[-Math.PI / 2, 0, 0]} />
    <Bx m={teal} p={[0, 0.02, -2.05]} s={[2.05, 0.012, 0.14]} sh={false} />
    {/* promo endcaps over the can pyramids */}
    {[-2.2, 2.2].map((x) => <group key={x} position={[x, 0, -1.4]} rotation={[0, x < 0 ? 0.25 : -0.25, 0]}>
      <Bx m={white} p={[0, 0.55, 0]} s={[0.78, 1.1, 0.62]} />
      <Pl m={promoMat} p={[0, 0.55, 0.33]} s={[0.7, 1.0]} />
      <Bx m={yellow} p={[0, 1.16, 0]} s={[0.84, 0.1, 0.68]} sh={false} />
    </group>)}
    {/* scanner checkout over the brass register counter: belt, scanner, POS screen, card reader, receipt */}
    <Bx m={white} p={[-2.4, 1.1, 1.92]} s={[1.66, 0.09, 0.52]} />
    <Pl m={beltMat} p={[-2.4, 1.15, 1.92]} s={[1.56, 0.44]} r={[-Math.PI / 2, 0, 0]} />
    <Bx m={iron} p={[-2.62, 1.17, 1.92]} s={[0.34, 0.035, 0.3]} sh={false} />
    <Bx m={basic('#ff5a5a')} p={[-2.62, 1.19, 1.92]} s={[0.26, 0.012, 0.2]} sh={false} />
    <group position={[-2.62, 1.15, 1.68]}>
      <Bx m={teal} p={[0, 0.22, 0]} s={[0.4, 0.44, 0.09]} />
      <Bx m={iron} p={[0, 0.26, 0.055]} s={[0.3, 0.26, 0.02]} sh={false} />
      <Bx m={basic(beep > 0.1 ? '#ff2a2a' : '#7a1a1a')} p={[0, 0.26, 0.07]} s={[0.22, 0.05, 0.012]} sh={false} />
    </group>
    <mesh geometry={PLANE} material={laserMat} position={[-2.62, 1.34, 1.85]} rotation={[-0.55, 0, 0]} scale={[0.3, 0.42, 1]} />
    <group position={[-3.08, 1.15, 1.5]} rotation={[0, 0.42, 0]}>
      <Cy m={iron} p={[0, 0.14, 0]} s={[0.025, 0.28, 0.025]} />
      <Bx m={iron} p={[0, 0.52, 0]} s={[0.52, 0.4, 0.045]} />
      <Pl m={screenMat(f >= IDEA)} p={[0, 0.52, 0.028]} s={[0.47, 0.35]} />
    </group>
    <group position={[-1.82, 1.15, 1.98]} rotation={[0, -0.3, 0]}>
      <Bx m={iron} p={[0, 0.09, 0]} s={[0.13, 0.18, 0.05]} r={[-0.35, 0, 0]} />
      <Bx m={basic('#2ac5b8')} p={[0, 0.13, 0.035]} s={[0.09, 0.07, 0.012]} r={[-0.35, 0, 0]} sh={false} />
    </group>
    <group position={[-1.95, 1.15, 1.62]}>
      <Bx m={white} p={[0, 0.07, 0]} s={[0.24, 0.14, 0.26]} />
      <Pl m={creamDS} p={[0, 0.3, 0.05]} s={[0.15, 0.34]} r={[0.35, 0, 0]} />
      <Pl m={creamDS} p={[0, 0.44, 0.13]} s={[0.15, 0.2]} r={[0.95, 0, 0]} />
    </group>
    {/* bright packs waiting on the belt + plastic bag on the bagging hook */}
    {[[-2.95, '#e8483a'], [-2.62, '#2a9ac5'], [-2.3, '#3fae5a']].map(([x, c], i) =>
      <Bx key={i} m={col(c as string)} p={[x as number, 1.27, 1.92]} s={[0.2, 0.24, 0.16]} r={[0, i * 0.2 - 0.15, 0]} />)}
    <Bx m={col('#eef6f8')} p={[-1.62, 0.82, 2.05]} s={[0.34, 0.5, 0.2]} r={[0, 0.15, 0.04]} />
    <Tb a={[-1.62, 1.08, 2.05]} b={[-1.62, 1.22, 1.9]} r={0.012} m={iron} />
    {/* modern CHECKOUT banner in front of the PAY HERE hanging sign */}
    <group position={[-2.4, 2.38, 1.82]}>
      <Bx m={teal} p={[0, 0, 0]} s={[1.6, 0.46, 0.04]} sh={false} />
      {[0.03, -0.03].map((dz) => <Pl key={dz} m={plaque([['CHECKOUT', 1.1, '#ffffff'], ['SELF-SERVICE', 0.6, '#f2d23a']], '#128a9a', '#f2d23a')}
        p={[0, 0, dz]} s={[1.5, 0.4]} r={dz < 0 ? [0, Math.PI, 0] : undefined} />)}
    </group>
  </group>);
};

export const SetBefore: React.FC<P> = ({d, f, st, tod}) => (<>
  <Set m={d} f={f} /><Town tod={tod} /><StreetClock hours={st.clock} />
  {st.cars.map((c, i) => <Car key={i} c={c} />)}
  <Extras m={d} f={f} x={st.extra} />
</>);
/** after the cast: stage things (placards/coins) + meters, then the shot-gated redress overlays */
export const SetAfter: React.FC<P> = ({f, st, cam}) => {
  const shot = shotAt(f).name;
  return (<>
    <ThingsView t={st.things} f={f} cam={cam} />
    {st.meters.map((c, i) => <Meter key={i} c={c} />)}
    {(shot === 'twist' || shot === 'crash') && <Bank f={f} shot={shot} />}
    {shot === 'pinkpalace' && <Palace f={f} />}
    {shot === 'punchline' && <Modern f={f} />}
    <PropsB f={f} />
  </>);
};
