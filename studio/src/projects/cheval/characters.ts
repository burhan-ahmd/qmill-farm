// Cheval cast — TEMPLATE ADAPTER (2026-12-11 redirect, Ustad Ji rejected the generic look).
// The look is the repo template, copied into this folder: toon.ts (flat bean-head cartoon
// cards: head h/w 0.94, plum ink #241726, adults ~3.5 head-heights, stick limbs, face
// library), cast.ts (Pool/Actor billboards on the NOINK layer, customDepthMaterial cut-out,
// contact blob, distance texture tiers) and cardshade.ts (scene-light tint/gradient on the
// card; imports ./shade, Agent 3's copy). This file is only the adapter: 16 unique cast
// entries (outfit/seed/build/scale/posture) + signature accessories drawn with the template
// Pen at template ink weights + held props anchored on the template hands, behind the same
// makeChar/poseChar/CharId/PropKind API scene.tsx already uses. The previous generic layers
// (wide garment panel, thick sleeves/legs, big sclera face, 1.25x card scale, emissive
// Lambert) are removed — do not re-add them; expressions come from the toon face library.
// Design space is the template 600x1000 card, soles at y=975, centre x=300, SU=0.00216
// (adult body ~1.68 world units, head ~0.48; see CHAR_BODY_H/headFrameFraction below).
// Deterministic: pose is a pure function of the spec (phase quantized to 24 steps).
import * as THREE from "three";
import { Pen, bodyFront, bodySide, headBlob, shade, fxContact } from "./toon";
import type { Expr, Outfit, Build } from "./toon";
import { Actor, Pool, SU, tier } from "./cast";
import { blobMaterial } from "./cardshade";
import { NOINK } from "../../videos/bridge/ink";

export type { Expr, Outfit, Build };

/** optional hand prop the coordinator can stage per beat (on top of signature accessories) */
export type PropKind =
  | "none" | "lantern" | "trowel" | "magazine" | "basket" | "stone"
  | "letters" | "bread" | "book" | "phone" | "camera" | "scroll" | "flower";

export type Accessory =
  | "beardFull" | "beardGrey" | "beardWhite" | "beardShort" | "moustacheHandlebar" | "moustacheThin"
  | "bunLow" | "bunHigh" | "braidShoulder" | "pigtails" | "longHair" | "afro" | "ponytail" | "baldFringe"
  | "satchel" | "apron" | "apronCanvas" | "shawl" | "bonnetRibbon" | "toque" | "capBackwards"
  | "sashTricolore" | "glassesRound" | "glassesSquare" | "pinceNez" | "priestCollar" | "crossChain"
  | "cane" | "caneThin" | "basketHip" | "toteBag" | "backpackStraps" | "cameraChest" | "phoneUp"
  | "headphones" | "hoodie" | "pufferQuilt" | "skirt" | "shorts" | "patches" | "flourDust"
  | "freckles" | "wrinkles" | "neckerchief" | "scarf" | "brooch" | "keysWaist" | "medalChain"
  | "shirtTie" | "bookChest" | "dressHem" | "sneakerStripes" | "jeansCuffs" | "watchChain" | "scrollHand" | "coatPocket";

export type CharId =
  | "chevalYoung" | "chevalMid" | "chevalOld" | "claire" | "aliceChild" | "aliceTeen"
  | "baker" | "villageWoman" | "farmerOld" | "boy" | "mayor" | "priest" | "teacher"
  | "visitorCamera" | "visitorPhone" | "visitorGirl";

export type CastEntry = {
  id: CharId; name: string; role: string; age: string;
  outfit: Outfit; seed: number;
  /** silhouette proportions: <1 scaleX = thin, >1 = wide; scaleY = relative height */
  scaleX: number; scaleY: number;
  /** forward stoop in degrees (front view tilt; side view uses push-lean for old/farmer) */
  stoop: number;
  defaultExpr: Expr;
  accessories: Accessory[];
  detail: { hair: string; beard?: string; accent: string; accent2: string };
  signature: string; silhouette: string;
};

const E = (e: CastEntry): CastEntry => e;

export const CAST: Record<CharId, CastEntry> = {
  // ---- Ferdinand Cheval, one man at three ages (same seed/satchel/beard shape) ----
  chevalYoung: E({
    id: "chevalYoung", name: "Ferdinand Cheval (43)", role: "postman, the dreamer", age: "43",
    outfit: { jacket: "#27436e", pants: "#3a3f4a", boots: "#2a2018", hat: "cap", cap: "#1f3355", belt: null, buttons: "#e8c45a", skin: "#f0c297" },
    seed: 101, scaleX: 0.96, scaleY: 1.0, stoop: 0, defaultExpr: "neutral",
    accessories: ["beardFull", "satchel", "neckerchief", "watchChain", "coatPocket"],
    detail: { hair: "#3a2a1e", beard: "#3a2a1e", accent: "#8a5a34", accent2: "#c23b2e" },
    signature: "leather mail satchel stuffed with letters, brass-button navy uniform",
    silhouette: "lean postman, peaked cap, full dark beard, satchel bulge at left hip",
  }),
  chevalMid: E({
    id: "chevalMid", name: "Ferdinand Cheval (building years)", role: "postman-mason by lantern light", age: "50s-60s",
    outfit: { jacket: "#4a6076", pants: "#5a4a38", boots: "#33261a", hat: "cap", cap: "#43536b", buttons: "#c9ccd2", skin: "#eab98c" },
    seed: 101, scaleX: 0.98, scaleY: 0.98, stoop: 3, defaultExpr: "stern",
    accessories: ["beardGrey", "satchel", "apronCanvas", "patches"],
    detail: { hair: "#4a3a2c", beard: "#4a3a2c", accent: "#7a5230", accent2: "#b09a72" },
    signature: "same satchel now carrying stones, canvas work apron over faded uniform",
    silhouette: "same man, greying streaked beard, canvas apron, slight work stoop",
  }),
  chevalOld: E({
    id: "chevalOld", name: "Ferdinand Cheval (old)", role: "the palace finished, building his tomb", age: "80s",
    outfit: { jacket: "#6b5a48", pants: "#4a4238", boots: "#2a2018", hat: "cap", cap: "#6a6258", buttons: "#a89880", skin: "#eec39a" },
    seed: 101, scaleX: 0.92, scaleY: 0.9, stoop: 11, defaultExpr: "smile_closed",
    accessories: ["beardWhite", "cane", "scarf", "wrinkles"],
    detail: { hair: "#e8e2d4", beard: "#f2ede2", accent: "#6a4a2e", accent2: "#7a2e3a" },
    signature: "long white beard, crook cane, burgundy scarf, deep stoop",
    silhouette: "shortest adult man, bent double-ish, white beard to chest, cane triangle",
  }),
  // ---- family ----
  claire: E({
    id: "claire", name: "Claire Cheval", role: "wife, keeps the house he builds beside", age: "40s",
    outfit: { jacket: "#5d3a54", pants: "#4a3044", boots: "#33222c", hat: "hair", hair: "#4a2e22", dress: "#7a4a6e", skin: "#f5cfa8" },
    seed: 211, scaleX: 1.02, scaleY: 0.94, stoop: 0, defaultExpr: "smile",
    accessories: ["bunLow", "longHair", "apron", "brooch", "keysWaist", "dressHem"],
    detail: { hair: "#4a2e22", accent: "#f0e4cc", accent2: "#e8c45a" },
    signature: "low bun with gold pin, cream apron with pocket, house keys at waist",
    silhouette: "plum bell dress, cream apron panel, bun knob at back of head",
  }),
  aliceChild: E({
    id: "aliceChild", name: "Alice Cheval (child)", role: "daughter in the garden years", age: "~8",
    outfit: { jacket: "#c94f42", pants: "#a83e34", boots: "#5a3b2a", hat: "hair", hair: "#6b3a24", dress: "#e86a5a", skin: "#ffe0bd", build: "kid" },
    seed: 207, scaleX: 0.94, scaleY: 0.92, stoop: 0, defaultExpr: "grin",
    accessories: ["pigtails", "dressHem", "freckles"],
    detail: { hair: "#6b3a24", accent: "#f2c531", accent2: "#ffffff" },
    signature: "two ribboned pigtail braids, coral dress, yellow bows",
    silhouette: "smallest figure, twin braids sticking out both sides, coral bell",
  }),
  aliceTeen: E({
    id: "aliceTeen", name: "Alice Cheval (teen)", role: "daughter, lost at fifteen", age: "15",
    outfit: { jacket: "#4768a8", pants: "#3a5488", boots: "#3a2c22", hat: "hair", hair: "#7a4a28", dress: "#5a7fc2", skin: "#f8d7b0" },
    seed: 207, scaleX: 0.86, scaleY: 0.84, stoop: 0, defaultExpr: "smile_closed",
    accessories: ["braidShoulder", "longHair", "dressHem", "brooch"],
    detail: { hair: "#7a4a28", accent: "#c23b2e", accent2: "#f4f1ea" },
    signature: "one long braid over the shoulder with red ribbon, cornflower dress",
    silhouette: "slim teen, single thick braid down the front, blue bell dress",
  }),
  // ---- neighbours: every one a different shape, hat, colour and prop ----
  baker: E({
    id: "baker", name: "M. Fabre, baker", role: "neighbour, flour to the elbows", age: "50s",
    outfit: { jacket: "#f2ead8", pants: "#6a5a48", boots: "#3a2c22", hat: "cap", cap: "#f6f1e4", buttons: "#8a6a4a", skin: "#e8a878", build: "stout" },
    seed: 307, scaleX: 1.16, scaleY: 0.94, stoop: 0, defaultExpr: "laugh",
    accessories: ["toque", "moustacheHandlebar", "apron", "neckerchief", "flourDust"],
    detail: { hair: "#2e2118", accent: "#ffffff", accent2: "#c23b2e" },
    signature: "puffed white toque, handlebar moustache, flour-dusted apron, red neckerchief",
    silhouette: "widest figure in the film, round belly, white from toque to apron",
  }),
  villageWoman: E({
    id: "villageWoman", name: "Mme Roux", role: "tall neighbour, first to gossip at the fence", age: "60s",
    outfit: { jacket: "#33573f", pants: "#2c4a36", boots: "#2c2620", hat: "bonnet", dress: "#3f6b4f", skin: "#ecd0b6" },
    seed: 401, scaleX: 0.80, scaleY: 1.1, stoop: 2, defaultExpr: "shock",
    accessories: ["bonnetRibbon", "shawl", "basketHip", "dressHem"],
    detail: { hair: "#8a7a68", accent: "#b5493a", accent2: "#e9cf8f" },
    signature: "straw bonnet with rust ribbon, patterned rust shawl with fringe, market basket",
    silhouette: "tallest woman, pencil-thin, bonnet halo, shawl triangle, basket at hip",
  }),
  farmerOld: E({
    id: "farmerOld", name: "Père Besson, farmer", role: "old neighbour who has seen everything twice", age: "70s",
    outfit: { jacket: "#7a6238", pants: "#4f5548", boots: "#3d2f1e", hat: "cap", cap: "#5d4a2e", buttons: "#5d4a2e", skin: "#d99a68" },
    seed: 503, scaleX: 0.94, scaleY: 0.92, stoop: 9, defaultExpr: "stern",
    accessories: ["beardShort", "cane", "scarf", "patches", "wrinkles"],
    detail: { hair: "#d8d2c4", beard: "#e2dccb", accent: "#5d4a2e", accent2: "#8c3b2e" },
    signature: "flat cap, patched ochre jacket, short white stubble beard, knobbly cane",
    silhouette: "bent farmer, flat-cap slab, patch squares, cane, weathered tan skin",
  }),
  boy: E({
    id: "boy", name: "Petit Luc", role: "village boy, follows the wheelbarrow", age: "~10",
    outfit: { jacket: "#e08a2c", pants: "#3b5b9a", boots: "#7a4a2e", hat: "cap", cap: "#c23b2e", skin: "#c99067", build: "kid" },
    seed: 601, scaleX: 0.96, scaleY: 0.98, stoop: 0, defaultExpr: "grin",
    accessories: ["capBackwards", "shorts", "freckles", "satchel"],
    detail: { hair: "#2e2118", accent: "#c23b2e", accent2: "#3b5b9a" },
    signature: "red cap worn backwards, blue shorts with bare knees, freckles, school satchel",
    silhouette: "kid build, backwards cap peak behind, shorts block, skinny bare legs",
  }),
  mayor: E({
    id: "mayor", name: "The Mayor", role: "refuses the burial in the palace", age: "60s",
    outfit: { jacket: "#23283d", pants: "#3b3f52", boots: "#14141c", hat: "tophat", buttons: "#e8c45a", skin: "#f0d0b0" },
    seed: 701, scaleX: 0.84, scaleY: 1.12, stoop: 0, defaultExpr: "stern",
    accessories: ["sashTricolore", "glassesRound", "moustacheThin", "shirtTie", "medalChain", "scrollHand"],
    detail: { hair: "#1e1a16", accent: "#2e4a9a", accent2: "#c23b2e" },
    signature: "top hat, blue-white-red mayoral sash, gold round glasses, refusal scroll",
    silhouette: "tallest man, top-hat column, tricolore diagonal slash across chest",
  }),
  priest: E({
    id: "priest", name: "Curé Martin", role: "village priest, blesses and doubts in turn", age: "60s",
    outfit: { jacket: "#1f1d24", pants: "#1f1d24", boots: "#141216", hat: null, hair: "#b8b2a4", buttons: "#3a3642", skin: "#e8c39a" },
    seed: 809, scaleX: 0.92, scaleY: 1.06, stoop: 4, defaultExpr: "neutral",
    accessories: ["baldFringe", "priestCollar", "crossChain", "glassesSquare"],
    detail: { hair: "#b8b2a4", accent: "#ffffff", accent2: "#e8c45a" },
    signature: "bald head with grey fringe, white clerical collar, gold cross on chain",
    silhouette: "black cassock column, bald dome, white collar notch, cross glint",
  }),
  teacher: E({
    id: "teacher", name: "Mlle Perrin, schoolteacher", role: "lends Cheval the magazines' pictures meaning", age: "30s",
    outfit: { jacket: "#265656", pants: "#1f4848", boots: "#2c2620", hat: "hair", hair: "#241a14", dress: "#2f6b6b", skin: "#a9714b" },
    seed: 907, scaleX: 0.90, scaleY: 1.04, stoop: 0, defaultExpr: "smile",
    accessories: ["bunHigh", "pinceNez", "bookChest", "dressHem", "brooch"],
    detail: { hair: "#241a14", accent: "#7a2e3a", accent2: "#e8c45a" },
    signature: "tight high bun with pencil through it, pince-nez on a cord, burgundy book",
    silhouette: "upright teal column, high bun knob, deep-brown skin, book block at chest",
  }),
  // ---- today: modern visitors at the monument ----
  visitorCamera: E({
    id: "visitorCamera", name: "Visitor with camera", role: "tourist photographing the palace today", age: "30s",
    outfit: { jacket: "#e0a81c", pants: "#35507a", boots: "#f4f1ea", hat: "hair", hair: "#1c1410", skin: "#8a5638" },
    seed: 1009, scaleX: 1.04, scaleY: 1.0, stoop: 0, defaultExpr: "grin",
    accessories: ["afro", "pufferQuilt", "cameraChest", "backpackStraps", "jeansCuffs", "sneakerStripes"],
    detail: { hair: "#1c1410", accent: "#26262c", accent2: "#e86a5a" },
    signature: "big afro, mustard puffer jacket, camera on chest strap, coral backpack",
    silhouette: "round afro halo, quilted mustard block, camera square on chest",
  }),
  visitorPhone: E({
    id: "visitorPhone", name: "Visitor with phone", role: "teen filming a reel of the palace", age: "~17",
    outfit: { jacket: "#1f8a8a", pants: "#26262c", boots: "#f4f1ea", hat: "cap", cap: "#f2f2f2", skin: "#b97a4e" },
    seed: 1103, scaleX: 0.88, scaleY: 1.02, stoop: 5, defaultExpr: "smile",
    accessories: ["hoodie", "phoneUp", "headphones", "sneakerStripes"],
    detail: { hair: "#14100c", accent: "#26262c", accent2: "#c23b2e" },
    signature: "teal hoodie, white cap forwards, red headphones round neck, phone held high",
    silhouette: "slim hoodie teen, white cap, raised phone rectangle, headphone arc",
  }),
  visitorGirl: E({
    id: "visitorGirl", name: "Visitor with tote bag", role: "young tourist, palace-print tote", age: "20s",
    outfit: { jacket: "#e86a9a", pants: "#3a3a44", boots: "#ffffff", hat: "hair", hair: "#3a2418", skin: "#ffd9b8" },
    seed: 1201, scaleX: 0.90, scaleY: 0.96, stoop: 0, defaultExpr: "laugh",
    accessories: ["ponytail", "skirt", "toteBag", "sneakerStripes"],
    detail: { hair: "#3a2418", accent: "#9a7fc2", accent2: "#f0e4cc" },
    signature: "high ponytail, pink jacket, lavender skirt, tote bag printed with the palace",
    silhouette: "ponytail swoop, pink top, lavender skirt trapezoid, tote at hip",
  }),
};

export const CAST_ORDER: CharId[] = [
  "chevalYoung", "chevalMid", "chevalOld", "claire", "aliceChild", "aliceTeen",
  "baker", "villageWoman", "farmerOld", "boy", "mayor", "priest", "teacher",
  "visitorCamera", "visitorPhone", "visitorGirl",
];
export const NEIGHBOURS: CharId[] = ["baker", "villageWoman", "farmerOld", "boy", "mayor", "priest", "teacher"];
export const VISITORS: CharId[] = ["visitorCamera", "visitorPhone", "visitorGirl"];

// ---------------- spec / API ----------------
export type CharSpec = {
  id: CharId;
  /** overrides; default is CAST[id].outfit / defaultExpr / stand / front */
  outfit?: Outfit; expr?: Expr; mode?: "march" | "stand" | "stroll";
  side?: boolean; phase?: number; wave?: number; seed?: number;
  /** multiplies the character's own scaleX/scaleY silhouette */
  scale?: number;
  prop?: PropKind;
  /** 0..1 hand-to-coat-pocket reach (stone in hand -> pocket); auto-derived for the
   *  young Cheval pocket beat u 0.13-0.175 when frame is given and this is unset */
  pocket?: number;
  /** internal: frame-derived expr/idle/pocket already resolved (effectiveSpec) */
  resolved?: boolean;
  blink?: boolean | number;
  /** frame number -> automatic deterministic blink (every ~3 s, offset per character) */
  frame?: number;
  look?: number; facing?: -1 | 0 | 1; tilt?: number; headTilt?: number;
  stride?: number; light?: number;
  /** camera position for billboard yaw + mirror flip (side drawing walking screen-left) */
  cam?: { x: number; z: number }; mirror?: boolean;
  /** camera distance for the cast.ts texture tier (default medium-shot tier) */
  dist?: number;
};

/** build a full spec for a character with per-shot overrides */
export const specFor = (id: CharId, over: Partial<CharSpec> = {}): CharSpec => ({ id, ...over });

// ---------------- landmarks (mirror bridge bodyFront/bodySide geometry) ----------------
const BUILD: Record<Build, { a: number; torso: number; legs: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4 },
  stout: { a: 118, torso: 1.15, legs: 1.32 },
  kid: { a: 112, torso: 0.85, legs: 1.0 },
};
type LM = {
  hx: number; hc: number; chin: number; torsoBot: number; hipY: number;
  HH: number; W: number; u: number; crown: number; rot: number[] | null;
};
const rad = (d: number) => (d * Math.PI) / 180;

const landmarks = (e: CastEntry, s: CharSpec, phase: number): LM => {
  const o = s.outfit ?? e.outfit, Bd = BUILD[o.build ?? "adult"];
  const H = headBlob(s.seed ?? e.seed, Bd.a, s.side ? 1 : (s.facing ?? 0));
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, mode = s.mode ?? "stand";
  if (!s.side) {
    const tall = (1 + Bd.torso + Bd.legs) * HH;
    const bob = mode === "march" ? 0.025 * tall * Math.cos(4 * Math.PI * phase)
      : mode === "stroll" ? 0.015 * tall * Math.cos(4 * Math.PI * phase) : 0;
    const torsoBot = sole - Bd.legs * HH + bob;
    const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
    const sway = mode === "march" ? 1.6 * Math.sin(2 * Math.PI * phase)
      : mode === "stroll" ? 1.0 * Math.sin(2 * Math.PI * phase) : 0;
    const A = (s.tilt ?? e.stoop) + sway;
    return { hx: 300, hc, chin, torsoBot, hipY, HH, W, u, crown: hc - H.b, rot: A ? [rad(A), 300, hipY] : null };
  }
  // side: replicate hip height + lean of bodySide march/stand (push-lean for stooped elders standing)
  const ankY = sole - 4 * u, legLen = (Bd.legs + 0.12) * HH - 4 * u;
  let hipY = ankY - legLen * 0.995, lean = 0;
  if (mode === "march" || mode === "stroll") {
    const S = 370 * (s.stride ?? 0.85);
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      return c < 0.5 ? { x: S / 2 - S * (c / 0.5), s: c / 0.5, stance: true } : { x: 0, s: 0, stance: false };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    lean = 4 + 3 * Math.cos(4 * Math.PI * phase);
  } else if (e.stoop >= 8) { hipY = ankY - 0.87 * legLen; lean = e.stoop; } // bodySide "push" pose: elder leans into cane
  // smaller stoops are front-view only; side overlay must match the un-leaned body
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b;
  return { hx: 300 + 4 * u, hc, chin, torsoBot, hipY, HH, W, u, crown: hc - H.b, rot: lean ? [rad(lean), 300, hipY] : null };
};


// ---------------- accessory overlays ----------------
type P2 = [number, number];
const rect = (p: Pen, x: number, y: number, w: number, h: number, fill: string, ol = 5) =>
  p.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, ol);
const blob = (p: Pen, cx: number, cy: number, rx: number, ry: number, fill: string, ol = 5) =>
  p.ell(cx, cy, rx, ry, fill, ol);


/** template hand positions in design units, replicated from toon bodyFront hang() /
 *  bodySide swingArm() so a held prop's grip sits exactly on the drawn ink-dot hand
 *  (framing.ts checkHeld physical truth: in the hand, drawn in front of the body). */
export const handPositions = (e: CastEntry, s: CharSpec, L: LM, phase: number): { handR: P2; handL: P2 } => {
  const { chin, HH, u } = L, side = !!s.side;
  const build = (s.outfit ?? e.outfit).build ?? "adult";
  const handOff = build === "stout" ? 55 : build === "kid" ? 45 : 49; // u from centre, front
  const swF = (s.mode === "march" || s.mode === "stroll") ? Math.sin(2 * Math.PI * phase) : 0;
  const frontHand = (sg: number): P2 => {
    const fwd = sg > 0 ? swF : -swF;
    return [300 + sg * (handOff - 6 * Math.max(0, fwd) + 4 * Math.max(0, -fwd)) * u,
      chin + 1.04 * HH - Math.abs(fwd) * 9 * u];
  };
  if (!side) return { handR: frontHand(1), handL: frontHand(-1) };
  const ang = (s.mode === "march" || s.mode === "stroll")
    ? (-30 * Math.PI / 180) * Math.cos(2 * Math.PI * phase) : 0; // near arm vs near foot
  const Sx = 300 + 4 * u, Sy = chin + 0.14 * HH, aLen = 0.95 * HH;
  const ex = Sx + Math.sin(ang) * aLen * 0.5, ey = Sy + Math.cos(ang) * aLen * 0.5;
  const a2 = ang + (16 * Math.PI / 180) * Math.sign(ang || 1);
  const handR: P2 = [ex + Math.sin(a2) * aLen * 0.5, ey + Math.cos(a2) * aLen * 0.5];
  return { handR, handL: [handR[0] - 18 * u, handR[1] - 4 * u] };
};
/** design-space grip point of the staged prop for a spec (QA / checkHeld audits) */
export const heldGripDesign = (s: CharSpec): P2 => {
  const e = CAST[s.id], phase = ((s.phase ?? 0) % 1 + 1) % 1;
  const { handR, handL } = handPositions(e, s, landmarks(e, s, phase), phase);
  return (!s.side && s.wave !== undefined) ? handL : handR;
};

function overlay(p: Pen, e: CastEntry, s: CharSpec, L: LM, phase = 0) {
  const side = !!s.side, { hx, hc, chin, torsoBot, hipY, HH, u } = L;
  const d = e.detail, hair = d.hair, beardC = d.beard ?? hair;
  p.rot = L.rot;
  const { handR, handL } = handPositions(e, s, L, phase);

  const drawBeard = (len: number, col: string, streaks: string | null) => {
    if (!side) {
      const pts: P2[] = [
        [hx - 46 * u, hc - 2 * u], [hx - 45 * u, hc + 26 * u], [hx - 34 * u, chin + len * 0.55],
        [hx - 14 * u, chin + len], [hx + 6 * u, chin + len * 1.08], [hx + 26 * u, chin + len * 0.8],
        [hx + 42 * u, hc + 30 * u], [hx + 46 * u, hc - 2 * u], [hx + 30 * u, hc + 16 * u],
        [hx + 14 * u, hc + 30 * u], [hx - 12 * u, hc + 30 * u], [hx - 30 * u, hc + 16 * u],
      ];
      p.poly(pts, col, 5 * u);
      for (let i = -2; i <= 2; i++)
        p.stroke([[hx + i * 13 * u, hc + 34 * u], [hx + i * 10 * u, chin + len * (0.72 + 0.08 * Math.abs(i))]], 2 * u, shade(col, 0.72));
      if (streaks) for (let i = -2; i <= 2; i++)
        p.stroke([[hx + i * 15 * u + 5 * u, hc + 30 * u], [hx + i * 11 * u + 4 * u, chin + len * 0.85]], 2.6 * u, streaks);
      // moustache shelf over the mouth line, mouth itself stays clear below it
      for (const sg of [-1, 1]) p.stroke([[hx + sg * 2 * u, hc + 13 * u], [hx + sg * 17 * u, hc + 16 * u]], 5 * u, col);
    } else {
      const pts: P2[] = [
        [hx + 2 * u, hc + 4 * u], [hx + 34 * u, hc + 10 * u], [hx + 44 * u, hc + 28 * u],
        [hx + 38 * u, chin + len * 0.55], [hx + 26 * u, chin + len], [hx + 14 * u, chin + len * 0.5],
        [hx + 6 * u, hc + 36 * u], [hx + 20 * u, hc + 29 * u], [hx + 32 * u, hc + 25 * u],
      ];
      p.poly(pts, col, 5 * u);
      for (let i = 0; i < 3; i++)
        p.stroke([[hx + (18 + i * 8) * u, hc + 34 * u], [hx + (20 + i * 6) * u, chin + len * 0.8]], 2 * u, shade(col, 0.72));
      if (streaks) p.stroke([[hx + 30 * u, hc + 30 * u], [hx + 28 * u, chin + len * 0.9]], 2.6 * u, streaks);
      p.stroke([[hx + 40 * u, hc + 14 * u], [hx + 24 * u, hc + 17 * u]], 5 * u, col);
    }
  };

  const drawBraid = (x0: number, y0: number, n: number, dir: number) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + dir * Math.sin(i * 0.9) * 4 * u, y = y0 + i * 13 * u;
      blob(p, x, y, 10 * u, 8 * u, i % 2 ? shade(hair, 0.82) : hair, 3.5 * u);
    }
    const ty = y0 + n * 13 * u;
    p.poly([[x0 - 9 * u, ty], [x0 + 9 * u, ty], [x0, ty + 12 * u]], d.accent, 3 * u); // ribbon tie
  };
  const bow = (x: number, y: number, col: string) => {
    p.poly([[x, y], [x - 14 * u, y - 8 * u], [x - 14 * u, y + 8 * u]], col, 3 * u);
    p.poly([[x, y], [x + 14 * u, y - 8 * u], [x + 14 * u, y + 8 * u]], col, 3 * u);
    p.dot(x, y, 4 * u, shade(col, 0.75));
  };
  const glasses = (square: boolean, col: string) => {
    if (!side) {
      for (const sg of [-1, 1]) {
        const x = hx + sg * 13 * u;
        if (square) rect(p, x - 12 * u, hc - 11 * u, 24 * u, 22 * u, "rgba(255,255,255,0.14)", 3 * u);
        else p.ell(x, hc + 1 * u, 12.5 * u, 11.5 * u, "rgba(255,255,255,0.14)", 3 * u);
        p.stroke([[x + sg * 11 * u, hc - 3 * u], [hx + sg * 44 * u, hc - 6 * u]], 2.6 * u, col);
      }
      p.stroke([[hx - 2 * u, hc - 3 * u], [hx + 2 * u, hc - 3 * u]], 3 * u, col);
    } else {
      const x = hx + 27 * u;
      if (square) rect(p, x - 12 * u, hc - 11 * u, 24 * u, 22 * u, "rgba(255,255,255,0.14)", 3 * u);
      else p.ell(x, hc + 1 * u, 12.5 * u, 11.5 * u, "rgba(255,255,255,0.14)", 3 * u);
      p.stroke([[x - 11 * u, hc - 3 * u], [hx - 34 * u, hc - 7 * u]], 2.6 * u, col);
    }
  };
  const satchel = (school: boolean) => {
    const bx = side ? 300 - 52 * u : 300 - 78 * u, by = torsoBot - 34 * u, bw = 52 * u, bh = 44 * u;
    p.band(side ? [[hx + 18 * u, chin + 8 * u], [bx + bw / 2, by + 6 * u]]
      : [[300 + 34 * u, chin + 6 * u], [bx + bw / 2, by + 4 * u]], shade(d.accent, 0.8), 9 * u, 2 * u);
    if (!school) for (let i = 0; i < 3; i++) // letters/stones peeking out of the top
      p.poly([[bx + (6 + i * 15) * u, by + 2 * u], [bx + (20 + i * 15) * u, by - (8 + (i % 2) * 6) * u],
        [bx + (30 + i * 15) * u, by + 3 * u]], i === 1 ? "#c9b896" : "#f7f2e2", 3 * u);
    rect(p, bx, by, bw, bh, d.accent, 5 * u);
    p.poly([[bx, by], [bx + bw, by], [bx + bw - 6 * u, by + 20 * u], [bx + 6 * u, by + 20 * u]], shade(d.accent, 0.78), 4 * u);
    rect(p, bx + bw / 2 - 6 * u, by + 16 * u, 12 * u, 10 * u, "#e8c45a", 3 * u); // buckle
    if (school) p.dot(bx + bw / 2, by + 34 * u, 5 * u, d.accent2);
  };
  const apron = (canvas: boolean) => {
    const col = canvas ? "#b09a72" : d.accent;
    if (!side) {
      p.poly([[300 - 26 * u, chin + 14 * u], [300 + 26 * u, chin + 14 * u], [300 + 38 * u, torsoBot + 62 * u],
        [300 - 38 * u, torsoBot + 62 * u]], col, 5 * u);
      p.band([[300 - 26 * u, chin + 16 * u], [300 - 40 * u, chin - 2 * u]], col, 7 * u, 2 * u);
      p.band([[300 + 26 * u, chin + 16 * u], [300 + 40 * u, chin - 2 * u]], col, 7 * u, 2 * u);
      rect(p, 300 - 16 * u, torsoBot - 6 * u, 32 * u, 26 * u, shade(col, 0.92), 3.5 * u); // pocket
      p.stroke([[300 - 38 * u, torsoBot + 62 * u], [300 + 38 * u, torsoBot + 62 * u]], 3 * u, shade(col, 0.7));
      if (canvas) { // stone dust + a trowel handle in the pocket
        p.stroke([[300 + 8 * u, torsoBot - 4 * u], [300 + 14 * u, torsoBot - 20 * u]], 5 * u, "#8a5a34");
        for (let i = 0; i < 6; i++) p.dot(300 + (i * 23 % 61 - 30) * u, chin + (40 + i * 17 % 70) * u, 2.4 * u, "#8d8578");
      }
    } else {
      p.poly([[300 + 8 * u, chin + 18 * u], [300 + 30 * u, chin + 26 * u], [300 + 34 * u, torsoBot + 34 * u],
        [300 + 12 * u, torsoBot + 34 * u]], col, 5 * u);
      rect(p, 300 + 16 * u, torsoBot - 16 * u, 16 * u, 20 * u, shade(col, 0.92), 3.5 * u);
    }
  };
  const cane = (thin: boolean) => {
    const top: P2 = side ? [hx + 52 * u, chin + 0.78 * HH] : [300 + 58 * u, chin + 0.92 * HH];
    const foot: P2 = side ? [hx + 74 * u, 968] : [300 + 82 * u, 968];
    p.line([top, foot], thin ? "#2c2620" : d.accent, thin ? 4.5 * u : 6.5 * u);
    p.arc(top[0] - 8 * u, top[1] - 2 * u, 9 * u, 9 * u, 180, 400, thin ? 4.5 * u : 6.5 * u, thin ? "#2c2620" : d.accent);
    if (!thin) for (let i = 1; i < 4; i++) { // knobbly knots
      const t = i / 4; p.dot(top[0] + (foot[0] - top[0]) * t, top[1] + (foot[1] - top[1]) * t, 3.4 * u, shade(d.accent, 0.7));
    }
    p.dot(top[0], top[1] + 4 * u, 5.5 * u); // gripping hand
  };
  const basket = (x: number, y: number, contents: "bread" | "flowers" | "stones") => {
    p.arc(x, y, 26 * u, 20 * u, 180, 360, 4.5 * u, "#8a6238");
    if (contents === "bread") { blob(p, x - 10 * u, y - 4 * u, 18 * u, 9 * u, "#d99a4e", 4 * u); blob(p, x + 13 * u, y - 6 * u, 15 * u, 8 * u, "#c9853c", 4 * u); }
    if (contents === "flowers") for (let i = 0; i < 5; i++) p.dot(x + (i - 2) * 11 * u, y - (6 + (i % 2) * 7) * u, 5 * u, ["#e86a9a", "#f2c531", "#c23b2e", "#9a7fc2", "#ffffff"][i]);
    if (contents === "stones") for (let i = 0; i < 4; i++) blob(p, x + (i - 1.5) * 13 * u, y - 4 * u, 9 * u, 7 * u, ["#a89a86", "#8d8578", "#b8a88e", "#97876e"][i], 3.5 * u);
    p.poly([[x - 30 * u, y], [x + 30 * u, y], [x + 23 * u, y + 34 * u], [x - 23 * u, y + 34 * u]], "#a87a44", 5 * u);
    for (let i = 0; i < 3; i++) p.stroke([[x - (28 - i * 2) * u, y + (9 + i * 9) * u], [x + (28 - i * 2) * u, y + (9 + i * 9) * u]], 2.4 * u, "#7a5527");
    for (let i = -2; i <= 2; i++) p.stroke([[x + i * 12 * u, y + 2 * u], [x + i * 9.5 * u, y + 32 * u]], 2.4 * u, "#7a5527");
  };

  // bridge bodySide has no dress: give dress outfits a side skirt panel over the hips/legs
  if (side && e.outfit.dress) {
    p.poly([[300 - 30 * u, chin + 30 * u], [300 + 32 * u, chin + 36 * u],
      [300 + 44 * u, 892], [300 - 42 * u, 892]], e.outfit.dress, 5 * u);
    p.stroke([[300 - 42 * u, 884], [300 + 44 * u, 884]], 3.4 * u, shade(e.outfit.dress, 0.72));
  }

  for (const a of e.accessories) {
    switch (a) {
    case "beardFull": drawBeard(34 * u, beardC, null); break;
    case "beardGrey": drawBeard(40 * u, beardC, "#cfc8b8"); break;
    case "beardWhite": drawBeard(58 * u, beardC, "#d8d2c4"); break;
    case "beardShort": drawBeard(14 * u, beardC, null); break;
    case "moustacheHandlebar":
      for (const sg of side ? [1] : [-1, 1]) {
        p.stroke([[hx + (side ? 40 : sg * 3) * u, hc + 13 * u], [hx + (side ? 22 : sg * 24) * u, hc + 15 * u],
          [hx + (side ? 14 : sg * 30) * u, hc + 8 * u]], 6 * u, hair);
        p.arc(hx + (side ? 13 : sg * 31) * u, hc + 6 * u, 5 * u, 5 * u, sg > 0 ? 90 : 270, sg > 0 ? 330 : 90, 4 * u, hair);
      } break;
    case "moustacheThin":
      for (const sg of side ? [1] : [-1, 1])
        p.stroke([[hx + (side ? 40 : sg * 2) * u, hc + 13 * u], [hx + (side ? 26 : sg * 16) * u, hc + 15 * u]], 3.6 * u, hair);
      break;
    case "bunLow": {
      const x = side ? hx - 40 * u : hx + 34 * u, y = side ? hc - 26 * u : L.crown + 8 * u;
      blob(p, x, y, 17 * u, 15 * u, hair, 5 * u);
      p.arc(x, y, 10 * u, 8 * u, 200, 420, 2.6 * u, shade(hair, 0.65));
      p.dot(x + 8 * u, y - 10 * u, 4 * u, d.accent2);
    } break;
    case "bunHigh": {
      const x = side ? hx - 14 * u : hx, y = L.crown - 8 * u;
      blob(p, x, y, 15 * u, 14 * u, hair, 5 * u);
      p.stroke([[x - 16 * u, y - 12 * u], [x + 18 * u, y + 8 * u]], 4 * u, "#f2c531"); // pencil through the bun
      p.poly([[x + 18 * u, y + 8 * u], [x + 24 * u, y + 11 * u], [x + 17 * u, y + 13 * u]], "#e8c39a", 2.5 * u);
    } break;
    case "braidShoulder": drawBraid(side ? hx - 34 * u : hx + 40 * u, chin - 6 * u, 6, side ? -1 : 1); break;
    case "pigtails":
      if (!side) for (const sg of [-1, 1]) { drawBraid(hx + sg * 46 * u, hc + 6 * u, 4, sg); bow(hx + sg * 44 * u, hc - 8 * u, d.accent); }
      else { drawBraid(hx - 40 * u, hc + 4 * u, 4, -1); bow(hx - 38 * u, hc - 12 * u, d.accent); }
      break;
    case "longHair":
      if (!side) for (const sg of [-1, 1])
        p.poly([[hx + sg * 40 * u, L.crown + 26 * u], [hx + sg * 52 * u, hc + 20 * u], [hx + sg * 48 * u, chin + 44 * u],
          [hx + sg * 38 * u, chin + 30 * u], [hx + sg * 40 * u, hc + 10 * u]], hair, 4.5 * u);
      else p.poly([[hx - 44 * u, L.crown + 30 * u], [hx - 30 * u, L.crown + 16 * u], [hx - 26 * u, chin + 46 * u],
        [hx - 46 * u, chin + 34 * u]], hair, 4.5 * u);
      break;
    case "afro": {
      const cxA = side ? hx - 8 * u : hx;
      for (let i = 0; i < 9; i++) {
        const ang = Math.PI * (0.95 + i * 0.14), r = 46 * u;
        blob(p, cxA + Math.cos(ang) * r, hc - 6 * u + Math.sin(ang) * r * 0.92, 21 * u, 20 * u, i % 2 ? shade(hair, 1.35) : hair, 4 * u);
      }
      blob(p, cxA, L.crown - 16 * u, 30 * u, 24 * u, hair, 4 * u);
    } break;
    case "ponytail": {
      const x0 = side ? hx - 30 * u : hx + 36 * u;
      p.line([[x0, L.crown + 14 * u], [x0 + (side ? -26 : 22) * u, hc + 26 * u],
        [x0 + (side ? -20 : 16) * u, chin + 52 * u]], hair, 17 * u);
      p.dot(x0, L.crown + 12 * u, 6 * u, d.accent);
    } break;
    case "baldFringe":
      for (const sg of side ? [-1] : [-1, 1]) {
        blob(p, hx + sg * 43 * u, hc + 8 * u, 10 * u, 20 * u, hair, 4 * u);
        p.arc(hx + sg * 30 * u, L.crown + 22 * u, 18 * u, 12 * u, sg > 0 ? 300 : 180, sg > 0 ? 360 : 240, 3 * u, hair);
      }
      p.ell(hx - 14 * u, L.crown + 18 * u, 12 * u, 6 * u, "rgba(255,255,255,0.5)", 0); // bald shine
      break;
    case "satchel": satchel(e.id === "boy"); break;
    case "apron": apron(false); break;
    case "apronCanvas": apron(true); break;
    case "shawl":
      if (!side) {
        p.poly([[300 - 52 * u, chin + 2 * u], [300 + 52 * u, chin + 2 * u], [300, torsoBot + 30 * u]], d.accent, 5 * u);
        for (let i = -2; i <= 2; i++) p.dot(300 + i * 20 * u, chin + (34 + Math.abs(i) * -6) * u + 26 * u, 3.4 * u, "#f0e4cc");
        for (let i = -4; i <= 4; i++) p.stroke([[300 + i * 11 * u, torsoBot + 18 * u - Math.abs(i) * 8 * u],
          [300 + i * 11 * u, torsoBot + 34 * u - Math.abs(i) * 8 * u]], 3 * u, shade(d.accent, 0.7)); // fringe
      } else p.poly([[hx - 34 * u, chin], [hx + 30 * u, chin + 8 * u], [300 - 6 * u, torsoBot + 26 * u]], d.accent, 5 * u);
      break;
    case "bonnetRibbon":
      p.arc(hx + (side ? 6 : 0) * u, L.crown + 16 * u, 50 * u, 20 * u, 195, 345, 9 * u, d.accent);
      bow(side ? hx - 40 * u : hx - 44 * u, chin - 14 * u, d.accent);
      p.stroke([[side ? hx - 40 * u : hx - 44 * u, chin - 8 * u], [side ? hx - 34 * u : hx - 38 * u, chin + 26 * u]], 5 * u, d.accent);
      break;
    case "toque": {
      const cxT = side ? hx - 4 * u : hx;
      blob(p, cxT - 26 * u, L.crown + 6 * u, 24 * u, 20 * u, "#ffffff", 5 * u);
      blob(p, cxT + 26 * u, L.crown + 6 * u, 24 * u, 20 * u, "#ffffff", 5 * u);
      blob(p, cxT, L.crown - 14 * u, 30 * u, 24 * u, "#ffffff", 5 * u);
      rect(p, cxT - 40 * u, L.crown + 18 * u, 80 * u, 14 * u, "#f2ead8", 4 * u);
    } break;
    case "capBackwards":
      if (!side) p.poly([[hx - 44 * u, hc - 22 * u], [hx - 72 * u, hc - 14 * u], [hx - 44 * u, hc - 6 * u]], shade(d.accent, 0.85), 4 * u);
      else p.poly([[hx - 38 * u, hc - 24 * u], [hx - 76 * u, hc - 16 * u], [hx - 38 * u, hc - 8 * u]], shade(d.accent, 0.85), 4 * u);
      break;
    case "sashTricolore": {
      const cols = ["#2e4a9a", "#f4f1ea", "#c23b2e"];
      cols.forEach((c, i) => {
        const off = (i - 1) * 11 * u;
        if (!side) p.band([[300 - 44 * u + off, chin + 12 * u], [300 + 40 * u + off, torsoBot - 14 * u]], c, 10 * u, 1.6 * u);
        else p.band([[300 - 24 * u + off, chin + 14 * u], [300 + 28 * u + off, torsoBot - 16 * u]], c, 10 * u, 1.6 * u);
      });
      const rx = side ? 300 + 22 * u : 300 - 40 * u, ry = chin + 20 * u;
      for (let i = 0; i < 3; i++) p.ell(rx, ry, (11 - i * 3.5) * u, (11 - i * 3.5) * u, cols[2 - i], 2.5 * u); // rosette
    } break;
    case "glassesRound": glasses(false, "#b8860b"); break;
    case "glassesSquare": glasses(true, "#3a3642"); break;
    case "pinceNez":
      glasses(false, "#6a5a2e");
      p.stroke([[hx + (side ? 14 : -15) * u, hc + 14 * u], [hx + (side ? 2 : -32) * u, chin + 34 * u]], 2.4 * u, "#6a5a2e");
      break;
    case "priestCollar":
      rect(p, (side ? hx + 8 : hx - 13) * 1, chin - 6 * u, side ? 22 * u : 26 * u, 14 * u, "#ffffff", 4 * u);
      break;
    case "crossChain": {
      const cxC = side ? hx + 24 * u : 300;
      p.arc(cxC, chin + 6 * u, 20 * u, 30 * u, 15, 165, 2.6 * u, d.accent2);
      const cyC = chin + 38 * u;
      rect(p, cxC - 3 * u, cyC - 12 * u, 6 * u, 26 * u, d.accent2, 2.5 * u);
      rect(p, cxC - 9 * u, cyC - 5 * u, 18 * u, 6 * u, d.accent2, 2.5 * u);
    } break;
    case "cane": cane(false); break;
    case "caneThin": cane(true); break;
    case "basketHip": basket(side ? 300 - 56 * u : 300 + 66 * u, torsoBot + 6 * u, "bread"); break;
    case "toteBag": {
      const bx = side ? 300 - 62 * u : 300 + 52 * u, by = torsoBot - 2 * u;
      p.arc(bx + 24 * u, by, 18 * u, 22 * u, 180, 360, 4 * u, shade(d.accent2, 0.8));
      rect(p, bx, by, 48 * u, 52 * u, d.accent2, 5 * u);
      // palace print: towers + arch
      p.poly([[bx + 10 * u, by + 40 * u], [bx + 16 * u, by + 16 * u], [bx + 22 * u, by + 40 * u]], "#8a6a4a", 2.5 * u);
      p.poly([[bx + 26 * u, by + 40 * u], [bx + 33 * u, by + 10 * u], [bx + 40 * u, by + 40 * u]], "#a87a44", 2.5 * u);
      p.arc(bx + 24 * u, by + 40 * u, 8 * u, 10 * u, 180, 360, 3 * u, "#6a4a2e");
    } break;
    case "backpackStraps":
      if (!side) for (const sg of [-1, 1]) {
        p.band([[300 + sg * 34 * u, chin + 8 * u], [300 + sg * 38 * u, torsoBot - 10 * u]], d.accent2, 11 * u, 2 * u);
        rect(p, 300 + sg * 38 * u - 7 * u, chin + 52 * u, 14 * u, 10 * u, "#26262c", 2.5 * u);
      } else rect(p, 300 - 58 * u, chin + 18 * u, 30 * u, 66 * u, d.accent2, 5 * u);
      break;
    case "cameraChest": {
      const cxC = side ? 300 + 30 * u : 300, cyC = chin + 58 * u;
      p.band([[hx - (side ? 6 : 30) * u, chin], [cxC - 16 * u, cyC - 14 * u]], "#26262c", 5 * u, 1.5 * u);
      p.band([[hx + (side ? 30 : 30) * u, chin], [cxC + 16 * u, cyC - 14 * u]], "#26262c", 5 * u, 1.5 * u);
      rect(p, cxC - 26 * u, cyC - 16 * u, 52 * u, 36 * u, d.accent, 5 * u);
      p.ell(cxC, cyC + 2 * u, 13 * u, 13 * u, "#3a4a6a", 4 * u);
      p.ell(cxC, cyC + 2 * u, 6.5 * u, 6.5 * u, "#9fd4ff", 2.5 * u);
      p.dot(cxC + 19 * u, cyC - 9 * u, 3.5 * u, "#f2c531");
      rect(p, cxC - 20 * u, cyC - 24 * u, 16 * u, 9 * u, shade(d.accent, 1.3), 3 * u);
    } break;
    case "phoneUp": {
      const px = side ? hx + 58 * u : 300 + 62 * u, py = chin - 34 * u;
      p.stroke([side ? [hx + 30 * u, chin + 30 * u] : [300 + 44 * u, chin + 34 * u], [px, py + 26 * u]], 11 * u, e.outfit.jacket);
      rect(p, px - 13 * u, py - 26 * u, 26 * u, 48 * u, d.accent, 4.5 * u);
      rect(p, px - 9 * u, py - 21 * u, 18 * u, 34 * u, "#bfe3ff", 2 * u);
      p.poly([[px - 6 * u, py + 8 * u], [px, py - 8 * u], [px + 6 * u, py + 8 * u]], "#8a6a4a", 2 * u); // palace on screen
      p.dot(px, py + 17 * u, 2.6 * u, "#f4f1ea");
    } break;
    case "headphones": {
      const cxH = side ? hx + 10 * u : 300;
      p.arc(cxH, chin + 2 * u, 30 * u, 24 * u, 10, 170, 6 * u, d.accent2);
      for (const sg of side ? [1] : [-1, 1]) blob(p, cxH + sg * 29 * u, chin + 16 * u, 9 * u, 12 * u, d.accent2, 4 * u);
    } break;
    case "hoodie":
      if (!side) {
        p.poly([[300 - 30 * u, chin + 4 * u], [300 + 30 * u, chin + 4 * u], [300 + 20 * u, chin + 30 * u], [300 - 20 * u, chin + 30 * u]], shade(e.outfit.jacket, 0.82), 4 * u);
        for (const sg of [-1, 1]) p.stroke([[300 + sg * 10 * u, chin + 26 * u], [300 + sg * 12 * u, chin + 48 * u]], 3.4 * u, "#f4f1ea");
        p.poly([[300 - 26 * u, torsoBot - 44 * u], [300 + 26 * u, torsoBot - 44 * u], [300 + 18 * u, torsoBot - 8 * u], [300 - 18 * u, torsoBot - 8 * u]], shade(e.outfit.jacket, 0.88), 4 * u);
      } else blob(p, hx - 34 * u, chin + 14 * u, 16 * u, 20 * u, shade(e.outfit.jacket, 0.82), 4 * u);
      break;
    case "pufferQuilt":
      for (let i = 0; i < 3; i++) {
        const y = chin + (34 + i * 30) * u;
        p.arc(300, y, (side ? 34 : 46) * u, 12 * u, 15, 165, 3.4 * u, shade(e.outfit.jacket, 0.72));
      }
      p.stroke([[side ? 300 + 30 * u : 300, chin + 12 * u], [side ? 300 + 32 * u : 300, torsoBot - 6 * u]], 3.4 * u, shade(e.outfit.jacket, 0.65));
      break;
    case "skirt":
      p.poly([[300 - 34 * u, torsoBot - 26 * u], [300 + 34 * u, torsoBot - 26 * u],
        [300 + (side ? 30 : 52) * u, torsoBot + 52 * u], [300 - (side ? 34 : 52) * u, torsoBot + 52 * u]], d.accent, 5 * u);
      for (let i = -2; i <= 2; i++) p.stroke([[300 + i * 13 * u, torsoBot - 20 * u], [300 + i * 19 * u, torsoBot + 48 * u]], 2.6 * u, shade(d.accent, 0.78));
      break;
    case "shorts": {
      const skinC = e.outfit.skin ?? "#f5c9a0";
      if (!side) for (const sg of [-1, 1]) {
        p.stroke([[300 + sg * 20 * u, torsoBot + 44 * u], [300 + sg * 22 * u, 958]], 12 * u, skinC); // bare legs
        p.poly([[300 + sg * 4 * u, torsoBot - 16 * u], [300 + sg * 34 * u, torsoBot - 16 * u],
          [300 + sg * 32 * u, torsoBot + 48 * u], [300 + sg * 6 * u, torsoBot + 48 * u]], d.accent2, 4.5 * u);
        p.stroke([[300 + sg * 6 * u, torsoBot + 40 * u], [300 + sg * 32 * u, torsoBot + 40 * u]], 3.4 * u, "#f4f1ea");
      } else {
        if ((s.mode ?? "stand") === "stand")
          p.stroke([[300 + 6 * u, torsoBot + 44 * u], [300 + 10 * u, 958]], 12 * u, skinC);
        p.poly([[300 - 24 * u, torsoBot - 16 * u], [300 + 28 * u, torsoBot - 16 * u],
          [300 + 26 * u, torsoBot + 48 * u], [300 - 20 * u, torsoBot + 48 * u]], d.accent2, 4.5 * u);
      }
    } break;
    case "patches":
      rect(p, (side ? 300 - 26 : 300 - 42) * 1, chin + 44 * u, 20 * u, 18 * u, "#8c3b2e", 3 * u);
      rect(p, (side ? 300 + 8 : 300 + 24) * 1, torsoBot - 52 * u, 18 * u, 16 * u, "#3f6b4f", 3 * u);
      for (let i = 0; i < 4; i++) p.dot((side ? 300 - 22 : 300 - 38) + i * 5 * u, chin + 47 * u, 1.4 * u, "#f0e4cc");
      break;
    case "flourDust":
      for (let i = 0; i < 14; i++)
        p.dot(300 + ((i * 37) % 81 - 40) * u, chin + (26 + (i * 29) % 96) * u, (2 + (i % 3)) * u, "rgba(255,255,255,0.85)");
      p.dot(hx - (side ? -30 : 30) * u, hc + 16 * u, 4 * u, "rgba(255,255,255,0.9)"); // flour on cheek
      break;
    case "freckles":
      for (let i = 0; i < 7; i++)
        p.dot(hx + (side ? 18 + (i % 3) * 7 : (i - 3) * 7) * u, hc + (10 + (i % 2) * 4) * u, 1.7 * u, "#8a5638");
      break;
    case "wrinkles":
      for (let i = 0; i < 3; i++) p.arc(hx + (side ? 22 : 0) * u, hc - (26 - i * 7) * u, (side ? 16 : 30) * u, 8 * u, 200, 340, 2.4 * u, "rgba(90,60,40,0.55)");
      for (const sg of side ? [1] : [-1, 1]) p.stroke([[hx + sg * (side ? 38 : 24) * u, hc + 2 * u], [hx + sg * (side ? 44 : 32) * u, hc - 3 * u]], 2.2 * u, "rgba(90,60,40,0.55)");
      break;
    case "neckerchief": {
      const cxN = side ? hx + 22 * u : 300;
      p.poly([[cxN - 20 * u, chin + 2 * u], [cxN + 20 * u, chin + 2 * u], [cxN, chin + 34 * u]], d.accent2, 4 * u);
      p.dot(cxN, chin + 6 * u, 5 * u, shade(d.accent2, 0.75));
    } break;
    case "scarf": {
      const cxS = side ? hx + 16 * u : 300;
      p.arc(cxS, chin + 4 * u, 30 * u, 16 * u, 0, 180, 13 * u, d.accent2);
      p.poly([[cxS + (side ? 8 : 14) * u, chin + 14 * u], [cxS + (side ? 24 : 30) * u, chin + 14 * u],
        [cxS + (side ? 20 : 26) * u, chin + 58 * u], [cxS + (side ? 6 : 12) * u, chin + 54 * u]], shade(d.accent2, 0.9), 4 * u);
      for (let i = 0; i < 3; i++) p.stroke([[cxS + (side ? 8 : 14) * u + i * 6 * u, chin + 54 * u], [cxS + (side ? 8 : 14) * u + i * 6 * u, chin + 64 * u]], 2.6 * u, shade(d.accent2, 0.7));
    } break;
    case "brooch": {
      const bx = side ? 300 + 26 * u : 300 - 30 * u, by = chin + 34 * u;
      p.ell(bx, by, 7 * u, 7 * u, d.accent2, 3 * u); p.dot(bx, by, 3 * u, "#c23b2e");
    } break;
    case "keysWaist": {
      const kx = side ? 300 - 34 * u : 300 + 38 * u, ky = torsoBot - 18 * u;
      p.ell(kx, ky, 8 * u, 8 * u, null, 3 * u);
      for (let i = 0; i < 3; i++) {
        const x = kx + (i - 1) * 8 * u;
        p.stroke([[x, ky + 6 * u], [x, ky + 24 * u]], 3.4 * u, "#b8860b");
        p.stroke([[x, ky + 20 * u], [x + 6 * u, ky + 20 * u]], 3 * u, "#b8860b");
      }
    } break;
    case "medalChain": {
      const cxM = side ? 300 + 26 * u : 300 + 30 * u;
      p.arc(cxM, chin + 30 * u, 14 * u, 20 * u, 10, 170, 2.6 * u, "#e8c45a");
      p.ell(cxM, chin + 54 * u, 8 * u, 8 * u, "#e8c45a", 3 * u);
      p.dot(cxM, chin + 54 * u, 3.4 * u, "#c23b2e");
    } break;
    case "shirtTie": {
      const cxT = side ? hx + 26 * u : 300;
      p.poly([[cxT - 16 * u, chin + 2 * u], [cxT + 16 * u, chin + 2 * u], [cxT, chin + 40 * u]], "#f7f2e2", 4 * u);
      p.poly([[cxT - 5 * u, chin + 8 * u], [cxT + 5 * u, chin + 8 * u], [cxT + 3 * u, chin + 52 * u], [cxT - 3 * u, chin + 52 * u]], "#7a2e3a", 3 * u);
    } break;
    case "bookChest": {
      const bx = side ? 300 + 16 * u : 300 - 6 * u, by = chin + 46 * u;
      rect(p, bx, by, 46 * u, 58 * u, d.accent, 5 * u);
      rect(p, bx + 6 * u, by + 6 * u, 34 * u, 46 * u, "#f7f2e2", 3 * u);
      p.stroke([[bx + 23 * u, by + 6 * u], [bx + 23 * u, by + 52 * u]], 2.6 * u, "#c9b896");
      p.dot(bx + 23 * u, by + 25 * u, 6 * u, d.accent2);
      p.dot(bx + 4 * u, by + 52 * u, 5.5 * u);
    } break;
    case "dressHem":
      for (let i = -4; i <= 4; i++) {
        if (side && (i < -1 || i > 2)) continue;
        p.dot(300 + i * (side ? 13 : 20) * u, 880 - Math.abs(i) * 6 * u, 3.6 * u, "rgba(255,255,255,0.75)");
      }
      p.arc(300 + (side ? 6 * u : 0), 852, side ? 34 * u : 96 * u, 26 * u, 15, 165, 3.4 * u, "rgba(255,255,255,0.6)");
      break;
    case "sneakerStripes":
      if (side && (s.mode ?? "stand") !== "stand") break;
      for (const sg of side ? [1] : [-1, 1]) {
        const fx = side ? 300 + 14 * u : 300 + sg * 26 * u;
        p.stroke([[fx - 8 * u, 962], [fx + 14 * u, 962]], 4 * u, d.accent2 === "#f0e4cc" ? "#e86a9a" : d.accent2);
      } break;
    case "jeansCuffs":
      if (side && (s.mode ?? "stand") !== "stand") break;
      for (const sg of side ? [1] : [-1, 1])
        rect(p, side ? 300 - 4 * u : 300 + sg * 22 * u - 12 * u, 918, 24 * u, 16 * u, shade(e.outfit.pants, 1.35), 3.5 * u);
      break;
    case "watchChain":
      p.arc(side ? 300 + 20 * u : 300 + 26 * u, torsoBot - 44 * u, 18 * u, 16 * u, 0, 180, 2.8 * u, "#e8c45a");
      p.ell(side ? 300 + 36 * u : 300 + 42 * u, torsoBot - 40 * u, 6 * u, 6 * u, "#e8c45a", 2.5 * u);
      break;
    case "scrollHand": {
      const [sx, sy] = handL;
      p.line([[sx - 26 * u, sy + 16 * u], [sx + 22 * u, sy - 14 * u]], "#f7f2e2", 15 * u);
      p.ell(sx + 24 * u, sy - 15 * u, 8 * u, 8 * u, "#e8dcc0", 3.5 * u);
      p.band([[sx - 4 * u, sy + 8 * u], [sx + 2 * u, sy - 6 * u]], "#c23b2e", 6 * u, 1.5 * u);
      p.dot(sx, sy, 5.5 * u);
    } break;
    }
  }

  // ---- coat pocket + reaching hand (macro-insert readable, QA f249/f250):
  // big flap pocket on the near hip, cream stitching, brass button; the watch
  // chain already arcs into it. When pocket>0 the near arm is redrawn as a
  // thick outlined sleeve carrying the swirl stone to the pocket mouth, then
  // the stone peeks out of the pocket. Plum ink outlines throughout.
  // ROUND 4 (orb): NO halo/glow disc behind the stone here — the old
  // alpha-0.35 r24u beige dot (diam 48u = 1.33x the 36u-wide stone) washed
  // hand+spiral+pocket into one translucent gola at insert distance, on top
  // of the 3D insert glow in scene.tsx. Stone reads by its own pale-green
  // fill, thick ink outline and dark spiral; pocket mouth is an explicit
  // dark slit under the flap so the insert target is unambiguous. ----
  if (e.accessories.includes("coatPocket")) {
    const k = Math.max(0, Math.min(1, s.pocket ?? 0));
    const px0 = side ? 300 + 3 * u : 300 + 15 * u, pw = (side ? 27 : 27) * u;
    const py0 = torsoBot - 40 * u, ph = 58 * u;
    const coat = (s.outfit ?? e.outfit).jacket;
    p.poly([[px0, py0], [px0 + pw, py0 - 3 * u], [px0 + pw - 3 * u, py0 + ph], [px0 + 3 * u, py0 + ph]],
      shade(coat, 1.45), 5.5 * u); // lighter than coat so it reads at macro distance
    p.poly([[px0 - 2 * u, py0 - 4 * u], [px0 + pw + 2 * u, py0 - 7 * u], [px0 + pw - 1 * u, py0 + 13 * u],
      [px0 + 1 * u, py0 + 15 * u]], shade(coat, 0.78), 5 * u); // flap
    for (let i = 0; i < 5; i++) // cream stitch dashes down both seams
      for (const sx of [px0 + 5 * u, px0 + pw - 5 * u])
        p.stroke([[sx, py0 + (18 + i * 8) * u], [sx, py0 + (23 + i * 8) * u]], 2.6 * u, "#f0e4cc");
    p.dot(px0 + pw / 2, py0 + 5 * u, 4.2 * u, "#e8c45a"); // brass flap button
    // explicit dark pocket-mouth slit along the flap's lower edge (was implicit)
    p.stroke([[px0 + 3 * u, py0 + 14 * u], [px0 + pw - 3 * u, py0 + 12 * u]], 4.5 * u, "#0a1428");
    const mouth: P2 = [px0 + pw / 2, py0 + 2 * u];
    if (k >= 0.85) { // stone deposited: swirl top peeking out of the pocket
      blob(p, mouth[0], mouth[1] - 5 * u, 16 * u, 11 * u, "#cfe3d2", 5.5 * u);
      p.arc(mouth[0] - 2 * u, mouth[1] - 7 * u, 9 * u, 5.5 * u, 180, 330, 3.6 * u, "#466f55");
    }
    if (k > 0.03) {
      const sm = k * k * (3 - 2 * k);
      const hand: P2 = [handR[0] + (mouth[0] - handR[0]) * sm, handR[1] + (mouth[1] - 6 * u - handR[1]) * sm];
      const sh: P2 = side ? [300 + 6 * u, chin + 0.14 * HH] : [300 + 40 * u, chin + 0.2 * HH];
      const el: P2 = [(sh[0] + hand[0]) / 2 + (side ? 16 : 22) * u, (sh[1] + hand[1]) / 2 + 10 * u];
      p.stroke([sh, el, hand], 15 * u); // plum ink sleeve outline (Pen default ink)
      p.stroke([sh, el, hand], 9.5 * u, shade(coat, 0.72));
      if (k < 0.85) { // the strange stone, big + pale-green in the hand on its way in (no halo — R4)
        blob(p, hand[0] + 9 * u, hand[1] - 9 * u, 18 * u, 14 * u, "#cfe3d2", 5.5 * u);
        p.arc(hand[0] + 7 * u, hand[1] - 11 * u, 10 * u, 6.5 * u, 180, 330, 3.6 * u, "#466f55");
      }
      p.dot(hand[0], hand[1], 7.5 * u); // ink-dot hand on the stone / pocket mouth
    }
  }

  // ---- staged hand prop (beat dressing, template scale, grip on the drawn hand;
  // when the right hand is waving the prop moves to the free left hand) ----
  const prop = s.prop ?? "none";
  const [px, py] = (!side && s.wave !== undefined) ? handL : handR;
  if (prop === "lantern") {
    const lx = px + 16 * u, ly = py + 34 * u;
    p.g.save(); p.g.globalAlpha = 0.28; p.dot(lx, ly, 52 * u, "#ffd76a"); p.g.restore();
    p.stroke([[px, py], [lx, ly - 34 * u]], 4 * u, "#2c2620");
    rect(p, lx - 17 * u, ly - 30 * u, 34 * u, 52 * u, "rgba(255,214,106,0.92)", 5 * u);
    p.poly([[lx - 20 * u, ly - 30 * u], [lx + 20 * u, ly - 30 * u], [lx, ly - 46 * u]], "#2c2620", 4 * u);
    blob(p, lx, ly - 2 * u, 7 * u, 13 * u, "#ff9a3c", 3 * u);
    p.dot(px, py, 5.5 * u);
  } else if (prop === "trowel") {
    p.stroke([[px, py], [px + 22 * u, py - 20 * u]], 7 * u, "#8a5a34");
    p.poly([[px + 20 * u, py - 34 * u], [px + 52 * u, py - 26 * u], [px + 24 * u, py - 10 * u]], "#9aa2ac", 4 * u);
    blob(p, px + 38 * u, py - 30 * u, 10 * u, 6 * u, "#b8a88e", 3 * u); // cement dollop
    p.dot(px, py, 5.5 * u);
  } else if (prop === "magazine") {
    const mx = side ? 300 + 34 * u : 300, my = chin + 62 * u;
    p.poly([[mx - 38 * u, my - 26 * u], [mx, my - 18 * u], [mx, my + 30 * u], [mx - 38 * u, my + 22 * u]], "#f7f2e2", 4.5 * u);
    p.poly([[mx + 38 * u, my - 26 * u], [mx, my - 18 * u], [mx, my + 30 * u], [mx + 38 * u, my + 22 * u]], "#efe6d0", 4.5 * u);
    p.poly([[mx - 28 * u, my + 12 * u], [mx - 18 * u, my - 14 * u], [mx - 8 * u, my + 12 * u]], "#2e4a9a", 2.5 * u); // temple picture
    p.arc(mx + 19 * u, my + 2 * u, 11 * u, 9 * u, 180, 380, 3.4 * u, "#3f8a8a"); // swan picture
    p.dot(mx + 27 * u, my - 8 * u, 3.4 * u, "#3f8a8a");
    for (let i = 0; i < 3; i++) p.stroke([[mx - 32 * u, my + (16 + i * 5) * u], [mx - 6 * u, my + (18 + i * 5) * u]], 2 * u, "#8d8578");
    p.dot(mx - 34 * u, my + 24 * u, 5.5 * u); p.dot(mx + 34 * u, my + 24 * u, 5.5 * u); // both hands
  } else if (prop === "basket") basket(px + 18 * u, py + 16 * u, "stones");
  else if (prop === "stone") {
    blob(p, px + 12 * u, py - 6 * u, 17 * u, 13 * u, "#a89a86", 4.5 * u);
    p.arc(px + 10 * u, py - 8 * u, 9 * u, 6 * u, 180, 330, 2.6 * u, "#7a6e5a"); // the strange swirl
    p.dot(px, py, 5.5 * u);
  } else if (prop === "letters") {
    for (let i = 0; i < 3; i++)
      rect(p, px - 6 * u + i * 5 * u, py - 30 * u - i * 6 * u, 38 * u, 24 * u, i === 1 ? "#efe6d0" : "#f7f2e2", 3.5 * u);
    p.dot(px + 26 * u, py - 34 * u, 4 * u, "#c23b2e");
    p.dot(px, py, 5.5 * u);
  } else if (prop === "bread") {
    blob(p, px + 14 * u, py - 8 * u, 30 * u, 14 * u, "#d99a4e", 5 * u);
    for (let i = -1; i <= 1; i++) p.stroke([[px + (14 + i * 14 - 5) * u, py - 18 * u], [px + (14 + i * 14 + 5) * u, py - 6 * u]], 3.4 * u, "#a86a2e");
    p.dot(px - 8 * u, py + 4 * u, 5.5 * u);
  } else if (prop === "book") {
    const bx = side ? 300 + 18 * u : 300 - 24 * u, by = chin + 44 * u;
    rect(p, bx, by, 48 * u, 60 * u, d.accent === "#f0e4cc" ? "#7a2e3a" : d.accent, 5 * u);
    rect(p, bx + 6 * u, by + 6 * u, 36 * u, 48 * u, "#f7f2e2", 3 * u);
    p.stroke([[bx + 24 * u, by + 6 * u], [bx + 24 * u, by + 54 * u]], 2.6 * u, "#c9b896");
    p.dot(bx + 24 * u, by + 26 * u, 6 * u, "#e8c45a");
  } else if (prop === "phone") {
    rect(p, px - 12 * u, py - 44 * u, 24 * u, 44 * u, "#26262c", 4.5 * u);
    rect(p, px - 8 * u, py - 39 * u, 16 * u, 30 * u, "#bfe3ff", 2 * u);
    p.dot(px, py + 2 * u, 5.5 * u);
  } else if (prop === "camera") {
    rect(p, px - 24 * u, py - 40 * u, 48 * u, 34 * u, "#26262c", 5 * u);
    p.ell(px, py - 23 * u, 12 * u, 12 * u, "#3a4a6a", 4 * u);
    p.dot(px + 17 * u, py - 33 * u, 3.4 * u, "#f2c531");
    p.dot(px, py, 5.5 * u);
  } else if (prop === "scroll") {
    p.line([[px - 24 * u, py + 14 * u], [px + 24 * u, py - 16 * u]], "#f7f2e2", 15 * u);
    p.band([[px - 3 * u, py + 6 * u], [px + 3 * u, py - 8 * u]], "#c23b2e", 6 * u, 1.5 * u);
    p.dot(px, py, 5.5 * u);
  } else if (prop === "flower") {
    p.stroke([[px, py + 18 * u], [px + 8 * u, py - 22 * u]], 4 * u, "#3f7a3a");
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      p.dot(px + 8 * u + Math.cos(ang) * 9 * u, py - 28 * u + Math.sin(ang) * 9 * u, 6.5 * u, "#e86a9a");
    }
    p.dot(px + 8 * u, py - 28 * u, 5 * u, "#f2c531");
    p.dot(px, py, 5.5 * u);
  }
  p.rot = null;
}

// ---------------- drawing + three.js cards (cast.ts Actor/Pool template) ----------------
const blinkOf = (e: CastEntry, s: CharSpec): boolean | number => {
  if (s.blink !== undefined) return s.blink;
  if (s.frame === undefined) return false;
  // QA: blinks every 0.5-2.3 s — per-character period 45-69 f (1.5-2.3 s at
  // 30 fps), seed offset so no two neighbours blink together; 3 f closed + 1 f half.
  const period = 45 + ((e.seed * 13) % 25);
  const cyc = (((s.frame + e.seed * 29) % period) + period) % period;
  return cyc < 3 ? 1 : cyc === 3 ? 0.5 : false;
};

/** Hero reaction beats, frame-exact vs word-timings.json (face lands 2-3 f
 *  BEFORE the word): trip shock f21 ("tripped" 23), dazed recovery, palace
 *  grin f110 ("palace." 112), dream wonder f155 ("dreamed" 158) settling to
 *  smile_closed, nervous f210 ("fearing" 212), foot-strike shock f282
 *  ("struck" 284), pocket wonder grin f322 ("carried" 324), relief f370
 *  ("Next" 372), riverbank wonder shock f418 ("riverbank" 421). Overrides the
 *  coarse scene exprAt only inside f0-446 (u 0-0.25); template faces only. */
const heroExprAt = (f: number): Expr | null =>
  f < 21 ? "neutral" : f < 53 ? "shock" : f < 85 ? "dazed" : f < 110 ? "smile"
  : f < 128 ? "grin" : f < 155 ? "smile" : f < 169 ? "shock" : f < 210 ? "smile_closed"
  : f < 243 ? "nervous" : f < 282 ? "neutral" : f < 322 ? "shock" : f < 370 ? "grin"
  : f < 418 ? "relief" : f <= 446 ? "shock" : null;

/** Resolve frame-derived life into the spec: hero reactions + pocket reach,
 *  standing idle sway/head-tilt/look drift (nothing frozen >0.5 s; scene mesh
 *  bob adds translation). Quantized (tilt/headTilt 0.5 deg, look 0.25, pocket
 *  0.05) so Pool cache keys stay small. Idempotent via s.resolved. */
export const effectiveSpec = (s: CharSpec): CharSpec => {
  if (s.resolved || s.frame === undefined) return s;
  const e = CAST[s.id], f = s.frame, out: CharSpec = { ...s, resolved: true };
  if (s.id === "chevalYoung") {
    const ex = heroExprAt(f);
    if (ex) out.expr = ex;
    if (s.pocket === undefined) { // pocket beat u 0.13-0.175 (f232-312, TOTAL 1784)
      const u = f / 1784, sm = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
      out.pocket = Math.round((sm((u - 0.13) / 0.02) * (1 - sm((u - 0.165) / 0.01))) / 0.05) * 0.05;
    }
    if ((out.pocket ?? 0) > 0.03) out.prop = "none"; // stone is in the reaching hand, not floating
  }
  if ((s.mode ?? "stand") === "stand" && !s.side) {
    const per = 66 + ((e.seed * 7) % 25); // 2.2-3.0 s sway, seed-offset per character
    const ph = (2 * Math.PI * (f + e.seed * 11)) / per;
    const q5 = (v: number) => Math.round(v / 0.5) * 0.5;
    out.tilt = q5((s.tilt ?? e.stoop) + 1.1 * Math.sin(ph));
    out.headTilt = q5((s.headTilt ?? 0) + 1.8 * Math.sin(ph * 0.83 + 1.3));
    if (s.look === undefined) out.look = Math.round(Math.sin(ph * 0.57 + 0.6) / 0.25) * 0.25;
  }
  return out;
};

/** draw one character (template body + signature accessories) on a 600x1000 design canvas */
export const drawChar = (p: Pen, s0: CharSpec) => {
  const s = effectiveSpec(s0);
  const e = CAST[s.id], o = s.outfit ?? e.outfit;
  const phase = ((s.phase ?? 0) % 1 + 1) % 1, mode = s.mode ?? "stand";
  const common = { expr: s.expr ?? e.defaultExpr, seed: s.seed ?? e.seed, blink: blinkOf(e, s), light: s.light };
  if (s.side) {
    const stooped = mode === "stand" && e.stoop >= 8;
    bodySide(p, o, {
      ...common, phase, stride: s.stride ?? 0.85,
      mode: stooped ? "push" : mode === "march" || mode === "stroll" ? "march" : "stand",
      pose: stooped ? e.stoop / 14 : 0,
    });
  } else {
    bodyFront(p, o, {
      ...common, phase, mode, wave: s.wave, look: s.look ?? 0,
      facing: s.facing ?? 0, tilt: s.tilt ?? e.stoop, headTilt: s.headTilt ?? 0,
    });
  }
  overlay(p, e, s, landmarks(e, s, phase), phase);
};

/** template scale (cast.ts SU): adult body ~1.68 world units, head ~0.48, card 1.30 x 2.16.
 *  Head fraction of frame height = HEAD_H / (2 * dist * tan(fov/2)); at fov 42 the head is
 *  <=30% for dist >= ~2.1 (body ~82% of frame, medium full-body) and 40% (reaction) at
 *  dist >= ~1.6. At the story camera distances 3.5-5.8 the body is 63-38% of frame height
 *  and the head 18-11% — large and readable, never a giant head. */
export const CHAR_SU = SU;
export const CHAR_BODY_H = 1.68, CHAR_HEAD_H = 0.48, CHAR_CARD_H = 1000 * SU, CHAR_CARD_W = 600 * SU;
/** repo proportions, verified QA round 2: bean head h/w 0.94 (toon headBlob,
 *  seed jitter +-0.04), adult = 1 + torso 1.1 + legs 1.4 = 3.5 head-heights,
 *  head 222 design units x SU 0.00216 = 0.48 world. Card scale is correct —
 *  f0/f18 head crop is camera distance, not card scale: head <=30% of frame
 *  height at fov 42 needs dist >= CHAR_MEDIUM_MIN_DIST (2.08). */
export const CHAR_HEAD_HW = 0.94, CHAR_ADULT_HEAD_HEIGHTS = 3.5;
export const CHAR_MEDIUM_MIN_DIST = CHAR_HEAD_H / (2 * 0.3 * Math.tan((42 * Math.PI) / 360));
export const headFrameFraction = (dist: number, fovDeg = 42, scaleY = 1) =>
  (CHAR_HEAD_H * scaleY) / (2 * dist * Math.tan((fovDeg * Math.PI) / 360));
export const bodyFrameFraction = (dist: number, fovDeg = 42, scaleY = 1) =>
  (CHAR_BODY_H * scaleY) / (2 * dist * Math.tan((fovDeg * Math.PI) / 360));

// one shared Pool, flushed once per rendered frame from the first card's onBeforeRender
// (scene.tsx poses every actor in the render body, before the composer draws, so all of the
// frame's requests are queued by then; entries not wanted this frame are recycled by Pool).
const pool = new Pool();
let poolDirty = false;
const actors = new WeakMap<THREE.Mesh, Actor>();
const live = new Set<Actor>();

// tight multiply contact pool under the feet (cast.ts blob contact, as a child so it follows
// the actor incl. the mayor's platform; the sun-direction tail stays in cast.blob() for
// scene-level placement). Drawn once, shared by every card.
let blobTex: THREE.CanvasTexture | null = null;
const contactBlob = (): THREE.Mesh => {
  if (!blobTex) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    fxContact(new Pen(cv.getContext("2d")!), "#7c7e9b"); // CONTACT.day, sRGB-encoded multiply
    blobTex = new THREE.CanvasTexture(cv); blobTex.colorSpace = THREE.SRGBColorSpace;
    blobTex.generateMipmaps = false; blobTex.minFilter = THREE.LinearFilter;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.4), blobMaterial(blobTex));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.022; m.renderOrder = 0.5;
  m.layers.set(NOINK); m.frustumCulled = false;
  return m;
};

/** a blank character card; position it at the soles, then poseChar() every frame.
 *  Template Actor: cardShade material (scene-light tint/gradient, no emissive), alphaTest
 *  cut-out with customDepthMaterial (silhouette shadows + ink mask), NOINK layer (world ink
 *  pass never outlines the quad), receiveShadow with the cardShade bright floor, contact
 *  blob child, yaw-only billboard toward the rendering camera. castShadow stays false as in
 *  bridge (day look); enable it per-actor for golden real shadows — the depth material is
 *  already the cut-out, but billboarding then also runs for the shadow camera. */
export const makeChar = (): THREE.Mesh => {
  const a = new Actor(null);
  const m = a.mesh;
  m.visible = true; // Actor starts hidden for stage placement; scene.tsx owns visibility here
  m.frustumCulled = false; // yaw changes in onBeforeRender, after culling would have run
  m.add(contactBlob());
  actors.set(m, a); live.add(a);
  const actorRender = m.onBeforeRender;
  m.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    actorRender(renderer, scene, camera, geometry, material, group); // CARD_K.uPx
    if (poolDirty) { pool.flush(); poolDirty = false; for (const x of live) x.bind(); }
    // yaw-only billboard: face the camera, preserving a mirror flip. scene.tsx signals
    // "walking left" with rotation.y = PI (side drawing mirrored); actors it leaves at 0.
    // A yaw already set by faceCamera()/spec.cam is respected via userData.billboardYaw.
    const wp = new THREE.Vector3(); m.getWorldPosition(wp);
    const camYaw = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z);
    // scene.tsx resets Cheval's rotation.y to exactly 0 (front) or PI (mirrored) each frame;
    // actors are left at last frame's billboard yaw, so only an exact 0/PI overrides userData.
    const mirror = m.rotation.y === 0 ? false
      : Math.abs(Math.abs(m.rotation.y) - Math.PI) < 0.01 ? true
      : m.userData.mirror === true;
    m.rotation.y = camYaw + (mirror ? Math.PI : 0);
    m.userData.mirror = mirror;
    m.updateMatrixWorld(true); // rotation changed after projectObject; refresh before draw
  };
  return m;
};

/** explicit billboard for scene.tsx if it prefers to drive yaw itself (same math as the
 *  onBeforeRender billboard; mirror=true flips a side drawing to walk screen-left). */
export const faceCamera = (m: THREE.Mesh, camPos: { x: number; z: number }, mirror = false) => {
  m.userData.mirror = mirror;
  m.rotation.y = Math.atan2(camPos.x - m.position.x, camPos.z - m.position.z) + (mirror ? Math.PI : 0);
};

/** pose a card. Deterministic in the spec; phase quantized to 24 steps, wave to 0.1, so the
 *  Pool cache keys stay small. Applies silhouette scaleX/scaleY times spec.scale. Texture
 *  resolution follows the cast.ts distance tiers when spec.dist (or spec.cam + position via
 *  dist) is given; default tier is the medium-shot 1080x1800. */
export const poseChar = (m: THREE.Mesh, s0: CharSpec) => {
  const s = effectiveSpec(s0);
  const e = CAST[s.id];
  const a = actors.get(m);
  if (!a) throw new Error("poseChar: mesh was not created by makeChar()");
  if (s.mirror !== undefined) m.userData.mirror = s.mirror;
  if (s.cam) faceCamera(m, s.cam, s.mirror ?? m.userData.mirror === true);
  const ph = Math.round((((s.phase ?? 0) % 1) + 1) % 1 * 24) / 24;
  const q = (v: number | undefined, step: number) => (v === undefined ? "" : Math.round(v / step) * step);
  const key = [s.id, s.side ? "S" : "F", s.mode ?? "stand", s.expr ?? e.defaultExpr, ph,
    q(s.wave, 0.1), s.seed ?? e.seed, s.prop ?? "none", blinkOf(e, s),
    q(s.look, 0.25), s.facing ?? 0, q(s.tilt, 0.5), q(s.headTilt, 0.5), q(s.stride, 0.05), q(s.pocket, 0.05),
    s.outfit ? JSON.stringify(s.outfit) : "", s.light ?? ""].join("|");
  const [w, h, k] = s.dist !== undefined ? tier(s.dist / (s.scale ?? 1)) : [1080, 1800, 1.8] as [number, number, number];
  a.r = pool.req(key, w, h, k, (p) => drawChar(p, { ...s, phase: ph }));
  poolDirty = true;
  const sc = s.scale ?? 1;
  m.scale.set(e.scaleX * sc, e.scaleY * sc, 1);
};
