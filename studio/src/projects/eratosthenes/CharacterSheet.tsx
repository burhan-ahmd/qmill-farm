// Rig character sheet — saare 12 characters ek hi frame mein, naam +
// pose caption ke saath, rig approval ke liye (2026-12-12).
// Har character ek alag full-motion pose mein hai jo naya rig dikhata
// hai: bend / neckYaw / neckPitch / carry / reach / fat / armSwing /
// stride / mode / phase (FrontOpts, toon.ts). Units toon.ts wale hain:
// bend aur neckPitch degrees mein (+ bend = aage jhukna, - = peeche;
// + neckPitch = neeche dekhna, - = oopar), neckYaw / reach -1..1,
// carry / fat 0..1, armSwing / stride multiplier. Sab par fat = 0.4
// taake bhara hua badan approve ho. Arm precedence: carry > reach >
// wave, is liye har pose mein ek hi arm-driver active hai (baaki 0).
// Asal CAST draw offscreen canvas par render hota hai (wahi drawing jo
// video mein jayegi), phir silhouette dilation se har character ke
// gird chhota safed border (sticker cutout) lagta hai. Tall props
// (guard ka neza, astronomer ka astrolabe, camel driver / philosopher
// ka staff) per-character fit-box se scale hote hain — koi character
// chhupa ya clipped nahi. Video render sheet approve honay ke baad.
import React, { useEffect, useRef } from "react";
import { AbsoluteFill, delayRender, continueRender } from "remotion";
import { Pen } from "./toon";
import type { FrontOpts } from "./toon";
import { CAST, NAMES } from "./cast";

export const SHEET_W = 1920;
export const SHEET_H = 1680;

type Id = keyof typeof CAST;
const ORDER: Id[] = [
  "eratosthenes", "scribeBoy", "librarian", "camelDriver",
  "wellKeeper", "bazaarWoman", "philosopher", "guard",
  "waterWoman", "merchant", "syeneChild", "astronomer",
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
  // BEND: saaye ki taraf jhuk kar naapna, gardan neeche, haath aage.
  eratosthenes: {
    caption: "bend · measuring the shadow",
    bounds: [135, 155, 510, 995],
    opts: {
      mode: "stand", phase: 0, bend: 28, neckYaw: 0.25, neckPitch: 32,
      carry: 0, reach: 0.75, fat: 0.4, armSwing: 0.15, stride: 0.35,
      facing: 1, look: 0.7,
    },
  },
  // WRITE: tablet par jhuka, gardan neeche, qalam wala haath aage.
  scribeBoy: {
    caption: "write · writing the numbers",
    bounds: [135, 335, 470, 995],
    opts: {
      mode: "stand", phase: 0, bend: 8, neckYaw: -0.15, neckPitch: 20,
      carry: 0, reach: -0.75, fat: 0.4, armSwing: 0.1, stride: 0.25,
      facing: 1, look: 0.3,
    },
  },
  // CARRY: scrolls god mein sambhale chalte hue, baazu bandhe hue.
  librarian: {
    caption: "carry · carrying the scrolls",
    bounds: [125, 150, 485, 995],
    opts: {
      mode: "stroll", phase: 0.18, bend: 6, neckYaw: 0.35, neckPitch: 10,
      carry: 0.65, reach: 0, fat: 0.4, armSwing: 0.2, stride: 0.8,
      facing: 1, look: 0.5,
    },
  },
  // PULL: rassi kheenchna — badan peeche zor se, haath poora aage, taangein jami hui.
  camelDriver: {
    caption: "pull · hauling the rope",
    bounds: [110, -90, 560, 995],
    opts: {
      mode: "stroll", phase: 0.62, bend: -12, neckYaw: -0.4, neckPitch: -8,
      carry: 0, reach: 0.55, fat: 0.4, armSwing: 0.4, stride: 0.9,
      facing: 1, look: 0.6,
    },
  },
  // LIFT: ghara uthana — aage jhuka, haath oopar ki taraf, nazar oopar.
  wellKeeper: {
    caption: "lift · lifting the jar",
    bounds: [125, 150, 530, 995],
    opts: {
      mode: "stand", phase: 0, bend: 14, neckYaw: 0.2, neckPitch: -10,
      carry: 0.65, reach: 0, fat: 0.4, armSwing: 0.3, stride: 0.55,
      facing: 1, look: 0.4,
    },
  },
  // WAVE: grahakon ko bulana — haath oopar hilaate hue, gardan unki taraf.
  bazaarWoman: {
    caption: "wave · calling customers",
    bounds: [135, 130, 500, 995],
    opts: {
      mode: "stand", phase: 0, wave: 0.9, bend: -4, neckYaw: 0.45, neckPitch: -6,
      carry: 0, reach: 0, fat: 0.4, armSwing: 0.9, stride: 0.3,
      facing: 1, look: 0.6,
    },
  },
  // NECK TURN: gardan poori ek taraf ghumi hui aur oopar, sochte hue.
  philosopher: {
    caption: "neck turn · thinking deeply",
    bounds: [135, 85, 455, 995],
    opts: {
      mode: "stand", phase: 0, bend: 4, neckYaw: -0.95, neckPitch: -24,
      carry: 0, reach: 0.3, fat: 0.4, armSwing: 0.1, stride: 0.25,
      facing: -1, look: -0.8,
    },
  },
  // MARCH: parade qadam mid-stride, baazu poora swing, lamba stride.
  guard: {
    caption: "march · standing guard",
    bounds: [15, -235, 540, 995],
    opts: {
      mode: "march", phase: 0.25, bend: 3, neckYaw: 0.15, neckPitch: -4,
      carry: 0, reach: 0, fat: 0.4, armSwing: 0.35, stride: 0.9,
      facing: 1, look: 0.5,
    },
  },
  // BALANCE: sar par ghara, baazu phailaye, chhota sambhla qadam, gardan seedhi oopar.
  waterWoman: {
    caption: "balance · balancing the jar",
    bounds: [125, 45, 490, 995],
    opts: {
      mode: "stroll", phase: 0.38, bend: -3, neckYaw: -0.25, neckPitch: -20,
      carry: 0, reach: 0.9, fat: 0.4, armSwing: 0.65, stride: 0.55,
      facing: -1, look: -0.4,
    },
  },
  // COUNT: sikke ginna — gardan poori neeche, haath theli ki taraf.
  merchant: {
    caption: "count · counting coins",
    bounds: [130, 150, 525, 995],
    opts: {
      mode: "stand", phase: 0, bend: 14, neckYaw: 0.3, neckPitch: 36,
      carry: 0.45, reach: 0, fat: 0.4, armSwing: 0.2, stride: 0.3,
      facing: 1, look: 0.4,
    },
  },
  // HOP / POINT: uchhalte hue ishara — ek taang hawa mein (lift), haath poora aage.
  syeneChild: {
    caption: "hop / point · hopping with bucket",
    bounds: [135, 320, 475, 995],
    opts: {
      mode: "march", phase: 0.25, lift: 95, bend: -8, neckYaw: 0.55, neckPitch: -14,
      carry: 0.8, reach: 0, fat: 0.4, armSwing: 0.3, stride: 0.75,
      facing: 1, look: 0.7,
    },
  },
  // WALK MID-STRIDE: chalte hue qadam beech mein, baazu swing, nazar sitaron par.
  astronomer: {
    caption: "walk · watching the stars",
    bounds: [100, -310, 610, 995],
    opts: {
      mode: "stroll", phase: 0.25, bend: 5, neckYaw: 0.5, neckPitch: -24,
      carry: 0, reach: 0, fat: 0.4, armSwing: 0.25, stride: 0.9,
      facing: 1, look: 0.8,
    },
  },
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

const BORDER_PX = 5; // safed border ki motai, sheet pixels mein

/**
 * Ek character ko offscreen canvas par draw karke main canvas par
 * safed silhouette border ke saath chipkata hai.
 * Border = character ki alpha silhouette ko safed bhar kar chhote
 * dairay ke offsets par baar baar draw karna (dilation), phir asal
 * character oopar. Ground shadow (halki alpha) threshold se silhouette
 * se bahar rehta hai taake border sirf character/prop ke gird bane.
 */
function drawCharacter(
  g: CanvasRenderingContext2D, id: Id, pose: Pose,
  boxX: number, boxY: number, boxW: number, boxH: number,
) {
  const MARGIN = 45; // pose ki harkat (bend/reach/swing) ke liye design-space margin
  const [bx0, by0, bx1, by1] = pose.bounds;
  const x0 = bx0 - MARGIN, y0 = by0 - MARGIN;
  const bw = bx1 - bx0 + 2 * MARGIN, bh = by1 - by0 + 2 * MARGIN;
  // Fit-box: poora bounds (tall prop samet) box ke andar, aspect same,
  // neeche (pairon par) anchored — koi hissa clipped nahi.
  const scale = Math.min(boxW / bw, boxH / bh);
  const destW = bw * scale, destH = bh * scale;
  const destX = boxX + (boxW - destW) / 2;
  const destY = boxY + (boxH - destH);

  // Asal character, supersampled offscreen par.
  const SS = 2;
  const ch = document.createElement("canvas");
  ch.width = Math.ceil(bw * SS);
  ch.height = Math.ceil(bh * SS);
  const cg = ch.getContext("2d")!;
  cg.translate(-x0 * SS, -y0 * SS);
  cg.scale(SS, SS);
  CAST[id](new Pen(cg), pose.opts);

  // Safed silhouette destination size par (border sheet-resolution par).
  const sil = document.createElement("canvas");
  sil.width = Math.max(1, Math.ceil(destW));
  sil.height = Math.max(1, Math.ceil(destH));
  const sg = sil.getContext("2d")!;
  sg.drawImage(ch, 0, 0, sil.width, sil.height);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = "#ffffff";
  sg.fillRect(0, 0, sil.width, sil.height);
  // Alpha threshold: naram kinare / ground shadow border na banayein.
  const img = sg.getImageData(0, 0, sil.width, sil.height);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 90 ? 255 : 0;
  sg.putImageData(img, 0, 0);

  // Dilation: do dairay (poora radius + aadha) taake border solid bane.
  for (const [r, steps] of [[BORDER_PX, 24], [BORDER_PX / 2, 12]] as const) {
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      g.drawImage(sil, destX + r * Math.cos(a), destY + r * Math.sin(a), destW, destH);
    }
  }
  g.drawImage(ch, destX, destY, destW, destH);
}

function drawSheet(cv: HTMLCanvasElement) {
  const g = cv.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 0, SHEET_H);
  bg.addColorStop(0, "#a8d4ea"); bg.addColorStop(0.62, "#f2ddae"); bg.addColorStop(1, "#e9cf9c");
  g.fillStyle = bg; g.fillRect(0, 0, SHEET_W, SHEET_H);

  g.textAlign = "center";
  g.fillStyle = "#26324a";
  fitText(g, "ERATOSTHENES — RIG CHARACTER SHEET", SHEET_W - 160, 58);
  g.fillText("ERATOSTHENES — RIG CHARACTER SHEET", SHEET_W / 2, 80);
  fitText(g, "12 rig poses · bend / neck / carry / reach / stride · fat 0.4 · approval ke liye", SHEET_W - 200, 33, 400);
  g.fillStyle = "#5a4a38";
  g.fillText("12 rig poses · bend / neck / carry / reach / stride · fat 0.4 · approval ke liye", SHEET_W / 2, 126);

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

    // Zameen ka nishan pairon ke neeche (safed border ke peeche).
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

export const CharacterSheet: React.FC = () => {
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
