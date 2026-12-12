// Eratosthenes 2D flat-style animation (Task 5/6) — pose2D().
// Activities + reaction windows/types are the SAME as characters3d.ts pose()/CAST
// (scribe likhta hai, librarian scroll sambhalti hai, camel driver rassi kheenchta
// hai, ...), lekin harkat poori 2D plane (XY) mein hai: har joint sirf rotation.z
// se ghoomta hai, rotation.x/y hamesha 0. Koi 3D pitch/yaw nahi — jhukna/nod/bow
// body lean (rotation.z) + squash (scale.y) + head dip se padha jata hai.
//
// RIG CONVENTION (integrator ke liye — geometry banane wala yehi follow kare):
//   group  : scene isay position/yaw karta hai; pose2D group ko haath nahi lagata.
//            Origin pairon ke neeche (soles), ground y=0. Character +Z ki taraf
//            munh kiye hue (camera ki taraf), uska left haath -X par, right +X par.
//            Ulti simt chalna ho to scene group.scale.x = -1 kar de, pose mirror ho jayega.
//   body   : group ke andar, origin ground par. pose2D body.position.y (bob),
//            body.rotation.z (sway/lean) aur body.scale (breathe/squash) chalata hai.
//   head   : body ke andar gardan (neck) pivot par; sirf rotation.z (tilt) + halka
//            position.y dip (nod/bow). Head ke andar ki geometry pivot se oopar bane.
//   armL/armR.joint : kandha (shoulder) pivot, armR +X taraf, armL -X taraf.
//   armL/armR.end   : kohni (elbow) pivot, joint ke andar; forearm + haath iske andar.
//   legL/legR.joint : koolha (hip) pivot.  legL/legR.end : ghutna (knee) pivot.
//   Har limb segment apne pivot se seedha NEECHE (-Y) latka bane: rotation.z = 0
//   matlab baazu/taang seedhi neeche. Positive rotation.z limb ko +X ki taraf
//   uthata hai (right baazu bahar-oopar, left baazu jism ke paar centre ki taraf);
//   negative iska ulta. End (kohni/ghutna) ka rotation joint ke relative hai.
//   eyes   : aankh ke meshes/groups; blink mein sirf scale.y sikudta hai.
//   shadow : group ke andar ground par pada blob (flat ellipse ya -90deg ghumaya
//            circle, dono chalenge); pose2D sirf uska scale bob ke saath badalta hai.
//   spec   : characters3d.ts CAST wala Spec (any) — id, seed, react [u0,u1],
//            reactType, walkAmp, stoop istemal hote hain; missing fields par defaults.
//   Base transforms (body/head ki position, body/shadow/eyes ka scale) pehli
//   pose2D call par capture hote hain — build ke baad inhein bahar se mat badlo.
//
// Deterministic pure function: pose sirf (frame, u, walking, spec) par munhasir hai.
// frame 30fps par hai (t = frame/30), u story progress 0..1. Koi Math.random/Date nahi.
import * as THREE from "three";

export type Rig2D = {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: { joint: THREE.Group; end: THREE.Group };
  armR: { joint: THREE.Group; end: THREE.Group };
  legL: { joint: THREE.Group; end: THREE.Group };
  legR: { joint: THREE.Group; end: THREE.Group };
  eyes: THREE.Object3D[];
  shadow: THREE.Mesh;
  spec: any;
};

// ---------- helpers (characters3d.ts pose() wale hi) ----------
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** gesture envelope over story progress u, soft in/out */
const win = (u: number, a: number, b: number, fade = 0.035) =>
  smooth(a - fade, a + fade, u) * (1 - smooth(b - fade, b + fade, u));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** pose variables — sab angles rotation.z (rad), 0 = limb seedha neeche */
type Pose = {
  bodyY: number;      // bob (world units, base position ke oopar)
  lean: number;       // body.rotation.z (sway / jhukao / peeche zor)
  squashY: number;    // body scale.y multiplier (jhukne/bow par < 1)
  breathe: number;    // body scale.x multiplier (saans)
  headTilt: number;   // head.rotation.z
  headDip: number;    // head position.y kitna neeche (nod/bow)
  armL: [number, number]; // [kandha, kohni]
  armR: [number, number];
  legL: [number, number]; // [koolha, ghutna]
  legR: [number, number];
};

// base transforms, pehli call par capture (build pose)
type Base = {
  bodyY: number; bodyScale: THREE.Vector3;
  headY: number; shadowScale: THREE.Vector3; eyeScaleY: number[];
};
const bases = new WeakMap<Rig2D, Base>();
function baseOf(rig: Rig2D): Base {
  let b = bases.get(rig);
  if (!b) {
    b = {
      bodyY: rig.body.position.y,
      bodyScale: rig.body.scale.clone(),
      headY: rig.head.position.y,
      shadowScale: rig.shadow.scale.clone(),
      eyeScaleY: rig.eyes.map((e) => e.scale.y),
    };
    bases.set(rig, b);
  }
  return b;
}

/** spec.seed na ho to id se stable phase banao */
function seedOf(spec: any): number {
  if (typeof spec?.seed === "number") return spec.seed;
  const id = String(spec?.id ?? "char");
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 997;
}

export function pose2D(rig: Rig2D, frame: number, u: number, walking: boolean): void {
  const s = rig.spec ?? {};
  const id: string = s.id ?? "";
  const seed = seedOf(s);
  const t = frame / 30;
  const uu = clamp01(u);
  const ph = seed * 1.618; // per-character phase, koi sync mein nahi hilta
  const isHero = id === "eratosthenes";
  const isScribe = id === "scribe";
  const walk = walking && (isHero || isScribe); // 3D wala hi usool: sirf hero+scribe safar karte hain
  const walkAmp = typeof s.walkAmp === "number" ? s.walkAmp : 0.85;
  const stoop = typeof s.stoop === "number" ? s.stoop : 0;

  // --- base pose + idle life: saans, sway, sar ka halka jhukao, baazu micro-swing ---
  const p: Pose = {
    bodyY: 0.012 + 0.007 * Math.sin(t * 1.7 + ph),
    lean: stoop * 0.35 + 0.022 * Math.sin(t * 0.9 + ph),
    squashY: 1,
    breathe: 1 + 0.014 * Math.sin(t * 1.7 + ph),
    headTilt: stoop * 0.5 + 0.06 * Math.sin(t * 0.58 + ph * 1.7) + 0.03 * Math.sin(t * 1.31 + ph * 3),
    headDip: 0,
    armL: [-0.16 - 0.04 * Math.sin(t * 1.7 + ph), -0.12 + 0.05 * Math.sin(t * 1.3 + ph * 2)],
    armR: [0.16 + 0.04 * Math.sin(t * 1.7 + ph), 0.12 + 0.05 * Math.cos(t * 1.45 + ph)],
    legL: [-0.035 + 0.02 * Math.sin(t * 0.9 + ph), 0.03],
    legR: [0.035 - 0.02 * Math.sin(t * 0.9 + ph), -0.03],
  };

  const blendArmL = (k: number, joint: number, end: number) => {
    p.armL = [lerp(p.armL[0], joint, k), lerp(p.armL[1], end, k)];
  };
  const blendArmR = (k: number, joint: number, end: number) => {
    p.armR = [lerp(p.armR[0], joint, k), lerp(p.armR[1], end, k)];
  };

  // --- walk cycle: taangein scissor swing (rotation.z alternate), bob, counter-swing ---
  if (walk) {
    const freq = isScribe ? 7.4 : 5.6; // scribe ke qadam tez, hero ke sust (3D jaisay)
    const wp = t * freq + (isScribe ? 0.9 : 0);
    const amp = 0.55 * walkAmp;
    p.legL = [Math.sin(wp) * amp, -0.55 * walkAmp * Math.max(0, Math.sin(wp - 0.7)) - 0.04];
    p.legR = [Math.sin(wp + Math.PI) * amp, -0.55 * walkAmp * Math.max(0, Math.sin(wp + Math.PI - 0.7)) - 0.04];
    p.bodyY += Math.abs(Math.cos(wp)) * (isScribe ? 0.055 : 0.04);
    p.lean += 0.06 + 0.03 * Math.sin(wp); // aage ki taraf jhukao + qadam ke saath dolna
    p.squashY = 1 - 0.02 * Math.abs(Math.sin(wp));
    p.headTilt *= 0.4;
    p.headTilt += 0.05 * Math.sin(wp * 2 + 1);
    // prop wala (left) baazu sambhala rehta hai, right baazu counter-swing karta hai
    p.armL = [0.62 + 0.07 * Math.sin(wp + Math.PI), 0.95 + 0.06 * Math.sin(wp * 2)];
    p.armR = [0.18 - Math.sin(wp) * 0.5 * walkAmp, 0.3 + 0.18 * Math.sin(wp)];
  }

  // --- signature ACTIVITY loop: har koi apna kaam karta nazar aaye ---
  // Reactions iske oopar blend hote hain (neeche). Walking mein activity band.
  if (!walk) {
    const a = t + ph; // activity clock, per-character phase
    switch (id) {
      case "eratosthenes": { // hero ishara/naapna: scroll parhna, ungli satron par, phir naap ka ishara
        const read = 0.5 + 0.5 * Math.sin(a * 0.55);
        p.armL = [0.72 + 0.05 * Math.sin(a * 0.55 + 1), 0.92 + 0.05 * Math.sin(a * 1.1)]; // scroll god mein
        // right ungli satron par phirti hai; read kam ho to baazu utha kar naap ka ishara
        p.armR = [
          lerp(2.15, -0.8, read) + 0.05 * Math.sin(a * 3.1),
          lerp(-0.15, -0.85 + 0.12 * Math.sin(a * 4.3), read),
        ];
        p.headTilt = lerp(-0.1, 0.3, read) + 0.04 * Math.sin(a * 2.2);
        p.headDip = 0.035 * read;
        p.lean += 0.05 * read;
        break;
      }
      case "scribe": { // likhna: qalam tablet par scribble, kabhi sar utha kar sunna
        const listen = smooth(0.82, 0.95, 0.5 + 0.5 * Math.sin(a * 0.5));
        p.armL = [0.68, 0.98]; // tablet pakda hua
        p.armR = [
          lerp(-0.72 + 0.06 * Math.sin(a * 9.3), -0.3, listen),
          lerp(-0.95 + 0.16 * Math.sin(a * 11), -0.55, listen),
        ];
        p.headTilt = lerp(0.34, -0.12, listen) + (1 - listen) * 0.03 * Math.sin(a * 5.5);
        p.headDip = 0.04 * (1 - listen);
        p.lean += 0.02 * Math.sin(a * 2.75);
        break;
      }
      case "librarian": { // scroll sambhalna: god mein tartib, kabhi shelf ki taraf haath
        const shelve = smooth(0.75, 0.92, 0.5 + 0.5 * Math.sin(a * 0.45));
        p.armL = [0.78 + 0.08 * Math.sin(a * 1.6), 0.95 + 0.07 * Math.sin(a * 2.1)];
        p.armR = [
          lerp(-0.78 + 0.08 * Math.sin(a * 1.6 + Math.PI), 2.45, shelve),
          lerp(-0.95 + 0.07 * Math.cos(a * 1.9), -0.2, shelve),
        ];
        p.headTilt = lerp(0.24 + 0.05 * Math.sin(a * 1.6), -0.28, shelve);
        p.headDip = 0.03 * (1 - shelve);
        p.lean += 0.03 * Math.sin(a * 1.6); // scrolls jhulana
        break;
      }
      case "camelDriver": { // rassi kheenchna: peeche jhuk kar zor, qadam jamaye, lathi thapthapana
        const pull = 0.5 + 0.5 * Math.sin(a * 1.9);
        p.armL = [lerp(1.3, 0.55, pull), lerp(0.25, 1.05, pull)]; // rassi dono haathon ki taraf kheenchna
        p.armR = [0.22 + 0.07 * Math.abs(Math.sin(a * 1.9)), 0.18]; // lathi zameen par
        p.lean = lerp(0.14, -0.13, pull); // zor lagate peeche jhukna
        p.legL = [-0.24 + 0.06 * pull, 0.14];
        p.legR = [0.28 - 0.06 * pull, -0.2];
        p.headTilt = -0.16 + 0.08 * Math.sin(a * 0.95);
        p.bodyY += 0.012 * Math.sin(a * 3.8);
        break;
      }
      case "wellKeeper": { // ghara uthana/jhukna: kuan par jhukna, ghara oopar, rassi baari baari
        const haul = 0.5 + 0.5 * Math.sin(a * 1.35);
        p.lean = lerp(0.3, 0.03, haul);
        p.squashY = lerp(0.9, 1, haul);
        p.bodyY += -0.045 * (1 - haul);
        p.legL = [-0.2, lerp(0.34, 0.05, haul)];
        p.legR = [0.22, lerp(-0.36, -0.05, haul)];
        p.armL = [lerp(0.25, 0.85, haul), lerp(0.3, 1.05, haul)]; // ghara uthana
        p.armR = [-0.55 - 0.65 * Math.sin(a * 2.7), -0.45 - 0.5 * Math.cos(a * 2.7)]; // rassi kheenchna
        p.headTilt = lerp(0.34, 0.04, haul);
        p.headDip = 0.05 * (1 - haul);
        break;
      }
      case "bazaarWoman": { // haath hila kar bulana: graahak bulana, tokri sambhalna
        const call = Math.sin(a * 2.3);
        p.armR = [2.35 + 0.22 * call, -0.5 + 0.55 * Math.sin(a * 4.6)]; // oopar haath, bulane ki harkat
        p.armL = [0.55 + 0.1 * Math.sin(a * 1.15), 0.85 + 0.12 * Math.sin(a * 1.15 + 0.6)]; // tokri
        p.headTilt = 0.14 * Math.sin(a * 2.3 + 0.4) + 0.1 * Math.sin(a * 0.77);
        p.lean += 0.045 * Math.sin(a * 1.15);
        p.bodyY += 0.01 * Math.abs(Math.sin(a * 2.3));
        break;
      }
      case "philosopher": { // sochna: daarhi par haath pherna, sar hilana, chhari thapthapana
        p.armR = [-0.5 + 0.06 * Math.sin(a * 1.8), -1.95 + 0.18 * Math.sin(a * 1.8)]; // haath daarhi tak
        p.armL = [-0.2 + 0.05 * Math.sin(a * 3.6), -0.15]; // chhari
        p.headTilt = 0.3 + 0.1 * Math.sin(a * 1.8 + 0.6);
        p.headDip = 0.03;
        p.lean += 0.04 + 0.02 * Math.sin(a * 0.9);
        break;
      }
      case "guard": { // march/salute wala pehra: jagah par march, neza thapthapana, nazar idhar udhar
        const step = Math.sin(a * 3.4);
        p.legL = [0.3 * step, -0.4 * Math.max(0, Math.sin(a * 3.4 - 0.7))];
        p.legR = [-0.3 * step, -0.4 * Math.max(0, Math.sin(a * 3.4 + Math.PI - 0.7))];
        p.bodyY += Math.abs(Math.cos(a * 3.4)) * 0.022;
        p.armR = [0.14 + 0.06 * Math.abs(step), 0.1]; // neza seedha, thapthapana
        p.armL = [-0.55, -0.35 + 0.08 * step]; // dhaal wala baazu
        p.headTilt = 0.3 * Math.sin(a * 0.85); // idhar udhar dekhna
        p.lean = 0.015 * step;
        break;
      }
      case "waterWoman": { // ghara sar par balance: ek haath oopar ghara sambhale, tawazun ke qadam
        const step = Math.sin(a * 4.4);
        p.legL = [0.36 * step, -0.45 * Math.max(0, Math.sin(a * 4.4 - 0.7))];
        p.legR = [-0.36 * step, -0.45 * Math.max(0, Math.sin(a * 4.4 + Math.PI - 0.7))];
        p.bodyY += Math.abs(Math.cos(a * 4.4)) * 0.03;
        p.lean += 0.055 * step;
        p.armR = [2.6 + 0.05 * Math.sin(a * 4.4), -1.0 + 0.08 * Math.cos(a * 4.4)]; // haath ghare par
        p.armL = [-0.2 - 0.42 * step, -0.3 - 0.15 * Math.sin(a * 4.4)]; // azaad baazu jhoolna
        p.headTilt = -p.lean * 0.8 + 0.03 * Math.sin(a * 1.1); // sar mustahkam, ghara na gire
        break;
      }
      case "merchant": { // sikke ginna: dono haath seene ke saamne, ungliyon par hisaab
        p.armL = [0.85, 0.75 + 0.14 * Math.sin(a * 6.2)];
        p.armR = [-0.85, -0.75 + 0.14 * Math.cos(a * 6.2)];
        p.headTilt = 0.3 + 0.06 * Math.sin(a * 3.1);
        p.headDip = 0.045;
        p.lean += 0.05;
        p.breathe += 0.012 * Math.abs(Math.sin(a * 3.1)); // pait hilta hai
        p.bodyY += 0.01 * Math.abs(Math.sin(a * 3.1));
        break;
      }
      case "syeneChild": { // uchhalna/khelna: baalti jhulana, uchhal, taangein sametna
        const swing = Math.sin(a * 3.9);
        const air = Math.abs(Math.sin(a * 3.9));
        p.bodyY += air * 0.05;
        p.squashY = 1 - 0.05 * (1 - air); // zameen par dabna, hawa mein khulna
        p.armL = [-0.25 + 0.55 * swing, -0.45 + 0.2 * Math.cos(a * 3.9)]; // baalti wala haath
        p.armR = [0.3 - 0.55 * swing, 0.4];
        p.legL = [0.22 * swing, 0.3 * air];
        p.legR = [-0.22 * swing, -0.3 * air];
        p.headTilt = 0.16 * Math.sin(a * 1.95) + 0.06 * swing;
        break;
      }
      case "astronomer": { // astrolabe oopar: ek haath mein astrolabe buland, doosri ungli sitaron par
        p.armL = [-2.45 + 0.12 * Math.sin(a * 0.7), 0.35 + 0.1 * Math.sin(a * 1.4)]; // astrolabe oopar
        p.armR = [2.25 + 0.38 * Math.sin(a * 0.7 + 1.2), -0.12 + 0.1 * Math.cos(a * 1.4)]; // ungli naqsha banati hai
        p.headTilt = -0.3 + 0.1 * Math.sin(a * 0.7 + 0.8); // sar aasmaan ki taraf
        p.headDip = -0.015;
        p.lean += -0.02 + 0.02 * Math.sin(a * 0.7);
        break;
      }
      default:
        break; // anjaan id: sirf idle life (ooper wala base pose)
    }
  }

  // --- story gestures: hero + scribe (characters3d.ts wale hi u-windows) ---
  if (isHero) {
    const explain = win(uu, 0.06, 0.24);
    if (explain > 0) { // khula haath, scribe ko samjhana
      blendArmR(explain, -1.05 + 0.2 * Math.sin(t * 2.6), -0.5 + 0.22 * Math.sin(t * 2.6 + 1));
      p.headTilt = lerp(p.headTilt, -0.18 + 0.06 * Math.sin(t * 2.6), explain);
      p.headDip = lerp(p.headDip, 0, explain);
    }
    const pointShadow = win(uu, 0.3, 0.46);
    if (pointShadow > 0) { // saaye ki taraf ishara, neeche ki taraf
      blendArmR(pointShadow, 0.62 + 0.05 * Math.sin(t * 3.2), 0.05);
      p.headTilt = lerp(p.headTilt, 0.36, pointShadow);
      p.headDip = lerp(p.headDip, 0.05, pointShadow);
      p.lean = lerp(p.lean, p.lean + 0.13, pointShadow);
      p.squashY = lerp(p.squashY, 0.96, pointShadow);
    }
    const pointGlobe = win(uu, 0.84, 1.02);
    if (pointGlobe > 0) { // aakhir mein globe ki taraf, baazu buland
      blendArmR(pointGlobe, 2.9 + 0.06 * Math.sin(t * 2.2), -0.05);
      p.headTilt = lerp(p.headTilt, -0.34, pointGlobe);
      p.headDip = lerp(p.headDip, -0.02, pointGlobe);
      p.lean = lerp(p.lean, p.lean - 0.05, pointGlobe);
    }
  } else if (isScribe) {
    const write = Math.max(win(uu, 0.32, 0.48), win(uu, 0.7, 0.86));
    if (write > 0) { // tablet par tez likhai
      blendArmR(write, -0.72 + 0.06 * Math.sin(t * 9.3), -0.95 + 0.16 * Math.sin(t * 11));
      p.headTilt = lerp(p.headTilt, 0.34, write);
      p.headDip = lerp(p.headDip, 0.04, write);
    }
    const lookHero = Math.max(win(uu, 0.06, 0.24), win(uu, 0.84, 1.02));
    if (lookHero > 0 && write < 0.5) { // hero/globe ki taraf dekhna
      p.headTilt = lerp(p.headTilt, uu > 0.8 ? -0.3 : -0.16, lookHero);
      p.headDip = lerp(p.headDip, uu > 0.8 ? -0.015 : 0, lookHero);
    }
    const surprise = win(uu, 0.47, 0.53, 0.015);
    if (surprise > 0) { // hairat ki uchhal
      p.bodyY += surprise * Math.abs(Math.sin(t * 9)) * 0.07;
      blendArmR(surprise, 2.5, -0.4);
      blendArmL(surprise, -2.5, 0.4);
      p.headTilt = lerp(p.headTilt, -0.16, surprise);
      p.headDip = lerp(p.headDip, -0.02, surprise);
    }
  }

  // --- reaction: spec.react [u0,u1] window + spec.reactType (CAST wale hi) ---
  // Hero/scribe ka react [0,0] hai, woh skip ho jata hai; baqiyon par activity ke oopar blend.
  const react: unknown = s.react;
  if (Array.isArray(react) && react.length >= 2 && react[1] > react[0]) {
    const k = win(uu, react[0], react[1], 0.04);
    if (k > 0) {
      p.headTilt = lerp(p.headTilt, 0, k * 0.6); // sab hero ki taraf mutawajjah
      switch (s.reactType) {
        case "wave": // haath hila kar salaam
          blendArmR(k, 2.7, -0.35 + 0.6 * Math.sin(t * 7 + ph));
          p.headTilt = lerp(p.headTilt, 0.14 * Math.sin(t * 3.5), k);
          break;
        case "bow": // jhuk kar salaam (lean + squash + head dip)
          p.lean = lerp(p.lean, 0.34, k);
          p.squashY = lerp(p.squashY, 0.86, k);
          p.headDip = lerp(p.headDip, 0.09, k);
          p.headTilt = lerp(p.headTilt, 0.3, k);
          blendArmL(k, -0.3, -0.1);
          blendArmR(k, 0.3, 0.1);
          break;
        case "salute": // guard ka salute: kohni bahar, haath maathe tak
          blendArmR(k, 2.35, -1.55);
          p.headTilt = lerp(p.headTilt, -0.06, k);
          p.headDip = lerp(p.headDip, 0, k);
          p.lean = lerp(p.lean, 0, k);
          p.legL = [lerp(p.legL[0], -0.06, k), lerp(p.legL[1], 0, k)]; // march ruk kar attention
          p.legR = [lerp(p.legR[0], 0.06, k), lerp(p.legR[1], 0, k)];
          break;
        case "nod": // sar jhukana (tilt + dip ki taal)
          p.headTilt = lerp(p.headTilt, 0.26 + 0.16 * Math.sin(t * 4.2 + ph), k);
          p.headDip = lerp(p.headDip, 0.04 + 0.025 * Math.sin(t * 4.2 + ph), k);
          if (id === "librarian") { // scrolls aage badhana
            blendArmL(k, 1.0, 0.55);
            blendArmR(k, -1.0, -0.55);
          }
          break;
        case "raiseProp": // camel driver lathi buland kare
          blendArmR(k, 2.8 + 0.08 * Math.sin(t * 2.8), -0.08);
          p.headTilt = lerp(p.headTilt, -0.28, k);
          p.bodyY += k * Math.abs(Math.sin(t * 5.6)) * 0.02;
          break;
        case "clap": { // taali: dono haath centre mein milte-bichhadte
          const c = Math.sin(t * 8.5 + ph);
          blendArmL(k, 1.05 - 0.22 * c, 0.5);
          blendArmR(k, -1.05 + 0.22 * c, -0.5);
          p.bodyY += k * Math.abs(Math.sin(t * 8.5 + ph)) * 0.025;
          p.headTilt = lerp(p.headTilt, 0.1 + 0.08 * c, k);
          break;
        }
        case "pointDown": // well-keeper kuan ki taraf ishara, ghara uthaye
          blendArmR(k, 0.68 + 0.06 * Math.sin(t * 3.4), 0.05);
          blendArmL(k, 0.85, 1.0);
          p.headTilt = lerp(p.headTilt, 0.36, k);
          p.headDip = lerp(p.headDip, 0.05, k);
          p.lean = lerp(p.lean, p.lean + 0.12, k);
          p.squashY = lerp(p.squashY, 0.95, k);
          break;
        case "hop": // bacha uchhle, dono baazu oopar
          p.bodyY += k * Math.abs(Math.sin(t * 8.2 + ph)) * 0.11;
          blendArmL(k, -2.6, 0.3);
          blendArmR(k, 2.6, -0.3);
          p.legL = [lerp(p.legL[0], -0.18, k), lerp(p.legL[1], 0.45, k)];
          p.legR = [lerp(p.legR[0], 0.18, k), lerp(p.legR[1], -0.45, k)];
          p.headTilt = lerp(p.headTilt, -0.14, k);
          break;
        case "pointUp": // astronomer aasmaan/globe ki taraf ishara
          blendArmR(k, 2.92 + 0.05 * Math.sin(t * 2.4), -0.04);
          p.headTilt = lerp(p.headTilt, -0.38, k);
          p.headDip = lerp(p.headDip, -0.02, k);
          break;
        default:
          break; // anjaan reactType: sirf tawajjah wala head blend
      }
    }
  }

  // --- apply: sirf rotation.z, baqi axes 0 (2D plane ki zamanat) ---
  const base = baseOf(rig);
  rig.body.position.y = base.bodyY + p.bodyY;
  rig.body.rotation.set(0, 0, p.lean);
  rig.body.scale.set(
    base.bodyScale.x * p.breathe,
    base.bodyScale.y * p.squashY * (1 + 0.008 * Math.sin(t * 1.7 + ph)),
    base.bodyScale.z,
  );
  rig.head.position.y = base.headY - p.headDip;
  rig.head.rotation.set(0, 0, p.headTilt);
  rig.armL.joint.rotation.set(0, 0, p.armL[0]);
  rig.armL.end.rotation.set(0, 0, p.armL[1]);
  rig.armR.joint.rotation.set(0, 0, p.armR[0]);
  rig.armR.end.rotation.set(0, 0, p.armR[1]);
  rig.legL.joint.rotation.set(0, 0, p.legL[0]);
  rig.legL.end.rotation.set(0, 0, p.legL[1]);
  rig.legR.joint.rotation.set(0, 0, p.legR[0]);
  rig.legR.end.rotation.set(0, 0, p.legR[1]);

  // shadow: bob jitna oopar, saaya utna chhota (base scale ke nisbat)
  const shScale = 1 - Math.min(0.45, Math.max(0, p.bodyY) * 1.6);
  rig.shadow.scale.set(
    base.shadowScale.x * shScale,
    base.shadowScale.y * shScale,
    base.shadowScale.z,
  );

  // blink: har character ka apna period/offset, ~0.14s ki jhapki (3D wala hi)
  const period = 2.6 + (seed % 5) * 0.37;
  const bt = (t + (seed % 7) * 0.53) % period;
  const blink = bt < 0.14 ? Math.sin((bt / 0.14) * Math.PI) : 0;
  const eyeY = 1 - 0.88 * blink;
  rig.eyes.forEach((e, i) => { e.scale.y = base.eyeScaleY[i] * eyeY; });
}
