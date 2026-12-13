// "The Ball That Felt an Earthquake" — Zhang Heng, 132 AD.
// SHARED LAYOUT stations (x): 0=palace court Luoyang, 16=bronze workshop, 32=jar hall /
// observatory, 48=market / city, 64=west gate + messenger road (SCRIPT.md line list).
//
// MEASURED sync (TIMINGS.md + words.ts, verified against the mp3): soundtrack is
// exactly 59.00 s = 1770 frames @ 30 fps and is the master clock. Beat boundaries
// below are the caption-line start frames from words.ts (each beat owns its
// trailing pause, so coverage is contiguous 0..1; captions themselves blank
// through the pauses — e.g. no stale word over the f762 clang). Voice onsets
// sit inside the beats:
// line 1 voice f26-121, line 6 voice f790-857, line 11 (lesson) f1491-1600,
// line 12 f1615-1722. Do NOT re-estimate these fractions from word counts.
//
// Ball/clang: release f748, LAND f762. The clang onset in the mp3 measures
// 25.390 s = f761.7 (peak RMS f762), i.e. the ball lands on the first frame
// after the onset — within 0.3 frame. The clang falls in the near-silence
// inside beat 5 (voice ends f729), BEFORE line 6 starts at f790: the drop is
// heard first, then narrated ("One day, a ball clanged into a toad.").
// camera.ts / scene.tsx / environment.ts / shots.ts all hard-code land f762.
//
// Ending lesson hold: lesson line 11 f1491-1615, closing line 12 f1615-1770
// with voice ending f1722 and final caption "felt." ending f1726, leaving a
// 48-frame (1.6 s) post-voice hold to f1770 while shot 24's pull-back and the
// resolving music play out caption-free. No fade/cut in the composition —
// the hold must not be trimmed.
export const FPS = 30;
export const TOTAL = 1770; // 59.0 s at 30 fps — measured soundtrack duration, master clock
/** Ball release / land (clang) / settle frames — single sync contract. */
export const BALL_RELEASE_FRAME = 748;
export const CLANG_FRAME = 762; // 25.40 s frame start; mp3 clang onset 25.390 s (f761.7)
export const BALL_SETTLE_FRAME = 792;
/** Last voice frame (line 12 ends 57.40 s); frames after this are the ending hold. */
export const VOICE_END_FRAME = 1722;
export const END_HOLD_FRAMES = TOTAL - VOICE_END_FRAME; // 48 frames = 1.6 s
export const STATIONS = [0, 16, 32, 48, 64];
export type Beat = { u0: number; u1: number; station: number; line: string };
// u0/u1 written as frame/TOTAL so boundaries land on exact frames (no rounding drift).
export const BEATS: Beat[] = [
  { u0: 0 / TOTAL, u1: 132 / TOTAL, station: 0, line: "How did a falling ball detect an earthquake nobody felt?" },
  { u0: 132 / TOTAL, u1: 335 / TOTAL, station: 0, line: "In 132 AD, in Luoyang, court astronomer Zhang Heng unveiled a strange bronze jar." },
  { u0: 335 / TOTAL, u1: 480 / TOTAL, station: 16, line: "Eight dragons circled its rim, each holding a ball above an open-mouthed toad." },
  { u0: 480 / TOTAL, u1: 573 / TOTAL, station: 16, line: "But what was hidden inside, waiting to move?" },
  { u0: 573 / TOTAL, u1: 790 / TOTAL, station: 32, line: "Therefore, when the ground trembled, an inner mechanism would tip one dragon and drop its ball." },
  { u0: 790 / TOTAL, u1: 874 / TOTAL, station: 32, line: "One day, a ball clanged into a toad." },
  { u0: 874 / TOTAL, u1: 1035 / TOTAL, station: 48, line: "Yet Luoyang felt no shaking, so officials laughed: had Zhang Heng's invention failed?" },
  { u0: 1035 / TOTAL, u1: 1166 / TOTAL, station: 48, line: "But if nothing happened here, why had only that dragon moved?" },
  { u0: 1166 / TOTAL, u1: 1367 / TOTAL, station: 64, line: "Days later, a messenger arrived: an earthquake had struck about four hundred miles away, in exactly that dragon's direction." },
  { u0: 1367 / TOTAL, u1: 1491 / TOTAL, station: 64, line: "The jar had sensed distant tremors too faint for people to feel." },
  { u0: 1491 / TOTAL, u1: 1615 / TOTAL, station: 64, line: "Sometimes truth arrives quietly, before anyone believes it." },
  { u0: 1615 / TOTAL, u1: TOTAL / TOTAL, station: 64, line: "A falling ball had detected an earthquake nobody felt." },
];
