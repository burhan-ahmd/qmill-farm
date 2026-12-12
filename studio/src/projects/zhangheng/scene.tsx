// Zhang Heng — world assembly: environment + 12-character cast +
// lights + camera, Eratosthenes scene.tsx ki tarah. Is file ki
// zimmedariyan:
//   - 12 characters stations par rakhna (har station 2 static +
//     hero/companion safar par), NOBODY HIDDEN: do depth lanes,
//     heads aapas mein >1 head-width door, hero lane (z=0) khaali
//     sirf hero ke liye, companion peeche-side taake hero na chhupe.
//   - Hero (zhangHeng) + companion (scribeWoman) heroX(u) ke saath
//     station se station safar; walking flag heroX derivative se.
//   - Messenger arrival: road se daud kar west gate (x64) par
//     rukta hai, phir bow/report pose (characters3d activity).
//   - BALL DROP BEAT: beats.ts line 6 "One day, a ball clanged into
//     a toad" (u 0.4186–0.4689, jar hall x32). Ball pehle
//     environment ke named west/drop ball mein dhoondha jata hai —
//     mile aur jar hall ke paas ho to usi ko giraya jata hai (ek hi
//     ball, do nahi). Na mile to scene apna chhota bronze
//     dragon-jaw + toad + ball assembly jar hall par rakhta hai taake
//     beat har haal mein parha jaye. Impact pulse cast ko jata hai:
//     servantGirl hop, guard sar snap, zhangHeng/scribe shock.
//     NOTE: CAMERA.md ball drop ko u 0.7203 @x48 rakhta hai, lekin
//     SCRIPT.md + beats.ts + ENVIRONMENT_B teeno x32 / u~0.44 par
//     mutafiq hain — yahan beats wala waqt hai (soundtrack master
//     clock hai). CAMERA.md se ikhtilaf report mein flag hai.
//   - Face-to-camera turn: lagged/smoothed body yaw + residual
//     characters3d applyTurn() ko (neckYaw/facing/look/neckPitch).
// Assumed parallel-agent APIs (Eratosthenes jaisi):
//   beats.ts        TOTAL (1770), FPS
//   characters3d.ts buildCast(placements) -> { root, hero, companion, byId, update(frame,u,state) }
//   environment.ts  buildEnvironment() -> { root, update(frame, u) }
//   camera.ts       heroX(u), camAt(u, frame) -> { pos, look, fov, cInf, focus },
//                   assertCameraStops()
//   lights.ts       makeLights() -> { group, fog, update(u) }
// Deterministic: har value frame ka pure function — no Math.random,
// no accumulated state — chunk machine kahin se bhi shuru kare, wahi
// frame wahi bane.
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { TOTAL } from "./beats";
import { buildCast, STATIONS } from "./characters3d";
import type { CastId, Placement } from "./characters3d";
import { buildEnvironment } from "./environment";
import { heroX, jarX, messengerX, camAt, assertCameraStops, BALL_DROP as CAM_BALL_DROP, ballY, JAR, MESSENGER } from "./camera";
import { makeLights } from "./lights";
import { NOINK, noInkFallback } from "../../videos/bridge/ink";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------- station placements (nobody hidden) ----------------
// Har station: ek foreground lane (z=+0.32, station-2.85) + ek back
// lane (z=-1.25, station+2.85). Hero centre lane (z=0) par aata hai,
// companion us ke peeche-side (heroX-1.45, z=-0.45). Is tarah wide
// shot mein 4 heads hamesha alag alag parhte hain: fg static,
// companion, hero, back static — koi kisi ke peeche nahi chhupta,
// jar (station centre, z<0) kisi ko nahi chhupata kyunke hero us ke
// saamne-side khada hota hai aur static jodi us ke dono taraf hai.
const lane = (station: number, side: -1 | 1): Placement =>
  side < 0 ? { x: station - 2.85, z: 0.32 } : { x: station + 2.85, z: -1.25 };

export const PLACEMENTS: Record<CastId, Placement> = {
  // safar walay — asal position har frame heroX(u) se (yeh sirf ibtidai hai)
  zhangHeng: { x: STATIONS.palaceCourt, z: 0 },
  scribeWoman: { x: STATIONS.palaceCourt - 1.45, z: -0.45 },
  // x0 palace court: official aage shak/hansi, emperor peeche buland lane
  courtOfficial: lane(STATIONS.palaceCourt, -1),
  emperor: lane(STATIONS.palaceCourt, 1),
  // x16 bronze workshop: founder aage hathora/pour, apprentice peeche carry
  bronzeFounder: lane(STATIONS.bronzeWorkshop, -1),
  apprenticeBoy: lane(STATIONS.bronzeWorkshop, 1),
  // x32 jar hall: servant aage tray, guard peeche pehra — ball drop ke gawah
  servantGirl: lane(STATIONS.jarHall, -1),
  guard: lane(STATIONS.jarHall, 1),
  // x48 market: tea seller aage, market woman peeche — hansi wala station
  teaSeller: lane(STATIONS.market, -1),
  marketWoman: lane(STATIONS.market, 1),
  // x64 west gate: farmer peeche gawah; messenger road se daud kar aata hai
  farmerWitness: lane(STATIONS.westGate, 1),
  messenger: { x: 38, z: MESSENGER.z }, // asal x messengerX(u) se
};

// Messenger arrival camera.ts messengerX(u) track par hai: x38 par
// market wide se bahar intezaar, line 9 mein gallop, x63.3 par hero
// (64.2) ke saamne ruk kar bow/report. Scene sirf running flag
// derivative se nikaalta hai, position camera contract ki hai.
export const MESSENGER_RUN = { u0: 0.62, u1: 0.745 } as const;

// ---------------- ball drop beat ----------------
// Timing + geometry camera.ts contract se: BALL_DROP tremble u0.440,
// release u0.4173, land/clang u0.4303 (25.39s), settle u0.444 (beats line 6
// "a ball clanged into a toad", jar hall x32); ballY(u) west dragon
// jaw (y1.72) se west toad munh (y0.62) tak. Jar hero ke saath
// safar karta hai: jarX(u)=heroX(u)+0.95, z=-0.6, ball jarX-0.78.
// Cold-open line 1 ka proleptic drop yahan nahi dohrate — ek hi asal
// drop hai, warna ball do dafa girta parhega.
export const BALL_DROP = CAM_BALL_DROP;

/** Ball ki bulandi ka fraction: 0 = jaw mein baitha, 1 = toad mein.
 *  camera.ts ballY(u) se seedha, taake camera plunge aur ball hamesha
 *  sync rahein. Pure function of u. */
export const ballFallAt = (u: number): number =>
  clamp01((JAR.dragonY - ballY(u)) / (JAR.dragonY - JAR.toadY));

/** Clang ka reaction pulse cast ke liye: land par 1, phir ~0.9 s
 *  mein decay. Us se pehle 0 — sannata pehle, reaction baad mein. */
export const dropPulseAt = (u: number): number => {
  if (u < BALL_DROP.uLand) return 0;
  const dt = (u - BALL_DROP.uLand) * TOTAL; // frames since clang
  return Math.exp(-dt / 16);
};

type BallRig = {
  /** har frame ball ko fall fraction par rakho (env ball ya fallback) */
  setFall: (fall: number, u: number) => void;
  root: THREE.Object3D | null; // fallback assembly (env ball ho to null)
};

/** Environment ka jar-hall ball dhoondo. Environment contract
 *  (environment.ts header + DROP constants) kehta hai west ball ka
 *  drop env update() khud animate karta hai — to ball mile to scene
 *  us ki position ko haath NAHI lagata (ek ball, ek drop, env ke
 *  waqt par); scene ka kaam sirf reaction pulse hai. Sirf jar hall
 *  (x32) ke paas wala ball qabool hai — palace table ka spare ball
 *  ya market jar ka ball ghalti se drop na samjha jaye. Ball na
 *  mile to fallback assembly banta hai (neeche). */
const makeBallRig = (envRoot: THREE.Object3D): BallRig => {
  envRoot.updateMatrixWorld(true);
  let found: THREE.Object3D | null = null;
  const wp = new THREE.Vector3();
  envRoot.traverse((o) => {
    if (found) return;
    if (!/ball/i.test(o.name)) return;
    o.getWorldPosition(wp);
    if (Math.abs(wp.x - STATIONS.jarHall) < 4.5) found = o;
  });

  if (found) {
    // env-owned drop: position env update() ki hai, scene override nahi karta
    return { root: null, setFall: () => {} };
  }

  // Fallback: chhota bronze dragon-jaw + toad + ball, camera JAR
  // contract ki west-dragon jagah par (jarX-0.78, z=-0.15) aur jar
  // ke saath safar karta hua. Environment ka named ball milte hi
  // yeh assembly banti hi nahi.
  const root = new THREE.Group();
  root.name = "ballDropFallback";
  root.position.set(jarX(0) + JAR.ballDX, 0, JAR.z + 0.45);
  const bronze = new THREE.MeshStandardMaterial({ color: "#8a5f2c", metalness: 0.72, roughness: 0.38 });
  const bronzeDark = new THREE.MeshStandardMaterial({ color: "#5f4122", metalness: 0.65, roughness: 0.5 });
  const polished = new THREE.MeshStandardMaterial({ color: "#c9973f", metalness: 0.85, roughness: 0.24 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.4, 8), bronzeDark);
  plinth.position.y = 0.2;
  plinth.castShadow = plinth.receiveShadow = true;
  root.add(plinth);

  // toad: dabbi hui gol jism + khula munh (torus) ball ke neeche
  const toad = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), bronze);
  toad.scale.set(1.15, 0.62, 1);
  toad.position.y = 0.44;
  toad.castShadow = true;
  root.add(toad);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 24), bronzeDark);
  mouth.rotation.x = Math.PI / 2;
  mouth.position.y = JAR.toadY;
  root.add(mouth);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), polished);
    eye.position.set(sx * 0.16, 0.6, 0.2);
    root.add(eye);
  }

  // dragon jaw: oopar se jhuka hua sar — khopdi + oopar/neeche jabda
  const jaw = new THREE.Group();
  jaw.position.set(0, JAR.dragonY + 0.12, -0.12);
  const skull = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 10), bronze);
  skull.rotation.x = Math.PI / 2.4;
  skull.castShadow = true;
  jaw.add(skull);
  const jawLow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.42), bronzeDark);
  jawLow.position.set(0, -0.13, 0.14);
  jaw.add(jawLow);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 8), polished);
    horn.position.set(sx * 0.13, 0.16, -0.1);
    horn.rotation.z = -sx * 0.5;
    jaw.add(horn);
  }
  root.add(jaw);
  // jaw ko sahara dene wala khamba peeche
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 10), bronzeDark);
  post.position.set(0, 1.15, -0.34);
  post.castShadow = true;
  root.add(post);

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 18), polished);
  ball.name = "westDropBall";
  ball.castShadow = true;
  const ballTopY = JAR.dragonY; // west dragon jaw (camera JAR contract)
  ball.position.set(0, ballTopY, 0.02);
  root.add(ball);

  return {
    root,
    setFall: (fall, u) => {
      root.position.x = jarX(u) + JAR.ballDX; // jar ke saath safar
      ball.position.y = ballTopY - fall * (JAR.dragonY - JAR.toadY);
      // tremble ke dauran ball jaw mein halka idhar-udhar larazta hai
      const trembling = u >= BALL_DROP.uTremble && u < BALL_DROP.uRelease;
      ball.position.x = trembling ? 0.012 * Math.sin(u * TOTAL * 2.4) : 0;
      // jaw release par halka khulta hai, phir band
      const open = u >= BALL_DROP.uRelease && u < BALL_DROP.uSettle ? 0.16 : 0.03;
      jaw.rotation.x = open;
    },
  };
};

/** camAt pos/look/focus may arrive as THREE.Vector3, [x,y,z] or {x,y,z}
 *  depending on the camera agent's final typing — accept all three so the
 *  integration does not break on a shape detail. Preferred: Vector3. */
export type VecLike = THREE.Vector3 | readonly [number, number, number] | { x: number; y: number; z: number };
const toVec = (v: VecLike, out: THREE.Vector3) => {
  if (Array.isArray(v)) return out.set(v[0], v[1], v[2]);
  const p = v as { x: number; y: number; z: number };
  return out.set(p.x, p.y, p.z);
};

const _pos = new THREE.Vector3(), _look = new THREE.Vector3(), _fwd = new THREE.Vector3(), _wp = new THREE.Vector3();

/** Pose the render camera from camera.ts for this exact frame. No drift is
 *  added here: camera.ts owns the always-moving lens (assertCameraStops
 *  framing maths must match what renders). */
export const poseCamera = (cam: THREE.PerspectiveCamera, u: number, frame: number) => {
  const k = camAt(u, frame);
  toVec(k.pos as VecLike, _pos);
  toVec(k.look as VecLike, _look);
  cam.position.copy(_pos);
  if (k.fov && Math.abs(cam.fov - k.fov) > 1e-4) { cam.fov = k.fov; cam.updateProjectionMatrix(); }
  cam.lookAt(_look);
  // lookAt matrixWorld refresh nahi karta, composer ki focus maths
  // use parhti hai — abhi update karo taake DOF is frame exact ho,
  // chunk ki pehli frame bhi.
  cam.updateMatrixWorld();
  return k;
};

/** DOF values for the composer, straight from camAt: cInf = CoC radius px
 *  at infinity, focus = view-axis distance in metres. focus may be a
 *  ready distance (preferred) or a world point. */
export const dofAt = (u: number, frame: number, cam: THREE.PerspectiveCamera) => {
  const k = camAt(u, frame);
  let focus: number;
  if (typeof k.focus === "number") {
    focus = k.focus;
  } else {
    cam.updateMatrixWorld();
    cam.getWorldDirection(_fwd);
    focus = toVec(k.focus as VecLike, _pos).sub(cam.position).dot(_fwd);
  }
  return {
    cInf: Math.max(0, Math.min(24, k.cInf ?? 0)),
    focus: Math.max(0.3, focus),
  };
};

/** NOINK classification — world ink pass cast ko na chhuye.
 *  Characters ki apni ink outline texture mein hai aur side-shade
 *  extrusion un ki silhouette hai; agar woh InkPass ke normal/depth
 *  render mein aayein to pass har silhouette ke andar doosri band,
 *  chehre/kapron par crease lines, aur extrusion par ink bana dega.
 *  Is liye poora cast subtree layer NOINK par hai: InkPass main
 *  camera par woh layer enable karta hai, cast render + shadow
 *  deta hai, ink world render se bahar rehta hai. Environment ko
 *  world ink milta hai, siwaye un cheezon ke jin par outline kabhi
 *  nahi hona chahiye: noInkFallback + alphaTest/basic cards + aasman
 *  ki shadowless cheezein. Har frame chalao: idempotent hai. */
const protectInk = (castRoots: THREE.Object3D[], worldRoots: THREE.Object3D[]) => {
  for (const castRoot of castRoots) castRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) {
      if (o.layers.mask !== 1 << NOINK) o.layers.set(NOINK);
    }
  });
  for (const envRoot of worldRoots) {
    noInkFallback(envRoot);
    envRoot.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.layers.mask === 1 << NOINK) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.Material[];
      const card = mats.some((x) => x && (x.alphaTest > 0 || (x as THREE.MeshBasicMaterial).isMeshBasicMaterial));
      const sky = !m.castShadow && !m.receiveShadow && m.getWorldPosition(_wp).y > 10;
      if (card || sky) o.layers.set(NOINK);
    });
  }
};

export const ZhangHengWorld: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const built = useMemo(() => {
    // Quality gate pehli frame se pehle: camera stops framing/safe-area
    // asserts pass karein (throw, ya non-empty error list).
    const gate = assertCameraStops() as unknown;
    if (Array.isArray(gate) && gate.length > 0) {
      throw new Error(`assertCameraStops failed:\n${gate.join("\n")}`);
    }
    const env = buildEnvironment();
    const cast = buildCast(PLACEMENTS);
    const lights = makeLights();
    const ball = makeBallRig(env.root);
    const root = new THREE.Group();
    // hero/companion cast.root mein NAHI hain (characters3d contract:
    // scene unhein safar par position karta hai) — alag se jodo warna
    // dono lead render hi nahi honge.
    root.add(env.root, cast.root, cast.hero, cast.companion, lights.group);
    if (ball.root) root.add(ball.root);
    return { root, env, cast, lights, ball };
  }, []);

  const u = clamp01(f / TOTAL);
  const { env, cast, lights, ball } = built;

  // --- hero + companion placement (scene root position ka malik hai;
  // cast.update pose/facing/expression ka, hero/companion x/z reset
  // nahi karta) ---
  const hx = heroX(u);
  // Central-difference derivative +/-2 frames: stop edges par smooth,
  // phir bhi frame ka pure function.
  const du = 2 / TOTAL;
  const dxPerFrame = (heroX(clamp01(u + du)) - heroX(clamp01(u - du))) / 4;
  const walking = Math.abs(dxPerFrame) > 0.0035; // > ~0.1 unit/s at 30 fps
  // Travel direction wider window se taake brief stop par companion
  // side na badle; safar monotonic expected hai, default +x.
  const dir = heroX(clamp01(u + 0.008)) - heroX(clamp01(u - 0.008)) < -0.001 ? -1 : 1;
  cast.hero.position.x = hx;
  cast.hero.position.z = 0;
  // Companion hero ke peeche-side, camera se door (-z) taake hero ko
  // kabhi na chhupaye. x offset itna ke dono chehre alag parhein.
  // Finale mein messenger hero ke saamne (x63.3, z=0.4) khada hota
  // hai — companion aur peeche hat jata hai taake teenon heads
  // (companion / messenger / hero) alag alag parhein, koi na chhupe.
  const finaleK = smooth((u - MESSENGER_RUN.u0) / (MESSENGER_RUN.u1 - MESSENGER_RUN.u0));
  cast.companion.position.x = hx - dir * lerp(1.45, 2.65, finaleK);
  cast.companion.position.z = lerp(-0.45, -0.75, finaleK);

  // --- messenger arrival: camera.ts messengerX(u) track, running
  // flag usi ke derivative se (gallop tez, rukna bow pose) ---
  const messenger = cast.byId.messenger;
  messenger.position.x = messengerX(u);
  messenger.position.z = MESSENGER.z;
  const mDx = (messengerX(clamp01(u + du)) - messengerX(clamp01(u - du))) / 4;
  const running = mDx > 0.02; // > ~0.6 unit/s at 30 fps

  // --- per-frame updates: sab ko wahi (frame, u) ---
  env.update(f, u);
  lights.update(u);
  // lights rig fog ka malik hai (update in-place mutate karta hai)
  const fog = (lights as { fog?: THREE.Fog }).fog;
  if (fog && scene.fog !== fog) scene.fog = fog;

  // Ball drop env update ke BAAD: env ball ho ya fallback, fall
  // fraction yahan se lagta hai — ek ball, ek drop, beats ke waqt par.
  ball.setFall(ballFallAt(u), u);

  protectInk([cast.root, cast.hero, cast.companion], [env.root, lights.group]);

  // --- camera aakhir mein, duniya is frame ke liye pose honay ke baad ---
  poseCamera(camera as THREE.PerspectiveCamera, u, f);

  // Pseudo-3D face turn: character front plane duniya mein oriented
  // hai, camera ghume to front side bhi ghoomti hai — poora billboard
  // NAHI (wahi flat-card feel deta tha). Body camera ki taraf
  // LAGGED/smoothed yaw se ghoomta hai (pichle frames ke camera angle
  // ka weighted average — pure function of frame, chunk-safe), har
  // character ka halka apna 3/4 offset hai, aur bacha hua residual
  // cast card ko jata hai: neckYaw/facing/look se chehra camera ki
  // taraf turn hota hai, fat side-shade extrusion nazar aati hai.
  const cam = camera as THREE.PerspectiveCamera;
  const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const lagFrames = [0, 4, 8, 12];
  const lagWeights = [0.42, 0.3, 0.18, 0.1];
  const lagCams = lagFrames.map((back) => {
    const bf = Math.max(0, f - back);
    const k = camAt(clamp01(bf / TOTAL), bf);
    return toVec(k.pos as VecLike, new THREE.Vector3());
  });
  cast.root.updateMatrixWorld(true);
  const turnChar = (o: THREE.Object3D, travelBias = 0) => {
    o.getWorldPosition(_wp);
    const desired = Math.atan2(cam.position.x - _wp.x, cam.position.z - _wp.z);
    let smoothed = 0;
    lagCams.forEach((cp, i) => {
      const yawThen = Math.atan2(cp.x - _wp.x, cp.z - _wp.z);
      smoothed += lagWeights[i] * (desired + wrapPi(yawThen - desired));
    });
    // har character ka sabit 3/4 offset (naam se deterministic, ±0.11 rad)
    let h = 7;
    for (let i = 0; i < o.name.length; i++) h = (h * 31 + o.name.charCodeAt(i)) >>> 0;
    const offset = ((h % 7) - 3) * 0.037 + travelBias;
    let bodyYaw = smoothed + offset;
    let residual = wrapPi(desired - bodyYaw);
    // camera bohat ghum jaye to body zyada tar saath ghoom jaye — peeth
    // camera ki taraf kabhi nahi, residual hamesha parhne layak 3/4 band mein
    const MAX_RESIDUAL = 0.62;
    if (Math.abs(residual) > MAX_RESIDUAL) {
      bodyYaw = desired - Math.sign(residual) * MAX_RESIDUAL;
      residual = Math.sign(residual) * MAX_RESIDUAL;
    }
    const dx = cam.position.x - _wp.x, dz = cam.position.z - _wp.z;
    const pitch = clamp(
      Math.atan2(cam.position.y - (_wp.y + 1.05), Math.hypot(dx, dz)), -0.65, 0.65);
    o.rotation.y = bodyYaw;
    const applyTurn = o.userData.applyTurn as ((r: number, p: number) => void) | undefined;
    applyTurn?.(residual, pitch);
  };
  // chalte hue hero/companion ka jism safar ki simt halka 3/4, chehra camera par
  turnChar(cast.hero, walking ? dir * 0.13 : 0);
  turnChar(cast.companion, walking ? dir * 0.13 : 0);
  // daudta messenger bhi safar ki simt 3/4, chehra camera ki taraf turn
  turnChar(messenger, running ? 0.16 : 0);
  for (const child of cast.root.children) {
    if (child !== messenger) turnChar(child);
  }

  // cast.update camera-turn ke BAAD: facing/look is frame ke residual
  // se banein — chunk ki pehli frame bhi wahi jo sequential render mein.
  cast.update(f, u, { walking, running, drop: dropPulseAt(u) });

  return <primitive object={built.root} dispose={null} />;
};
