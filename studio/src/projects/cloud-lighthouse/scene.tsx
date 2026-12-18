// Cloud Lighthouse world: 4 detailed places (lamp room cutaway, tower exterior
// over cloud sea, Port Nimbus harbour, whale-ship deck), hard cuts between
// places, wide<->ECU scale contrast, no right-walk. Pure function of frame.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import { CAST, Character, Pose } from "./characters";
import { TOTAL, RELIGHT_F, DIM_F, DAWN_F } from "./beats";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

const Mat: React.FC<{ c: string; e?: number; o?: number; r?: number }> = ({ c, e = 0, o = 1, r = 0.9 }) => (
  <meshStandardMaterial color={c} emissive={c} emissiveIntensity={e} transparent={o < 1} opacity={o} roughness={r} />
);
const Box: React.FC<{ p: [number, number, number]; s: [number, number, number]; c: string; rot?: [number, number, number]; e?: number; o?: number }> =
  ({ p, s, c, rot, e, o }) => <mesh position={p} rotation={rot} castShadow receiveShadow><boxGeometry args={s} /><Mat c={c} e={e} o={o} /></mesh>;
const Cyl: React.FC<{ p: [number, number, number]; rt: number; rb: number; h: number; c: string; rot?: [number, number, number]; e?: number; o?: number; seg?: number }> =
  ({ p, rt, rb, h, c, rot, e, o, seg = 16 }) => <mesh position={p} rotation={rot} castShadow receiveShadow><cylinderGeometry args={[rt, rb, h, seg]} /><Mat c={c} e={e} o={o} /></mesh>;
const Sph: React.FC<{ p: [number, number, number]; r: number; c: string; scale?: [number, number, number]; e?: number; o?: number }> =
  ({ p, r, c, scale, e, o }) => <mesh position={p} scale={scale} castShadow><sphereGeometry args={[r, 18, 14]} /><Mat c={c} e={e} o={o} /></mesh>;

// readable sign via canvas texture
const signTex = (text: string, bg: string, fg: string) => {
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(18, 18, 988, 220);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 118; g.font = `900 ${size}px Georgia, serif`;
  while (g.measureText(text).width > 920 && size > 40) { size -= 8; g.font = `900 ${size}px Georgia, serif`; }
  g.fillText(text, 512, 134);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const Sign: React.FC<{ p: [number, number, number]; w: number; text: string; bg?: string; fg?: string; rotY?: number }> =
  ({ p, w, text, bg = "#24304f", fg = "#f3e6cf", rotY = 0 }) => {
    const tex = useMemo(() => signTex(text, bg, fg), [text, bg, fg]);
    return <group position={p} rotation={[0, rotY, 0]}>
      <mesh><boxGeometry args={[w + 0.08, w / 4 + 0.08, 0.06]} /><Mat c="#3a2a18" /></mesh>
      <mesh position={[0, 0, 0.045]}><planeGeometry args={[w, w / 4]} /><meshBasicMaterial map={tex} /></mesh>
    </group>;
  };

const Clouds: React.FC<{ cx: number; y: number; n?: number; spread?: number; tint: string; drift: number }> = ({ cx, y, n = 46, spread = 26, tint, drift }) => {
  const puffs = useMemo(() => { const r = rng(cx * 13 + 7); return Array.from({ length: n }, () => ({ x: (r() - 0.5) * spread, z: -4 - r() * 16, s: 1.2 + r() * 2.6, dy: (r() - 0.5) * 0.9 })); }, [cx, n, spread]);
  return <group position={[cx + Math.sin(drift * 0.11) * 0.5, y, 0]}>
    {puffs.map((p, i) => <Sph key={i} p={[p.x, p.dy, p.z]} r={p.s} c={tint} scale={[1.7, 0.42, 1]} />)}
  </group>;
};
const Stars: React.FC<{ cx: number; fade: number }> = ({ cx, fade }) => {
  const pts = useMemo(() => { const r = rng(99); return Array.from({ length: 130 }, () => [(r() - 0.5) * 60, 4 + r() * 22, -26 - r() * 14] as [number, number, number]); }, []);
  if (fade <= 0.02) return null;
  return <group position={[cx, 0, 0]}>{pts.map((p, i) => <Sph key={i} p={p} r={0.055} c="#fff6d8" e={1.4 * fade} o={fade} />)}</group>;
};

// ---------- whale ----------
export const Whale: React.FC<{ p: [number, number, number]; s: number; c: string; belly: string; t: number; thrash?: number; yaw?: number }> =
  ({ p, s, c, belly, t, thrash = 0, yaw = 0 }) => {
    const wag = Math.sin(t * (2.2 + thrash * 5)) * (0.16 + thrash * 0.3);
    return <group position={[p[0], p[1] + Math.sin(t * 1.3) * 0.14, p[2]]} rotation={[thrash * Math.sin(t * 7) * 0.14, yaw, Math.sin(t * 0.9) * 0.05]} scale={[s, s, s]}>
      <mesh castShadow scale={[2.15, 0.78, 0.72]}><sphereGeometry args={[1, 28, 20]} /><Mat c={c} r={0.65} /></mesh>
      <mesh position={[0.1, -0.34, 0]} scale={[1.95, 0.5, 0.62]}><sphereGeometry args={[1, 24, 16]} /><Mat c={belly} /></mesh>
      {/* gold crescent */}
      <mesh position={[0.75, 0.42, 0.62]} rotation={[0, 0.3, 0.7]}><torusGeometry args={[0.3, 0.07, 8, 20, 4.2]} /><Mat c="#ffd76a" e={0.55} /></mesh>
      {/* eye + mouth */}
      <Sph p={[1.72, 0.12, 0.52]} r={0.09} c="#101018" />
      <Sph p={[1.76, 0.17, 0.59]} r={0.032} c="#ffffff" e={0.8} />
      <mesh position={[1.85, -0.28, 0.42]} rotation={[0, 0.5, -0.5]}><torusGeometry args={[0.24, 0.035, 8, 16, 2.2]} /><Mat c="#101018" /></mesh>
      {/* spots */}
      {[[-0.6, 0.55, 0.5], [0.1, 0.68, 0.45], [0.9, 0.5, 0.55], [-1.2, 0.4, 0.42]].map((q, i) =>
        <Sph key={i} p={q as [number, number, number]} r={0.07} c="#ffe9a8" e={0.35} />)}
      {/* fins */}
      {[-1, 1].map((sd) => <mesh key={sd} position={[0.55, -0.5, sd * 0.72]} rotation={[sd * (0.7 + wag), 0, -0.5]} castShadow>
        <coneGeometry args={[0.34, 1.15, 10]} /><Mat c={c} /></mesh>)}
      {/* tail */}
      <group position={[-2.05, 0, 0]} rotation={[0, wag, 0]}>
        <mesh position={[-0.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.34, 0.85, 12]} /><Mat c={c} /></mesh>
        {[-1, 1].map((sd) => <mesh key={sd} position={[-0.95, sd * 0.42, 0]} rotation={[0, 0, sd * 0.85]} castShadow>
          <coneGeometry args={[0.42, 1.25, 10]} /><Mat c={c} /></mesh>)}
      </group>
      {/* spray from blowhole */}
      {Array.from({ length: 14 }).map((_, i) => {
        const ph = (t * 0.9 + i / 14) % 1;
        return <Sph key={i} p={[1.15 - ph * 0.9, 0.78 + Math.sin(ph * Math.PI) * 0.85, (i % 5 - 2) * 0.09]} r={0.05 + ph * 0.09} c="#cfeeff" o={0.75 * (1 - ph)} e={0.25} />;
      })}
    </group>;
  };

// ---------- places ----------
const LampRoom: React.FC<{ f: number; lamp: number; mirrorTilt: number }> = ({ f, lamp, mirrorTilt }) => {
  const flick = lamp > 0 ? 0.92 + Math.sin(f * 0.9) * 0.05 + Math.sin(f * 2.7) * 0.03 : 0;
  return <group>
    {/* floor + rug + back wall with glass panes */}
    <Box p={[0, -0.12, 0]} s={[11, 0.24, 7]} c="#5a4030" />
    {[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} p={[-4.5 + i * 1.8, 0.01, 1.2]} s={[1.65, 0.03, 4.6]} c={i % 2 ? "#6b4c36" : "#63452f"} />)}
    <Cyl p={[0, 0.03, 0.6]} rt={2.2} rb={2.2} h={0.04} c="#7a2436" seg={28} />
    <Cyl p={[0, 0.055, 0.6]} rt={1.7} rb={1.7} h={0.04} c="#a8842e" seg={28} />
    <Box p={[0, 3.4, -3.2]} s={[11, 6.8, 0.3]} c="#42548a" />
    {/* arched glass windows showing night */}
    {[-3.6, 0, 3.6].map((x, i) => <group key={i} position={[x, 3.9, -3.0]}>
      <mesh><planeGeometry args={[2.5, 4.4]} /><Mat c="#2a447e" e={0.45} /></mesh>
      <Box p={[-1.28, 0, 0.03]} s={[0.12, 4.5, 0.08]} c="#b8862e" /><Box p={[1.28, 0, 0.03]} s={[0.12, 4.5, 0.08]} c="#b8862e" />
      <Box p={[0, 2.24, 0.03]} s={[2.66, 0.12, 0.08]} c="#b8862e" /><Box p={[0, -2.24, 0.03]} s={[2.66, 0.12, 0.08]} c="#b8862e" />
      <Box p={[0, 0, 0.03]} s={[0.08, 4.4, 0.06]} c="#b8862e" /><Box p={[0, 0.6, 0.03]} s={[2.5, 0.08, 0.06]} c="#b8862e" />
    </group>)}
    <Sign p={[0, 5.15, -2.95]} w={2.2} text="LAMP ROOM" />
    {/* dome ribs */}
    {[0, 1, 2, 3].map((i) => <mesh key={i} position={[0, 6.9, -0.6]} rotation={[0, i * Math.PI / 4, 0]}>
      <torusGeometry args={[4.6, 0.09, 8, 28, Math.PI]} /><Mat c="#8a5a28" /></mesh>)}
    {/* THE LAMP: pedestal, oil tank FULL gauge, wick, fresnel rings, mirror */}
    <group position={[0, 0, -0.7]}>
      <Cyl p={[0, 0.55, 0]} rt={0.55} rb={0.78} h={1.1} c="#3d4a6b" />
      <Cyl p={[0, 1.16, 0]} rt={0.72} rb={0.72} h={0.14} c="#b8862e" />
      {/* oil tank with FULL gauge */}
      <Cyl p={[-1.25, 0.62, 0.25]} rt={0.42} rb={0.46} h={1.24} c="#8a6420" />
      <Box p={[-1.25, 0.78, 0.72]} s={[0.16, 0.95, 0.05]} c="#f3e6cf" />
      <Box p={[-1.25, 0.86, 0.76]} s={[0.11, 0.8, 0.03]} c="#e8a81d" e={0.35} />
      <Sign p={[-1.25, 1.62, 0.55]} w={1.15} text="FULL" bg="#6e1423" fg="#ffd76a" />
      <mesh position={[-0.62, 1.05, 0.18]} rotation={[0, 0, Math.PI / 2.25]}><cylinderGeometry args={[0.055, 0.055, 1.05, 10]} /><Mat c="#b8862e" /></mesh>
      {/* lamp body + wick + flame */}
      <Cyl p={[0, 1.5, 0]} rt={0.34} rb={0.48} h={0.55} c="#b8862e" />
      <Cyl p={[0, 1.86, 0]} rt={0.09} rb={0.13} h={0.22} c="#2b2118" />
      {lamp > 0 && <>
        <Sph p={[0, 2.14, 0]} r={0.30 * lamp * flick} c="#ffd76a" e={2.2} scale={[0.75, 1.5, 0.75]} />
        <Sph p={[0, 2.08, 0]} r={0.50 * lamp} c="#ffb03a" e={1.1} o={0.35} scale={[1, 1.4, 1]} />
        <pointLight position={[0, 2.2, 0.6]} intensity={26 * lamp * flick} color="#ffc46a" distance={17} decay={1.6} />
      </>}
      {/* fresnel prism rings */}
      {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0, 1.62 + i * 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.56 - Math.abs(i - 2) * 0.05, 0.04, 8, 30]} /><Mat c="#9adcf0" e={0.3 + lamp * 0.7} o={0.75} /></mesh>)}
      {/* mirror behind, tilts down at line 13 */}
      <group position={[0, 2.1, -0.95]} rotation={[mirrorTilt, 0, 0]}>
        <Cyl p={[0, 0, 0]} rt={0.62} rb={0.62} h={0.07} c="#d8ecf5" rot={[Math.PI / 2, 0, 0]} e={0.25 + lamp * 0.5} seg={30} />
        <mesh rotation={[0, 0, 0]}><torusGeometry args={[0.62, 0.05, 8, 34]} /><Mat c="#b8862e" /></mesh>
      </group>
      {/* wet prints circling lamp */}
      {Array.from({ length: 9 }).map((_, i) => {
        const a = i / 9 * Math.PI * 2;
        return <Sph key={i} p={[Math.cos(a) * 1.55, 0.045, 0.7 + Math.sin(a) * 1.15]} r={0.17} c="#7ad0e8" o={0.55} e={0.3} scale={[1, 0.16, 1.5]} />;
      })}
    </group>
    {/* furniture/props: desk, logbook, charts, shelves, kettle, tools, crates */}
    <group position={[-3.9, 0, -1.6]}>
      <Box p={[0, 0.95, 0]} s={[2.2, 0.12, 1.0]} c="#6b4c36" />
      {[[-1, -0.4], [1, -0.4], [-1, 0.4], [1, 0.4]].map(([x, z], i) => <Box key={i} p={[x, 0.45, z]} s={[0.12, 0.9, 0.12]} c="#4a3320" />)}
      <Box p={[-0.4, 1.06, 0]} s={[0.85, 0.09, 0.6]} c="#f3e6cf" rot={[0, 0.25, 0]} />
      <Box p={[0.55, 1.05, 0.1]} s={[0.5, 0.07, 0.38]} c="#7a2436" rot={[0, -0.3, 0]} />
      <Cyl p={[0.85, 1.18, -0.25]} rt={0.09} rb={0.11} h={0.3} c="#3d4a6b" />
      <Sph p={[-0.95, 1.16, -0.28]} r={0.14} c="#ffd76a" e={0.7} />
    </group>
    <Sign p={[-2.55, 2.7, -2.9]} w={1.45} text="KEEPER'S LOG" />
    <group position={[4.1, 0, -1.7]}>
      {[0, 1, 2].map((i) => <Box key={i} p={[0, 0.8 + i * 0.85, 0]} s={[2.0, 0.09, 0.55]} c="#6b4c36" />)}
      {Array.from({ length: 14 }).map((_, i) => <Box key={i} p={[-0.85 + (i % 7) * 0.28, 1.08 + Math.floor(i / 7) * 0.85, 0]} s={[0.2, 0.48, 0.36]}
        c={["#7a2436", "#14665a", "#b8862e", "#2c3a5e", "#b84a24"][i % 5]} rot={[0, 0, i % 6 === 5 ? 0.22 : 0]} />)}
      {[0, 1, 2].map((i) => <Cyl key={i} p={[-0.6 + i * 0.6, 2.75, 0]} rt={0.13} rb={0.16} h={0.42} c={["#7ad0e8", "#ffd76a", "#e88a72"][i]} e={0.25} />)}
    </group>
    {/* chart pinned, telescope, crates, barrels, ladder, hanging lanterns */}
    <Box p={[2.85, 3.35, -2.92]} s={[1.45, 1.1, 0.05]} c="#e8dcc0" />
    <Sign p={[2.85, 3.35, -2.86]} w={1.3} text="CLOUD SEA" bg="#e8dcc0" fg="#24304f" />
    <group position={[3.2, 0, 1.5]} rotation={[0, -0.5, 0]}>
      <mesh position={[0, 1.45, 0]} rotation={[0.85, 0, 0]}><cylinderGeometry args={[0.09, 0.14, 1.5, 12]} /><Mat c="#b8862e" /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos(i * 2.1) * 0.4, 0.55, Math.sin(i * 2.1) * 0.4]} rotation={[Math.sin(i * 2.1) * 0.4, 0, Math.cos(i * 2.1) * 0.4]}>
        <cylinderGeometry args={[0.035, 0.035, 1.25, 8]} /><Mat c="#4a3320" /></mesh>)}
    </group>
    {[[-4.6, 1.9], [-4.6, 1.05], [4.7, 1.8]].map(([x, z], i) => <group key={i} position={[x, 0, z]}>
      <Box p={[0, 0.42, 0]} s={[0.85, 0.85, 0.85]} c="#8a6420" rot={[0, i * 0.4, 0]} />
      <Box p={[0, 0.42, 0]} s={[0.9, 0.12, 0.9]} c="#6b4c36" rot={[0, i * 0.4, 0]} />
    </group>)}
    {[[-3.2, 2.3], [4.9, 0.6]].map(([x, z], i) => <Cyl key={i} p={[x, 0.5, z]} rt={0.34} rb={0.4} h={1.0} c="#6e4a2a" />)}
    {[-4.8, 4.8].map((x, i) => <group key={i} position={[x, 5.6, 0.8]}>
      <Cyl p={[0, 0.7, 0]} rt={0.02} rb={0.02} h={1.4} c="#2b2118" />
      <Box p={[0, -0.1, 0]} s={[0.34, 0.44, 0.34]} c="#ffd76a" e={0.85} />
      <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.32, 0.3, 4]} /><Mat c="#6e1423" /></mesh>
    </group>)}
    {/* spiral stair hint left */}
    {Array.from({ length: 8 }).map((_, i) => <Box key={i} p={[-5.0 + Math.cos(i * 0.55) * 0.55, 0.3 + i * 0.42, -0.4 + Math.sin(i * 0.55) * 0.55]}
      s={[1.0, 0.09, 0.42]} c="#4a5a7d" rot={[0, -i * 0.55, 0]} />)}
  </group>;
};

const Exterior: React.FC<{ f: number; lamp: number; beam: number; dawn: number; soft: number }> = ({ f, lamp, beam, dawn, soft }) => {
  const t = f / 30;
  return <group position={[40, 0, 0]}>
    <Stars cx={0} fade={1 - dawn} />
    <Sph p={[-13, 11.5, -24]} r={1.7} c="#f3e6cf" e={0.7 * (1 - dawn)} />
    <Sph p={[14, 3.5 + dawn * 5, -26]} r={2.6} c="#ffb03a" e={1.3 * dawn} o={0.25 + dawn * 0.75} />
    {/* floating rock tooth */}
    <mesh position={[0, -4.6, -4]} rotation={[Math.PI, 0, 0.12]} castShadow><coneGeometry args={[6.4, 11, 9]} /><Mat c="#4a4258" /></mesh>
    <Cyl p={[0, 0.55, -4]} rt={6.2} rb={5.2} h={1.4} c="#5d5470" seg={11} />
    {/* tower indigo tiles + cream spiral band + windows */}
    <Cyl p={[0, 6.4, -4]} rt={1.85} rb={2.7} h={11.2} c="#3d55a8" seg={22} />
    {Array.from({ length: 26 }).map((_, i) => {
      const a = i / 26 * Math.PI * 6, y = 1.6 + i * 0.4;
      return <Box key={i} p={[Math.cos(a) * (2.62 - i * 0.03), y, -4 + Math.sin(a) * (2.62 - i * 0.03)]} s={[1.15, 0.22, 0.1]} c="#d9c9a8" rot={[0, -a + Math.PI / 2, 0.24]} />;
    })}
    {[2.6, 4.6, 6.6, 8.6, 10.2].map((y, i) => <group key={i} position={[Math.sin(i * 1.7) * 2.1, y, -4 + Math.cos(i * 1.7) * 2.1]} rotation={[0, i * 1.7, 0]}>
      <Box p={[0, 0, 0.06]} s={[0.52, 0.78, 0.1]} c="#ffd76a" e={0.75} />
      <Box p={[0, 0, 0.12]} s={[0.07, 0.78, 0.05]} c="#2b2118" /><Box p={[0, 0, 0.12]} s={[0.52, 0.07, 0.05]} c="#2b2118" />
    </group>)}
    {/* gallery + lamp room + dome */}
    <Cyl p={[0, 12.15, -4]} rt={2.55} rb={2.2} h={0.4} c="#8a5a28" seg={22} />
    {Array.from({ length: 18 }).map((_, i) => { const a = i / 18 * Math.PI * 2; return <Cyl key={i} p={[Math.cos(a) * 2.45, 12.85, -4 + Math.sin(a) * 2.45]} rt={0.035} rb={0.035} h= {1.0} c="#2b2118" />; })}
    <mesh position={[0, 13.35, -4]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2.45, 0.05, 8, 36]} /><Mat c="#2b2118" /></mesh>
    <Cyl p={[0, 13.6, -4]} rt={1.55} rb={1.55} h={2.3} c={lamp > 0 ? "#ffd76a" : "#33415e"} e={lamp * 1.5} o={0.92} seg={10} />
    {[0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * Math.PI * 2; return <Box key={i} p={[Math.cos(a) * 1.55, 13.6, -4 + Math.sin(a) * 1.55]} s={[0.13, 2.4, 0.13]} c="#b8862e" />; })}
    <mesh position={[0, 15.7, -4]} castShadow><coneGeometry args={[2.05, 1.9, 12]} /><Mat c="#7a2436" /></mesh>
    <Sph p={[0, 16.85, -4]} r={0.24} c="#ffd76a" e={0.7} />
    <Sign p={[0, 3.0, -1.05]} w={3.0} text="PORT NIMBUS LIGHT" />
    {/* beam: bright rotating / soft path down */}
    {beam > 0.02 && <group position={[0, 13.6, -4]} rotation={[0, Math.sin(t * 0.35) * 0.5 - 0.4, soft > 0.5 ? 0.62 : 0.1]}>
      <mesh position={[9.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[soft > 0.5 ? 4.2 : 2.8, 19, 20, 1, true]} />
        <meshBasicMaterial color={soft > 0.5 ? "#ffe9a8" : "#fff3c4"} transparent opacity={0.48 * beam} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>}
    {soft > 0.5 && <mesh position={[7.5, -1.55, -1]} rotation={[-Math.PI / 2, 0, -0.35]}>
      <planeGeometry args={[17, 3.2]} /><meshBasicMaterial color="#ffe9a8" transparent opacity={0.4} depthWrite={false} /></mesh>}
    {/* cottage, bell, garden, jetty, crane, crates, flags */}
    <group position={[-7.5, 1.2, -2]}>
      <Box p={[0, 1.1, 0]} s={[3.6, 2.2, 2.8]} c="#e8dcc0" />
      <mesh position={[0, 2.85, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[3.1, 1.5, 4]} /><Mat c="#5a6b8a" /></mesh>
      <Box p={[0.7, 0.85, 1.45]} s={[0.8, 1.7, 0.1]} c="#6e1423" />
      <Box p={[-0.95, 1.35, 1.45]} s={[0.75, 0.75, 0.1]} c="#ffd76a" e={0.8} />
      <Cyl p={[1.2, 3.5, -0.6]} rt={0.28} rb={0.34} h={1.3} c="#8a4a3a" />
      {[0, 1, 2].map((i) => <Sph key={i} p={[1.2 + i * 0.22, 4.35 + i * 0.5, -0.6]} r={0.32 + i * 0.14} c="#e8eef5" o={0.75} />)}
    </group>
    <Sign p={[-7.5, 4.35, -0.4]} w={2.8} text="KEEPER'S COTTAGE" />
    <group position={[6.8, 1.2, -1]}>
      {[-0.8, 0.8].map((x, i) => <Box key={i} p={[x, 1.4, 0]} s={[0.22, 2.8, 0.22]} c="#4a3320" rot={[0, 0, x * 0.18]} />)}
      <Box p={[0, 2.85, 0]} s={[2.1, 0.22, 0.22]} c="#4a3320" />
      <mesh position={[0, 2.15 + Math.sin(t * 1.7) * 0.05, 0]} rotation={[0, 0, Math.sin(t * 1.7) * 0.14]}><coneGeometry args={[0.55, 0.95, 14]} /><Mat c="#c9a13a" e={0.25} /></mesh>
    </group>
    <Sign p={[6.8, 4.6, -0.8]} w={2.2} text="FOG BELL" />
    {Array.from({ length: 12 }).map((_, i) => <Sph key={i} p={[-4.6 + (i % 4) * 0.85, 1.45, 1.6 + Math.floor(i / 4) * 0.8]} r={0.3} c={i % 3 ? "#3f9e5f" : "#e88a3a"} scale={[1, 0.75, 1]} />)}
    <group position={[9.5, 1.0, 2.5]}>
      {Array.from({ length: 7 }).map((_, i) => <Box key={i} p={[i * 1.05, 0, 0]} s={[0.95, 0.16, 2.2]} c={i % 2 ? "#7a5a3a" : "#6b4c36"} />)}
      {[0, 3, 6].map((i) => <Cyl key={i} p={[i * 1.05, -1.6, 0.8]} rt={0.16} rb={0.16} h={3.2} c="#4a3320" />)}
      <Box p={[5.6, 2.4, 0]} s={[0.24, 4.8, 0.24]} c="#4a3320" />
      <Box p={[4.2, 4.7, 0]} s={[3.2, 0.2, 0.2]} c="#4a3320" rot={[0, 0, 0.16]} />
      <Box p={[3.1, 3.35 + Math.sin(t * 1.3) * 0.12, 0]} s={[0.95, 0.95, 0.95]} c="#8a6420" rot={[0, 0.3, Math.sin(t * 1.3) * 0.06]} />
    </group>
    {[[-3.5, 3.2], [4.2, 3.4], [-9.5, 2.2]].map(([x, z], i) => <group key={i} position={[x, 1.2, z]}>
      <Cyl p={[0, 1.1, 0]} rt={0.06} rb={0.08} h={2.2} c="#2b2118" />
      <Box p={[0, 2.4, 0]} s={[0.4, 0.52, 0.4]} c="#ffd76a" e={0.9} />
    </group>)}
    {/* signal flags */}
    <group position={[-10.5, 1.2, -4]}>
      <Cyl p={[0, 2.6, 0]} rt={0.06} rb={0.09} h={5.2} c="#4a3320" />
      {["#c93a2e", "#ffd76a", "#14665a", "#f3e6cf"].map((c, i) => <Box key={i} p={[0.55, 4.7 - i * 0.62, 0]} s={[1.05, 0.5, 0.04]} c={c} rot={[0, Math.sin(t * 2 + i) * 0.3, 0]} />)}
    </group>
    <Clouds cx={0} y={-1.4} n={30} spread={30} tint={dawn > 0.4 ? "#ffe3c0" : "#c3d2f2"} drift={t*1.2} />
    <Clouds cx={0} y={-2.6} tint={dawn > 0.4 ? "#f5d9b8" : "#aebfe0"} drift={t} />
    <Clouds cx={-6} y={-5.5} tint={dawn > 0.4 ? "#eec9a8" : "#8fa3cc"} drift={t * 0.7} n={34} spread={38} />
  </group>;
};

const Ship: React.FC<{ p: [number, number, number]; s?: number; t: number; sail?: string }> = ({ p, s = 1, t, sail = "#f3e6cf" }) => (
  <group position={[p[0], p[1] + Math.sin(t * 0.9 + p[0]) * 0.16, p[2]]} rotation={[Math.sin(t * 0.7 + p[0]) * 0.045, 0, Math.sin(t * 0.8) * 0.05]} scale={[s, s, s]}>
    <mesh castShadow scale={[2.6, 0.75, 0.85]}><sphereGeometry args={[1, 22, 14]} /><Mat c="#6e4a2a" /></mesh>
    <Box p={[0, 0.62, 0]} s={[4.6, 0.18, 1.55]} c="#8a6420" />
    <mesh position={[2.75, 0.45, 0]} rotation={[0, 0, -1.15]}><coneGeometry args={[0.55, 1.7, 10]} /><Mat c="#6e4a2a" /></mesh>
    <Cyl p={[-0.2, 2.5, 0]} rt={0.09} rb={0.13} h={3.9} c="#4a3320" />
    <mesh position={[0.55, 2.75, 0]} rotation={[0, 0, 0.08]}><coneGeometry args={[1.45, 3.1, 3]} /><Mat c={sail} /></mesh>
    <Box p={[0.55, 2.75, 0.03]} s={[0.16, 2.2, 0.03]} c="#c93a2e" rot={[0, 0, 0.5]} />
    {/* balloon */}
    <Sph p={[-1.5, 3.1, 0]} r={1.05} c="#b84a6e" scale={[1.45, 0.95, 0.95]} />
    <Sph p={[-1.5, 3.1, 0.82]} r={0.42} c="#ffd76a" e={0.35} scale={[1, 1, 0.35]} />
    {[-2.2, -0.8].map((x, i) => <mesh key={i} position={[x, 1.85, 0]} rotation={[0, 0, x < -1.5 ? -0.35 : 0.35]}><cylinderGeometry args={[0.025, 0.025, 1.7, 6]} /><Mat c="#2b2118" /></mesh>)}
    {/* lanterns + portholes + crates */}
    {[2.2, -2.2].map((x, i) => <group key={i} position={[x, 1.25, 0.55]}><Box p={[0, 0, 0]} s={[0.3, 0.4, 0.3]} c="#ffd76a" e={1.0} /></group>)}
    {[-1.4, -0.5, 0.4, 1.3].map((x, i) => <Sph key={i} p={[x, 0.05, 0.82]} r={0.16} c="#ffd76a" e={0.8} scale={[1, 1, 0.4]} />)}
    <Box p={[-1.7, 1.05, -0.3]} s={[0.75, 0.7, 0.75]} c="#8a6420" rot={[0, 0.4, 0]} />
    <Cyl p={[1.55, 1.15, -0.35]} rt={0.3} rb={0.36} h={0.85} c="#6e4a2a" />
    {/* wheel */}
    <group position={[1.15, 1.55, 0.35]} rotation={[0, 0.25, t * 0.12]}>
      <mesh><torusGeometry args={[0.52, 0.06, 8, 24]} /><Mat c="#8a5a28" /></mesh>
      {[0, 1, 2, 3].map((i) => <Box key={i} p={[0, 0, 0]} s={[1.3, 0.07, 0.07]} c="#8a5a28" rot={[0, 0, i * Math.PI / 4]} />)}
      <Sph p={[0, 0, 0.05]} r={0.13} c="#e8b93a" e={0.3} />
    </group>
  </group>
);

const Harbour: React.FC<{ f: number; dawn: number }> = ({ f, dawn }) => {
  const t = f / 30;
  const houses: [number, string, string][] = [[-8.5, "#e8b8a0", "#7a2436"], [-5.2, "#a8c8b8", "#14665a"], [-1.8, "#f3d9a0", "#b84a24"], [1.8, "#b8c4e8", "#2c3a7d"], [5.2, "#e8a8b8", "#6e1423"], [8.5, "#c8e0c0", "#3f7a4a"]];
  return <group position={[80, 0, 0]}>
    <Stars cx={0} fade={1 - dawn} />
    <Box p={[0, -0.15, 0]} s={[24, 0.3, 9]} c="#6b5a48" />
    {Array.from({ length: 16 }).map((_, i) => <Box key={i} p={[-11 + i * 1.45, 0.02, 2.6]} s={[1.3, 0.05, 3.4]} c={i % 2 ? "#7a6852" : "#71604c"} />)}
    {houses.map(([x, wall, roof], i) => <group key={i} position={[x, 0, -3.4 - (i % 2) * 0.8]}>
      <Box p={[0, 1.7, 0]} s={[3.0, 3.4, 2.6]} c={wall} />
      <mesh position={[0, 4.15, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[2.75, 1.7, 4]} /><Mat c={roof} /></mesh>
      <Box p={[0, 0.95, 1.34]} s={[0.85, 1.9, 0.1]} c="#4a3320" />
      {[-0.85, 0.85].map((wx, j) => <Box key={j} p={[wx, 2.15, 1.34]} s={[0.68, 0.85, 0.1]} c="#ffd76a" e={0.85} />)}
      <Box p={[0, 3.15, 1.34]} s={[0.6, 0.6, 0.1]} c="#ffd76a" e={0.7} />
      <Cyl p={[0.9, 4.6, -0.5]} rt={0.24} rb={0.3} h={1.1} c="#8a4a3a" />
    </group>)}
    <Sign p={[-5.2, 4.65, -1.9]} w={2.8} text="PORT NIMBUS" />
    <Sign p={[1.8, 4.65, -2.7]} w={2.7} text="WHALE-SHIP LINE" bg="#6e1423" fg="#ffd76a" />
    <Sign p={[8.3, 4.65, -1.9]} w={2.4} text="CLOUD FISH" bg="#14665a" />
    {/* dock props */}
    {Array.from({ length: 9 }).map((_, i) => <group key={i} position={[-9.5 + i * 2.35, 0, 3.6]}>
      <Cyl p={[0, 0.45, 0]} rt={0.17} rb={0.2} h={0.9} c="#4a3320" />
      <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.24, 0.055, 8, 16]} /><Mat c="#c9a86a" /></mesh>
    </group>)}
    {[[-7, 1.8], [-2.5, 2.1], [3, 1.7], [7.2, 2.0]].map(([x, z], i) => <group key={i} position={[x, 0, z]}>
      <Box p={[0, 0.45, 0]} s={[0.95, 0.9, 0.95]} c="#8a6420" rot={[0, i * 0.5, 0]} />
      <Cyl p={[0.85, 0.5, 0.2]} rt={0.34} rb={0.4} h={1.0} c="#6e4a2a" />
    </group>)}
    {[-6, 0, 6].map((x, i) => <group key={i} position={[x, 0, 1.2]}>
      <Cyl p={[0, 1.5, 0]} rt={0.06} rb={0.09} h={3.0} c="#2b2118" />
      <Box p={[0, 3.25, 0]} s={[0.44, 0.58, 0.44]} c="#ffd76a" e={1.0} />
      <pointLight position={[0, 3.3, 0.6]} intensity={7} color="#ffc46a" distance={9} decay={1.8} />
    </group>)}
    {/* net frame + market stall */}
    <group position={[-9.8, 0, -0.6]}>
      {[-1.1, 1.1].map((x, i) => <Box key={i} p={[x, 1.2, 0]} s={[0.14, 2.4, 0.14]} c="#4a3320" />)}
      <Box p={[0, 2.4, 0]} s={[2.5, 0.14, 0.14]} c="#4a3320" />
      {Array.from({ length: 7 }).map((_, i) => <Box key={i} p={[-1.05 + i * 0.35, 1.45, 0]} s={[0.025, 1.85, 0.025]} c="#e8eef5" o={0.8} />)}
      {Array.from({ length: 5 }).map((_, i) => <Box key={i} p={[0, 0.65 + i * 0.42, 0]} s={[2.25, 0.025, 0.025]} c="#e8eef5" o={0.8} />)}
    </group>
    <group position={[9.6, 0, -0.4]}>
      <Box p={[0, 0.85, 0]} s={[2.6, 0.14, 1.3]} c="#6b4c36" />
      <mesh position={[0, 2.35, 0]} rotation={[0.18, 0, 0]}><coneGeometry args={[2.1, 1.0, 4]} /><Mat c="#c93a2e" /></mesh>
      {Array.from({ length: 8 }).map((_, i) => <Sph key={i} p={[-1 + (i % 4) * 0.65, 1.12, -0.3 + Math.floor(i / 4) * 0.6]} r={0.24} c={["#e88a3a", "#3f9e5f", "#ffd76a", "#e88ab8"][i % 4]} />)}
    </group>
    <Ship p={[-6.5, -1.7, -9]} s={0.95} t={t} />
    <Ship p={[7.5, -0.9, -11]} s={0.75} t={t + 3} sail="#d8ecf5" />
    <Clouds cx={0} y={-3.4} tint={dawn > 0.4 ? "#f5d9b8" : "#aebfe0"} drift={t} />
  </group>;
};

const ShipDeck: React.FC<{ f: number; dawn: number }> = ({ f, dawn }) => {
  const t = f / 30;
  return <group position={[120, 0, 0]}>
    <Stars cx={0} fade={1 - dawn} />
    <Ship p={[0, 0.4, -2.2]} s={1.55} t={t} />
    <Box p={[0, -0.1, 1.2]} s={[13, 0.22, 5.5]} c="#7a5a3a" />
    {Array.from({ length: 9 }).map((_, i) => <Box key={i} p={[-5.6 + i * 1.4, 0.03, 1.2]} s={[1.25, 0.05, 5.2]} c={i % 2 ? "#86643f" : "#7a5a3a"} />)}
    {/* rail + rigging + mast */}
    {Array.from({ length: 11 }).map((_, i) => <Cyl key={i} p={[-6 + i * 1.2, 0.65, 3.6]} rt={0.05} rb={0.05} h={1.3} c="#4a3320" />)}
    <Box p={[0, 1.32, 3.6]} s={[12.6, 0.11, 0.11]} c="#4a3320" />
    <Cyl p={[-3.4, 3.6, -0.6]} rt={0.11} rb={0.16} h={7.2} c="#4a3320" />
    <mesh position={[-2.2, 4.5, -0.6]} rotation={[0, 0, 0.1]}><coneGeometry args={[1.9, 4.4, 3]} /><Mat c="#f3e6cf" /></mesh>
    {[0, 1, 2, 3].map((i) => <mesh key={i} position={[-3.4 + (i - 1.5) * 1.15, 3.3, 0.9]} rotation={[0.5, 0, (i - 1.5) * 0.42]}>
      <cylinderGeometry args={[0.022, 0.022, 6.4, 6]} /><Mat c="#2b2118" /></mesh>)}
    <Sign p={[3.2, 2.95, -1.6]} w={3.0} text="S.S. NIMBUS" bg="#6e1423" fg="#ffd76a" />
    {[[-5.2, 2.2], [5.4, 2.0], [4.6, -0.6]].map(([x, z], i) => <group key={i} position={[x, 0, z]}>
      <Box p={[0, 0.45, 0]} s={[0.95, 0.9, 0.95]} c="#8a6420" rot={[0, i * 0.45, 0]} />
      <Cyl p={[0.9, 0.5, 0]} rt={0.34} rb={0.4} h={1.0} c="#6e4a2a" />
    </group>)}
    {/* rope coil Finn hauls */}
    <group position={[2.6, 0.12, 2.2]}>
      {[0.55, 0.42, 0.3].map((r, i) => <mesh key={i} position={[0, i * 0.13, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r, 0.075, 8, 22]} /><Mat c="#c9a86a" /></mesh>)}
      <mesh position={[-0.9, 0.75, -0.3]} rotation={[0, 0, 1.05]}><cylinderGeometry args={[0.045, 0.045, 2.1, 8]} /><Mat c="#c9a86a" /></mesh>
    </group>
    {[-5.8, 5.8].map((x, i) => <group key={i} position={[x, 1.5, 3.4]}>
      <Box p={[0, 0, 0]} s={[0.4, 0.54, 0.4]} c="#ffd76a" e={1.0} />
      <pointLight position={[0, 0, 0.7]} intensity={6} color="#ffc46a" distance={8} decay={1.8} />
    </group>)}
    <Clouds cx={0} y={-3.0} tint={dawn > 0.4 ? "#f5d9b8" : "#aebfe0"} drift={t} />
  </group>;
};

// ---------- shots ----------
type Shot = { a: number; b: number; place: "lamp" | "ext" | "harbour" | "deck"; camA: [number, number, number]; camB: [number, number, number]; lookA: [number, number, number]; lookB: [number, number, number]; scale: string };
// place origins: lamp 0, ext 40, harbour 80, deck 120 (camera coords absolute)
export const SHOTS: Shot[] = [
  { a: 0, b: 74, place: "lamp", camA: [2.38, 2.77, 8.02], camB: [1.56, 2.54, 6.91], lookA: [0.00, 1.80, -0.70], lookB: [0.00, 1.85, -0.70], scale: "MS dead lamp hook" },
  { a: 74, b: 148, place: "ext", camA: [28.78, 7.47, 23.11], camB: [32.05, 8.53, 21.24], lookA: [40.00, 7.00, -4.00], lookB: [40.00, 7.60, -4.00], scale: "EWS cloud sea ships" },
  { a: 148, b: 222, place: "lamp", camA: [0.83, 2.59, 4.53], camB: [0.51, 2.43, 3.84], lookA: [0.00, 1.95, -0.70], lookB: [0.00, 1.92, -0.70], scale: "ECU wick touch" },
  { a: 222, b: 296, place: "lamp", camA: [-3.12, 2.97, 7.26], camB: [-2.37, 3.35, 6.44], lookA: [0.00, 2.00, -1.00], lookB: [0.30, 2.30, -2.00], scale: "Wide question glass" },
  { a: 296, b: 370, place: "lamp", camA: [2.68, 1.42, 6.42], camB: [2.02, 1.22, 5.58], lookA: [0.20, 0.50, 0.00], lookB: [0.00, 0.35, -0.20], scale: "Low wet prints" },
  { a: 370, b: 444, place: "harbour", camA: [75.07, 2.65, 8.75], camB: [76.86, 3.22, 7.41], lookA: [80.00, 2.20, -2.00], lookB: [80.00, 2.50, -2.00], scale: "Wide harbour no dock" },
  { a: 444, b: 518, place: "lamp", camA: [-1.92, 3.26, 6.58], camB: [-1.24, 3.56, 5.73], lookA: [1.20, 3.40, -2.60], lookB: [1.60, 3.70, -2.80], scale: "MS cry beyond glass" },
  { a: 518, b: 592, place: "ext", camA: [49.91, 12.52, 18.44], camB: [48.01, 13.38, 16.57], lookA: [41.50, 12.80, -4.00], lookB: [41.00, 13.20, -4.00], scale: "Wide baby circles" },
  { a: 592, b: 666, place: "lamp", camA: [1.38, 2.87, 5.26], camB: [0.97, 2.64, 4.43], lookA: [0.00, 2.00, -0.70], lookB: [0.00, 2.00, -0.70], scale: "CU spray wick" },
  { a: 666, b: 740, place: "lamp", camA: [-2.54, 2.68, 7.09], camB: [-1.78, 2.88, 6.23], lookA: [0.40, 2.00, -0.80], lookB: [0.60, 2.20, -1.20], scale: "MS relight thrash" },
  { a: 740, b: 814, place: "ext", camA: [33.09, 14.42, 15.63], camB: [34.97, 13.75, 14.32], lookA: [41.50, 13.20, -4.00], lookB: [41.80, 13.00, -4.00], scale: "CU baby blinded" },
  { a: 814, b: 888, place: "lamp", camA: [2.17, 2.50, 6.20], camB: [1.61, 2.63, 5.46], lookA: [-0.50, 1.90, -0.50], lookB: [-0.60, 1.95, -0.50], scale: "CU Bram explains" },
  { a: 888, b: 962, place: "lamp", camA: [-3.30, 3.05, 7.46], camB: [-2.67, 2.77, 6.63], lookA: [0.00, 2.00, -0.80], lookB: [0.00, 1.80, -0.80], scale: "Wide dim mirror tilt" },
  { a: 962, b: 1036, place: "ext", camA: [27.98, 9.74, 25.04], camB: [30.85, 11.10, 22.77], lookA: [42.00, 6.00, -3.00], lookB: [43.00, 5.40, -2.00], scale: "EWS soft path" },
  { a: 1036, b: 1110, place: "ext", camA: [50.45, 8.43, 19.44], camB: [48.54, 9.51, 17.57], lookA: [42.50, 7.50, -3.00], lookB: [42.00, 8.20, -3.00], scale: "Wide baby follows call" },
  { a: 1110, b: 1184, place: "deck", camA: [115.39, 2.92, 7.44], camB: [116.86, 3.39, 6.27], lookA: [120.50, 2.20, 0.00], lookB: [120.80, 2.40, 0.00], scale: "MS Sela Finn deck" },
  { a: 1184, b: 1258, place: "harbour", camA: [84.88, 2.08, 6.72], camB: [83.56, 2.55, 5.64], lookA: [79.50, 1.90, 0.00], lookB: [79.80, 2.10, 0.00], scale: "MS Wren harbour" },
  { a: 1258, b: 1332, place: "ext", camA: [29.78, 12.87, 22.17], camB: [32.62, 13.84, 19.84], lookA: [41.00, 11.00, -4.00], lookB: [41.50, 11.50, -4.00], scale: "Wide dawn reunion" },
  { a: 1332, b: 1406, place: "ext", camA: [47.89, 15.12, 14.47], camB: [46.46, 14.73, 13.08], lookA: [40.50, 13.40, -4.00], lookB: [40.30, 13.50, -4.00], scale: "CU gallery dawn" },
  { a: 1406, b: 1480, place: "lamp", camA: [1.99, 2.59, 6.93], camB: [1.45, 2.45, 6.10], lookA: [-0.30, 1.90, -0.60], lookB: [-0.30, 1.90, -0.60], scale: "MS lesson lamp" },
  { a: 1480, b: 1554, place: "harbour", camA: [73.73, 4.77, 11.89], camB: [75.97, 5.42, 10.10], lookA: [80.00, 2.80, -2.00], lookB: [80.00, 3.00, -2.00], scale: "Wide harbour dawn" },
  { a: 1554, b: 1628, place: "deck", camA: [125.32, 4.03, 8.33], camB: [124.01, 4.59, 6.99], lookA: [119.50, 2.60, 0.00], lookB: [119.80, 2.80, 0.00], scale: "Wide deck dawn" },
  { a: 1628, b: 1702, place: "ext", camA: [28.82, 8.93, 24.04], camB: [31.63, 10.09, 21.71], lookA: [40.50, 8.00, -4.00], lookB: [40.80, 8.60, -4.00], scale: "EWS whales gold" },
  { a: 1702, b: 1770, place: "lamp", camA: [-1.45, 2.48, 4.84], camB: [-1.02, 2.38, 4.24], lookA: [0.20, 1.90, -0.70], lookB: [0.20, 1.90, -0.70], scale: "Hero ending shine less" },
];
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];

const CameraRig: React.FC<{ f: number }> = ({ f }) => {
  const { camera } = useThree();
  const s = shotAt(f), u = smooth((f - s.a) / Math.max(1, s.b - s.a));
  camera.position.set(lerp(s.camA[0], s.camB[0], u), lerp(s.camA[1], s.camB[1], u), lerp(s.camA[2], s.camB[2], u));
  camera.lookAt(lerp(s.lookA[0], s.lookB[0], u), lerp(s.lookA[1], s.lookB[1], u), lerp(s.lookA[2], s.lookB[2], u));
  return null;
};

export const CloudLighthouseWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const shot = shotAt(f), su = (f - shot.a) / Math.max(1, shot.b - shot.a);
  const lamp = f < RELIGHT_F ? 0 : f < DIM_F ? smooth((f - RELIGHT_F) / 18) : 0.45;
  const beam = lamp;
  const soft = f >= DIM_F ? smooth((f - DIM_F) / 40) : 0;
  const mirrorTilt = -0.12 - soft * 0.62;
  const dawn = smooth((f - 1380) / 120);
  const sky = dawn > 0.5 ? "#f7cf9e" : dawn > 0.05 ? "#9aa3cc" : "#2e4478";
  // baby whale path: circles tower, thrashes at relight, follows soft path, reunites
  const babyAngle = t * 0.42;
  let babyP: [number, number, number] = [40 + Math.cos(babyAngle) * 4.6, 13.0 + Math.sin(t * 0.8) * 0.5, -3 + Math.sin(babyAngle) * 3.0];
  if (f >= 962) { const u = smooth((f - 962) / 220); babyP = [lerp(44.5, 45.5, u), lerp(11.5, 8.5, u), lerp(-0.5, 1.5, u)]; }
  if (f >= 1258) { const u = smooth((f - 1258) / 300); babyP = [lerp(45.5, 46.8, u), lerp(8.5, 10.8, u), lerp(1.5, -3.5, u)]; }
  const thrash = f >= RELIGHT_F && f < RELIGHT_F + 110 ? Math.sin((f - RELIGHT_F) / 110 * Math.PI) : 0;
  const motherP: [number, number, number] = [lerp(50, 46.2, smooth((f - 1036) / 260)), lerp(5.5, 12.4, smooth((f - 1036) / 300)), -2.5];
  const walkPh = t * 5.2;
  const bramPose: Pose = shot.place === "lamp"
    ? f < 222 ? { bend: 34 + Math.sin(t * 2.2) * 12, armR: 96, elbowR: 22, neckPitch: 22, expr: "think" }
      : f < 444 ? { bend: 10, point: 0.85, neckYaw: -18, expr: "shock" }
      : f < 888 ? { bend: 14, armR: 58, armL: 42, elbowR: 30, elbowL: 36, neckYaw: 14, expr: "calm" }
      : f < 1036 ? { bend: 20 + Math.sin(t * 3.1) * 9, carry: 0.75, expr: "think" }
      : { bend: 6, armR: 34, armL: 18, neckPitch: -6, expr: "smile" }
    : { bend: 8, point: 0.6, expr: "smile" };
  const miraPose: Pose = f < 370 ? { bend: 42 + Math.sin(t * 2.6) * 13, point: 1, neckPitch: 26, expr: "shock" }
    : f < 740 ? { armR: 112, elbowR: 10, bend: 24, expr: "think" }
    : f < 1036 ? { bend: 18 + Math.sin(t * 3.4) * 8, carry: 0.65, expr: "calm" }
    : { point: 0.9, neckYaw: 20, expr: "smile" };
  return <>
    <color attach="background" args={[sky]} />
    <fog attach="fog" args={[sky, 34, 95]} />
    <ambientLight intensity={1.05 + dawn * 0.45} color={dawn > 0.4 ? "#ffe2b8" : "#b8c8ee"} />
    <directionalLight position={[18, 26, 18]} intensity={1.9 + dawn * 1.0} color={dawn > 0.3 ? "#ffcf92" : "#cfe0ff"} castShadow
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={18} shadow-camera-bottom={-6} />
    <hemisphereLight args={["#cfe0ff", "#5a4a3a", 0.85]} />
    <pointLight position={[shot.place==="lamp"?0:shot.place==="ext"?40:shot.place==="harbour"?80:120, 4.2, 7.5]} intensity={22} color="#ffe6c0" distance={26} decay={1.5} />
    <CameraRig f={f} />
    {shot.place === "lamp" && <>
      <LampRoom f={f} lamp={lamp} mirrorTilt={mirrorTilt} />
      <Character def={CAST.bram} pose={bramPose} pos={[-1.12, 0, 0.55]} yaw={0.42} prop={f < 222 ? "oilcan" : null} />
      <Character def={CAST.mira} pose={miraPose} pos={[1.08, 0, 0.65]} yaw={-0.38} prop={f >= 592 && f < 814 ? "match" : f >= 444 && f < 592 ? "spyglass" : null} />
      {/* baby silhouette beyond glass */}
      {f >= 444 && f < 1036 && <Whale p={[4.2 - su * 2.0, 4.3, -7.0]} s={0.95} c="#5a8fc9" belly="#e8dcc0" t={t} thrash={thrash} yaw={2.7} />}
      <pointLight position={[0, 4.6, 3.4]} intensity={30} color="#ffe0b0" distance={15} decay={1.7} />
    </>}
    {shot.place === "ext" && <>
      <Exterior f={f} lamp={lamp} beam={beam} dawn={dawn} soft={soft} />
      <Ship p={[31.5, 1.8, -10]} s={0.9} t={t} />
      <Ship p={[50, 3.2, -14]} s={0.7} t={t + 4} sail="#d8ecf5" />
      <Ship p={[36, -0.6, 3.5]} s={0.62} t={t + 8} sail="#f0c8d8" />
      {f >= 444 && <Whale p={babyP} s={1.18} c="#5a8fc9" belly="#f0e2c8" t={t} thrash={thrash} yaw={f >= 962 ? 0.32 : -babyAngle + 2.6} />}
      {f >= 1036 && <Whale p={motherP} s={1.95} c="#425fc0" belly="#e8dcc0" t={t + 2} yaw={0.32} />}
      {/* Bram+Mira on gallery in dawn CU */}
      {f >= 1332 && f < 1406 && <>
        <Character def={CAST.bram} pose={{ point: 0.75, expr: "smile" }} pos={[38.9, 12.35, -2.2]} yaw={0.7} />
        <Character def={CAST.mira} pose={{ armR: 96, armL: 80, elbowR: 12, elbowL: 20, expr: "smile" }} pos={[41.2, 12.35, -2.0]} yaw={-0.5} />
      </>}
    </>}
    {shot.place === "harbour" && <>
      <Harbour f={f} dawn={dawn} />
      <Character def={CAST.wren} pose={{ bend: 34 + Math.sin(t * 3.6) * 16, carry: 0.9, neckPitch: 20, expr: f > 1406 ? "smile" : "calm" }} pos={[79.0, 0, 2.4]} yaw={0.55} />
      <Character def={CAST.finn} pose={{ walk: walkPh, expr: "calm" }} pos={[80.6 + Math.sin(t * 0.55) * 1.1, 0, 2.7]} yaw={Math.cos(t * 0.55) > 0 ? 1.25 : -1.25} />
      <Character def={CAST.sela} pose={{ point: 1, neckYaw: -24, expr: f > 1406 ? "smile" : "shout" }} pos={[81.6, 0, 2.2]} yaw={-0.4} />
      {/* net Wren mends */}
      <group position={[78.0, 0.75, 3.0]} rotation={[0.25, 0.5, Math.sin(t * 3.6) * 0.16]}>
        {Array.from({ length: 6 }).map((_, i) => <Box key={i} p={[-0.55 + i * 0.22, 0, 0]} s={[0.02, 1.25, 0.02]} c="#e8eef5" o={0.85} />)}
        {Array.from({ length: 5 }).map((_, i) => <Box key={i} p={[0, -0.52 + i * 0.26, 0]} s={[1.2, 0.02, 0.02]} c="#e8eef5" o={0.85} />)}
      </group>
    </>}
    {shot.place === "deck" && <>
      <ShipDeck f={f} dawn={dawn} />
      <Character def={CAST.sela} pose={{ armR: 84 + Math.sin(t * 2.4) * 38, armL: 74 - Math.sin(t * 2.4) * 38, elbowR: 26, elbowL: 26, neckYaw: Math.sin(t * 1.1) * 22, expr: f > 1406 ? "smile" : "shout" }} pos={[121.4, 0, 2.6]} yaw={-0.35} />
      <Character def={CAST.finn} pose={{ haul: Math.sin(t * 2.9), expr: "think" }} pos={[119.2, 0, 3.0]} yaw={0.85} />
      <Character def={CAST.wren} pose={{ walk: walkPh * 0.85, expr: "calm" }} pos={[123.6 + Math.sin(t * 0.5) * 0.9, 0, 3.0]} yaw={Math.cos(t * 0.5) > 0 ? 1.3 : -1.3} prop="lantern" />
    </>}
  </>;
};
export { TOTAL };
