// Toon rig characters: bean head, thick ink rim (scaled dark shell behind),
// two-tone painted shading, NO white border. Full rig: walk swing + knee bend,
// waist bend, carry, neck yaw/pitch, point/haul/mend/wheel/mirror poses.
// Accessories bone-attached: hats/beard/scarf to head/torso groups, props to hands.
import React from "react";

export type Pose = {
  walk?: number; // phase radians, 0 = standing
  bend?: number; // degrees waist bend forward
  neckYaw?: number; neckPitch?: number;
  armR?: number; armL?: number; // shoulder swing degrees (forward +)
  elbowR?: number; elbowL?: number;
  carry?: number; // 0..1 both hands front
  point?: number; // 0..1 right arm point
  haul?: number; // -1..1 lean/haul cycle
  expr?: "calm" | "shock" | "smile" | "sad" | "shout" | "think";
  bob?: number;
};
export type CharDef = {
  id: string; skin: string; coat: string; coatDark: string; pants: string;
  hat: "souwester" | "topknot" | "bicorne" | "goggles" | "headscarf";
  hatColor: string; scarf?: string; beard?: boolean; braid?: boolean;
  height: number; fat: number; boots: [string, string];
};
export const CAST: Record<string, CharDef> = {
  bram: { id: "bram", skin: "#f2c49b", coat: "#d99a2b", coatDark: "#a96f14", pants: "#3a3f52", hat: "souwester", hatColor: "#c9851d", beard: true, height: 1.78, fat: 1.12, boots: ["#2b2118", "#2b2118"] },
  mira: { id: "mira", skin: "#e8a87c", coat: "#0f6f6a", coatDark: "#084f4c", pants: "#27355e", hat: "topknot", hatColor: "#4a2c14", scarf: "#f2a81d", height: 1.58, fat: 0.92, boots: ["#0f6f6a", "#b84a24"] },
  sela: { id: "sela", skin: "#b97a52", coat: "#6e1423", coatDark: "#4a0d18", pants: "#555a66", hat: "bicorne", hatColor: "#1c1e2e", braid: true, height: 1.82, fat: 1.0, boots: ["#241a12", "#241a12"] },
  finn: { id: "finn", skin: "#f0b98a", coat: "#b84a24", coatDark: "#8a3315", pants: "#4a4f5a", hat: "goggles", hatColor: "#7a4a22", scarf: "#c93a2e", height: 1.42, fat: 0.88, boots: ["#5a3a22", "#5a3a22"] },
  wren: { id: "wren", skin: "#d99a72", coat: "#14665a", coatDark: "#0d4a41", pants: "#2e2a6e", hat: "headscarf", hatColor: "#b01e2e", height: 1.6, fat: 1.08, boots: ["#33241a", "#33241a"] },
};
const D = Math.PI / 180;
const M: React.FC<{ c: string; r?: number; e?: number; children?: React.ReactNode }> = ({ c, r = 0.85, e = 0, children }) => (
  <meshStandardMaterial color={c} roughness={r} emissive={c} emissiveIntensity={e} />
);
// limb: upper segment pivoting at shoulder/hip, lower with knee/elbow bend
const Limb: React.FC<{ pos: [number, number, number]; swing: number; bend: number; len1: number; len2: number; rad: number; c1: string; c2: string; end?: React.ReactNode }> =
  ({ pos, swing, bend, len1, len2, rad, c1, c2, end }) => (
    <group position={pos} rotation={[swing * D, 0, 0]}>
      <mesh position={[0, -len1 / 2, 0]} castShadow><capsuleGeometry args={[rad, len1 - rad * 1.4, 4, 10]} /><M c={c1} /></mesh>
      <group position={[0, -len1, 0]} rotation={[-bend * D, 0, 0]}>
        <mesh position={[0, -len2 / 2, 0]} castShadow><capsuleGeometry args={[rad * 0.85, len2 - rad * 1.2, 4, 10]} /><M c={c2} /></mesh>
        <group position={[0, -len2, 0]}>{end}</group>
      </group>
    </group>
  );

export const Character: React.FC<{ def: CharDef; pose: Pose; pos: [number, number, number]; yaw?: number; prop?: "oilcan" | "spyglass" | "lantern" | "match" | "net" | "rope" | null }> =
  ({ def, pose, pos, yaw = 0, prop }) => {
    const h = def.height, fat = def.fat;
    const walk = pose.walk ?? 0, walking = walk !== 0;
    const legSwing = walking ? Math.sin(walk) * 34 : 4;
    const knee = walking ? Math.max(0, -Math.cos(walk)) * 42 + 6 : 5;
    const bob = (pose.bob ?? 0) + (walking ? Math.abs(Math.sin(walk)) * 0.045 : Math.sin(walk + pos[0]) * 0.008);
    const bend = (pose.bend ?? 0) + (pose.haul ? pose.haul * 26 : 0);
    const carry = pose.carry ?? 0, point = pose.point ?? 0;
    let armR = pose.armR ?? (walking ? -Math.sin(walk) * 28 : 6);
    let armL = pose.armL ?? (walking ? Math.sin(walk) * 28 : 6);
    let elbR = pose.elbowR ?? 18, elbL = pose.elbowL ?? 18;
    if (carry > 0) { armR = armR * (1 - carry) + 62 * carry; armL = armL * (1 - carry) + 62 * carry; elbR = elbR * (1 - carry) + 55 * carry; elbL = elbL * (1 - carry) + 55 * carry; }
    if (point > 0) { armR = armR * (1 - point) + 88 * point; elbR = elbR * (1 - point) + 4 * point; }
    if (pose.haul) { armR = 76 + pose.haul * 42; armL = 76 + pose.haul * 42; elbR = 34 - pose.haul * 26; elbL = 34 - pose.haul * 26; }
    const hipY = h * 0.46, torsoH = h * 0.34, headR = h * 0.145;
    const expr = pose.expr ?? "calm";
    const mouthY = expr === "shock" || expr === "shout" ? 0.045 : 0.02;
    return (
      <group position={[pos[0], pos[1] + bob, pos[2]]} rotation={[0, yaw, 0]} scale={[fat, 1, fat]}>
        {/* legs */}
        <Limb pos={[-0.11, hipY, 0]} swing={legSwing} bend={knee} len1={hipY * 0.52} len2={hipY * 0.48} rad={0.075} c1={def.pants} c2={def.pants}
          end={<mesh position={[0, -0.035, 0.07]} castShadow><boxGeometry args={[0.13, 0.07, 0.26]} /><M c={def.boots[0]} /></mesh>} />
        <Limb pos={[0.11, hipY, 0]} swing={-legSwing} bend={walking ? Math.max(0, Math.cos(walk)) * 42 + 6 : 5} len1={hipY * 0.52} len2={hipY * 0.48} rad={0.075} c1={def.pants} c2={def.pants}
          end={<mesh position={[0, -0.035, 0.07]} castShadow><boxGeometry args={[0.13, 0.07, 0.26]} /><M c={def.boots[1]} /></mesh>} />
        {/* torso pivots at waist for bend */}
        <group position={[0, hipY, 0]} rotation={[bend * D, 0, 0]}>
          {/* coat body: tapered, two-tone side shade */}
          <mesh position={[0, torsoH / 2, 0]} castShadow><cylinderGeometry args={[0.21, 0.30, torsoH + 0.22, 14]} /><M c={def.coat} /></mesh>
          <mesh position={[0.13, torsoH / 2, -0.02]} rotation={[0, 0, 0.06]}><cylinderGeometry args={[0.13, 0.19, torsoH + 0.2, 10, 1, false, -0.6, 1.5]} /><M c={def.coatDark} /></mesh>
          {/* belt + buttons */}
          <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.295, 0.305, 0.09, 14]} /><M c="#4a2f18" /></mesh>
          <mesh position={[0, 0.06, 0.30]}><boxGeometry args={[0.11, 0.07, 0.03]} /><M c="#e8b93a" e={0.15} /></mesh>
          {[0.22, 0.38, 0.54].map((y, i) => (
            <mesh key={i} position={[0, y * torsoH + 0.08, 0.235 - y * 0.05]}><sphereGeometry args={[0.028, 10, 8]} /><M c="#e8b93a" e={0.2} /></mesh>
          ))}
          {def.id === "finn" && [0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[0, 0.16 + i * 0.13, 0.24 - i * 0.012]}><boxGeometry args={[0.17, 0.055, 0.02]} /><M c={i % 2 ? "#f3e6cf" : "#c93a2e"} /></mesh>
          ))}
          {def.id === "wren" && <mesh position={[0, torsoH * 0.32, 0.22]}><boxGeometry args={[0.3, torsoH * 0.62, 0.03]} /><M c="#e8dcc0" /></mesh>}
          {def.id === "bram" && <mesh position={[0, torsoH * 0.3, 0.24]}><boxGeometry args={[0.32, 0.24, 0.03]} /><M c="#e8dcc0" /></mesh>}
          {/* arms */}
          <Limb pos={[-0.26, torsoH - 0.02, 0]} swing={armL} bend={elbL} len1={0.30} len2={0.27} rad={0.065} c1={def.coat} c2={def.coatDark}
            end={<mesh><sphereGeometry args={[0.07, 12, 10]} /><M c={def.skin} /></mesh>} />
          <Limb pos={[0.26, torsoH - 0.02, 0]} swing={armR} bend={elbR} len1={0.30} len2={0.27} rad={0.065} c1={def.coat} c2={def.coatDark}
            end={<>
              <mesh><sphereGeometry args={[0.07, 12, 10]} /><M c={def.skin} /></mesh>
              {prop === "oilcan" && <group position={[0, -0.16, 0.05]}><mesh castShadow><boxGeometry args={[0.16, 0.22, 0.12]} /><M c="#b8862e" /></mesh><mesh position={[0, 0.15, 0]} rotation={[0, 0, 0.5]}><cylinderGeometry args={[0.02, 0.035, 0.16, 8]} /><M c="#8a6420" /></mesh></group>}
              {prop === "spyglass" && <group position={[0, -0.05, 0.16]} rotation={[Math.PI / 2.3, 0, 0]}><mesh><cylinderGeometry args={[0.035, 0.05, 0.34, 10]} /><M c="#b8862e" /></mesh><mesh position={[0, 0.19, 0]}><cylinderGeometry args={[0.052, 0.052, 0.05, 10]} /><M c="#7ad0e8" e={0.4} /></mesh></group>}
              {prop === "lantern" && <group position={[0, -0.2, 0.04]}><mesh><boxGeometry args={[0.15, 0.2, 0.15]} /><M c="#ffd76a" e={0.9} /></mesh><mesh position={[0, 0.14, 0]}><coneGeometry args={[0.13, 0.12, 4]} /><M c="#6e1423" /></mesh></group>}
              {prop === "match" && <group position={[0, -0.02, 0.1]}><mesh rotation={[1.2, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 0.16, 6]} /><M c="#e8dcc0" /></mesh><mesh position={[0, 0.03, 0.16]}><sphereGeometry args={[0.045, 10, 8]} /><M c="#ffb03a" e={1.6} /></mesh></group>}
            </>} />
          {/* head group: neck yaw/pitch, accessories attached */}
          <group position={[0, torsoH + 0.04, 0]} rotation={[(pose.neckPitch ?? 0) * D, (pose.neckYaw ?? 0) * D, 0]}>
            <mesh position={[0, headR * 0.92, 0]} castShadow><sphereGeometry args={[headR, 24, 18]} /><M c={def.skin} e={0.22} /></mesh>
            {/* ink rim: slightly larger dark shell behind */}
            <mesh position={[0, headR * 0.92, -0.018]} scale={[1.045, 1.045, 0.92]}><sphereGeometry args={[headR, 24, 18]} /><M c="#17161d" /></mesh>
            {/* cheeks, nose, eyes, brows, mouth */}
            {[-1, 1].map((s) => (
              <React.Fragment key={s}>
                <mesh position={[s * headR * 0.52, headR * 0.72, headR * 0.86]}><sphereGeometry args={[headR * 0.2, 10, 8]} /><M c="#e88a72" /></mesh>
                <mesh position={[s * headR * 0.36, headR * 1.08, headR * 0.92]}><sphereGeometry args={[headR * 0.13, 10, 8]} /><M c="#ffffff" /></mesh>
                <mesh position={[s * headR * 0.36, headR * 1.08, headR * 1.02]}><sphereGeometry args={[headR * 0.065, 8, 8]} /><M c="#17161d" /></mesh>
                <mesh position={[s * headR * 0.36, headR * (expr === "shock" ? 1.42 : 1.34), headR * 0.9]} rotation={[0, 0, s * (expr === "sad" ? -0.4 : 0.15)]}><boxGeometry args={[headR * 0.34, headR * 0.07, 0.02]} /><M c="#2b1c10" /></mesh>
              </React.Fragment>
            ))}
            <mesh position={[0, headR * 0.9, headR * 0.98]} rotation={[0.4, 0, 0]}><coneGeometry args={[headR * 0.13, headR * 0.34, 8]} /><M c={def.skin} /></mesh>
            <mesh position={[0, headR * 0.52, headR * 0.9]} scale={[1, mouthY / 0.02, 0.4]}><sphereGeometry args={[headR * (expr === "smile" ? 0.3 : 0.18), 12, 8]} /><M c={expr === "smile" ? "#ffffff" : "#7a2e22"} /></mesh>
            {def.beard && <mesh position={[0, headR * 0.05, headR * 0.45]} rotation={[0.18, 0, 0]}><coneGeometry args={[headR * 0.78, headR * 2.5, 12]} /><M c="#f3ead8" /></mesh>}
            {def.braid && [0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} position={[headR * 0.95, headR * (0.7 - i * 0.42), headR * 0.25]}><sphereGeometry args={[headR * 0.3, 10, 8]} /><M c="#1c1410" /></mesh>
            ))}
            {def.hat === "souwester" && <group position={[0, headR * 1.62, 0]}><mesh><cylinderGeometry args={[headR * 1.45, headR * 1.55, 0.035, 20]} /><M c={def.hatColor} /></mesh><mesh position={[0, headR * 0.32, 0]}><sphereGeometry args={[headR * 0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c={def.hatColor} /></mesh></group>}
            {def.hat === "topknot" && <group position={[0, headR * 1.7, 0]}><mesh><sphereGeometry args={[headR * 0.52, 14, 10]} /><M c={def.hatColor} /></mesh><mesh position={[0, headR * 0.45, 0]} rotation={[0, 0, 1.35]}><cylinderGeometry args={[0.018, 0.018, headR * 1.5, 6]} /><M c="#e8b93a" e={0.2} /></mesh><mesh position={[0, -headR * 0.28, -headR * 0.3]} scale={[1.02, 0.55, 1.02]}><sphereGeometry args={[headR, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c={def.hatColor} /></mesh></group>}
            {def.hat === "bicorne" && <group position={[0, headR * 1.66, 0]} rotation={[0, 0, -0.06]}><mesh scale={[1.5, 0.32, 1]}><sphereGeometry args={[headR * 1.05, 18, 12]} /><M c={def.hatColor} /></mesh><mesh position={[0, headR * 0.3, headR * 0.7]}><sphereGeometry args={[headR * 0.24, 10, 8]} /><M c="#e8b93a" e={0.25} /></mesh><mesh position={[headR * 0.8, headR * 0.75, -headR * 0.2]} rotation={[0, 0, -0.7]}><coneGeometry args={[headR * 0.22, headR * 1.5, 8]} /><M c="#f3e6cf" /></mesh></group>}
            {def.hat === "goggles" && <group position={[0, headR * 1.55, 0]}><mesh scale={[1.03, 0.6, 1.03]}><sphereGeometry args={[headR, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c={def.hatColor} /></mesh>{[-1, 1].map((s) => <group key={s} position={[s * headR * 0.42, headR * 0.12, headR * 0.82]} rotation={[Math.PI / 2, 0, 0]}><mesh><torusGeometry args={[headR * 0.3, headR * 0.09, 8, 18]} /><M c="#b8862e" /></mesh><mesh><circleGeometry args={[headR * 0.28, 18]} /><M c="#9adcf0" e={0.35} /></mesh></group>)}</group>}
            {def.hat === "headscarf" && <group position={[0, headR * 1.45, 0]}><mesh scale={[1.05, 0.72, 1.05]}><sphereGeometry args={[headR, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><M c={def.hatColor} /></mesh><mesh position={[headR * 0.55, headR * 0.62, 0]}><sphereGeometry args={[headR * 0.34, 12, 10]} /><M c={def.hatColor} /></mesh>{[[-0.4, 0.25], [0.1, 0.45], [0.55, 0.15]].map(([x, y], i) => <mesh key={i} position={[x * headR, y * headR, headR * 0.88]}><sphereGeometry args={[0.025, 8, 8]} /><M c="#ffd76a" e={0.3} /></mesh>)}</group>}
          </group>
          {def.scarf && <group position={[0, torsoH + 0.02, 0.05]} rotation={[0.15, 0, def.id === "mira" ? 0.5 : -0.35]}><mesh position={[-0.22, -0.05, 0.1]} rotation={[0, 0, 1.25]}><boxGeometry args={[0.16, 0.62, 0.035]} /><M c={def.scarf} /></mesh><mesh><torusGeometry args={[0.17, 0.065, 8, 18]} /><M c={def.scarf} /></mesh></group>}
        </group>
      </group>
    );
  };
