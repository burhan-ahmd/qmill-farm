// Semmelweis Set D (agent 7/24): Professor Klein office / Budapest study / asylum quiet room /
// Pasteur lab / modern sink hero ending. Spec: environment/v2/set-D-office-modern.md (D1+D2 +
// letter-room & asylum small lists) + SCRIPT-LOCKED beats 11-15 (Pasteur/Lister vindication).
// Pattern follows 03_piggly/set.tsx: shared unit geometries, cached toon materials, canvas-painted
// readable signs, tiny Bx/Pl/Cy/Sp/Tb/Sg builders, offsets >=0.01 (never coplanar), deterministic
// frame-driven animation only (f = local shot frame @30fps). Self-contained (react+three only) so
// the integrator can drop it into src/videos/<semmelweis>/ unchanged; the local ramp replicates
// engine LOOK_RAMP exactly, so swapping col() to engine lookToon later is a 1-line change.
//
// COORDINATES (every set, local): floor y=0, back wall z=-2.3, camera at +z looking -z,
// room x -3.6..3.6, wall top y=4.3. Characters are OTHER agents' work — anchors for them are
// exported in SET_D_ANCHORS. Caption safety: readable hero text sits y>=1.0 except the deliberate
// modern title band (final hold; integrator should fade captions for that hold, per spec D2).
// Dignity: no gore, no asylum horror/restraints, dismissal/death told by letter, empty bed, calendar.
import React from 'react';
import * as THREE from 'three';
import type {} from '@react-three/fiber'; // R3F JSX intrinsics (mesh/group) for standalone typecheck

export type SetDName = 'office' | 'budapest' | 'asylum' | 'pasteur' | 'modern';
export type SetDProps = {f?: number; progress?: number}; // progress 0..1 overrides f-derived beat progress

// ---------- frame math (30 fps, deterministic; same helpers as piggly set.tsx) ----------
const cl01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = cl01(t); return t * t * (3 - 2 * t); };
const seg = (f: number, a: number, b: number) => ease((f - a) / Math.max(1, b - a));
const flick = (f: number, seed = 0) => 0.82 + 0.18 * Math.sin(f * 0.9 + seed) * Math.sin(f * 0.37 + seed * 2.1);

// ---------- shared geometry + cached materials ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), PLANE = new THREE.PlaneGeometry(1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 14), CYLT = new THREE.CylinderGeometry(0.62, 1, 1, 16),
  SPH = new THREE.SphereGeometry(1, 14, 10), CIRC = new THREE.CircleGeometry(1, 28),
  CONE = new THREE.CylinderGeometry(0.42, 1, 1, 18, 1, true), TORUS = new THREE.TorusGeometry(1, 0.16, 8, 24);
const RAMP = (() => { // identical stops to engine/look/look.ts LOOK_RAMP
  const d = new Uint8Array([74, 76, 102, 255, 128, 128, 150, 255, 198, 196, 204, 255,
    240, 238, 238, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 5, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
const matCache = new Map<string, THREE.Material>();
const col = (c: string) => { const k = `col:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({gradientMap: RAMP, color: c}));
  return matCache.get(k)!; };
const basic = (c: string) => { const k = `bas:${c}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial({color: c})); return matCache.get(k)!; };
const glass = (c: string, op: number) => { const k = `gls:${c}:${op}`;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshBasicMaterial(
    {color: c, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide}));
  return matCache.get(k)!; };
/** canvas-texture material, cached by `key` — callers MUST fold any drawn state into the key */
const painted = (key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void,
  o: {rep?: [number, number]; basic?: boolean; alpha?: boolean; ds?: boolean} = {}) => {
  if (!matCache.has(key)) {
    if (typeof document === 'undefined') matCache.set(key, col('#c9b48e'));
    else { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rep[0], o.rep[1]); }
      matCache.set(key, o.basic
        ? new THREE.MeshBasicMaterial({map: t, transparent: !!o.alpha, alphaTest: o.alpha ? 0.08 : 0, side: THREE.DoubleSide})
        : new THREE.MeshToonMaterial({gradientMap: RAMP, map: t, side: o.ds ? THREE.DoubleSide : THREE.FrontSide})); }
  }
  return matCache.get(key)!;
};
const fitFont = (g: CanvasRenderingContext2D, text: string, maxW: number, px: number, font = FONT) => {
  let s = px; g.font = `900 ${s}px ${font}`;
  while (s > 10 && g.measureText(text).width > maxW) { s -= 4; g.font = `900 ${s}px ${font}`; }
  return g.font;
};
/** diegetic plaque: bg, border, centred lines [text, sizeFrac, colour?] — readable at 1080 wide */
const plaque = (lines: [string, number, string?][], bg: string, border: string, serif = false) => {
  const key = `plq:${bg}:${border}:${serif}:${lines.map((l) => l.join('/')).join('|')}`;
  return painted(key, 1024, 512, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    g.lineWidth = 18; g.strokeStyle = border; g.strokeRect(16, 16, 992, 480);
    g.lineWidth = 4; g.strokeRect(46, 46, 932, 420);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = lines.reduce((a, l) => a + l[1], 0), unit = 400 / Math.max(total, 0.01);
    let y = 256 - (total * unit) / 2;
    for (const [text, frac, c] of lines) {
      g.fillStyle = c ?? INK; g.font = fitFont(g, text, 880, frac * unit * 0.92, serif ? SERIF : FONT);
      g.fillText(text, 512, y + (frac * unit) / 2); y += frac * unit;
    }
  });
};
const paperLines = (g: CanvasRenderingContext2D, x: number, y: number, w: number, n: number, gap = 26, c = '#9a917c') => {
  g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w - ((i * 37) % 3) * w * 0.16, 9);
};

// ---------- tiny builders (flat toon + ink backing/trim, as piggly) ----------
type V3 = [number, number, number];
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
const Sg: React.FC<{mat: THREE.Material; p: V3; ry?: number; w: number; h: number; r?: V3}> = ({mat, p, ry = 0, w, h, r}) => (
  <group position={p} rotation={r ?? [0, ry, 0]}>
    <Bx m={col(INK)} p={[0, 0, -0.02]} s={[w + 0.07, h + 0.07, 0.03]} sh={false} />
    <Pl m={mat} p={[0, 0, 0.005]} s={[w, h]} />
  </group>
);

// ---------- shared set dressing ----------
const plankFloor = (key: string, base: string, dark: string, rep: [number, number]) =>
  painted(`floor:${key}`, 512, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6; i++) { const y = i * 86;
      g.fillStyle = i % 2 ? dark : base; g.fillRect(0, y, 512, 82);
      g.strokeStyle = 'rgba(36,23,38,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y + 84); g.lineTo(512, y + 84); g.stroke();
      g.strokeStyle = 'rgba(36,23,38,.22)'; g.lineWidth = 2;
      for (let s = 0; s < 5; s++) { g.beginPath(); g.moveTo(0, y + 14 + s * 15);
        g.bezierCurveTo(150, y + 10 + s * 15, 340, y + 20 + s * 15, 512, y + 13 + s * 15); g.stroke(); }
      g.fillStyle = INK; g.beginPath(); g.arc(30 + (i * 149) % 440, y + 42, 4, 0, 7); g.fill();
    }
  }, {rep});
const tileFloor = painted('floor:tile', 512, 512, (g) => {
  g.fillStyle = '#e8f0f0'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    g.fillStyle = (r + c) % 2 ? '#dce9ea' : '#f2f7f7'; g.fillRect(c * 128 + 3, r * 128 + 3, 122, 122);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(c * 128 + 10, r * 128 + 10, 60, 14);
  }
  g.strokeStyle = '#9fb8ba'; g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
}, {rep: [4, 4]});
/** room shell: back + side walls, skirting, cornice, floor. Front (+z) open for camera. */
const Shell: React.FC<{wall: string; wallLow?: string; floor: THREE.Material; trim: string}> = ({wall, wallLow, floor, trim}) => (<group>
  <Pl m={floor} p={[0, 0, 0.6]} s={[7.4, 6.2]} r={[-Math.PI / 2, 0, 0]} />
  <Bx m={col(wall)} p={[0, 2.15, -2.34]} s={[7.4, 4.3, 0.1]} sh={false} />
  {wallLow && <Bx m={col(wallLow)} p={[0, 0.6, -2.28]} s={[7.4, 1.2, 0.04]} sh={false} />}
  <Bx m={col(trim)} p={[0, 4.22, -2.27]} s={[7.4, 0.16, 0.06]} sh={false} />
  <Bx m={col(trim)} p={[0, 0.07, -2.27]} s={[7.4, 0.14, 0.06]} sh={false} />
  {[-1, 1].map((s) => <group key={s}>
    <Bx m={col(wall)} p={[s * 3.66, 2.15, 0.4]} s={[0.1, 4.3, 5.6]} sh={false} />
    {wallLow && <Bx m={col(wallLow)} p={[s * 3.6, 0.6, 0.4]} s={[0.04, 1.2, 5.6]} sh={false} />}
  </group>)}
</group>);
/** tall arched window with painted outside view, mullions, sill. Local origin at sill centre. */
const ArchWindow: React.FC<{p: V3; w: number; h: number; view: THREE.Material; frame: string; ry?: number}> =
({p, w, h, view, frame, ry = 0}) => (<group position={p} rotation={[0, ry, 0]}>
  <Pl m={view} p={[0, h / 2, -0.03]} s={[w, h]} />
  <mesh geometry={CIRC} material={view} position={[0, h, -0.03]} scale={[w / 2, w / 2, 1]} />
  <Bx m={col(frame)} p={[-w / 2 - 0.05, h / 2, 0]} s={[0.1, h + 0.1, 0.09]} />
  <Bx m={col(frame)} p={[w / 2 + 0.05, h / 2, 0]} s={[0.1, h + 0.1, 0.09]} />
  <mesh geometry={TORUS} material={col(frame)} position={[0, h, 0]} scale={[w / 2 + 0.05, w / 2 + 0.05, 0.5]} />
  {[-w / 6, w / 6].map((x) => <Bx key={x} m={col(frame)} p={[x, h / 2, 0.01]} s={[0.045, h, 0.05]} sh={false} />)}
  {[0.33, 0.66].map((t) => <Bx key={t} m={col(frame)} p={[0, h * t, 0.01]} s={[w, 0.045, 0.05]} sh={false} />)}
  <Bx m={col(frame)} p={[0, -0.05, 0.06]} s={[w + 0.34, 0.09, 0.24]} />
</group>);
const outsideDay = painted('view:vienna-day', 512, 768, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 768); grad.addColorStop(0, '#a8c8e4'); grad.addColorStop(1, '#e8e0c4');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#fff3c8'; g.beginPath(); g.arc(400, 110, 46, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  for (const [x, y, r] of [[110, 120, 44], [170, 100, 34], [330, 190, 38]] as const) {
    g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.55, 0, 0, 7); g.fill(); }
  g.fillStyle = '#8a7a68'; // rooftops + church spire (spec D1 item 5)
  g.beginPath(); g.moveTo(0, 768); g.lineTo(0, 560); g.lineTo(140, 490); g.lineTo(280, 560); g.lineTo(280, 768); g.fill();
  g.fillStyle = '#6e5c4c'; g.beginPath(); g.moveTo(250, 768); g.lineTo(250, 600); g.lineTo(390, 530); g.lineTo(512, 600); g.lineTo(512, 768); g.fill();
  g.fillStyle = '#4a4038'; g.fillRect(96, 330, 34, 190);
  g.beginPath(); g.moveTo(84, 336); g.lineTo(113, 210); g.lineTo(142, 336); g.fill();
  g.fillRect(109, 168, 7, 48); g.fillRect(96, 184, 33, 7);
  g.fillStyle = '#f6e7b4';
  for (let i = 0; i < 26; i++) g.fillRect(24 + (i * 83) % 460, 580 + (i * 47) % 150, 16, 24);
});
const outsideNight = painted('view:budapest-night', 512, 768, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 768); grad.addColorStop(0, '#16223e'); grad.addColorStop(1, '#2c3a5c');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#f4ecd6'; g.beginPath(); g.arc(386, 128, 42, 0, 7); g.fill();
  g.fillStyle = '#16223e'; g.beginPath(); g.arc(410, 112, 38, 0, 7); g.fill();
  g.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) { g.globalAlpha = 0.35 + ((i * 29) % 10) / 16;
    g.beginPath(); g.arc((i * 97) % 512, (i * 61) % 470, 2.4, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#101828';
  g.beginPath(); g.moveTo(0, 768); g.lineTo(0, 590); g.lineTo(170, 510); g.lineTo(330, 590); g.lineTo(330, 768); g.fill();
  g.beginPath(); g.moveTo(300, 768); g.lineTo(300, 625); g.lineTo(430, 555); g.lineTo(512, 615); g.lineTo(512, 768); g.fill();
  g.fillStyle = '#f2c46a';
  for (let i = 0; i < 18; i++) if (i % 3) g.fillRect(30 + (i * 89) % 440, 610 + (i * 53) % 120, 14, 20);
});
const outsideModern = painted('view:modern-city', 512, 768, (g) => {
  const grad = g.createLinearGradient(0, 0, 0, 768); grad.addColorStop(0, '#7ec3ec'); grad.addColorStop(1, '#dff2f2');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(92, 104, 52, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)';
  for (const [x, y, r] of [[300, 120, 46], [390, 96, 34], [180, 200, 36]] as const) {
    g.beginPath(); g.ellipse(x, y, r * 1.8, r * 0.55, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#3a5a72'; g.lineWidth = 5; g.lineCap = 'round';
  for (const [x, y] of [[350, 250], [410, 290], [300, 300]] as const) {
    g.beginPath(); g.moveTo(x - 22, y); g.quadraticCurveTo(x - 6, y - 14, x, y);
    g.quadraticCurveTo(x + 8, y - 14, x + 24, y); g.stroke(); }
  const cols = ['#b8d2de', '#9fc2d4', '#c8dde6', '#8fb4c8'];
  for (let i = 0; i < 7; i++) { const x = i * 76 - 8, h = 210 + ((i * 67) % 170);
    g.fillStyle = cols[i % 4]; g.fillRect(x, 768 - h, 66, h);
    g.fillStyle = '#eaf6ff';
    for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++)
      if ((r * 3 + c + i) % 3) g.fillRect(x + 9 + c * 20, 768 - h + 16 + r * 34, 12, 18); }
});
/** bookcase with readable spines, varied heights/colours, one leaning book, specimen jars */
const Bookcase: React.FC<{p: V3; w: number; h: number; titles: string[]; wood: string; ry?: number}> =
({p, w, h, titles, wood, ry = 0}) => {
  const cols = ['#6e2a2a', '#2e4a3a', '#3a3a5c', '#7a5a2a', '#5c2e42', '#2a5a5c', '#8a4a2a', '#463a2a'];
  const shelves = 5, sh = h / shelves;
  return <group position={p} rotation={[0, ry, 0]}>
    <Bx m={col(wood)} p={[0, h / 2, -0.16]} s={[w, h, 0.06]} />
    {[-w / 2, w / 2].map((x) => <Bx key={x} m={col(wood)} p={[x, h / 2, 0]} s={[0.07, h, 0.38]} />)}
    <Bx m={col(wood)} p={[0, h + 0.05, 0]} s={[w + 0.16, 0.1, 0.44]} />
    {Array.from({length: shelves}, (_, s) => {
      const y0 = s * sh, n = 9 + (s % 3);
      return <group key={s}>
        <Bx m={col(wood)} p={[0, y0 + 0.03, 0]} s={[w, 0.06, 0.38]} />
        {Array.from({length: n}, (_, i) => {
          const bw = (w - 0.24) / n, bh = sh * (0.68 + ((i * 37 + s * 13) % 10) / 42);
          const lean = s === 2 && i === n - 1;
          return <group key={i} position={[-w / 2 + 0.12 + bw * (i + 0.5), y0 + 0.06 + bh / 2, 0.02]}
            rotation={[0, 0, lean ? 0.22 : 0]}>
            <Bx m={col(cols[(i + s * 3) % cols.length])} p={[0, 0, 0]} s={[bw * 0.86, bh, 0.26]} sh={false} />
            <Bx m={col('#c9a24a')} p={[0, bh * 0.3, 0.135]} s={[bw * 0.86, 0.025, 0.012]} sh={false} />
            <Bx m={col('#c9a24a')} p={[0, -bh * 0.32, 0.135]} s={[bw * 0.86, 0.025, 0.012]} sh={false} />
          </group>;
        })}
        {s === 1 && titles.slice(0, 3).map((t, i) =>
          <Pl key={t} m={plaque([[t, 1, '#f6e7b4']], '#3a2a20', '#c9a24a', true)}
            p={[-w / 4 + i * w / 4, y0 + sh * 0.44, 0.165]} s={[w / 4.4, sh * 0.62]} />)}
      </group>;
    })}
    {/* specimen jars on top shelf edge */}
    {[-w / 4, w / 4].map((x) => <group key={x} position={[x, h - sh + 0.06, 0.1]}>
      <Cy m={glass('#cfe0d8', 0.4)} p={[0, 0.17, 0]} s={[0.11, 0.34, 0.11]} sh={false} />
      <Sp m={col('#8a9a7a')} p={[0, 0.13, 0]} s={[0.07, 0.1, 0.07]} sh={false} />
      <Cy m={col('#6e4a2a')} p={[0, 0.36, 0]} s={[0.115, 0.045, 0.115]} sh={false} />
      <Pl m={plaque([['SPECIMEN', 1]], '#f4ecd6', INK, true)} p={[0, 0.17, 0.115]} s={[0.17, 0.09]} />
    </group>)}
    <Tb a={[-w / 2, h - 0.22, 0.26]} b={[w / 2, h - 0.22, 0.26]} r={0.018} m={col('#b08d3e')} />
  </group>;
};
/** enamel basin on stand — the thesis prop, rhymes in every era (office door / Budapest / asylum) */
const BasinStand: React.FC<{p: V3; ry?: number; water?: string; label?: string}> =
({p, ry = 0, water = '#dde8d8', label}) => (<group position={p} rotation={[0, ry, 0]}>
  {[-0.24, 0, 0.24].map((x, i) => <Tb key={x} a={[x, 0, i === 1 ? -0.2 : 0.16]} b={[x * 0.55, 0.72, 0]} r={0.02} m={col('#2b2b2e')} />)}
  <mesh geometry={TORUS} material={col('#2b2b2e')} position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.3, 0.3, 0.35]} />
  <Cy m={col('#f2efe6')} p={[0, 0.8, 0]} s={[0.36, 0.17, 0.36]} tap />
  <mesh geometry={TORUS} material={col('#f2efe6')} position={[0, 0.885, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.365, 0.365, 0.3]} />
  <mesh geometry={CIRC} material={glass(water, 0.88)} position={[0, 0.865, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.32} />
  {[0.1, 0.19, 0.27].map((r) => <mesh key={r} geometry={TORUS} material={basic('#ffffff')}
    position={[0, 0.872, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[r, r, 0.12]} />)}
  <Tb a={[0.34, 0.86, 0]} b={[0.52, 0.78, 0]} r={0.016} m={col('#8a8a92')} />
  <Bx m={col('#ede6d6')} p={[0.52, 0.62, 0]} s={[0.05, 0.34, 0.24]} />
  <Bx m={col('#8aa0b4')} p={[0.52, 0.5, 0]} s={[0.055, 0.05, 0.24]} sh={false} />
  {label && <Sg mat={plaque([[label, 1]], '#f4ecd6', '#3f5a4c', true)} p={[0, 0.52, 0.3]} w={0.52} h={0.17} />}
</group>);
/** oil lamp with animated flame; brightest-object storytelling in Budapest/asylum */
const OilLamp: React.FC<{p: V3; f: number; s?: number}> = ({p, f, s = 1}) => {
  const fl = flick(f, p[0] * 3);
  return <group position={p} scale={s}>
    <Cy m={col('#b08d3e')} p={[0, 0.03, 0]} s={[0.11, 0.06, 0.11]} />
    <Cy m={glass('#f2c46a', 0.55)} p={[0, 0.13, 0]} s={[0.075, 0.14, 0.075]} sh={false} />
    <Sp m={basic('#ffd98a')} p={[0, 0.15 + 0.012 * fl, 0]} s={[0.028, 0.055 * fl, 0.028]} sh={false} />
    <Cy m={glass('#e8f0f0', 0.22)} p={[0, 0.32, 0]} s={[0.045, 0.26, 0.045]} tap sh={false} />
    <Sp m={glass('#ffca7a', 0.16)} p={[0, 0.2, 0]} s={[0.34, 0.3, 0.34]} sh={false} />
    <Tb a={[0.1, 0.05, 0]} b={[0.19, 0.16, 0]} r={0.012} m={col('#b08d3e')} />
  </group>;
};
const Plant: React.FC<{p: V3; s?: number; pot?: string}> = ({p, s = 1, pot = '#b45a3a'}) => (<group position={p} scale={s}>
  <Cy m={col(pot)} p={[0, 0.14, 0]} s={[0.16, 0.28, 0.16]} tap />
  <Cy m={col(pot)} p={[0, 0.29, 0]} s={[0.175, 0.05, 0.175]} sh={false} />
  {Array.from({length: 9}, (_, i) => { const a = (i / 9) * Math.PI * 2, tilt = 0.45 + (i % 3) * 0.22;
    return <Sp key={i} m={col(i % 2 ? '#2e6a3e' : '#3f8a4e')}
      p={[Math.cos(a) * 0.17, 0.52 + (i % 3) * 0.09, Math.sin(a) * 0.17]}
      s={[0.07, 0.24, 0.035]} sh={false} />; })}
  <Sp m={col('#3f8a4e')} p={[0, 0.66, 0]} s={[0.09, 0.26, 0.05]} sh={false} />
</group>);
const WallClock: React.FC<{p: V3; hour: number; minute: number; rim?: string}> = ({p, hour, minute, rim = '#4a3320'}) => {
  const ha = -((hour % 12) / 12) * Math.PI * 2, ma = -(minute / 60) * Math.PI * 2;
  return <group position={p}>
    <mesh geometry={CIRC} material={col(rim)} scale={0.34} />
    <mesh geometry={CIRC} material={col('#f4ecd6')} position={[0, 0, 0.015]} scale={0.3} />
    {Array.from({length: 12}, (_, i) => { const a = (i / 12) * Math.PI * 2;
      return <Bx key={i} m={col(INK)} p={[Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.025]}
        s={[i % 3 ? 0.018 : 0.032, i % 3 ? 0.05 : 0.08, 0.01]} r={[0, 0, -a]} sh={false} />; })}
    <Tb a={[0, 0, 0.03]} b={[Math.sin(-ha) * 0.16, Math.cos(-ha) * 0.16, 0.03]} r={0.016} m={col(INK)} />
    <Tb a={[0, 0, 0.035]} b={[Math.sin(-ma) * 0.24, Math.cos(-ma) * 0.24, 0.035]} r={0.011} m={col(INK)} />
    <Sp m={col('#b08d3e')} p={[0, 0, 0.04]} s={[0.03, 0.03, 0.02]} sh={false} />
  </group>;
};
/** simple iron bed, dressed differently per era via blanket colour */
const Bed: React.FC<{p: V3; ry?: number; blanket: string; frame?: string; modern?: boolean}> =
({p, ry = 0, blanket, frame = '#2b2b2e', modern = false}) => (<group position={p} rotation={[0, ry, 0]}>
  <Bx m={col(modern ? '#eef2f2' : '#ede6d6')} p={[0, 0.52, 0]} s={[1.0, 0.2, 2.05]} />
  <Bx m={col(blanket)} p={[0, 0.6, 0.34]} s={[1.04, 0.13, 1.32]} />
  {[0.02, 0.34, 0.66].map((z) => <Bx key={z} m={col(blanket)} p={[0, 0.675, z]} s={[1.05, 0.025, 0.09]} sh={false} />)}
  <Bx m={col('#ffffff')} p={[0, 0.66, -0.78]} s={[0.68, 0.15, 0.42]} r={[-0.16, 0, 0]} />
  {[-1.02, 1.02].map((z) => <group key={z}>
    {[-0.48, 0.48].map((x) => <Cy key={x} m={col(frame)} p={[x, 0.55, z]} s={[0.035, 1.1, 0.035]} />)}
    <Tb a={[-0.48, 1.08, z]} b={[0.48, 1.08, z]} r={0.03} m={col(frame)} />
    {[-0.24, 0, 0.24].map((x) => <Cy key={x} m={col(frame)} p={[x, 0.82, z]} s={[0.016, 0.52, 0.016]} sh={false} />)}
    {modern && [-0.42, 0.42].map((x) => <Cy key={'c' + x} m={col('#3a3a42')} p={[x, 0.07, z * 0.92]}
      s={[0.07, 0.045, 0.07]} r={[0, 0, Math.PI / 2]} />)}
  </group>)}
  {modern && <group>
    <Bx m={col('#0e7c86')} p={[0.56, 0.86, -0.7]} s={[0.07, 0.2, 0.3]} sh={false} />
    <Sp m={basic('#e86a5a')} p={[0.6, 0.92, -0.7]} s={[0.028, 0.028, 0.028]} sh={false} />
  </group>}
</group>);
const dust = (n: number, cx: number, cy: number, cz: number, spread: V3, f: number, c = '#ffe9b8') =>
  Array.from({length: n}, (_, i) => {
    const r1 = ((i * 37) % 10) / 10, r2 = ((i * 53) % 10) / 10, r3 = ((i * 71) % 10) / 10;
    return <Sp key={i} m={glass(c, 0.5)} sh={false}
      p={[cx + (r1 - 0.5) * spread[0] + Math.sin(f * 0.02 + i * 1.7) * 0.05,
          cy + (r2 - 0.5) * spread[1] + Math.sin(f * 0.015 + i) * 0.04,
          cz + (r3 - 0.5) * spread[2]]}
      s={[0.012, 0.012, 0.012]} />;
  });

// ================= D1 — PROFESSOR KLEIN OFFICE / DISMISSAL (spec items 1-49) =================
// Power in shadow left, truth in window light right. Letter slides toward camera on progress
// (default: frames 30-70). Klein sits behind desk (anchor office.klein), Semmelweis stands
// right in the blinds shaft (anchor office.semmelweis) holding the unopened chart roll.
const letterMat = painted('klein-letter', 768, 512, (g) => {
  g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 768, 512);
  g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(10, 10, 748, 492);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#6e1f1f'; g.font = fitFont(g, 'FIRST MATERNITY CLINIC', 640, 44, SERIF);
  g.fillText('FIRST MATERNITY CLINIC', 384, 66);
  g.fillStyle = INK; g.font = fitFont(g, 'Vienna, 1849', 640, 84, SERIF);
  g.fillText('Vienna, 1849', 384, 168);
  g.font = fitFont(g, 'Your appointment', 680, 76, SERIF); g.fillText('Your appointment', 384, 272);
  g.font = fitFont(g, 'is not renewed.', 680, 76, SERIF); g.fillText('is not renewed.', 384, 360);
  paperLines(g, 120, 420, 360, 2, 24);
  g.beginPath(); g.arc(640, 428, 46, 0, 7); g.fillStyle = '#a62b25'; g.fill();
  g.lineWidth = 5; g.strokeStyle = '#6e1f1f'; g.stroke();
  g.fillStyle = '#f7f1e1'; g.font = `900 52px ${SERIF}`; g.fillText('K', 640, 432);
});
const portraitMat = painted('klein-portrait', 512, 640, (g) => {
  g.fillStyle = '#3a2e3a'; g.fillRect(0, 0, 512, 640);
  g.fillStyle = '#57455a'; g.beginPath(); g.ellipse(256, 300, 190, 250, 0, 0, 7); g.fill();
  g.fillStyle = '#2c2c38'; g.beginPath(); g.moveTo(96, 640); g.quadraticCurveTo(256, 420, 416, 640); g.fill();
  g.fillStyle = '#f6e7b4'; g.beginPath(); g.moveTo(216, 470); g.lineTo(296, 470); g.lineTo(256, 580); g.fill();
  g.beginPath(); g.arc(256, 540, 26, 0, 7); g.fillStyle = '#c9a24a'; g.fill();
  g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#fdf9f6'; g.beginPath(); g.ellipse(256, 300, 104, 122, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#e8e4da'; // powdered hair wings
  g.beginPath(); g.ellipse(150, 280, 44, 110, 0.15, 0, 7); g.fill();
  g.beginPath(); g.ellipse(362, 280, 44, 110, -0.15, 0, 7); g.fill();
  g.beginPath(); g.ellipse(256, 196, 104, 44, 0, Math.PI, 0); g.fill();
  g.fillStyle = INK;
  for (const dx of [-38, 38]) { g.beginPath(); g.ellipse(256 + dx, 292, 9, 12, 0, 0, 7); g.fill(); }
  g.lineWidth = 9; g.strokeStyle = '#d8d2c4'; g.lineCap = 'round'; // walrus moustache
  g.beginPath(); g.moveTo(256, 348); g.quadraticCurveTo(196, 330, 176, 386); g.stroke();
  g.beginPath(); g.moveTo(256, 348); g.quadraticCurveTo(316, 330, 336, 386); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 7;
  g.beginPath(); g.moveTo(196, 262); g.lineTo(238, 272); g.stroke();
  g.beginPath(); g.moveTo(316, 262); g.lineTo(274, 272); g.stroke();
});
const anatomyMat = painted('anatomy-chart', 512, 640, (g) => {
  g.fillStyle = '#f2ead2'; g.fillRect(0, 0, 512, 640);
  g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(10, 10, 492, 620);
  g.textAlign = 'center'; g.fillStyle = INK; g.font = `900 62px ${SERIF}`; g.fillText('ANATOMY', 256, 78);
  g.strokeStyle = INK; g.lineWidth = 6;
  g.beginPath(); g.ellipse(150, 220, 62, 76, 0, 0, 7); g.stroke(); // skull
  g.fillStyle = INK;
  for (const dx of [-24, 24]) { g.beginPath(); g.ellipse(150 + dx, 212, 13, 17, 0, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(150, 238); g.lineTo(138, 264); g.lineTo(162, 264); g.fill();
  for (let i = 0; i < 4; i++) g.fillRect(122 + i * 15, 286, 9, 26);
  for (let i = 0; i < 6; i++) { // rib arcs
    g.beginPath(); g.ellipse(356, 210 + i * 44, 92 - i * 6, 30, 0, 0.15, Math.PI - 0.15); g.stroke(); }
  g.beginPath(); g.moveTo(356, 160); g.lineTo(356, 520); g.stroke();
  g.fillStyle = '#a62b25'; g.beginPath();
  g.moveTo(356, 330); g.bezierCurveTo(300, 270, 268, 330, 356, 410);
  g.bezierCurveTo(444, 330, 412, 270, 356, 330); g.fill();
  paperLines(g, 56, 540, 400, 3, 26);
  g.beginPath(); g.arc(256, 30, 14, 0, 7); g.fillStyle = '#a62b25'; g.fill();
});
const rugMat = painted('office-rug', 768, 512, (g) => {
  g.fillStyle = '#5c2430'; g.fillRect(0, 0, 768, 512);
  g.lineWidth = 10; g.strokeStyle = '#c9a24a'; g.strokeRect(24, 24, 720, 464);
  g.lineWidth = 4; g.strokeRect(58, 58, 652, 396);
  g.fillStyle = '#c9a24a';
  for (let i = 0; i < 12; i++) for (const y of [40, 472]) {
    g.save(); g.translate(70 + i * 58, y); g.rotate(Math.PI / 4); g.fillRect(-11, -11, 22, 22); g.restore(); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
    g.save(); g.translate(120 + c * 90, 110 + r * 98); g.rotate(Math.PI / 4);
    g.fillStyle = (r + c) % 2 ? '#7a3442' : '#8a6a3a'; g.fillRect(-24, -24, 48, 48); g.restore(); }
  const grad = g.createLinearGradient(300, 0, 470, 0); // pale worn path door->desk
  grad.addColorStop(0, 'rgba(232,220,196,0)'); grad.addColorStop(0.5, 'rgba(232,220,196,.38)');
  grad.addColorStop(1, 'rgba(232,220,196,0)'); g.fillStyle = grad; g.fillRect(300, 0, 170, 512);
});
export const ProfessorOffice: React.FC<SetDProps> = ({f = 0, progress}) => {
  const slide = progress !== undefined ? ease(progress) : seg(f, 30, 72);
  const ember = flick(f, 1.3), walnut = col('#5c3e28'), walnutD = col('#3e2818'),
    brass = col('#b08d3e'), oxblood = col('#3a1e26'), cream = col('#f4ecd6');
  return <group>
    <Shell wall="#4a3428" wallLow="#38261c" trim="#2e1e14"
      floor={plankFloor('office', '#6e4a2e', '#5c3c24', [3, 3])} />
    {/* wood panelling: two rows of moulded panels on back wall (item 1-3) */}
    {[-2.7, -0.9, 0.9, 2.7].map((x) => [1.55, 3.15].map((y) => <group key={`${x}_${y}`}>
      <Bx m={col('#54382a')} p={[x, y, -2.27]} s={[1.55, 1.35, 0.03]} sh={false} />
      <Bx m={col('#65452f')} p={[x, y, -2.25]} s={[1.34, 1.14, 0.02]} sh={false} />
    </group>))}
    {Array.from({length: 24}, (_, i) => // dentil cornice
      <Bx key={i} m={col('#65452f')} p={[-3.45 + i * 0.3, 4.05, -2.25]} s={[0.16, 0.12, 0.05]} sh={false} />)}
    <Bx m={col('#2e1e14')} p={[0, 1.22, -2.25]} s={[7.4, 0.06, 0.05]} sh={false} />
    <Pl m={rugMat} p={[0, 0.012, 0.55]} s={[3.9, 2.9]} r={[-Math.PI / 2, 0, 0]} />
    {/* bookcase left (shadow side) + fireplace far left */}
    <Bookcase p={[-2.45, 0, -2.02]} w={1.9} h={3.5} wood="#3e2818"
      titles={['OBSTETRICS', 'ANATOMY', 'PATHOLOGY', 'MIDWIFERY', 'SURGERY', 'FEVER']} />
    <group position={[-3.42, 0, -0.5]} rotation={[0, Math.PI / 2, 0]}>
      <Bx m={col('#7a6a5c')} p={[0, 0.75, 0]} s={[1.5, 1.5, 0.34]} />
      {Array.from({length: 5}, (_, r) => Array.from({length: 4}, (_, c) =>
        <Bx key={`${r}_${c}`} m={col((r + c) % 2 ? '#86766a' : '#6e5e50')} sh={false}
          p={[-0.55 + c * 0.37 + (r % 2) * 0.12, 0.18 + r * 0.3, 0.18]} s={[0.34, 0.26, 0.02]} />))}
      <Bx m={col('#241a16')} p={[0, 0.52, 0.16]} s={[0.86, 0.92, 0.1]} sh={false} />
      <mesh geometry={CIRC} material={col('#241a16')} position={[0, 0.98, 0.16]} scale={[0.43, 0.43, 1]} />
      <Bx m={walnut} p={[0, 1.58, 0.06]} s={[1.72, 0.1, 0.5]} />
      {[-0.2, 0.05, 0.26].map((x, i) => <Cy key={x} m={col('#3a2618')} p={[x, 0.24 + i * 0.05, 0.24]}
        s={[0.07, 0.62, 0.07]} r={[Math.PI / 2.3, 0, 0.5 - i * 0.45]} />)}
      {Array.from({length: 9}, (_, i) =>
        <Sp key={i} m={basic(i % 2 ? '#ff7a2a' : '#e8481a')} sh={false}
          p={[-0.3 + (i % 5) * 0.15, 0.16 + Math.floor(i / 5) * 0.07, 0.26]} s={[0.055, 0.04, 0.05]} />)}
      {[-0.14, 0.12].map((x, i) => <Sp key={x} m={glass('#ffb04a', 0.75)} sh={false}
        p={[x, 0.52 + 0.05 * ember, 0.26]} s={[0.09, 0.24 * ember + i * 0.05, 0.07]} />)}
      <Sp m={glass('#ff8a3a', 0.14)} p={[0, 0.55, 0.42]} s={[0.62, 0.55, 0.3]} sh={false} />
      {/* mantel: clock + lit candlesticks */}
      <Bx m={walnutD} p={[0, 1.78, 0.06]} s={[0.34, 0.3, 0.14]} />
      <mesh geometry={CIRC} material={cream} position={[0, 1.8, 0.14]} scale={0.11} />
      <Tb a={[0, 1.8, 0.15]} b={[0.05, 1.87, 0.15]} r={0.008} m={col(INK)} />
      {[-0.58, 0.58].map((x) => <group key={x} position={[x, 1.63, 0.06]}>
        <Cy m={brass} p={[0, 0.03, 0]} s={[0.06, 0.06, 0.06]} />
        <Cy m={cream} p={[0, 0.2, 0]} s={[0.028, 0.28, 0.028]} sh={false} />
        <Sp m={basic('#ffd98a')} p={[0, 0.39, 0]} s={[0.022, 0.045 * flick(f, x * 5), 0.022]} sh={false} />
      </group>)}
      <Tb a={[0.72, 0, 0.3]} b={[0.6, 0.85, 0.2]} r={0.014} m={col('#2b2b2e')} />
      <Sp m={brass} p={[0.6, 0.88, 0.2]} s={[0.035, 0.035, 0.035]} sh={false} />
      <Cy m={col('#2b2b2e')} p={[-0.78, 0.18, 0.34]} s={[0.2, 0.36, 0.2]} tap />
      <Sp m={col('#1c1c22')} p={[-0.78, 0.38, 0.34]} s={[0.17, 0.08, 0.17]} sh={false} />
    </group>
    {/* portrait, diploma, anatomy chart, wall clock (items 37-40) */}
    <Sg mat={portraitMat} p={[-0.75, 2.95, -2.2]} w={0.86} h={1.08} />
    <Sg mat={plaque([['J. KLEIN · DIRECTOR', 1, '#f6e7b4']], '#3a2a20', '#c9a24a', true)}
      p={[-0.75, 2.28, -2.2]} w={0.92} h={0.2} />
    <Sg mat={painted('diploma', 512, 384, (g) => {
      g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 512, 384);
      g.lineWidth = 8; g.strokeStyle = '#b08d3e'; g.strokeRect(14, 14, 484, 356);
      g.textAlign = 'center'; g.fillStyle = INK;
      g.font = fitFont(g, 'UNIVERSITY OF VIENNA', 440, 52, SERIF); g.fillText('UNIVERSITY OF VIENNA', 256, 92);
      paperLines(g, 86, 140, 340, 4, 34);
      g.beginPath(); g.arc(410, 300, 38, 0, 7); g.fillStyle = '#a62b25'; g.fill();
      g.fillStyle = '#f7f1e1'; g.font = `900 40px ${SERIF}`; g.fillText('V', 410, 314);
    })} p={[0.55, 3.25, -2.2]} w={0.95} h={0.71} />
    <Sg mat={anatomyMat} p={[1.05, 2.15, -2.21]} w={0.62} h={0.78} r={[0, 0, 0.02]} />
    <WallClock p={[0.55, 2.35, -2.22]} hour={11} minute={55} />
    {/* tall window right + venetian blinds top 60% + curtain + plant (items 4-7) */}
    <ArchWindow p={[2.35, 0.85, -2.24]} w={1.35} h={2.35} view={outsideDay} frame="#3e2818" />
    {Array.from({length: 13}, (_, i) =>
      <Bx key={i} m={col(i % 2 ? '#d8c8a8' : '#c8b48e')} sh={false}
        p={[2.35, 3.62 - i * 0.115, -2.12]} s={[1.3, 0.075, 0.02]} r={[0.5, 0, 0]} />)}
    {[-0.5, 0.5].map((dx) => <Tb key={dx} a={[2.35 + dx, 3.7, -2.1]} b={[2.35 + dx, 2.05, -2.1]} r={0.006} m={cream} />)}
    <Sp m={brass} p={[2.88, 2.0, -2.08]} s={[0.03, 0.05, 0.03]} sh={false} />
    <Plant p={[1.85, 0.82, -2.05]} s={0.85} />
    <group position={[3.35, 0, 1.5]}> {/* burgundy curtain, right foreground parallax edge */}
      {Array.from({length: 5}, (_, i) =>
        <Cy key={i} m={col(i % 2 ? '#5c2430' : '#4a1c28')} p={[-0.16 + i * 0.09, 2.0, Math.sin(i * 1.4) * 0.07]}
          s={[0.075, 4.0, 0.075]} />)}
      <Tb a={[-0.3, 4.02, 0]} b={[0.3, 4.02, 0]} r={0.025} m={brass} />
    </group>
    {/* blinds light stripes raking across desk/rug + dust in shaft (items 46-47) */}
    {Array.from({length: 6}, (_, i) =>
      <Pl key={i} m={glass('#ffe9b8', 0.13)} p={[1.15 - i * 0.34, 0.03, -0.7 + i * 0.3]}
        s={[0.2, 3.4]} r={[-Math.PI / 2, 0, 0.62]} />)}
    <Pl m={glass('#ffe9b8', 0.06)} p={[2.35, 1.9, -0.9]} s={[0.7, 3.2]} r={[0, 0.35, 0.5]} />
    {dust(26, 1.7, 2.1, -1.2, [1.7, 2.2, 1.4], f)}
    {/* Klein high-back chair behind desk + cane */}
    <group position={[-0.35, 0, -1.45]}>
      <Bx m={oxblood} p={[0, 1.25, -0.12]} s={[0.92, 1.7, 0.16]} />
      <Bx m={col('#b08d3e')} p={[0, 2.12, -0.12]} s={[0.98, 0.07, 0.18]} sh={false} />
      {[-0.26, 0, 0.26].map((x) => [0.85, 1.25, 1.65].map((y) =>
        <Sp key={`${x}_${y}`} m={col('#241118')} p={[x, y, -0.03]} s={[0.028, 0.028, 0.02]} sh={false} />))}
      <Bx m={oxblood} p={[0, 0.52, 0.12]} s={[0.88, 0.16, 0.62]} />
      {[-0.52, 0.52].map((x) => <group key={x}>
        <Bx m={walnutD} p={[x, 0.78, 0.14]} s={[0.1, 0.09, 0.66]} />
        <Cy m={walnutD} p={[x, 0.4, 0.4]} s={[0.045, 0.8, 0.045]} />
      </group>)}
      <Tb a={[0.72, 0, 0.3]} b={[0.58, 1.15, 0.05]} r={0.02} m={walnutD} />
      <Sp m={brass} p={[0.58, 1.18, 0.05]} s={[0.045, 0.045, 0.045]} sh={false} />
    </group>
    {/* MASSIVE fortress desk (items 11-14) */}
    <group position={[-0.1, 0, -0.55]}>
      <Bx m={walnut} p={[0, 1.02, 0]} s={[2.9, 0.1, 1.25]} />
      <Bx m={col('#345c46')} p={[0, 1.08, 0]} s={[2.55, 0.025, 0.98]} sh={false} />
      <Bx m={brass} p={[0, 1.085, 0.5]} s={[2.55, 0.012, 0.03]} sh={false} />
      {[-0.98, 0.98].map((x) => <group key={x}>
        <Bx m={walnut} p={[x, 0.5, 0]} s={[0.82, 0.96, 1.1]} />
        {[0.78, 0.5, 0.22].map((y) => <group key={y}>
          <Bx m={col('#65452f')} p={[x, y, 0.565]} s={[0.68, 0.22, 0.03]} sh={false} />
          <Tb a={[x - 0.13, y, 0.6]} b={[x + 0.13, y, 0.6]} r={0.016} m={brass} />
          {[-0.13, 0.13].map((dx) => <Sp key={dx} m={brass} p={[x + dx, y, 0.585]} s={[0.028, 0.028, 0.028]} sh={false} />)}
        </group>)}
      </group>)}
      <Bx m={col('#1c120c')} p={[0, 0.48, -0.1]} s={[1.05, 0.92, 0.9]} sh={false} />
      {/* HERO dismissal letter, angled to camera, slides toward Semmelweis */}
      <group position={[-0.25 + slide * 0.55, 1.1, 0.05 + slide * 0.34]} rotation={[-0.62, 0, -0.1 + slide * 0.06]}>
        <Bx m={cream} p={[0, 0, -0.008]} s={[0.92, 0.62, 0.014]} sh={false} />
        <Pl m={letterMat} p={[0, 0, 0.004]} s={[0.88, 0.58]} />
      </group>
      {/* ledgers CLINIC I / 1848 / 1847 */}
      {[['CLINIC I', 0], ['1848', 1], ['1847', 2]].map(([t, i]) => <group key={t as string}
        position={[-1.12, 1.13 + (i as number) * 0.085, -0.32]} rotation={[0, (i as number) * 0.14 - 0.1, 0]}>
        <Bx m={col(['#5c2430', '#2e4a3a', '#3a3a5c'][i as number])} p={[0, 0, 0]} s={[0.52, 0.08, 0.38]} />
        <Bx m={cream} p={[0.02, 0, 0]} s={[0.5, 0.06, 0.34]} sh={false} />
        <Pl m={plaque([[t as string, 1, '#f6e7b4']], '#3a2a20', '#c9a24a', true)} p={[0, 0.045, 0]}
          s={[0.42, 0.2]} r={[-Math.PI / 2, 0, 0]} />
      </group>)}
      {/* inkwell, quill, letter opener, papers, spectacles, pocket watch, teacup */}
      <group position={[0.62, 1.09, -0.38]}>
        <Cy m={col('#1c1c22')} p={[0, 0.045, 0]} s={[0.065, 0.09, 0.065]} />
        <mesh geometry={CIRC} material={basic('#0c0c14')} position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.045} />
        <Tb a={[0, 0.08, 0]} b={[0.3, 0.2, -0.12]} r={0.008} m={cream} />
        <Sp m={cream} p={[0.34, 0.23, -0.14]} s={[0.05, 0.11, 0.015]} sh={false} />
      </group>
      <group position={[0.95, 1.1, 0.28]} rotation={[0, -0.5, 0]}>
        <Bx m={col('#c8ccd4')} p={[0, 0.008, 0]} s={[0.3, 0.014, 0.045]} sh={false} />
        <Cy m={brass} p={[-0.2, 0.015, 0]} s={[0.025, 0.03, 0.025]} sh={false} />
      </group>
      {[0, 1, 2].map((i) => <Bx key={i} m={cream} p={[1.08, 1.1 + i * 0.016, -0.3]}
        s={[0.44, 0.014, 0.58]} r={[0, i * 0.12, 0]} sh={false} />)}
      <group position={[0.28, 1.1, 0.42]}>
        {[-0.07, 0.07].map((x) => <mesh key={x} geometry={TORUS} material={brass}
          position={[x, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.055, 0.055, 0.18]} />)}
        <Tb a={[-0.02, 0.012, 0]} b={[0.02, 0.012, 0]} r={0.006} m={brass} />
      </group>
      <group position={[-0.72, 1.1, 0.4]}>
        <Cy m={brass} p={[0, 0.018, 0]} s={[0.075, 0.036, 0.075]} />
        <mesh geometry={CIRC} material={cream} position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.062} />
        <Tb a={[0, 0.04, 0]} b={[0.03, 0.04, -0.04]} r={0.005} m={col(INK)} />
      </group>
      <group position={[1.28, 1.09, 0.32]}>
        <Cy m={cream} p={[0, 0.012, 0]} s={[0.11, 0.02, 0.11]} sh={false} />
        <Cy m={cream} p={[0, 0.06, 0]} s={[0.075, 0.08, 0.075]} tap />
        <mesh geometry={CIRC} material={col('#6e4a2a')} position={[0, 0.098, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.062} />
      </group>
      {/* green-shade brass desk lamp, warm pool */}
      <group position={[-1.3, 1.09, 0.34]}>
        <Cy m={brass} p={[0, 0.025, 0]} s={[0.11, 0.05, 0.11]} />
        <Cy m={brass} p={[0, 0.24, 0]} s={[0.018, 0.44, 0.018]} />
        <mesh geometry={CONE} material={col('#1e6a4a')} position={[0, 0.5, 0]} scale={[0.26, 0.18, 0.26]} castShadow />
        <Sp m={basic('#ffe9a8')} p={[0, 0.44, 0]} s={[0.05, 0.05, 0.05]} sh={false} />
        <Sp m={glass('#ffca7a', 0.13)} p={[0, 0.42, 0]} s={[0.42, 0.34, 0.42]} sh={false} />
      </group>
      {/* globe + anatomical torso model */}
      <group position={[1.32, 1.09, -0.38]}>
        <Cy m={walnutD} p={[0, 0.03, 0]} s={[0.14, 0.06, 0.14]} />
        <Sp m={painted('globe', 512, 256, (g) => {
          g.fillStyle = '#7aa8c4'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c9b48e';
          for (const [x, y, w, h] of [[60, 50, 110, 80], [210, 40, 130, 70], [360, 90, 90, 90], [120, 150, 70, 70]] as const) {
            g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0.4, 0, 7); g.fill(); }
          g.strokeStyle = 'rgba(36,23,38,.35)'; g.lineWidth = 3;
          for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(512, i * 64); g.stroke(); }
        })} p={[0, 0.3, 0]} s={[0.21, 0.21, 0.21]} />
        <mesh geometry={TORUS} material={brass} position={[0, 0.3, 0]} rotation={[0, 0.4, 0.42]} scale={[0.23, 0.23, 0.16]} />
      </group>
      <group position={[-1.32, 1.09, -0.4]}>
        <Cy m={walnutD} p={[0, 0.02, 0]} s={[0.13, 0.04, 0.13]} />
        <Cy m={brass} p={[0, 0.16, 0]} s={[0.016, 0.28, 0.016]} />
        <Sp m={col('#e8c8a8')} p={[0, 0.52, 0]} s={[0.13, 0.2, 0.1]} />
        <Sp m={col('#fdf9f6')} p={[0, 0.82, 0]} s={[0.085, 0.1, 0.085]} />
        {[0.44, 0.54, 0.64].map((y) => <mesh key={y} geometry={TORUS} material={cream}
          position={[0, y, 0.02]} rotation={[Math.PI / 2.4, 0, 0]} scale={[0.11, 0.11, 0.14]} />)}
        <Sp m={col('#a62b25')} p={[0.03, 0.56, 0.1]} s={[0.045, 0.06, 0.04]} sh={false} />
      </group>
    </group>
    {/* low visitor chair (never offered), coat stand, ajar door + brass plate foreground left */}
    <group position={[1.55, 0, 0.75]} rotation={[0, -0.45, 0]}>
      <Bx m={col('#7a2a32')} p={[0, 0.46, 0]} s={[0.58, 0.1, 0.54]} />
      <Bx m={col('#7a2a32')} p={[0, 0.82, -0.26]} s={[0.58, 0.72, 0.09]} />
      {[-0.24, 0.24].map((x) => [-0.2, 0.2].map((z) =>
        <Cy key={`${x}_${z}`} m={walnutD} p={[x, 0.22, z]} s={[0.03, 0.44, 0.03]} />))}
    </group>
    <group position={[3.05, 0, -1.75]}>
      <Cy m={walnutD} p={[0, 0.95, 0]} s={[0.035, 1.9, 0.035]} />
      <Cy m={walnutD} p={[0, 0.04, 0]} s={[0.24, 0.07, 0.24]} tap />
      {[0, 1.6, 3.1, 4.7].map((a) => <Tb key={a} a={[0, 1.78, 0]}
        b={[Math.cos(a) * 0.3, 1.94, Math.sin(a) * 0.3]} r={0.016} m={brass} />)}
      <Bx m={col('#2c2c38')} p={[0.24, 1.28, 0.1]} s={[0.42, 0.95, 0.14]} r={[0, 0.3, 0.05]} />
      {[1.55, 1.35, 1.15].map((y) => <Sp key={y} m={brass} p={[0.3, y, 0.19]} s={[0.02, 0.02, 0.02]} sh={false} />)}
      <Bx m={col('#6e2434')} p={[-0.26, 1.42, -0.08]} s={[0.13, 0.72, 0.06]} r={[0, -0.2, 0.08]} />
    </group>
    <group position={[-3.15, 0, 1.9]} rotation={[0, 0.62, 0]}>
      <Bx m={walnut} p={[0.55, 1.45, 0]} s={[1.1, 2.9, 0.09]} />
      {[2.25, 1.45, 0.65].map((y) => <Bx key={y} m={col('#4a2f1e')} p={[0.55, y, 0.055]} s={[0.82, 0.62, 0.03]} sh={false} />)}
      <Sp m={brass} p={[0.98, 1.42, 0.1]} s={[0.055, 0.055, 0.055]} />
      <Sg mat={plaque([['PROFESSOR KLEIN', 1, '#2e1e14'], ['Director, First Clinic', 0.55, '#5c3e28']],
        '#c9a24a', '#7a5a1e', true)} p={[0.55, 2.62, 0.07]} w={0.92} h={0.34} />
    </group>
    {/* blurred foreground ledger corner (parallax, item 49) */}
    <group position={[-2.5, 0.32, 2.55]} rotation={[0.5, 0.5, 0.1]}>
      <Bx m={col('#3a3a5c')} p={[0, 0, 0]} s={[0.85, 0.16, 0.62]} />
      <Pl m={plaque([['1849', 1, '#f6e7b4']], '#3a3a5c', '#c9a24a', true)} p={[0, 0.085, 0]}
        s={[0.6, 0.34]} r={[-Math.PI / 2, 0, 0]} />
    </group>
    {/* chart roll prop waiting at Semmelweis anchor (red mortality line, never unrolled) */}
    <group position={[1.62, 1.02, 0.28]} rotation={[0, 0, 1.15]}>
      <Cy m={cream} p={[0, 0, 0]} s={[0.075, 0.85, 0.075]} />
      <mesh geometry={CIRC} material={col('#e2d6ba')} position={[0, 0.428, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.07} />
      <Tb a={[0.078, -0.3, 0]} b={[0.078, 0.32, 0]} r={0.012} m={col('#a62b25')} />
      <mesh geometry={TORUS} material={col('#6e1f1f')} position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.078, 0.078, 0.2]} />
    </group>
  </group>;
};

// ================= BUDAPEST STUDY / LETTER ROOM (beat 12, spec Set G) =================
// Night-blue arched window, amber lamp pool, paper is brightest object. Book hero centre-desk,
// envelopes to Scanzoni / Mothers of Vienna, own charts cover walls, basin by door (he still
// washes), packed trunk + BUDAPEST signpost card foreground. progress = envelope stack growth.
const bookMat = painted('semmelweis-book', 640, 832, (g) => {
  g.fillStyle = '#2e4a3a'; g.fillRect(0, 0, 640, 832);
  g.lineWidth = 10; g.strokeStyle = '#c9a24a'; g.strokeRect(28, 28, 584, 776);
  g.lineWidth = 3; g.strokeRect(52, 52, 536, 728);
  g.textAlign = 'center'; g.fillStyle = '#f6e7b4';
  g.font = fitFont(g, 'THE CAUSE OF', 500, 74, SERIF); g.fillText('THE CAUSE OF', 320, 170);
  g.font = fitFont(g, 'CHILD-BED', 520, 104, SERIF); g.fillText('CHILD-BED', 320, 300);
  g.font = fitFont(g, 'FEVER', 520, 104, SERIF); g.fillText('FEVER', 320, 424);
  g.fillRect(170, 486, 300, 6);
  g.font = fitFont(g, 'I. P. Semmelweis', 500, 62, SERIF); g.fillText('I. P. Semmelweis', 320, 590);
  g.font = `900 92px ${SERIF}`; g.fillText('1861', 320, 712);
});
const envelopeMat = (to: string) => painted(`env:${to}`, 640, 384, (g) => {
  g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 640, 384);
  g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(8, 8, 624, 368);
  g.strokeStyle = '#c9bfa4'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(8, 8); g.lineTo(320, 190); g.lineTo(632, 8); g.stroke();
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = fitFont(g, to, 560, 56, SERIF); g.fillText(to, 320, 268);
  g.beginPath(); g.arc(320, 168, 34, 0, 7); g.fillStyle = '#a62b25'; g.fill();
  g.fillStyle = '#f7f1e1'; g.font = `900 38px ${SERIF}`; g.fillText('S', 320, 182);
});
const chartMat = (title: string, plunge: boolean) => painted(`chart:${title}`, 640, 512, (g) => {
  g.fillStyle = '#f2ead2'; g.fillRect(0, 0, 640, 512);
  g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(10, 10, 620, 492);
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = fitFont(g, title, 560, 46, SERIF); g.fillText(title, 320, 62);
  g.strokeStyle = '#8a8272'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(70, 120 + i * 78); g.lineTo(580, 120 + i * 78); g.stroke(); }
  g.strokeStyle = '#a62b25'; g.lineWidth = 13; g.lineJoin = 'round'; g.beginPath();
  if (plunge) { g.moveTo(80, 150); g.lineTo(250, 175); g.lineTo(330, 400); g.lineTo(560, 425); }
  else { g.moveTo(80, 400); g.lineTo(220, 170); g.lineTo(380, 200); g.lineTo(560, 140); }
  g.stroke();
  g.fillStyle = '#a62b25';
  for (const [x, y] of (plunge ? [[80, 150], [330, 400], [560, 425]] : [[80, 400], [560, 140]]) as [number, number][]) {
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  g.beginPath(); g.arc(320, 28, 12, 0, 7); g.fill();
});
export const BudapestStudy: React.FC<SetDProps> = ({f = 0, progress}) => {
  const grow = progress !== undefined ? ease(progress) : seg(f, 10, 110);
  const wood = col('#4a3320'), cream = col('#f4ecd6'), brass = col('#b08d3e');
  const letters = Math.round(3 + grow * 7);
  return <group>
    <Shell wall="#3c3a4a" wallLow="#2e2c3c" trim="#242232"
      floor={plankFloor('budapest', '#5c4630', '#4c3826', [3, 3])} />
    <ArchWindow p={[0, 1.15, -2.24]} w={1.5} h={2.3} view={outsideNight} frame="#2e2418" />
    {/* sheer curtain half-drawn, season frost corners */}
    <Pl m={glass('#d8dce8', 0.35)} p={[-0.52, 2.5, -2.14]} s={[0.5, 2.2]} r={[0, 0, 0.04]} />
    {[-0.62, 0.62].map((x) => <Pl key={x} m={glass('#eaf2ff', 0.4)} p={[x, 1.35, -2.16]} s={[0.3, 0.42]} />)}
    {/* his own charts covering the walls (obsession, dignified) */}
    <Sg mat={chartMat('CLINIC RECORDS', true)} p={[-2.35, 2.75, -2.2]} w={1.55} h={1.24} r={[0, 0, -0.015]} />
    <Sg mat={chartMat('FIRST CLINIC 18.3% → 1.3%', true)} p={[2.4, 2.9, -2.2]} w={1.5} h={1.2} r={[0, 0, 0.02]} />
    <Sg mat={chartMat('MIDWIVES 2.7%', false)} p={[-2.5, 1.45, -2.21]} w={1.05} h={0.84} r={[0, 0, 0.03]} />
    <Sg mat={plaque([['WASH HANDS HERE', 1, '#f6e7b4'], ['Chlorinated Lime', 0.55, '#dde8d8']],
      '#3f5a4c', '#c9a24a', true)} p={[2.55, 1.6, -2.2]} w={1.15} h={0.62} />
    {/* calendar 1860 -> 1861 */}
    <Sg mat={painted('cal-1861', 384, 512, (g) => {
      g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 384, 512);
      g.fillStyle = '#6e1f1f'; g.fillRect(0, 0, 384, 96);
      g.textAlign = 'center'; g.fillStyle = '#f7f1e1'; g.font = `900 64px ${SERIF}`; g.fillText('1861', 192, 72);
      g.fillStyle = INK; g.font = `900 44px ${SERIF}`; g.fillText('OCTOBER', 192, 160);
      g.font = `700 34px ${SERIF}`;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++)
        g.fillText(String(r * 7 + c + 1), 42 + c * 50, 226 + r * 52);
      g.strokeStyle = '#a62b25'; g.lineWidth = 6;
      g.beginPath(); g.ellipse(242, 330, 30, 24, 0, 0, 7); g.stroke();
    })} p={[1.45, 3.35, -2.2]} w={0.52} h={0.7} r={[0, 0, -0.03]} />
    {/* desk under window: lamp pool, book hero, letters, ink, quill, spectacles, cold cup */}
    <group position={[0, 0, -1.25]}>
      <Bx m={wood} p={[0, 0.92, 0]} s={[2.5, 0.09, 1.05]} />
      {[-1.12, 1.12].map((x) => [-0.4, 0.4].map((z) =>
        <Cy key={`${x}_${z}`} m={wood} p={[x, 0.44, z]} s={[0.045, 0.88, 0.045]} />))}
      <Bx m={col('#3a2818')} p={[0.82, 0.68, 0.44]} s={[0.72, 0.4, 0.05]} sh={false} />
      <Sp m={brass} p={[0.82, 0.68, 0.49]} s={[0.035, 0.035, 0.035]} sh={false} />
      <OilLamp p={[-0.95, 0.97, -0.22]} f={f} s={1.25} />
      {/* book standing hero, angled to camera */}
      <group position={[0.62, 1.28, -0.3]} rotation={[-0.16, -0.28, 0]}>
        <Bx m={col('#2e4a3a')} p={[0, 0, -0.035]} s={[0.62, 0.8, 0.07]} />
        <Pl m={bookMat} p={[0, 0, 0.004]} s={[0.58, 0.76]} />
        <Bx m={cream} p={[0.02, 0, -0.075]} s={[0.56, 0.74, 0.015]} sh={false} />
      </group>
      {/* writing paper — brightest object in lamp pool */}
      <group position={[-0.12, 0.975, 0.18]} rotation={[0, 0.08, 0]}>
        <Bx m={basic('#fffaf0')} p={[0, 0, 0]} s={[0.62, 0.012, 0.82]} sh={false} />
        <Pl m={painted('writing-page', 512, 640, (g) => {
          g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 512, 640);
          g.textAlign = 'center'; g.fillStyle = INK;
          g.font = fitFont(g, 'To the Mothers of Vienna —', 450, 42, SERIF);
          g.fillText('To the Mothers of Vienna —', 256, 70);
          paperLines(g, 56, 130, 400, 11, 40, '#6a6252');
          g.strokeStyle = '#a62b25'; g.lineWidth = 7; g.beginPath();
          g.moveTo(70, 590); g.bezierCurveTo(180, 540, 260, 620, 420, 565); g.stroke();
        })} p={[0, 0.009, 0]} s={[0.58, 0.78]} r={[-Math.PI / 2, 0, 0]} />
      </group>
      {/* growing sealed-envelope stack + two addressed heroes */}
      {Array.from({length: letters}, (_, i) =>
        <Bx key={i} m={cream} p={[-0.78 + (i % 2) * 0.03, 0.985 + i * 0.022, 0.3]}
          s={[0.56, 0.02, 0.36]} r={[0, (i % 3 - 1) * 0.16, 0]} sh={false} />)}
      <group position={[0.02, 1.06, 0.42]} rotation={[-0.5, 0.18, 0]}>
        <Pl m={envelopeMat('To Professor Scanzoni —')} p={[0, 0, 0]} s={[0.66, 0.4]} />
      </group>
      <group position={[-0.55, 1.02, -0.42]} rotation={[-0.35, -0.3, 0]}>
        <Pl m={envelopeMat('VIENNA')} p={[0, 0, 0]} s={[0.56, 0.34]} />
        <Tb a={[-0.2, -0.1, 0.012]} b={[0.2, 0.1, 0.012]} r={0.012} m={col('#a62b25')} />
        <Tb a={[-0.2, 0.1, 0.012]} b={[0.2, -0.1, 0.012]} r={0.012} m={col('#a62b25')} />
      </group>
      {/* ink bottles full + empty, wax + seal, worn quill, spectacles, cold cup */}
      {[[0.18, -0.4, '#14141e'], [0.34, -0.44, '#8a94a4']].map(([x, z, c], i) => <group key={i} position={[x as number, 0.97, z as number]}>
        <Cy m={col(c as string)} p={[0, 0.055, 0]} s={[0.05, 0.11, 0.05]} />
        <Cy m={brass} p={[0, 0.115, 0]} s={[0.032, 0.018, 0.032]} sh={false} />
      </group>)}
      <Cy m={col('#a62b25')} p={[0.48, 0.99, 0.16]} s={[0.028, 0.16, 0.028]} r={[Math.PI / 2, 0, 0.4]} />
      <Cy m={brass} p={[0.6, 0.99, 0.28]} s={[0.045, 0.035, 0.045]} />
      <Tb a={[0.05, 0.99, 0.52]} b={[0.38, 1.06, 0.34]} r={0.007} m={cream} />
      <Sp m={cream} p={[0.42, 1.08, 0.32]} s={[0.045, 0.1, 0.014]} sh={false} />
      <group position={[-0.42, 0.98, 0.55]}>
        {[-0.065, 0.065].map((x) => <mesh key={x} geometry={TORUS} material={brass}
          position={[x, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.05, 0.05, 0.18]} />)}
      </group>
      <group position={[1.08, 0.97, 0.3]}>
        <Cy m={cream} p={[0, 0.01, 0]} s={[0.1, 0.018, 0.1]} sh={false} />
        <Cy m={cream} p={[0, 0.055, 0]} s={[0.068, 0.075, 0.068]} tap />
        <mesh geometry={CIRC} material={col('#4a3320')} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={0.055} />
      </group>
      {/* paper stacks + reference books */}
      {[0, 1, 2, 3].map((i) => <Bx key={i} m={cream} p={[1.12, 0.985 + i * 0.02, -0.28]}
        s={[0.46, 0.018, 0.62]} r={[0, i * 0.09, 0]} sh={false} />)}
    </group>
    {/* chair with coat (his), empty chair opposite, bed in corner */}
    {/* fix5: chair BEHIND the seated subject (was z=-0.35 in FRONT of him = brown slab occluding 46.2-47.6s) */}
    <group position={[-0.39, 0, -1.22]} rotation={[0, Math.PI, 0]}>
      <Bx m={wood} p={[0, 0.48, 0]} s={[0.56, 0.07, 0.52]} />
      <Bx m={wood} p={[0, 0.82, -0.24]} s={[0.56, 0.62, 0.06]} />
      {[-0.23, 0.23].map((x) => [-0.2, 0.2].map((z) =>
        <Cy key={`${x}_${z}`} m={wood} p={[x, 0.24, z]} s={[0.028, 0.48, 0.028]} />))}
      <Bx m={col('#2c3444')} p={[0.1, 0.85, -0.3]} s={[0.44, 0.68, 0.1]} r={[0.06, 0, 0.04]} />
    </group>
    <group position={[1.7, 0, -0.5]} rotation={[0, -2.2, 0]}>
      <Bx m={wood} p={[0, 0.48, 0]} s={[0.54, 0.07, 0.5]} />
      {[-0.16, 0, 0.16].map((x) => <Cy key={x} m={wood} p={[x, 0.85, -0.23]} s={[0.022, 0.74, 0.022]} />)}
      <Bx m={wood} p={[0, 1.22, -0.23]} s={[0.54, 0.09, 0.05]} />
      {[-0.22, 0.22].map((x) => [-0.19, 0.19].map((z) =>
        <Cy key={`${x}_${z}`} m={wood} p={[x, 0.24, z]} s={[0.026, 0.48, 0.026]} />))}
    </group>
    <Bed p={[-2.75, 0, -0.9]} ry={0.12} blanket="#5c5a72" frame="#3a2c20" />
    <Bx m={col('#8a8272')} p={[-2.75, 0.68, -0.35]} s={[0.9, 0.07, 0.5]} r={[0, 0.2, 0]} sh={false} />
    {/* basin by door — he still washes; door right with coat hook */}
    <BasinStand p={[2.75, 0, -0.55]} ry={-0.4} label="CHLORINATED LIME" />
    <group position={[3.58, 0, 0.75]} rotation={[0, -Math.PI / 2, 0]}>
      <Bx m={col('#3a2c20')} p={[0, 1.35, 0]} s={[1.05, 2.7, 0.09]} />
      {[1.95, 1.15, 0.4].map((y) => <Bx key={y} m={col('#463626')} p={[0, y, 0.055]} s={[0.8, 0.62, 0.03]} sh={false} />)}
      <Sp m={brass} p={[0.4, 1.32, 0.1]} s={[0.05, 0.05, 0.05]} />
    </group>
    {/* packed trunk + BUDAPEST signpost card foreground (beat 12 arrival rhyme) */}
    <group position={[-2.35, 0, 1.55]} rotation={[0, 0.42, 0]}>
      <Bx m={col('#5c4630')} p={[0, 0.3, 0]} s={[1.15, 0.6, 0.62]} />
      <Bx m={col('#6e5438')} p={[0, 0.63, 0]} s={[1.18, 0.09, 0.65]} />
      {[-0.36, 0.36].map((x) => <Bx key={x} m={col('#2b2b2e')} p={[x, 0.32, 0]} s={[0.09, 0.66, 0.66]} sh={false} />)}
      <Bx m={brass} p={[0, 0.52, 0.34]} s={[0.16, 0.18, 0.04]} sh={false} />
      <Sg mat={plaque([['BUDAPEST →', 1, '#f6e7b4']], '#2e4a3a', '#c9a24a', true)}
        p={[0, 0.98, 0.1]} w={0.95} h={0.3} r={[-0.18, 0, 0]} />
      <Tb a={[0, 0.66, 0.05]} b={[0, 0.86, 0.08]} r={0.02} m={wood} />
    </group>
    {/* foreground envelope pass (parallax) + dust in lamp light */}
    {/* fix5: foreground envelope pass removed (camera-through-object slab risk) */}
    {dust(18, -0.6, 1.6, -1.1, [1.6, 1.4, 1.0], f, '#ffca7a')}
    <Bookcase p={[3.1, 0, -1.95]} w={1.05} h={2.6} wood="#33241a" titles={['FEVER', 'ANATOMY', 'SURGERY']} />
  </group>;
};

// ================= ASYLUM QUIET ROOM (beat 13, spec Set H) =================
// Respectful, near-monochrome grey-green. Empty bed + folded blanket + bandage roll tell it;
// calendar flips 14 days to 13 AUG 1865 (progress); high window light fades; basin by the door
// where an attendant will pause and wash (seed of future). NO horror tropes, no restraints.
const asylumCal = (day: number) => painted(`asylum-cal:${day}`, 512, 640, (g) => {
  // fix7: fourteen days exactly — 30 July 1865 + 14 days = 13 August 1865
  const d = Math.min(14, Math.max(0, day)), aug = d >= 2, date = aug ? d - 1 : 30 + d;
  g.fillStyle = '#eef0ea'; g.fillRect(0, 0, 512, 640);
  g.lineWidth = 8; g.strokeStyle = '#5a625c'; g.strokeRect(12, 12, 488, 616);
  g.textAlign = 'center'; g.fillStyle = '#3e4642';
  g.font = fitFont(g, d >= 14 ? '13 AUG 1865' : aug ? 'AUGUST 1865' : 'JULY 1865', 440, 72, SERIF);
  g.fillText(d >= 14 ? '13 AUG 1865' : aug ? 'AUGUST 1865' : 'JULY 1865', 256, 108);
  g.fillRect(70, 148, 372, 5);
  g.font = `900 ${d >= 14 ? 150 : 190}px ${SERIF}`;
  g.fillText(String(date), 256, 380);
  g.font = fitFont(g, d >= 14 ? 'fourteen days' : `day ${d} of fourteen`, 430, 54, SERIF);
  g.fillStyle = '#7a827c'; g.fillText(d >= 14 ? 'fourteen days' : `day ${d} of fourteen`, 256, 500);
  paperLines(g, 110, 545, 292, 2, 26, '#b8beb8');
});
export const AsylumRoom: React.FC<SetDProps> = ({f = 0, progress}) => {
  const p = progress !== undefined ? ease(progress) : seg(f, 8, 128);
  const day = Math.round(p * 14);
  const fade = 1 - p * 0.55; // window light dies as the calendar completes
  const grey = col('#9aa39c'), wood = col('#6a6058'), cream = col('#eef0ea');
  return <group>
    <Shell wall="#b4bab0" wallLow="#8f978e" trim="#7a827a"
      floor={plankFloor('asylum', '#8a8478', '#7a7468', [3, 3])} />
    {/* wall scuffs + damp tide-line (lived-in, not horror) */}
    {Array.from({length: 14}, (_, i) =>
      <Pl key={i} m={glass('#6e766e', 0.18 + (i % 3) * 0.06)}
        p={[-3.1 + (i * 47 % 62) / 10, 0.35 + (i * 31 % 30) / 10, -2.26]}
        s={[0.35 + (i % 4) * 0.16, 0.22 + (i % 3) * 0.14]} />)}
    <Bx m={glass('#5e6a60', 0.25)} p={[0, 0.16, -2.26]} s={[7.4, 0.32, 0.02]} sh={false} />
    {/* high small window, soft shaft that fades */}
    <ArchWindow p={[1.55, 2.45, -2.24]} w={0.95} h={1.25}
      view={painted('view:asylum-sky', 384, 512, (g) => {
        const grad = g.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#c4ccd2'); grad.addColorStop(1, '#e4e8e2');
        g.fillStyle = grad; g.fillRect(0, 0, 384, 512);
        g.fillStyle = 'rgba(255,250,230,.85)'; g.beginPath(); g.arc(120, 110, 52, 0, 7); g.fill();
        g.fillStyle = '#8f9a94';
        g.beginPath(); g.moveTo(0, 512); g.lineTo(0, 420); g.lineTo(150, 360); g.lineTo(280, 420);
        g.lineTo(384, 380); g.lineTo(384, 512); g.fill();
        g.strokeStyle = '#5e6a62'; g.lineWidth = 7; g.lineCap = 'round'; // bare branch
        g.beginPath(); g.moveTo(384, 60); g.quadraticCurveTo(280, 130, 230, 240); g.stroke();
        g.beginPath(); g.moveTo(300, 120); g.quadraticCurveTo(250, 110, 210, 150); g.stroke();
      })} frame="#6a726a" />
    <Pl m={glass('#fff2cc', 0.2 * fade)} p={[0.95, 1.85, -1.55]} s={[1.05, 3.1]} r={[0, 0.22, 0.42]} />
    <Pl m={glass('#fff2cc', 0.12 * fade)} p={[0.35, 0.03, -0.85]} s={[1.5, 1.1]} r={[-Math.PI / 2, 0, 0.4]} />
    {dust(16, 1.0, 2.2, -1.6, [1.3, 1.8, 0.9], f, '#f2ecd8')}
    {/* calendar hero — pages flip to 13 AUG 1865 */}
    <group position={[-0.55, 2.72, -2.2]} rotation={[0, 0, -0.01]}>
      <Bx m={wood} p={[0, 0.52, -0.03]} s={[0.94, 0.07, 0.05]} sh={false} />
      <Pl m={asylumCal(day)} p={[0, 0, 0]} s={[0.88, 1.1]} />
      {/* fix5: page-flip strip in lower half only, never over AUGUST 1865 */}
      {p > 0.04 && p < 0.98 && <Pl m={glass('#eef0ea', 0.7)} p={[0.3, -0.32, 0.06]}
        s={[0.44, 0.42]} r={[0, -0.7 - Math.sin(f * 0.55) * 0.35, 0.12]} />}
      <Sp m={col('#a62b25')} p={[0, 0.56, 0.02]} s={[0.03, 0.03, 0.03]} sh={false} />
    </group>
    {/* plain door right, small sign only (silence is the point) + basin beside it */}
    <group position={[2.85, 0, -2.18]}>
      <Bx m={col('#7d8a7e')} p={[0, 1.35, 0]} s={[1.1, 2.7, 0.09]} />
      {[2.0, 1.2, 0.42].map((y) => <Bx key={y} m={col('#6e7c70')} p={[0, y, 0.055]} s={[0.84, 0.64, 0.03]} sh={false} />)}
      <Sp m={col('#8a8a92')} p={[-0.42, 1.32, 0.1]} s={[0.05, 0.05, 0.05]} />
      <Sg mat={plaque([['QUIET ROOM', 1, '#3e4642']], '#e4e8e2', '#7a827a', true)}
        p={[0, 2.42, 0.07]} w={0.78} h={0.24} />
    </group>
    <BasinStand p={[1.78, 0, -1.72]} ry={0.25} water="#d4e2dc" label="WASH" />
    {/* empty bed centre-left: turned-down sheet, folded blanket, no body shown */}
    <Bed p={[-1.55, 0, -0.75]} ry={Math.PI / 2 + 0.06} blanket="#7d8a84" frame="#5e6660" />
    <Bx m={col('#a8b2a8')} p={[-0.72, 0.68, -0.78]} s={[0.52, 0.09, 0.78]} r={[0, 0.1, 0]} sh={false} />
    <Bx m={cream} p={[-2.35, 0.64, -0.72]} s={[0.6, 0.06, 0.8]} r={[0, -0.06, 0.03]} sh={false} />
    {/* bedside table: bandage roll, water glass, white flower, his book closed */}
    <group position={[-2.85, 0, 0.35]}>
      <Bx m={wood} p={[0, 0.72, 0]} s={[0.72, 0.06, 0.52]} />
      {[-0.3, 0.3].map((x) => [-0.19, 0.19].map((z) =>
        <Cy key={`${x}_${z}`} m={wood} p={[x, 0.36, z]} s={[0.026, 0.72, 0.026]} />))}
      <Bx m={col('#5e554c')} p={[0, 0.52, 0.24]} s={[0.6, 0.3, 0.04]} sh={false} />
      <Sp m={col('#8a8a92')} p={[0, 0.52, 0.28]} s={[0.03, 0.03, 0.03]} sh={false} />
      <group position={[-0.18, 0.78, 0.05]} rotation={[0, 0.4, Math.PI / 2]}>
        <Cy m={cream} p={[0, 0, 0]} s={[0.075, 0.16, 0.075]} />
        <mesh geometry={TORUS} material={col('#c8ccc4')} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.076, 0.076, 0.25]} />
        <Bx m={cream} p={[0.1, -0.06, 0]} s={[0.2, 0.012, 0.11]} sh={false} />
      </group>
      <Cy m={glass('#d4e2dc', 0.5)} p={[0.16, 0.83, -0.1]} s={[0.05, 0.15, 0.05]} tap sh={false} />
      <mesh geometry={CIRC} material={glass('#a8c8c0', 0.8)} position={[0.16, 0.885, -0.1]}
        rotation={[-Math.PI / 2, 0, 0]} scale={0.042} />
      <group position={[0.24, 0.75, 0.14]}>
        <Cy m={col('#7d8a7e')} p={[0, 0.09, 0]} s={[0.055, 0.18, 0.055]} tap />
        <Tb a={[0, 0.16, 0]} b={[0.05, 0.42, 0]} r={0.009} m={col('#4a6a4e')} />
        {Array.from({length: 6}, (_, i) => { const a = (i / 6) * Math.PI * 2;
          return <Sp key={i} m={col('#ffffff')} sh={false}
            p={[0.05 + Math.cos(a) * 0.055, 0.45, Math.sin(a) * 0.055]} s={[0.042, 0.02, 0.042]} />; })}
        <Sp m={col('#f2c46a')} p={[0.05, 0.46, 0]} s={[0.03, 0.025, 0.03]} sh={false} />
      </group>
      <group position={[-0.05, 0.78, -0.14]} rotation={[0, 0.35, 0]}>
        <Bx m={col('#2e4a3a')} p={[0, 0, 0]} s={[0.34, 0.055, 0.46]} />
        <Pl m={plaque([['CHILD-BED FEVER', 1, '#f6e7b4'], ['1861', 0.8, '#f6e7b4']], '#2e4a3a', '#c9a24a', true)}
          p={[0, 0.032, 0]} s={[0.3, 0.4]} r={[-Math.PI / 2, 0, 0]} />
      </group>
    </group>
    {/* stool, coat hook with empty pegs, stopped clock, slippers under bed */}
    <group position={[0.55, 0, -0.35]} rotation={[0, 0.5, 0]}>
      <Cy m={wood} p={[0, 0.5, 0]} s={[0.27, 0.06, 0.27]} />
      {[-0.18, 0.18].map((x) => [-0.18, 0.18].map((z) =>
        <Tb key={`${x}_${z}`} a={[x * 1.25, 0, z * 1.25]} b={[x, 0.48, z]} r={0.022} m={wood} />))}
    </group>
    <group position={[-3.55, 1.95, -0.6]} rotation={[0, Math.PI / 2, 0]}>
      <Bx m={wood} p={[0, 0, 0]} s={[1.1, 0.14, 0.05]} />
      {[-0.38, 0, 0.38].map((x) => <Tb key={x} a={[x, 0, 0.02]} b={[x, 0.1, 0.22]} r={0.016} m={col('#8a8a92')} />)}
      <Bx m={col('#5e6660')} p={[-0.38, -0.48, 0.14]} s={[0.4, 0.85, 0.1]} r={[0.05, 0, 0.03]} />
    </group>
    <WallClock p={[-2.5, 3.35, -2.22]} hour={4} minute={47} rim="#5e6660" />
    {[-0.16, 0.14].map((x) => <group key={x} position={[-1.3 + x, 0.045, 0.32]} rotation={[0, x, 0]}>
      <Bx m={col('#8a94a0')} p={[0, 0, 0]} s={[0.13, 0.07, 0.34]} />
      <Sp m={col('#8a94a0')} p={[0, 0.01, 0.17]} s={[0.065, 0.045, 0.07]} sh={false} />
    </group>)}
    {/* grave rhyme card leaning by door: name at last, quiet (spec Set H small list) */}
    <group position={[3.15, 0, -0.9]} rotation={[0, -0.5, 0]}>
      <Bx m={col('#9aa39c')} p={[0, 0.55, 0]} s={[0.78, 1.1, 0.09]} />
      <mesh geometry={CIRC} material={col('#9aa39c')} position={[0, 1.1, 0]} scale={[0.39, 0.39, 1]} />
      <Sg mat={plaque([['IGNAZ SEMMELWEIS', 0.9, '#2e3632'], ['1818 — 1865', 0.8, '#2e3632'],
        ['Saviour of Mothers', 0.62, '#4a6a5e']], '#c2c8c0', '#7a827a', true)}
        p={[0, 0.72, 0.06]} w={0.68} h={0.62} />
      {[-0.24, 0.22].map((x) => <Sp key={x} m={col('#ffffff')} p={[x, 0.09, 0.22]} s={[0.07, 0.05, 0.07]} sh={false} />)}
      <Sp m={col('#4a6a4e')} p={[0, 0.05, 0.24]} s={[0.3, 0.045, 0.1]} sh={false} />
    </group>
    {/* foreground door edge parallax, desaturated */}
    <Bx m={col('#6e7c70')} p={[-3.35, 1.9, 2.2]} s={[0.55, 3.8, 0.12]} r={[0, 0.35, 0]} />
    <Sp m={grey} p={[-3.05, 1.45, 2.32]} s={[0.05, 0.05, 0.05]} sh={false} />
  </group>;
};

// ================= PASTEUR LAB / LISTER CORNER (beat 14 vindication) =================
// Paris lab c.1879: microscope hero, swan-neck flasks, germ inset (rods visible), chalkboard
// PASTEUR — GERMS 1879; Lister antisepsis bench side (carbolic spray + clean tray). They prove
// the mocked man right — no meeting/citation of Semmelweis is pictured (script rule).
const chalkMat = painted('pasteur-chalk', 1024, 640, (g) => {
  g.fillStyle = '#24352e'; g.fillRect(0, 0, 1024, 640);
  g.lineWidth = 14; g.strokeStyle = '#6e4a2a'; g.strokeRect(10, 10, 1004, 620);
  g.textAlign = 'center'; g.fillStyle = '#f2f5ee';
  g.font = fitFont(g, 'PASTEUR — GERMS', 900, 104); g.fillText('PASTEUR — GERMS', 512, 118);
  g.font = fitFont(g, 'invisible life, made visible', 900, 52, SERIF);
  g.fillStyle = '#cfe0d4'; g.fillText('invisible life, made visible', 512, 196);
  g.strokeStyle = 'rgba(242,245,238,.85)'; g.lineWidth = 6; g.lineCap = 'round';
  for (let i = 0; i < 14; i++) { const x = 110 + (i * 173) % 800, y = 280 + (i * 97) % 260, a = i * 0.9;
    g.beginPath(); g.moveTo(x - Math.cos(a) * 34, y - Math.sin(a) * 34);
    g.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.stroke();
    g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#f2f5ee'; g.fill(); }
  g.strokeStyle = 'rgba(242,245,238,.5)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(90, 560); g.bezierCurveTo(360, 500, 640, 600, 930, 530); g.stroke();
});
const germInsetMat = painted('germ-inset', 640, 640, (g) => {
  g.fillStyle = '#1e2e3a'; g.beginPath(); g.arc(320, 320, 312, 0, 7); g.fill();
  const grad = g.createRadialGradient(320, 300, 40, 320, 320, 310);
  grad.addColorStop(0, 'rgba(140,220,200,.5)'); grad.addColorStop(1, 'rgba(20,40,60,0)');
  g.fillStyle = grad; g.beginPath(); g.arc(320, 320, 312, 0, 7); g.fill();
  const cols = ['#e86a5a', '#f2c46a', '#7ee0b8', '#e8a8c8'];
  for (let i = 0; i < 26; i++) {
    const x = 90 + (i * 149) % 460, y = 90 + (i * 211) % 460, a = i * 1.13, len = 44 + (i % 4) * 16;
    if (Math.hypot(x - 320, y - 320) > 255) continue;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = cols[i % 4]; g.beginPath(); g.ellipse(0, 0, len / 2, 13, 0, 0, 7); g.fill();
    g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(-len / 6, 0, 6, 0, 7); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    g.strokeStyle = cols[i % 4]; g.lineWidth = 4;
    g.beginPath(); g.moveTo(len / 2, 0); g.quadraticCurveTo(len / 2 + 26, -16, len / 2 + 44, 4); g.stroke();
    g.restore();
  }
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.font = fitFont(g, 'GERMS ×1000', 460, 64); g.fillText('GERMS ×1000', 320, 592);
});
const Flask: React.FC<{p: V3; s?: number; liquid: string; swan?: boolean}> = ({p, s = 1, liquid, swan}) =>
  <group position={p} scale={s}>
    <Sp m={glass('#d8ecec', 0.42)} p={[0, 0.17, 0]} s={[0.17, 0.18, 0.17]} sh={false} />
    <Sp m={glass(liquid, 0.82)} p={[0, 0.11, 0]} s={[0.145, 0.11, 0.145]} sh={false} />
    {swan
      ? <group>
          <Tb a={[0, 0.3, 0]} b={[0.02, 0.52, 0]} r={0.032} m={glass('#d8ecec', 0.5)} />
          <Tb a={[0.02, 0.52, 0]} b={[0.2, 0.58, 0]} r={0.028} m={glass('#d8ecec', 0.5)} />
          <Tb a={[0.2, 0.58, 0]} b={[0.26, 0.42, 0]} r={0.026} m={glass('#d8ecec', 0.5)} />
          <Tb a={[0.26, 0.42, 0]} b={[0.38, 0.44, 0]} r={0.024} m={glass('#d8ecec', 0.5)} />
        </group>
      : <group>
          <Cy m={glass('#d8ecec', 0.5)} p={[0, 0.42, 0]} s={[0.045, 0.24, 0.045]} sh={false} />
          <Cy m={col('#c8a878')} p={[0, 0.55, 0]} s={[0.05, 0.05, 0.05]} sh={false} />
        </group>}
    <Pl m={plaque([['BROTH', 1]], '#f4ecd6', INK, true)} p={[0, 0.16, 0.165]} s={[0.18, 0.09]} />
  </group>;
export const PasteurLab: React.FC<SetDProps> = ({f = 0, progress}) => {
  const reveal = progress !== undefined ? ease(progress) : seg(f, 14, 66);
  const brass = col('#b08d3e'), wood = col('#5c4630'), cream = col('#f4ecd6'), iron = col('#2b2b2e');
  const pulse = 1 + Math.sin(f * 0.14) * 0.025 * reveal;
  return <group>
    <Shell wall="#d8d2bc" wallLow="#3f5a4c" trim="#8a7a5c"
      floor={plankFloor('pasteur', '#8a6c48', '#755a3a', [3, 3])} />
    <ArchWindow p={[-2.55, 1.05, -2.24]} w={1.25} h={2.45} view={outsideDay} frame="#4a3a28" />
    <Plant p={[-2.95, 1.02, -2.05]} s={0.8} />
    {/* chalkboard hero back wall */}
    <Sg mat={chalkMat} p={[0.55, 3.05, -2.2]} w={2.9} h={1.81} />
    <Bx m={wood} p={[0.55, 2.08, -2.14]} s={[2.9, 0.06, 0.16]} sh={false} />
    {[-0.4, 0.2].map((dx) => <Cy key={dx} m={cream} p={[0.55 + dx, 2.13, -2.1]}
      s={[0.016, 0.14, 0.016]} r={[0, 0, Math.PI / 2]} sh={false} />)}
    {/* germ inset ring right — scales in on reveal, rods drift */}
    <group position={[2.72, 2.62, -2.16]} scale={0.55 + reveal * 0.45}>
      <mesh geometry={TORUS} material={brass} scale={[0.72, 0.72, 0.32]} />
      <mesh geometry={CIRC} material={germInsetMat} position={[0, 0, 0.01]} scale={0.7} />
      {Array.from({length: 7}, (_, i) => { const a = i * 0.9 + f * 0.008;
        return <group key={i} position={[Math.cos(a) * 0.42, Math.sin(a * 1.3) * 0.4, 0.07]}
          rotation={[0, 0, a + 0.6]} scale={pulse}>
          <Cy m={col(['#e86a5a', '#f2c46a', '#7ee0b8'][i % 3])} p={[0, 0, 0]}
            s={[0.032, 0.17, 0.032]} r={[0, 0, Math.PI / 2]} sh={false} />
          <Sp m={col(['#e86a5a', '#f2c46a', '#7ee0b8'][i % 3])} p={[0.085, 0, 0]} s={[0.032, 0.032, 0.032]} sh={false} />
          <Sp m={col(['#e86a5a', '#f2c46a', '#7ee0b8'][i % 3])} p={[-0.085, 0, 0]} s={[0.032, 0.032, 0.032]} sh={false} />
        </group>; })}
    </group>
    {/* bottle shelves left wall */}
    <group position={[-3.52, 0, 0.15]} rotation={[0, Math.PI / 2, 0]}>
      {[1.55, 2.15, 2.75].map((y, s) => <group key={y}>
        <Bx m={wood} p={[0, y, 0.1]} s={[2.1, 0.06, 0.34]} />
        {Array.from({length: 8}, (_, i) => {
          const c = ['#2e6a5c', '#7a4a8a', '#b45a2a', '#2a5a8a', '#8a2a3a', '#c9a24a'][(i + s) % 6];
          const bh = 0.3 + ((i * 37 + s * 11) % 10) / 55;
          return <group key={i} position={[-0.9 + i * 0.26, y + 0.03, 0.1]}>
            <Cy m={glass(c, 0.78)} p={[0, bh / 2, 0]} s={[0.085, bh, 0.085]} sh={false} />
            <Cy m={glass(c, 0.78)} p={[0, bh + 0.05, 0]} s={[0.032, 0.1, 0.032]} sh={false} />
            <Cy m={col('#c8a878')} p={[0, bh + 0.11, 0]} s={[0.036, 0.035, 0.036]} sh={false} />
            <Pl m={cream} p={[0, bh * 0.48, 0.088]} s={[0.11, 0.13]} />
          </group>;
        })}
      </group>)}
    </group>
    {/* main bench: microscope hero centre, flasks, petri dishes, burner, notebook */}
    <group position={[0.15, 0, -0.85]}>
      <Bx m={wood} p={[0, 0.94, 0]} s={[3.6, 0.1, 1.15]} />
      <Bx m={col('#6e5438')} p={[0, 0.99, 0]} s={[3.45, 0.02, 1.0]} sh={false} />
      {[-1.65, 1.65].map((x) => [-0.45, 0.45].map((z) =>
        <Bx key={`${x}_${z}`} m={wood} p={[x, 0.45, z]} s={[0.11, 0.9, 0.11]} />))}
      <Bx m={wood} p={[0, 0.22, 0]} s={[3.3, 0.06, 0.9]} sh={false} />
      {[[-1.2, 'ACID'], [-0.55, 'BROTH'], [0.75, 'LIME'], [1.3, 'ALCOHOL']].map(([x, t]) =>
        <group key={t as string} position={[x as number, 0.25, 0.12]}>
          <Cy m={glass('#8aa8a0', 0.7)} p={[0, 0.19, 0]} s={[0.15, 0.38, 0.15]} sh={false} />
          <Pl m={plaque([[t as string, 1]], '#f4ecd6', INK, true)} p={[0, 0.19, 0.155]} s={[0.22, 0.12]} />
        </group>)}
      {/* MICROSCOPE hero */}
      <group position={[-0.15, 1.0, 0.05]} rotation={[0, 0.35, 0]}>
        <Bx m={iron} p={[0, 0.035, 0]} s={[0.52, 0.07, 0.36]} />
        <Cy m={brass} p={[-0.16, 0.3, -0.08]} s={[0.035, 0.55, 0.035]} />
        <Bx m={iron} p={[0.02, 0.34, 0]} s={[0.46, 0.045, 0.34]} />
        <Bx m={glass('#cfe8f2', 0.65)} p={[0.02, 0.375, 0]} s={[0.3, 0.015, 0.12]} sh={false} />
        <Sp m={col('#e86a5a')} p={[0.02, 0.388, 0]} s={[0.045, 0.012, 0.045]} sh={false} />
        <group position={[0.02, 0.36, 0]} rotation={[0, 0, -0.42]}>
          <Cy m={brass} p={[0, 0.34, 0]} s={[0.062, 0.68, 0.062]} />
          <Cy m={iron} p={[0, 0.72, 0]} s={[0.045, 0.14, 0.045]} tap />
          <Cy m={brass} p={[0, 0.02, 0]} s={[0.04, 0.12, 0.04]} tap />
          <mesh geometry={CIRC} material={basic('#bfe8ff')} position={[0, 0.795, 0]}
            rotation={[-Math.PI / 2, 0, 0]} scale={0.032} />
        </group>
        <mesh geometry={CIRC} material={basic('#eaf6ff')} position={[0.02, 0.16, 0.02]}
          rotation={[-0.5, 0, 0]} scale={0.11} />
        <mesh geometry={TORUS} material={brass} position={[0.02, 0.16, 0.015]} rotation={[-0.5, 0, 0]} scale={[0.115, 0.115, 0.2]} />
        {[-0.24, 0.2].map((x) => <Cy key={x} m={brass} p={[x, 0.52, -0.08]}
          s={[0.055, 0.035, 0.055]} r={[Math.PI / 2, 0, 0]} sh={false} />)}
        <Sp m={glass('#fff2cc', 0.18)} p={[0.05, 0.55, 0.1]} s={[0.42, 0.5, 0.3]} sh={false} />
      </group>
      <Flask p={[-1.25, 1.0, -0.22]} s={1.15} liquid="#e8b45a" swan />
      <Flask p={[-1.62, 1.0, 0.24]} s={0.9} liquid="#a8d8b8" />
      <Flask p={[0.85, 1.0, -0.28]} s={1.0} liquid="#e88a7a" swan />
      <Flask p={[1.28, 1.0, 0.18]} s={0.8} liquid="#8ac8e8" />
      {/* petri dish stack + colonies */}
      {[0, 1, 2].map((i) => <group key={i} position={[0.52, 1.02 + i * 0.045, 0.34]}>
        <Cy m={glass('#e8f4f4', 0.55)} p={[0, 0, 0]} s={[0.17, 0.035, 0.17]} sh={false} />
        {Array.from({length: 6}, (_, j) =>
          <Sp key={j} m={col(j % 2 ? '#e8d8a8' : '#e8a8a8')} sh={false}
            p={[Math.cos(j * 1.9) * 0.09, 0.02, Math.sin(j * 1.9) * 0.09]} s={[0.028, 0.012, 0.028]} />)}
      </group>)}
      {/* Bunsen burner, animated flame, test-tube rack */}
      <group position={[1.62, 1.0, -0.3]}>
        <Cy m={iron} p={[0, 0.02, 0]} s={[0.09, 0.04, 0.09]} />
        <Cy m={brass} p={[0, 0.17, 0]} s={[0.028, 0.3, 0.028]} />
        <Sp m={glass('#6ab8ff', 0.8)} p={[0, 0.42, 0]} s={[0.045, 0.13 * flick(f, 2.2), 0.045]} sh={false} />
        <Sp m={glass('#cfe8ff', 0.9)} p={[0, 0.38, 0]} s={[0.024, 0.07 * flick(f, 3.1), 0.024]} sh={false} />
        <Tb a={[0, 0.06, 0]} b={[0.34, 0.03, 0.22]} r={0.014} m={col('#8a3a3a')} />
      </group>
      <group position={[-0.85, 1.0, 0.38]} rotation={[0, 0.18, 0]}>
        <Bx m={wood} p={[0, 0.16, 0]} s={[0.72, 0.04, 0.2]} />
        <Bx m={wood} p={[0, 0.03, 0]} s={[0.72, 0.04, 0.2]} />
        {Array.from({length: 6}, (_, i) => <group key={i} position={[-0.3 + i * 0.12, 0, 0]}>
          <Cy m={glass('#e8f4f4', 0.5)} p={[0, 0.17, 0]} s={[0.037, 0.34, 0.037]} sh={false} />
          <Cy m={glass(['#e86a5a', '#f2c46a', '#7ee0b8', '#8ac8e8'][i % 4], 0.85)}
            p={[0, 0.09 + (i % 3) * 0.025, 0]} s={[0.032, 0.16 + (i % 3) * 0.05, 0.032]} sh={false} />
        </group>)}
      </group>
      {/* open notebook + pencil */}
      <group position={[0.28, 1.01, 0.42]} rotation={[0, -0.22, 0]}>
        {[-0.16, 0.16].map((x) => <Bx key={x} m={cream} p={[x, 0, 0]} s={[0.31, 0.015, 0.42]}
          r={[0, 0, x < 0 ? 0.03 : -0.03]} sh={false} />)}
        <Pl m={painted('lab-notes', 512, 384, (g) => {
          g.fillStyle = '#f7f1e1'; g.fillRect(0, 0, 512, 384);
          g.strokeStyle = '#b8a888'; g.lineWidth = 4;
          g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 384); g.stroke();
          paperLines(g, 36, 52, 180, 8, 36, '#8a8272'); paperLines(g, 292, 52, 180, 8, 36, '#8a8272');
          g.strokeStyle = '#a62b25'; g.lineWidth = 7; g.lineCap = 'round';
          g.beginPath(); g.moveTo(320, 300); g.lineTo(380, 300); g.stroke();
          g.beginPath(); g.arc(350, 300, 10, 0, 7); g.fillStyle = '#a62b25'; g.fill();
        })} p={[0, 0.012, 0]} s={[0.6, 0.4]} r={[-Math.PI / 2, 0, 0]} />
        <Tb a={[0.1, 0.03, 0.24]} b={[0.42, 0.03, 0.1]} r={0.011} m={col('#e8a83a')} />
      </group>
    </group>
    {/* Lister corner right: carbolic spray + clean instrument tray + sign */}
    <group position={[2.85, 0, -0.55]} rotation={[0, -0.38, 0]}>
      <Bx m={col('#e8ecec')} p={[0, 0.9, 0]} s={[1.25, 0.08, 0.8]} />
      {[-0.55, 0.55].map((x) => [-0.32, 0.32].map((z) =>
        <Cy key={`${x}_${z}`} m={iron} p={[x, 0.45, z]} s={[0.03, 0.9, 0.03]} />))}
      <group position={[-0.32, 0.94, -0.12]}>
        <Cy m={brass} p={[0, 0.22, 0]} s={[0.14, 0.44, 0.14]} />
        <Cy m={brass} p={[0, 0.5, 0]} s={[0.05, 0.14, 0.05]} />
        <Tb a={[0, 0.56, 0]} b={[0.42, 0.72, 0.1]} r={0.022} m={brass} />
        <Cy m={brass} p={[0.46, 0.74, 0.11]} s={[0.05, 0.09, 0.05]} r={[0, 0, -1.1]} tap />
        {Array.from({length: 10}, (_, i) =>
          <Sp key={i} m={glass('#dff2ee', 0.55)} sh={false}
            p={[0.55 + (i % 5) * 0.09, 0.74 - Math.floor(i / 5) * 0.14 - (i % 5) * 0.03, 0.11 + (i % 3 - 1) * 0.05]}
            s={[0.028, 0.028, 0.028]} />)}
        <Pl m={plaque([['CARBOLIC', 1]], '#f4ecd6', INK, true)} p={[0, 0.22, 0.145]} s={[0.24, 0.12]} />
      </group>
      <group position={[0.34, 0.95, 0.14]}>
        <Bx m={col('#c8ccd4')} p={[0, 0.025, 0]} s={[0.56, 0.05, 0.38]} />
        <Bx m={col('#eef2f2')} p={[0, 0.055, 0]} s={[0.5, 0.012, 0.32]} sh={false} />
        {[-0.12, 0, 0.12].map((z, i) => <group key={z} position={[0, 0.07, z]} rotation={[0, i * 0.14 - 0.1, 0]}>
          <Bx m={col('#d8dde4')} p={[0.06, 0, 0]} s={[0.3, 0.014, 0.035]} sh={false} />
          <mesh geometry={TORUS} material={col('#d8dde4')} position={[-0.14, 0, 0.03]}
            rotation={[Math.PI / 2, 0, 0]} scale={[0.04, 0.04, 0.16]} />
          <mesh geometry={TORUS} material={col('#d8dde4')} position={[-0.14, 0, -0.03]}
            rotation={[Math.PI / 2, 0, 0]} scale={[0.04, 0.04, 0.16]} />
        </group>)}
      </group>
      <Sg mat={plaque([['LISTER', 1, '#0e4a52'], ['ANTISEPSIS', 0.72, '#0e7c86']], '#eef6f6', '#0e7c86')}
        p={[0, 1.78, -0.28]} w={0.95} h={0.52} />
      <Tb a={[-0.4, 0.94, -0.28]} b={[-0.4, 1.52, -0.28]} r={0.016} m={iron} />
      <Tb a={[0.4, 0.94, -0.28]} b={[0.4, 1.52, -0.28]} r={0.016} m={iron} />
    </group>
    {/* stool, crate of flasks foreground, dust in daylight */}
    <group position={[-0.3, 0, 0.55]} rotation={[0, 0.4, 0]}>
      <Cy m={wood} p={[0, 0.58, 0]} s={[0.3, 0.07, 0.3]} />
      {[-0.2, 0.2].map((x) => [-0.2, 0.2].map((z) =>
        <Tb key={`${x}_${z}`} a={[x * 1.3, 0, z * 1.3]} b={[x, 0.56, z]} r={0.024} m={wood} />))}
    </group>
    <group position={[-2.55, 0, 1.35]} rotation={[0, 0.5, 0]}>
      <Bx m={col('#9a7a52')} p={[0, 0.26, 0]} s={[0.95, 0.52, 0.7]} />
      {[0.12, 0.32, 0.48].map((y) => <Bx key={y} m={col('#7a5e3c')} p={[0, y, 0.36]} s={[0.97, 0.07, 0.03]} sh={false} />)}
      <Flask p={[-0.22, 0.52, 0]} s={0.75} liquid="#e8b45a" />
      <Flask p={[0.24, 0.52, 0.08]} s={0.65} liquid="#a8d8b8" swan />
    </group>
    {dust(20, -1.4, 2.3, -1.3, [2.2, 2.0, 1.2], f)}
  </group>;
};

// ================= D2 — MODERN SINK HERO ENDING (spec items 1-52, beat 15) =================
// Match-cut rhyme: sink centre-foreground where the 1847 basin stood; BIG hands under sensor
// tap dead centre (doctor + midwife wash together, no hierarchy — arms enter from both sides,
// bodies are character agents' work at modern.doctor / modern.midwife anchors); mother+baby bed
// right in warm light; his name on the wall at last; title band held for the final line.
const washSignMat = painted('wash-your-hands', 1024, 512, (g) => {
  g.fillStyle = '#0e7c86'; g.fillRect(0, 0, 1024, 512);
  g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.strokeRect(18, 18, 988, 476);
  g.beginPath(); g.arc(150, 205, 92, 0, 7); g.fillStyle = '#ffffff'; g.fill();
  g.strokeStyle = '#0e7c86'; g.lineWidth = 13; g.lineCap = 'round'; // tap + hands icon
  g.beginPath(); g.moveTo(96, 140); g.quadraticCurveTo(96, 96, 150, 96); g.lineTo(196, 96); g.stroke();
  g.beginPath(); g.moveTo(196, 96); g.lineTo(196, 126); g.stroke();
  g.strokeStyle = '#2ac5d8'; g.lineWidth = 8;
  for (const dx of [-16, 0, 16]) { g.beginPath(); g.moveTo(196 + dx, 140); g.lineTo(196 + dx, 196); g.stroke(); }
  g.fillStyle = '#f2c8a0'; g.beginPath(); g.ellipse(150, 262, 58, 30, -0.25, 0, 7); g.fill();
  g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#ffffff';
  for (const [x, y, r] of [[104, 222, 15], [150, 208, 19], [198, 224, 14], [128, 240, 11]] as const) {
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#0e7c86'; g.stroke(); }
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = fitFont(g, 'WASH YOUR', 640, 118); g.fillText('WASH YOUR', 290, 158);
  g.font = fitFont(g, 'HANDS', 640, 150); g.fillText('HANDS', 290, 292);
  g.fillStyle = '#ffe9b8'; g.font = fitFont(g, 'Save lives — clean your hands', 900, 56, SERIF);
  g.textAlign = 'center'; g.fillText('Save lives — clean your hands', 512, 434);
});
const memorialMat = painted('memorial-plaque', 768, 512, (g) => {
  g.fillStyle = '#fdf6e0'; g.fillRect(0, 0, 768, 512);
  g.lineWidth = 16; g.strokeStyle = '#c9a24a'; g.strokeRect(16, 16, 736, 480);
  g.lineWidth = 4; g.strokeRect(44, 44, 680, 424);
  g.textAlign = 'center'; g.fillStyle = '#5c4630';
  g.font = fitFont(g, 'Ignaz Semmelweis', 640, 92, SERIF); g.fillText('Ignaz Semmelweis', 384, 150);
  g.fillStyle = '#0e7c86'; g.font = `900 96px ${SERIF}`; g.fillText('1847', 384, 272);
  g.fillRect(224, 330, 320, 5);
  g.fillStyle = '#5c4630'; g.font = fitFont(g, 'Hand hygiene saves mothers', 640, 54, SERIF);
  g.fillText('Hand hygiene saves mothers', 384, 412);
});
const modernChartMat = painted('modern-chart', 768, 512, (g) => {
  g.fillStyle = '#123a4a'; g.fillRect(0, 0, 768, 512);
  g.lineWidth = 10; g.strokeStyle = '#2ac5d8'; g.strokeRect(14, 14, 740, 484);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.font = fitFont(g, 'CHILD-BED FEVER DEATHS', 680, 58); g.fillText('CHILD-BED FEVER DEATHS', 384, 76);
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(70, 140 + i * 70); g.lineTo(700, 140 + i * 70); g.stroke(); }
  g.strokeStyle = '#e8483a'; g.lineWidth = 14; g.lineJoin = 'round'; g.beginPath();
  g.moveTo(80, 155); g.lineTo(230, 180); g.lineTo(330, 375); g.lineTo(690, 392); g.stroke();
  g.fillStyle = '#e8483a';
  for (const [x, y] of [[80, 155], [330, 375], [690, 392]] as const) {
    g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
  g.fillStyle = '#7ee08a'; g.font = fitFont(g, 'near zero ✓', 500, 76); g.fillText('near zero ✓', 470, 462);
  g.fillStyle = '#cfe8f2'; g.font = `900 44px ${FONT}`; g.fillText('1847 → TODAY', 200, 462);
});
const monitorMat = painted('mother-baby-monitor', 640, 448, (g) => {
  g.fillStyle = '#10242e'; g.fillRect(0, 0, 640, 448);
  g.lineWidth = 8; g.strokeStyle = '#2ac5d8'; g.strokeRect(12, 12, 616, 424);
  g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.font = fitFont(g, 'MOTHER + BABY ♥', 560, 62); g.fillText('MOTHER + BABY ♥', 320, 74);
  g.strokeStyle = '#3fe08a'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath();
  g.moveTo(40, 220);
  for (let i = 0; i < 4; i++) { const x = 40 + i * 145;
    g.lineTo(x + 55, 220); g.lineTo(x + 78, 150); g.lineTo(x + 100, 275); g.lineTo(x + 118, 220); }
  g.lineTo(600, 220); g.stroke();
  g.fillStyle = '#7ee08a'; g.font = fitFont(g, '72 bpm · healthy', 560, 64);
  g.fillText('72 bpm · healthy', 320, 368);
});
const titleBandMat = painted('title-band', 1400, 560, (g) => {
  g.fillStyle = '#0b3a44'; g.fillRect(0, 0, 1400, 560);
  g.fillStyle = '#e86a5a'; g.fillRect(0, 0, 1400, 26);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = fitFont(g, 'TRUTH CAN WAIT.', 1280, 168);
  g.fillText('TRUTH CAN WAIT.', 700, 168);
  g.fillStyle = '#ffe9b8'; g.font = fitFont(g, 'MOTHERS CANNOT.', 1280, 168);
  g.fillText('MOTHERS CANNOT.', 700, 372);
  g.fillStyle = '#e86a5a'; g.fillRect(520, 492, 360, 14);
});
/** one BIG hero hand under the stream: palm, curled fingers, thumb, nails, palm lines, foam */
const HeroHand: React.FC<{p: V3; side: 1 | -1; skin: string; sleeve: string; f: number; phase: number}> =
({p, side, skin, sleeve, f, phase}) => {
  const rub = Math.sin(f * 0.32 + phase) * 0.035, lift = Math.cos(f * 0.32 + phase) * 0.02;
  return <group position={[p[0] + rub * side, p[1] + lift, p[2]]} rotation={[0.95, side * -0.35, side * 0.3]} scale={0.55}>
    {/* forearm + sleeve entering from the side (body stays at its anchor, off the sink) */}
    <Tb a={[side * 0.85, 0.34, -0.18]} b={[side * 0.2, 0.05, 0]} r={0.062} m={col(skin)} />
    <Tb a={[side * 0.95, 0.4, -0.22]} b={[side * 0.62, 0.22, -0.1]} r={0.115} m={col(sleeve)} />
    <Sp m={col(skin)} p={[0, 0, 0]} s={[0.21, 0.075, 0.26]} />
    <Sp m={col(skin)} p={[side * 0.05, 0.045, 0.05]} s={[0.17, 0.06, 0.2]} sh={false} />
    {[-0.16, -0.055, 0.055, 0.16].map((x, i) => { // curled fingers, varied length
      const len = 0.3 - Math.abs(i - 1.5) * 0.035;
      return <group key={x}>
        <Tb a={[x, 0.01, 0.2]} b={[x * 0.92, -0.05, 0.2 + len]} r={0.034} m={col(skin)} />
        <Sp m={col(skin)} p={[x * 0.92, -0.055, 0.2 + len]} s={[0.043, 0.04, 0.05]} sh={false} />
        <Sp m={col('#fdf3ee')} p={[x * 0.92, -0.025, 0.2 + len + 0.028]} s={[0.026, 0.014, 0.03]} sh={false} />
      </group>;
    })}
    <Tb a={[side * 0.19, 0, 0.08]} b={[side * 0.3, -0.04, 0.26]} r={0.05} m={col(skin)} />{/* thumb */}
    <Sp m={col(skin)} p={[side * 0.31, -0.045, 0.28]} s={[0.052, 0.045, 0.06]} sh={false} />
    {[-0.07, 0.02].map((x) => // palm lines
      <Tb key={x} a={[x, 0.082, -0.12]} b={[x + 0.05, 0.082, 0.12]} r={0.007} m={col('#c89878')} />)}
    {Array.from({length: 5}, (_, i) => // soap foam on hand
      <Sp key={i} m={glass('#ffffff', 0.92)} sh={false}
        p={[-0.1 + (i % 3) * 0.09, 0.09 + (i % 2) * 0.03, -0.05 + Math.floor(i / 3) * 0.12]}
        s={[0.045, 0.04, 0.045]} />)}
  </group>;
};
export const ModernHero: React.FC<SetDProps> = ({f = 0, progress}) => {
  const titleIn = progress !== undefined ? ease(progress) : seg(f, 78, 104); // band rises for final hold
  const teal = col('#0e7c86'), white = col('#f7fafa'), chrome = col('#c8d2d8'), coral = col('#e86a5a');
  const stream = 0.92 + Math.sin(f * 0.7) * 0.05;
  return <group>
    <Shell wall="#eef6f6" wallLow="#bfe0e0" trim="#0e7c86" floor={tileFloor} />
    <Bx m={teal} p={[0, 0.34, -2.26]} s={[7.4, 0.09, 0.04]} sh={false} />{/* teal skirting stripe */}
    {/* floor-to-ceiling windows x2 + sheer curtains + ceiling panels + curtain rail */}
    {[-2.35, 2.35].map((x) => <group key={x}>
      <Pl m={outsideModern} p={[x, 2.05, -2.27]} s={[1.85, 3.5]} />
      {[-0.62, 0, 0.62].map((dx) => <Bx key={dx} m={white} p={[x + dx, 2.05, -2.23]} s={[0.06, 3.5, 0.05]} sh={false} />)}
      {[1.15, 2.05, 2.95].map((y) => <Bx key={y} m={white} p={[x, y, -2.23]} s={[1.85, 0.06, 0.05]} sh={false} />)}
      <Pl m={glass('#ffffff', 0.32)} p={[x - 0.68, 2.05, -2.18]} s={[0.42, 3.4]} r={[0, 0, 0.02]} />
      <Pl m={glass('#fff2cc', 0.13)} p={[x * 0.72, 1.7, -1.5]} s={[1.15, 3.2]} r={[0, x < 0 ? 0.3 : -0.3, x < 0 ? -0.34 : 0.34]} />
    </group>)}
    {[-1.9, 0, 1.9].map((x) => <group key={x} position={[x, 4.14, -0.9]}>
      <Bx m={white} p={[0, 0, 0]} s={[1.35, 0.07, 0.55]} sh={false} />
      <Bx m={basic('#f2fbff')} p={[0, -0.045, 0]} s={[1.22, 0.025, 0.44]} sh={false} />
      {[0.28, 0, -0.28].map((dz) => <Bx key={dz} m={col('#cfe0e2')} p={[0, -0.06, dz]} s={[1.22, 0.01, 0.03]} sh={false} />)}
    </group>)}
    <Tb a={[-3.4, 3.86, -1.55]} b={[3.4, 3.86, -1.55]} r={0.022} m={chrome} />
    {Array.from({length: 15}, (_, i) =>
      <mesh key={i} geometry={TORUS} material={chrome} position={[-3.2 + i * 0.46, 3.8, -1.55]} scale={[0.045, 0.045, 0.18]} />)}
    {/* hero signs: WASH YOUR HANDS centre-top, memorial + chart + monitor flanking */}
    <Sg mat={washSignMat} p={[0, 3.32, -2.2]} w={f > 55 ? 1.7 : 2.55} h={f > 55 ? 0.85 : 1.28} />
    <Sg mat={memorialMat} p={[-2.42, 2.02, -2.2]} w={1.32} h={0.88} />
    <Sg mat={modernChartMat} p={[2.42, 2.95, -2.2]} w={1.5} h={1.0} />
    <group position={[2.55, 0, -1.35]} rotation={[0, -0.32, 0]}>
      <Cy m={col('#3a444c')} p={[0, 0.55, 0]} s={[0.035, 1.1, 0.035]} />
      {[-0.26, 0.26].map((x) => <Cy key={x} m={col('#3a444c')} p={[x, 0.07, 0]}
        s={[0.06, 0.04, 0.06]} r={[0, 0, Math.PI / 2]} />)}
      <Sg mat={monitorMat} p={[0, 1.62, 0]} w={1.12} h={0.78} />
      <Sp m={basic(f % 30 < 5 ? '#3fe08a' : '#1e7a4a')} p={[0.48, 1.98, 0.05]} s={[0.028, 0.028, 0.028]} sh={false} />
    </group>
    <WallClock p={[-3.15, 3.5, -2.22]} hour={10} minute={10} rim="#0e7c86" />
    {/* sanitiser + paper-towel dispensers */}
    <group position={[-1.62, 1.95, -2.2]}>
      <Bx m={white} p={[0, 0, 0]} s={[0.34, 0.52, 0.16]} />
      <Pl m={plaque([['SANITISER', 1, '#0e7c86']], '#eef6f6', '#0e7c86')} p={[0, 0.1, 0.085]} s={[0.3, 0.18]} />
      <Bx m={teal} p={[0, -0.16, 0.05]} s={[0.14, 0.08, 0.1]} sh={false} />
      <Sp m={glass('#bfe8e0', 0.85)} p={[0, -0.3, 0.08]} s={[0.035, 0.05, 0.035]} sh={false} />
    </group>
    <group position={[1.62, 1.98, -2.2]}>
      <Bx m={white} p={[0, 0, 0]} s={[0.42, 0.56, 0.17]} />
      <Bx m={col('#3a444c')} p={[0, -0.14, 0.09]} s={[0.34, 0.07, 0.02]} sh={false} />
      <Bx m={white} p={[0, -0.42, 0.1]} s={[0.3, 0.42, 0.015]} r={[0.06, 0, 0]} sh={false} />
    </group>
    {/* beds left (teal) + right mother bed (mint, warm) echoing 1847 ward angle */}
    <Bed p={[-2.6, 0, -0.55]} ry={Math.PI / 2 - 0.1} blanket="#1f7a72" frame="#dfe8ea" modern />
    <Bed p={[2.62, 0, -0.35]} ry={-Math.PI / 2 + 0.1} blanket="#a8dcc0" frame="#dfe8ea" modern />
    <Bx m={col('#cdeeda')} p={[2.62, 0.7, 0.28]} s={[0.72, 0.08, 0.85]} r={[0, 0.08, 0]} sh={false} />
    {/* bedside table: flowers, smartphone, slippers */}
    <group position={[3.25, 0, 0.95]}>
      <Bx m={white} p={[0, 0.62, 0]} s={[0.55, 0.72, 0.48]} />
      <Bx m={col('#dcebec')} p={[0, 0.72, 0.25]} s={[0.45, 0.34, 0.03]} sh={false} />
      <Sp m={col('#b08d3e')} p={[0, 0.72, 0.28]} s={[0.03, 0.03, 0.03]} sh={false} />
      <group position={[-0.1, 0.98, -0.05]}>
        <Cy m={glass('#bfe0e8', 0.6)} p={[0, 0.11, 0]} s={[0.07, 0.22, 0.07]} tap sh={false} />
        {([[-0.09, 0.38, '#e86aa8'], [0.02, 0.46, '#f2c46a'], [0.11, 0.36, '#e86a5a']] as const).map(([x, y, c], i) =>
          <group key={i}>
            <Tb a={[0, 0.18, 0]} b={[x, y - 0.05, 0]} r={0.009} m={col('#3f8a4e')} />
            {Array.from({length: 6}, (_, j) => { const a = (j / 6) * Math.PI * 2;
              return <Sp key={j} m={col(c)} sh={false}
                p={[x + Math.cos(a) * 0.045, y, Math.sin(a) * 0.045]} s={[0.04, 0.022, 0.04]} />; })}
            <Sp m={col('#fff2cc')} p={[x, y + 0.015, 0]} s={[0.028, 0.022, 0.028]} sh={false} />
          </group>)}
      </group>
      <group position={[0.15, 1.0, 0.1]} rotation={[-1.25, 0, 0.3]}>
        <Bx m={col('#1c2228')} p={[0, 0, 0]} s={[0.13, 0.26, 0.02]} sh={false} />
        <Pl m={basic('#bfe8ff')} p={[0, 0, 0.012]} s={[0.11, 0.23]} />
      </group>
    </group>
    {[-0.14, 0.14].map((x) => <group key={x} position={[2.45 + x, 0.04, 1.05]} rotation={[0, x * 1.4, 0]}>
      <Bx m={col('#e8a8c0')} p={[0, 0, 0]} s={[0.13, 0.06, 0.34]} />
      <Sp m={col('#e8a8c0')} p={[0, 0.02, 0.16]} s={[0.065, 0.045, 0.07]} sh={false} />
    </group>)}
    <Plant p={[-3.15, 0, 0.9]} s={1.5} pot="#0e7c86" />
    <Plant p={[-1.95, 0.28, -2.0]} s={0.85} pot="#0e7c86" />
    {/* ===== HERO SINK STATION centre foreground (1847 basin position) ===== */}
    <group position={[0, 0, 0.95]}>
      <Bx m={white} p={[0, 0.42, 0]} s={[2.5, 0.84, 0.95]} />
      {[-0.62, 0.62].map((x) => <group key={x}>
        <Bx m={col('#dcebec')} p={[x, 0.42, 0.485]} s={[1.08, 0.66, 0.03]} sh={false} />
        <Tb a={[x - 0.3, 0.68, 0.52]} b={[x + 0.3, 0.68, 0.52]} r={0.016} m={chrome} />
      </group>)}
      <Bx m={col('#eef6f6')} p={[0, 0.89, 0]} s={[2.72, 0.1, 1.12]} />
      <Pl m={plaque([['CLEAN HANDS · SAFE MOTHERS', 1, '#0e7c86']], '#ffffff', '#0e7c86')}
        p={[0, 0.16, 0.505]} s={[1.9, 0.24]} />
      {/* stainless basin ellipse + inner bowl + ripples + drain */}
      <Cy m={chrome} p={[0, 0.93, 0.02]} s={[0.78, 0.07, 0.52]} />
      <Cy m={col('#9fb4bc')} p={[0, 0.955, 0.02]} s={[0.68, 0.05, 0.43]} sh={false} />
      <mesh geometry={CIRC} material={glass('#bfe8f2', 0.85)} position={[0, 0.982, 0.02]}
        rotation={[-Math.PI / 2, 0, 0]} scale={[0.62, 0.38, 1]} />
      {[0.16, 0.3, 0.44].map((r, i) =>
        <mesh key={r} geometry={TORUS} material={basic('#ffffff')} position={[0, 0.99, 0.02]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[r * (1 + Math.sin(f * 0.18 + i) * 0.05), r * 0.62, 0.1]} />)}
      <mesh geometry={CIRC} material={col('#5e7078')} position={[0, 0.988, 0.02]}
        rotation={[-Math.PI / 2, 0, 0]} scale={0.07} />
      {/* sensor tap: arched chrome neck, spout, GREEN sensor light, label */}
      <Tb a={[0, 0.94, -0.42]} b={[0, 1.62, -0.42]} r={0.055} m={chrome} />
      <Tb a={[0, 1.62, -0.42]} b={[0, 1.74, -0.18]} r={0.05} m={chrome} />
      <Tb a={[0, 1.74, -0.18]} b={[0, 1.72, 0.02]} r={0.048} m={chrome} />
      <Cy m={chrome} p={[0, 1.66, 0.04]} s={[0.065, 0.13, 0.065]} />
      <Sp m={basic('#3fe08a')} p={[0, 1.58, 0.1]} s={[0.032, 0.032, 0.032]} sh={false} />
      <Sp m={glass('#3fe08a', 0.25)} p={[0, 1.58, 0.12]} s={[0.09, 0.09, 0.06]} sh={false} />
      <Pl m={plaque([['SENSOR TAP', 1, '#0b3a44']], '#dff2f2', '#0e7c86')} p={[0, 1.32, -0.355]} s={[0.42, 0.15]} />
      {/* water stream + splash + droplets (sparkle halo: water catches light in every era) */}
      <Cy m={glass('#a8dcf2', 0.55)} p={[0, 1.3, 0.04]} s={[0.045 * stream, 0.62, 0.045 * stream]} sh={false} />
      <Cy m={glass('#eaf8ff', 0.8)} p={[0, 1.3, 0.04]} s={[0.02, 0.62, 0.02]} sh={false} />
      {Array.from({length: 16}, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + f * 0.03, rr2 = 0.16 + (i % 4) * 0.09;
        return <Sp key={i} m={glass('#cfeeff', 0.85)} sh={false}
          p={[Math.cos(a) * rr2, 1.02 + Math.abs(Math.sin(f * 0.22 + i * 1.3)) * 0.14, 0.04 + Math.sin(a) * rr2 * 0.6]}
          s={[0.02, 0.028, 0.02]} />;
      })}
      <Sp m={glass('#fff2cc', 0.16)} p={[0, 1.25, 0.1]} s={[0.95, 0.62, 0.55]} sh={false} />
      {/* BIG hero hands x2 under stream — doctor left (white coat sleeve), midwife right (teal) */}
      {/* fix7: no duplicate hero hands — the two characters wash their own hands;
          twin streams fall where their hands rub (stage x +-0.48, set scale 0.82) */}
      {[-0.46, 0.46].map((sx) => <group key={sx}>
        <Cy m={glass('#a8dcf2', 0.55)} p={[sx, 1.32, 0.42]} s={[0.04 * stream, 0.58, 0.04 * stream]} sh={false} />
        <Cy m={glass('#eaf8ff', 0.85)} p={[sx, 1.32, 0.42]} s={[0.018, 0.58, 0.018]} sh={false} />
      </group>)}
      {/* foam bubbles in basin */}
      {Array.from({length: 18}, (_, i) =>
        <Sp key={i} m={glass('#ffffff', 0.9)} sh={false}
          p={[-0.55 + (i * 37 % 110) / 100, 1.0 + (i % 3) * 0.022, -0.22 + (i * 53 % 48) / 100]}
          s={[0.04 + (i % 3) * 0.014, 0.035, 0.04]} />)}
      {/* soap dispenser + paper towels on counter */}
      <group position={[-1.05, 0.94, -0.3]}>
        <Bx m={teal} p={[0, 0.17, 0]} s={[0.2, 0.34, 0.16]} />
        <Pl m={plaque([['SOAP', 1, '#ffffff']], '#0e7c86', '#ffffff')} p={[0, 0.17, 0.085]} s={[0.17, 0.13]} />
        <Cy m={chrome} p={[0, 0.39, 0]} s={[0.028, 0.1, 0.028]} />
        <Tb a={[0, 0.44, 0]} b={[0.16, 0.44, 0.05]} r={0.018} m={chrome} />
      </group>
      <group position={[1.08, 0.94, -0.28]}>
        <Bx m={white} p={[0, 0.14, 0]} s={[0.34, 0.28, 0.24]} />
        <Bx m={white} p={[0, 0.36, 0.02]} s={[0.28, 0.2, 0.015]} r={[-0.22, 0, 0.05]} sh={false} />
        <Bx m={teal} p={[0, 0.14, 0.125]} s={[0.2, 0.06, 0.015]} sh={false} />
      </group>
      <Plant p={[1.18, 0.94, 0.32]} s={0.62} pot="#e86a5a" />
    </group>
    {/* foreground blurred plant leaves bottom corners (parallax pass) */}
    {([-1, 1] as const).map((s) => <group key={s} position={[s * 2.9, 0.25, 2.45]}>
      {[0, 1, 2].map((i) =>
        <Sp key={i} m={glass(i % 2 ? '#2e7a4e' : '#3f9a5e', 0.55)} sh={false}
          p={[s * i * 0.22, i * 0.3, -i * 0.12]} s={[0.34, 0.62, 0.08]} />)}
    </group>)}
    {dust(14, 0, 2.4, -0.6, [3.4, 1.8, 1.6], f, '#ffffff')}
    {/* TITLE BAND — deliberate end-card, rises in front of counter base for the final hold.
        Final line is spoken over the hands above it, not over a face (spec D2). */}
    {titleIn > 0.02 && <group position={[0, -0.62 + titleIn * 1.06, 2.05]}>
      <Bx m={col('#0b3a44')} p={[0, 0, -0.03]} s={[3.3, 1.34, 0.06]} sh={false} />
      <Pl m={titleBandMat} p={[0, 0, 0.01]} s={[3.22, 1.29]} />
      <Bx m={coral} p={[0, 0.7, 0]} s={[3.3, 0.045, 0.07]} sh={false} />
    </group>}
  </group>;
};

// ---------- dispatcher + anchors for integrator / character & camera agents ----------
export const SetD: React.FC<{name: SetDName} & SetDProps> = ({name, f, progress}) => {
  switch (name) {
    case 'office': return <ProfessorOffice f={f} progress={progress} />;
    case 'budapest': return <BudapestStudy f={f} progress={progress} />;
    case 'asylum': return <AsylumRoom f={f} progress={progress} />;
    case 'pasteur': return <PasteurLab f={f} progress={progress} />;
    case 'modern': return <ModernHero f={f} progress={progress} />;
  }
};
/** character stand positions (feet, facing +z/camera unless noted), hero props, camera targets.
 *  Klein hat-top is the tallest frame requirement: office frames must keep y<=2.35 in shot. */
export const SET_D_ANCHORS: Record<SetDName, Record<string, V3>> = {
  office: {kleinSeated: [-0.35, 0, -1.3], semmelweisStanding: [1.75, 0, 0.35],
    letterHero: [-0.1, 1.12, -0.35], deskCentre: [-0.1, 1.05, -0.55], doorPlate: [-2.6, 2.62, 1.9]},
  budapest: {semmelweisSeated: [0, 0, -0.35], bookHero: [0.62, 1.28, -1.55],
    writingPage: [-0.12, 0.98, -1.07], basinByDoor: [2.75, 0, -0.55], trunkSign: [-2.35, 0.98, 1.55]},
  asylum: {attendantAtBasin: [1.45, 0, -1.15], emptyBed: [-1.55, 0.62, -0.75],
    calendarHero: [-0.55, 2.72, -2.2], gravestone: [3.15, 0.72, -0.9]},
  pasteur: {pasteurAtMicroscope: [-0.35, 0, 0.35], microscopeHero: [0, 1.35, -0.8],
    germInset: [2.72, 2.62, -2.16], listerBench: [2.85, 1.2, -0.55]},
  modern: {doctor: [-1.55, 0, 1.15], midwife: [1.55, 0, 1.15], handsHero: [0, 1.12, 1.0],
    motherBed: [2.62, 0.72, -0.75], washSign: [0, 3.32, -2.2], titleBand: [0, 0.44, 2.05]},
};
export default SetD;
