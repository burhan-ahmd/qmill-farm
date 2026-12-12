// LOOK - "03_piggly" (Clarence Saunders / Piggly Wiggly, Memphis 1916). Agent 7: light / colour / ink.
// Premium Lite is the default tier; everything below is look.ts-level choice, no engine change (see
// ~/workspace/ricks-clips/project/light/LIGHT.md for palette, targets and the stills checklist).
// Demo reference video is missing, so the numbers in references/08_PREMIUM_LIGHT.md are the target.
//
// TOD plan (change always lands on a cut - todAt in engine/look/look.ts):
//   1. warm morning exterior  -> 'day'    (there is no 'morning' rig; the Colour-v2 day rig is the warm
//      one: sun #fff3e2 at ~38 deg, plum-blue shade, deep blue sky. Do NOT use 'golden' here - that rig
//      is a ~20 deg deep-orange sunset and would read as evening.)
//   2. bright inviting store  -> 'indoor' (engine v1.1 daylight interior built for this grocery set:
//      same day rig, calmer grade/colour - sat [1.0, 1.12, 0.88], vibrance off - so the teal/cream
//      checker tiles and packaged goods do not clip. Goods pop by palette density against wood/cream,
//      not by extra saturation; measured grocery frames were already over-saturated before this.)
//   3. golden payoff exterior -> 'golden' (low orange sun raking the street, lavender shade, rich
//      orange/violet sky; store lamp glow spills from the door - see STORE_FX below).
// Times re-timed by coordinator to timeline.ts shot starts (voice 61.13 s); every TOD
// change lands exactly on a shot cut, never mid-shot.
import type {Tod} from '../../engine/look/look';
export const TOD: [number, Tod][] = [
  [0, 'indoor'],       // hook: Piggly interior cold open (basket thrust)
  [2.995, 'indoor'],   // oldworld: Smith's counter interior (stays indoor grade)
  [6.21, 'day'],       // underdog: street, shutters coming down
  [10.183, 'day'],     // memphis: storefront reveal, warm morning
  [12.769, 'indoor'],  // turnstile + refuse: bright self-service interior
  [22.119, 'day'],     // brassband: opening spectacle on the street
  [26.703, 'indoor'],  // theft: aisles -> checkout
  [31.626, 'day'],     // growth + copycats: storefronts multiply
  [37.51, 'indoor'],   // twist + crash: bank / ticker interior
  [49.172, 'golden'],  // pinkpalace: quiet golden loss
  [52.189, 'golden'],  // without_him: golden streets of stores
  [55.679, 'indoor'],  // punchline: modern supermarket aisle callback
];

// INTERIOR practical-light config, coordinates read off engine/kits/grocery/store.tsx:
//   shell x -4..4, z -14 (back wall) .. 4 (front wall/door), floor centre [0, -5], ceiling 3.6;
//   aisle shelf runs at x = +-1.3, z -11.85..-2.25; checkout counter at [-2.4, 1.6];
//   pendants at [0, 2.95, -10/-6/-2/1.5] plus [-2.4, 2.95, 1.6] over the counter, [2.6, 2.95, 1.5].
// shots is DELIBERATELY empty: listing a shot here switches Video.tsx to the workshop practical rig
// (LOOK_PREM.interior: sun x0.28, sky x0.24, one lamp spot pool) - a moody single-pool interior that
// would fight the bright, even, inviting store this story needs and the 'indoor' grade above. The
// grocery's practical light instead comes from STORE_FX (pendant glows at the real pendant positions,
// light shafts, warm point at [0, 2.8, 1.5]) over full daylight through the open roof/front windows.
// The coordinates below are still the correct grocery-centre config, ready if stills ever show the
// interior too flat: add the interior shot names and expect a darker lamp-pool look, then re-measure.
export const INTERIOR = {
  shots: [] as string[],
  centre: [0, -5] as [number, number],        // store floor centre (sun/shadow anchor if activated)
  pool: [0, 0, -4] as [number, number, number],   // middle of the central aisle between the shelf runs
  lamp: [0, 2.95, -6] as [number, number, number],    // central pendant
  lampPt: [0, 2.8, -2] as [number, number, number],   // next pendant toward the door
  cool: [0, 2.2, 3.6] as [number, number, number],    // cool daylight from the glazed front/door
  warm: [0, 2.8, 1.5] as [number, number, number],    // warm practical over the entrance/checkout end
};

/** night mood 0..1: stays 0 - this is a daytime story. Mood is a blue-night shift (sun/grade/lamp pool
 *  at the checkout) and would dirty the morning and the golden payoff. Old-way vs new-way contrast is
 *  carried by TOD (day street -> bright indoor -> golden), not by mood. */
export const MOOD = (_f: number) => 0;

/** This story IS the grocery store: keep pendant glows, light shafts and the warm store point light.
 *  The warm spill at the door is also what makes the golden payoff exterior read as inviting. */
export const STORE_FX = true;
