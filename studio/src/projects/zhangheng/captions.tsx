// Word-synced captions for "The Ball That Felt an Earthquake" (Zhang Heng): one word at a time in
// the lower third, popped in on its onset and replaced by the next. The timing table lives in
// words.ts (measured Kokoro line onsets/ends from TIMINGS.md, words distributed inside each line
// by length — cheval method); this file only draws it, so re-timing the film is a data change.
// House style copied from eratosthenes/captions.tsx (itself cheval/captions.tsx), resized v5
// (agent11: the old 132 px / centreY 1520 ink sat on the jar plaque, front toads and kneeling
// feet at 8-10 s / 24 s / 45-47 s; v8 agent08: 112 px / centreY 1568 ink still kissed the
// shot-16 hoof and sat on CU hem/feet, so shrunk + dropped 24 px): Lilita One 100 px (sized
// to this film's widest card — see CAP), fill #fbf7ef, 8 px #17161d outline, centreY 1592,
// 5-frame pop.
//
// Placement never moves: one fixed centre for every word, so the eye never hunts and the caption
// never jumps between shots. centreY 1592 (82.9% of 1920) is the framing.ts / camera.ts
// CAPTION_BAND (y 0.79-0.85, x 0.15-0.85; real ink ~y 1547-1622) the 24 shots are composed
// around — faces and readable props (dragon jaw, ball,
// toad) sit in the upper two-thirds / on the look point, the band carries floor and foreground
// blur. Do not chase a face or prop by moving the caption per shot; that trades a composed
// clearance for a visible jump and breaks the band contract the shots were framed to.
//
// No freeze: words.ts leaves real gaps where the narration pauses (before f26, between lines,
// after f1726). Frames outside a card's [a, b) draw nothing; a line's last word fades out over
// 3 frames and the next line's first word is solid on onset (pop only), so silence is blank
// rather than a stale word held on screen (the old "ball." froze for 71 frames). v6.1 fix03:
// fadeIn 0 (line-start solid onset par), fadeOut 3 — ghost words khatam.
//
// The word is drawn as flat ink-outlined type to match the world: off-white fill, a thick dark outline in the same
// near-black the ink pass uses, and a hard offset shadow (no blur) so the card reads over both the bright market
// and the dark jar-hall vigil behind it. The face is Lilita One, committed under public/fonts because the cloud
// runners have no font we can rely on; it is loaded through the FontFace API behind delayRender so no frame
// renders before it is ready (a fallback face would change every glyph's width and the whole look).
import React, { useEffect, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CARDS, cardAt } from "./words";

const FONT = "FlCaption";
let fontReady: Promise<void> | null = null;
/** load the caption face once per page (the renderer re-mounts the tree per frame, the promise is module level) */
const loadFont = () =>
  (fontReady ??= (async () => {
    const face = new FontFace(FONT, `url("${staticFile("fonts/LilitaOne-Regular.ttf")}")`);
    await face.load();
    // this TS DOM lib predates FontFaceSet.add; the runtime API is exactly Set#add for fonts
    (document.fonts as unknown as Set<FontFace>).add(face);
  })());

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

const CAP = {
  size: 100,     // widest card "open-mouthed" ~628 px at this size (x 0.209-0.791; pop peak
                 // x 0.197-0.803), so long words stop reaching the plaque/toad at the frame
                 // edges (v8 agent08, measured against the font file).
  stroke: 8,
  ink: "#17161d",
  fill: "#fbf7ef",
  centreY: 1592, // 82.9% of 1920, fixed for every word: ink ~y 1547-1622 (0.806-0.845), below
                 // the 0.79 caption-band guard line; descenders ~1623, only ~7 px above the
                 // 1080x1920 platform UI strips (~1630+) — do not drop further (v8 agent08)
  pop: 5,        // frames the pop takes to settle (shortened on cards too brief to finish it)
  fadeIn: 0,     // v6.1 fix03: line-start word onset frame se solid (fadeIn 5 ghost banata tha)
  fadeOut: 3,    // opacity ramp at a line's end, finishing as the card's b passes into the pause
};

export const WordCaptions: React.FC = () => {
  const [handle] = useState(() => delayRender("caption font"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    loadFont()
      .then(() => {
        if (!live) return;
        setReady(true);
        continueRender(handle);
      })
      .catch((e: unknown) => cancelRender(e));
    return () => {
      live = false;
    };
  }, [handle]);

  const f = useCurrentFrame();
  const idx = cardAt(f);
  const card = CARDS[idx];
  // Blank through narration pauses (and before/after the voice): never hold a
  // stale word frozen on screen. cardAt returns the most recent card, so a
  // frame in a gap has f >= card.b (or f < card.a before the first word).
  if (!ready || f < card.a || f >= card.b) return null;
  const age = f - card.a;
  // A 4-frame card ("a") cannot finish a 5-frame pop: it would be replaced
  // mid-rise, still shrinking back, and the next word would restart the
  // motion — a visible pulse. Shorten the pop so every card settles on its
  // last frame; cards of 6+ frames keep the house 5-frame pop unchanged.
  const pop = Math.min(CAP.pop, Math.max(1, card.b - card.a - 1));
  const k = clamp01(age / pop);
  // settle out of a small, slightly overshooting pop rather than sliding in: the word is readable from frame 1
  const scale = 0.9 + 0.1 * smooth(k) + 0.04 * Math.sin(Math.PI * k);
  const rise = (1 - smooth(k)) * 12;
  // Fade sirf line-end par (fadeOut 3f) — line-start aur mid-line swaps
  // instant full-opacity hain (v6.1 fix03: fadeIn 0, ghost words khatam;
  // pop pehle se softening deta hai). Position/scale untouched, koi jump nahi.
  const next = CARDS[idx + 1];
  let opacity = 1;
  if (!next || next.a > card.b) opacity *= 1 - smooth((f - (card.b - CAP.fadeOut)) / CAP.fadeOut);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", top: CAP.centreY - 82, left: 48, right: 48, height: 164,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <span
          style={{
            fontFamily: FONT, fontSize: CAP.size, fontWeight: 400, lineHeight: 1, letterSpacing: "-0.01em",
            color: CAP.fill, WebkitTextStroke: `${CAP.stroke}px ${CAP.ink}`, paintOrder: "stroke fill",
            textShadow: "0 6px 0 rgba(23,22,29,0.28)", whiteSpace: "nowrap", opacity,
            transform: `translateY(${rise}px) scale(${scale})`, transformOrigin: "50% 50%",
          }}
        >
          {card.w}
        </span>
      </div>
    </AbsoluteFill>
  );
};