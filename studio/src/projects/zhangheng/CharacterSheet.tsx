// Zhang Heng rig character sheet — saare 12 characters ek hi frame mein, naam +
// activity pose caption ke saath, rig approval ke liye.
// NO WHITE BORDER (explicit project override): koi silhouette dilation/halo nahi —
// plum ink outline hi sab se bahar wali line hai, character seedha panel par betha hai.
// Har character apni signature activity pose mein hai (bend/neck/carry/reach/fat/
// stride/mode/phase, FrontOpts degrees wale units: bend/neckPitch degrees,
// neckYaw/reach -1..1, carry/fat per-character rig-details default).
// Asal CAST draw offscreen canvas par render hota hai (wahi jo video mein jayegi);
// tall props (guard halberd, farmer hoe, founder tongs) fit-box se scale hote hain.
import React, { useEffect, useRef } from "react";
import { AbsoluteFill, delayRender, continueRender } from "remotion";
import { Pen } from "./toon";
import type { FrontOpts } from "./toon";
import { CAST, NAMES } from "./cast";

export const SHEET_W = 1920;
export const SHEET_H = 1680;

type Id = keyof typeof CAST;
const ORDER: Id[] = [
  "zhangHeng", "emperor", "courtOfficial", "bronzeFounder",
  "apprenticeBoy", "scribeWoman", "guard", "marketWoman",
  "teaSeller", "messenger", "farmerWitness", "servantGirl",
];

type Pose = {
  /** pose caption naam ke neeche */
  caption: string;
  opts: FrontOpts;
  /** design-space (600x1000) bounds prop + pose samet: [x0, y0, x1, y1].
   *  Tall props design space se oopar jaate hain (guard spear y~-218,
   *  astronomer astrolabe y~-246), is liye y0 negative ho sakta hai. */
  bounds: [number, number, number, number];
};

// Har character ka distinct rig pose — wahi harkat jo video mein hogi.
const POSES: Record<Id, Pose> = {
  zhangHeng: { caption: "present / listen · bronze jar", bounds: [-30, 60, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 16, neckYaw: 0.3, neckPitch: 22, carry: 0.7, reach: 0, fat: 0.3, armSwing: 0.15, stride: 0.4, facing: 1, look: 0.5 } },
  emperor: { caption: "solemn · jade tablet, bead curtain", bounds: [-30, 90, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 4, neckYaw: -0.45, neckPitch: 6, carry: 0.85, reach: 0, fat: 0.45, armSwing: 0.1, stride: 0.3, facing: -1, look: -0.6 } },
  courtOfficial: { caption: "laugh + point · folding fan", bounds: [-30, 40, 630, 995],
    opts: { mode: "stand", phase: 0, bend: -8, neckYaw: 0.4, neckPitch: -14, carry: 0, reach: 0.95, fat: 0.85, armSwing: 0.2, stride: 0.45, facing: 1, look: 0.7 } },
  bronzeFounder: { caption: "strike · hammer + tongs", bounds: [-30, 90, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 20, neckYaw: 0.15, neckPitch: 18, carry: 0, reach: 0.55, fat: 0.55, armSwing: 0.2, stride: 0.7, facing: 1, look: 0.4 } },
  apprenticeBoy: { caption: "push / carry · charcoal basket", bounds: [-30, 300, 630, 995],
    opts: { mode: "stroll", phase: 0.2, bend: 18, neckYaw: -0.2, neckPitch: 16, carry: 0.8, reach: 0, fat: 0.18, armSwing: 0.2, stride: 0.7, facing: -1, look: -0.3 } },
  scribeWoman: { caption: "write · brush + bamboo slips", bounds: [-30, 80, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 12, neckYaw: -0.25, neckPitch: 24, carry: 0, reach: -0.55, fat: 0.65, armSwing: 0.1, stride: 0.3, facing: -1, look: -0.4 } },
  guard: { caption: "march / scan · halberd + shield", bounds: [20, -60, 560, 995],
    opts: { mode: "march", phase: 0.25, bend: 3, neckYaw: 0.5, neckPitch: -4, carry: 0, reach: 0, fat: 0.45, armSwing: 0.3, stride: 0.95, facing: 1, look: 0.6 } },
  marketWoman: { caption: "present · silk bolt", bounds: [-30, 110, 630, 995],
    opts: { mode: "stroll", phase: 0.35, bend: 5, neckYaw: 0.45, neckPitch: 4, carry: 0.75, reach: 0, fat: 0.55, armSwing: 0.2, stride: 0.65, facing: 1, look: 0.6 } },
  teaSeller: { caption: "pour · tray + teapot, stooped", bounds: [-30, 110, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 22, neckYaw: -0.35, neckPitch: 24, carry: 0, reach: 0.7, fat: 0.22, armSwing: 0.1, stride: 0.35, facing: -1, look: -0.5 } },
  messenger: { caption: "stagger / present · sealed report", bounds: [-30, 100, 630, 995],
    opts: { mode: "stroll", phase: 0.55, bend: 24, neckYaw: 0.3, neckPitch: 18, carry: 0.8, reach: 0, fat: 0.55, armSwing: 0.4, stride: 0.9, facing: 1, look: 0.4 } },
  farmerWitness: { caption: "point · trembling ground, hoe", bounds: [-30, 60, 630, 995],
    opts: { mode: "stand", phase: 0, bend: 14, neckYaw: 0.45, neckPitch: 20, carry: 0, reach: 0.9, fat: 0.52, armSwing: 0.2, stride: 0.55, facing: 1, look: 0.7 } },
  servantGirl: { caption: "carry · bronze toad + ball", bounds: [-30, 300, 630, 995],
    opts: { mode: "stroll", phase: 0.3, bend: 8, neckYaw: 0.2, neckPitch: 16, carry: 0.85, reach: 0, fat: 0.15, armSwing: 0.2, stride: 0.6, facing: 1, look: 0.3 } },
};

/** fitText-style fit: largest px (<= start) whose measured text fits maxW. */
function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, startPx: number, weight = 700) {
  let px = startPx;
  g.font = `${weight} ${px}px Georgia, serif`;
  while (g.measureText(text).width > maxW && px > 12) {
    px -= 2;
    g.font = `${weight} ${px}px Georgia, serif`;
  }
  return px;
}


/** Ek character ko offscreen canvas par draw karke main canvas par chipkata hai.
 *  NO white border / silhouette dilation — ink outline hi outermost edge hai. */
function drawCharacter(
  g: CanvasRenderingContext2D, id: Id, pose: Pose,
  boxX: number, boxY: number, boxW: number, boxH: number,
) {
  const MARGIN = 45;
  const [bx0, by0, bx1, by1] = pose.bounds;
  const x0 = bx0 - MARGIN, y0 = by0 - MARGIN;
  const bw = bx1 - bx0 + 2 * MARGIN, bh = by1 - by0 + 2 * MARGIN;
  const scale = Math.min(boxW / bw, boxH / bh);
  const destW = bw * scale, destH = bh * scale;
  const destX = boxX + (boxW - destW) / 2;
  const destY = boxY + (boxH - destH);
  const SS = 2;
  const ch = document.createElement("canvas");
  ch.width = Math.ceil(bw * SS);
  ch.height = Math.ceil(bh * SS);
  const cg = ch.getContext("2d")!;
  cg.translate(-x0 * SS, -y0 * SS);
  cg.scale(SS, SS);
  CAST[id](new Pen(cg), pose.opts);
  g.drawImage(ch, destX, destY, destW, destH);
}

function drawSheet(cv: HTMLCanvasElement) {
  const g = cv.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, SHEET_H);
  bg.addColorStop(0, "#2b3a7d"); bg.addColorStop(0.55, "#7a6a8a"); bg.addColorStop(1, "#e9cf9c");
  g.fillStyle = bg; g.fillRect(0, 0, SHEET_W, SHEET_H);

  g.textAlign = "center";
  g.fillStyle = "#f6ecd7";
  fitText(g, "ZHANG HENG — RIG CHARACTER SHEET", SHEET_W - 160, 58);
  g.fillText("ZHANG HENG — RIG CHARACTER SHEET", SHEET_W / 2, 80);
  fitText(g, "12 Han characters · activity poses · fat volume · NO white border · approval ke liye", SHEET_W - 200, 33, 400);
  g.fillStyle = "#e8dcc0";
  g.fillText("12 Han characters · activity poses · fat volume · NO white border · approval ke liye", SHEET_W / 2, 126);

  // 6 x 2 grid: characters bare, pose saaf parhe; har cell apna panel.
  const cols = 6, rows = 2;
  const cellW = SHEET_W / cols;
  const top = 150, cellH = (SHEET_H - top) / rows;
  ORDER.forEach((id, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const cellX = col * cellW, cellTop = top + row * cellH;
    const cx = cellX + cellW / 2;

    g.fillStyle = "rgba(255,252,240,0.28)";
    g.strokeStyle = "rgba(90,74,56,0.35)"; g.lineWidth = 2;
    g.beginPath();
    g.roundRect(cellX + 8, cellTop + 8, cellW - 16, cellH - 16, 26);
    g.fill(); g.stroke();

    // Zameen ka nishan pairon ke neeche.
    g.fillStyle = "rgba(190,158,102,0.85)";
    g.beginPath();
    g.ellipse(cx, cellTop + 612, cellW * 0.36, 20, 0, 0, Math.PI * 2);
    g.fill();

    drawCharacter(g, id, POSES[id], cellX + 18, cellTop + 14, cellW - 36, 596);

    const name = NAMES[id];
    fitText(g, name, cellW - 80, 38);
    const w = g.measureText(name).width + 48;
    const py = cellTop + 626;
    g.fillStyle = "rgba(255,250,235,0.95)";
    g.strokeStyle = "#26324a"; g.lineWidth = 3;
    g.beginPath();
    g.roundRect(cx - w / 2, py, w, 54, 27);
    g.fill(); g.stroke();
    g.fillStyle = "#26324a";
    g.fillText(name, cx, py + 39);

    fitText(g, POSES[id].caption, cellW - 40, 25, 400);
    g.font = g.font.replace("400", "italic 400");
    g.fillStyle = "#6a5638";
    g.fillText(POSES[id].caption, cx, py + 86);
  });
}

export const ZhangHengSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const handle = delayRender("rig character sheet draw");
    if (ref.current) drawSheet(ref.current);
    continueRender(handle);
  }, []);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={SHEET_W} height={SHEET_H} style={{ width: SHEET_W, height: SHEET_H }} />
    </AbsoluteFill>
  );
};

/** alias for integrators expecting the generic name */
export const CharacterSheet = ZhangHengSheet;
