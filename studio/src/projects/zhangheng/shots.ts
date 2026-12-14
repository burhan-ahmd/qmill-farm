// Zhang Heng — 24-shot redesign table (REDESIGN_SHOTS.md + SHOT_CONTRACT.md).
// Pure data, deterministic: frame -> shot is a pure function, hard cuts at every
// boundary, no hero travelling between places (the right-walk street is dead).
//
// COORDINATES (all agents build to this):
// - Six enclosed places at world anchors PLACE_X. cam/look/cast `x` are LOCAL
//   offsets from PLACE_X[place]; `z` is world z (camera side is +z, back wall
//   / throne / horizon toward -z, floor y=0, feet y=0).
// - The jar (where a place has one) sits at local (0, z=-0.6), 2.15 tall incl.
//   plinth. West dragon ball seated at local (-0.78, 1.72, -0.15); west toad
//   mouth at (-0.78, 0.62, -0.15). The jar never travels: palace = presentation
//   copy, workshop = under construction, jarHall/terrace = one installation
//   seen inside and outside. Market + westGate have no jar.
// - Camera poses are real 3D geometry: cam0 -> cam1 moves in x AND y AND z in
//   every shot (plunge / orbit / crane / low / overhead / OTS / insert), and
//   cam z stays > 1.2 (collision margin from the cast lane / foreground set).
// - Ball continuity: tremble tease shot 1 (flash-forward, does not fall),
//   seated through shot 10's strain, release f748, LAND f762 (25.39s CLANG)
//   inside shot 11, resting in the toad in every jar shot after that.
//
// V6 INTEGRATION (shots.ts + camera.ts only; v6-reports agent02/05/06/08/09/
// 10/11, conflicts resolved by the parent: palace=09, workshop=02,
// market/gate/terrace=10, ending=08, crops 10/11/14/15=05, shot-11 look-y=11,
// caption-feet look-dy=06 only where no other agent changed the shot —
// shots 1/9/12/17/19):
// - Palace (09): emperor dais-east under a high crane (2), scribe out of the
//   MS two-shot (3), official in FRONT of the west ring + WS-MS (4), unveil
//   ECU->MS reveal so Zhang's face is whole (5).
// - Workshop (02): all three cast in every shot — pour/bellows/inspect (6),
//   hammer/bellows/count (7 ECU->MS), overhead hammer/bellows/peer (8).
//   Gate-driven deviations, thresholds untouched: 6 is WS-MS not MS (MS made
//   5/6/7 three adjacent MS and left no wide workshop shot for the sign;
//   fov 60->58 keeps that sign whole, Zhang x0.02 clears the boy's head),
//   7 fov 57.5->55.5 (boy/founder witness crop), 8 is overhead MW not
//   'overhead' (insert band h>=27% is geometrically impossible with the
//   3-cast triangle in 9:16; cast/cam adjusted for body-overlap + sign).
// - Crops (05) + slab look (11): Zhang front-east in 10/11/15, ball left-
//   third, f748 release / f762 LAND timing untouched; 14 orbit swing cut to
//   ~8deg so both witnesses stay in frame.
// - Market/gate/terrace (10): closer 13/16/18/21, 16 EWS-WS->WS; gate tweaks
//   13 look1 x-0.07 (tea witness crop), 18 Zhang x0.32 (head gap).
// - Ending (08): 22 south face CU (no dragon over the head), 23 high-west
//   ECU west column only (Zhang out of frame east, cam0 widened to the
//   agent08 fallback so cam delta clears the 3-axis gate), 24 WS-MS whole-
//   jar crane-up hold (hold pose in camera.ts, fov 47->50->51); gate tweak:
//   24 camera moved west/closer than agent08 so the LINGTAI board exits
//   frame whole-or-out and Zhang's head clears the principal band.
// - Env/scene/rig/cast coupled fixes in the reports (bellows/furnace/anvil,
//   sign moves, dragon dimming, HERO_ACTIVITY) are NOT in this table.
//
// CAMERA-GATE FIX (assertCameraStops, thresholds untouched): EWS-WS was
// missing, close 8<10, contrast cuts 11/23<12, orbit swings 2<4, cut
// jumps into 14/17/18 <0.8m. Honest geometry, no relabel-only tricks:
// - 9 WS-MS -> EWS-WS pure relabel: principal body 20.1/22.8/25.3%
//   (first/mid/last) sits inside the EWS-WS body band 8-24% at mid,
//   camera head 7.3% inside 3-10%; LINGTAI sign whole+readable mid.
// - 8 MW -> CU and 12 MS -> CU are REAL push-ins (head mid 12.3->17.9%
//   overhead peer, 9.6->16.4% reaction; CU band 16-40%), witnesses
//   kept as edge depth with head centres in frame at first/mid.
// - Orbit swings >=20deg: 17 cam0 west/low + cam1 east/close
//   (18.2->30.7deg), 22 solo CU arc widened west->east around Zhang
//   (5.1->23.5deg); with 15/20 that is 4. (18 east-cam orbit was
//   rejected: messenger/Zhang head gap fell 0.47->0.34 widths.)
//   Cut jumps: into 14 0.69->0.90m (cam0 south/low, fov 48/44->
//   43/42.5 so CU head mid stays >=16%), into 17 0.40->1.09m,
//   into 18 0.54->1.06m (cam0 up/south, head gap 0.51 preserved).
//   Shots 10/11 + f762 ball gate untouched.

// V6.1 INTEGRATION A (shots.ts + camera.ts + captions.tsx only; v6-reports
// fix02/03/05/10/11/12, parent conflicts: shot12 = fix03 MS feet-clear
// primary + fix11 cast andar, shot8 = fix02 workshop primary):
// - fix12 palace 2-4: emperor throne axis + cast flank jar plane, scribe out
//   of 2, 2 EWS-WS / 3 MW relabels load-bearing (contrast + size bands).
//   Emperor scale 1.14->1.32 is characters3d/scene — NOT this file.
// - fix02 workshop 6-8: boy/founder/Zhang front lanes, boy ek hi lane
//   (-1.08,0.08). Gate-driven deviations (thresholds untouched): fix02
//   values par boy head shot6 x-8% cropped + shot8 CU head mid 14.5%<16 +
//   boy/Zhang head-gap fail tha, is liye 6 widen/pull-back (fov62/60),
//   8 push-in (fov55/53, founder x0.72), Zhang 6/7 east (0.00/-0.19).
//   Env bellows/bench/sign/floor package env integrator ka hai.
// - fix05 shots 10/11: Zhang (1.15,-0.05) dono, look east pan, fov -2/-2.5,
//   f762 ball gate rakha (predicted ball x26.0% y59.0%).
// - fix03 caption-feet: 12 CU->MS + 14 CU->MS pull-back (feet <=0.775),
//   13 look dy-1.0, 16 pull-back, 21 look dy-0.20 + halka pull-back/
//   look-west (fix11 terrace sign nayi jagah par last frame safe-area). Deviations: 12/14 MS
//   strict head-gap ke liye witnesses wapas spread (12 guard/scribe
//   -1.32/1.30 heads x6-97 andar; 14 market/tea -0.78/1.10); 16 sign-top
//   safe-area ke liye low cam + look-up compromise + fov64/62 (fix03
//   dy-0.6 par WEST GATE sign top y1.9% half-crop tha; ab feet y78%,
//   sign whole-safe QA pass).
// - fix10 shot24: pullback aadha, cam1 [-3.20,2.46,4.83] fov50.5
//   (camera.ts fovOverride 50->50.5 sync).
// - fix11 shot22 sign env ka hai, yahan nahi. Captions fadeIn0/fadeOut3
//   captions.tsx mein (fix03 ghost words).
// - CLOSE COUNT: 12/14 MS hone se close 10->8 gir gaya tha; threshold
//   weaken NAHI kiya — honest push-ins: shot1 MS->CU (face whole head
//   mid 17.6%, ball left edge) + shot17 MS->CU tracking beside messenger
//   (head mid QA >=16%). Close wapas 10, contrast cuts >=12, assert PASS.
//
// V7 FIX2 framing (stills out/zh-v7, shots/camera only, gates untouched):
// f91 emperor tiny -> shot2 push-in/fov-5.5, emperor throne-centre x0.05,
// flank cast peeche (principal band rakha); f688 Zhang edge -> 10/11
// Zhang x1.15->0.95 (ball gate same); f910 blue blob (market centre
// decal) -> shot13 low cam + tilt-up, blob bottom se bahar/flat;
// f1168 sign hidden + slab -> shot16 lower/tilt-up/push/fov-4,
// messenger peeche-east (sar sign ke neeche), slabs caption ke neeche;
// f1525 Zhang edge -> shot21 pull-back + fov+1 + look-east halka;
// f1588 jar half + sign crop -> shot22 west-orbit arc, look Zhang par,
// jar sirf left shoulder, LINGTAI sign poora frame se bahar (CU mein
// whole-jar+sign geometrically impossible, head CU band rakha);
// f1650 plaque crop -> shot23 pull-back + fov+2, plaque margin andar;
// f1740 hero small -> shot24 push-in (hold camera.ts sync) + Zhang
// aage-west, body/head bare, sar edge se andar.

// V8 INTEGRATION C (shots.ts + camera.ts only; v8-reports agent02/03/05/
// 07/09/11, priority specific shot fixes > slab table):
// - agent02 shot21 guard west-south + cam pull-back/look-west (sign
//   y4.45 env/QA doosre integrator ke paas pehle se tha; sign ab
//   x11-50% whole safe-area teeno frames).
// - agent03 shot13 cast lanes: official back-gap centre, principals
//   spread, paanchon sar alag. Blue oval env medX fix hai, yahan nahi.
// - agent05 shot17 CU->MS whole horse (2.80m ghora CU mein impossible
//   tha) + camera.ts MESSENGER.width 2.33->2.80. Close count 10->9
//   compensation: shot12 MS->CU honest push-in (fov 68->52 normalize,
//   whip-arc orbit, witnesses compress, head mid CU band). Gate tune
//   17 cam z-0.15/fov47.5-46.5 taake strict MS body band poora ho.
// - agent09 ECU 10/11/15/19 (+23 merge): 11/15 true ECU Zhang poora
//   bahar, 10 vigil two-shot sar poora andar, 19 halki safai, camera.ts
//   cInf 10/11/15 =12. Deviations (gates/visual, thresholds untouched):
//   10 cam0 x/cam pull/Zhang lane (x-delta + head-box crop), 11 cam0
//   peeche (cut jump into11) + Zhang x1.90 (start sliver), 15 Zhang
//   x1.85 (last sliver). f748/f762 timing bilkul untouched, ball f762
//   x40% y66% dia8.2%.
// - agent11 ending 22/23/24 (agent09 se conflict mein agent11 jeeta;
//   23 merge = agent11 ECU hold, agent09 push/plaque-out/Zhang-out
//   intents is se zyada poore). 24 hold pose camera.ts sync
//   (hold fov46, pull-back sirf last 1s). Deviation: 22 cam1 x0.65
//   orbit-swing margin. 24 label WS-MS hi honest hai (body mid 44.3%
//   band 22-45 ke andar, head 13.3% <=14).
// - agent07 slab MODERATE alpha0.12-0.35 sirf shots 2/3/4/5/6/7/8/9/
//   14/18/20 par (caption-feet cap: feet mid <=~79%, sar edge bands
//   rakhe; 9 body band badla is liye EWS-WS->WS honest relabel +
//   Zhang lane x1.25). Slab <=8% chase NAHI kiya — woh caption-feet
//   torta tha. SKIPPED slab: 1 (pehle se slab ~8-13%, sar edge), 16
//   (sign safe-area + feet pehle se caption mein), aur saare specific-
//   fix shots 10/11/13/15/17/19/21/22/23/24 (specific > slab; 22/23/24
//   agent11 se slab pehle hi <8-10%, 21/17 pull-back slab ke ulta hai
//   lekin guard/horse fix lazmi tha).

import type {CastId} from './characters3d';

export type PlaceId = 'palace' | 'workshop' | 'jarHall' | 'market' | 'westGate' | 'terrace';

export const PLACE_X: Record<PlaceId, number> = {
  palace: 0,
  workshop: 16,
  jarHall: 32,
  market: 48,
  westGate: 64,
  terrace: 80,
};

export type BallState = 'seated' | 'tremble' | 'falling' | 'resting' | 'none';

export type ShotDef = {
  id: number;
  f0: number;
  f1: number;
  place: PlaceId;
  name: string;
  move: string;
  scale: string;
  cam0: [number, number, number];
  cam1: [number, number, number];
  look0: [number, number, number];
  look1: [number, number, number];
  fov0: number;
  fov1: number;
  cast: Partial<Record<CastId, {x: number; z: number; activity: string}>>;
  ball: BallState;
};

export const SHOTS24: ShotDef[] = [
  // ---- 1: terrace night, flash-forward tease. Ball trembles, does NOT fall.
  // CU (v6.1 honest push-in, close count): west ball left edge, face right whole.
  {
    id: 1, f0: 0, f1: 51, place: 'terrace', scale: 'CU', ball: 'tremble',
    name: 'Terrace night CU: trembling west ball left edge, Zhang Heng face right whole',
    move: 'low orbit push-in insert',
    cam0: [-1.85, 2.05, 3.55], cam1: [-1.40, 1.86, 3.85],
    look0: [0.23, 1.20, -0.25], look1: [0.28, 1.18, -0.24],
    fov0: 49, fov1: 48,
    cast: {zhangHeng: {x: 0.46, z: 0.58, activity: 'point-west-dragon'}},
  },
  // ---- 2-5: palace hall, morning unveiling (v6.1 fix12). Emperor throne
  // axis behind jar, cast flank on jar plane 2-4 (belly khula), MS unveil 5.
  {
    id: 2, f0: 51, f1: 132, place: 'palace', scale: 'EWS-WS', ball: 'seated',
    name: 'Palace hall morning: emperor enthroned centre behind jar, official + Zhang flank clear of belly',
    move: 'crane descent push through pillars',
    // v7 fix2 f91: push-in + fov-5.5 (emperor head ~4.8->5.7%), emperor
    // throne-centre, flank cast peeche taake principal EWS-WS band mein rahe.
    // v8 agent07 slab moderate alpha0.20 (EWS-WS body band cap; full
    // table caption-feet + size band dono torta tha).
    cam0: [0.05, 2.77, 6.92], cam1: [0.58, 2.57, 6.54], // cam1 x0.58: lateral move amplitude (variety creep cap)
    look0: [0.00, 1.72, -0.95], look1: [0.02, 1.68, -0.92], // look1 x0.02: Zhang sar principal band margin
    fov0: 49.7, fov1: 51.1,
    cast: {
      emperor: {x: 0.05, z: -5.45, activity: 'solemn-scan-enthroned'},
      courtOfficial: {x: -1.50, z: -1.40, activity: 'lean-sceptical-fan'},
      zhangHeng: {x: 1.50, z: -1.30, activity: 'present-jar-cloth-aside'},
    },
  },
  {
    id: 3, f0: 132, f1: 192, place: 'palace', scale: 'MW', ball: 'seated',
    name: 'Palace flank MW: official west, Zhang east, whole jar belly in centre gap',
    move: 'over-shoulder (OTS) lateral dolly pillar wipe',
    // v8 agent07 slab moderate alpha0.12 (zyada par dono sar edge crop
    // thay: principal band/witness band).
    cam0: [-0.34, 1.80, 5.84], cam1: [-0.95, 2.00, 5.45], // cam1 x-0.95: lateral amplitude (variety creep cap)
    look0: [0.02, 1.55, -0.70], look1: [0.04, 1.52, -0.70], // look1 x0.04: official witness band andar
    fov0: 54.8, fov1: 56,
    cast: {
      zhangHeng: {x: 1.28, z: -0.45, activity: 'present-gesture'},
      courtOfficial: {x: -1.28, z: -0.55, activity: 'lean-in-sceptical-fan'},
    },
  },
  {
    id: 4, f0: 192, f1: 249, place: 'palace', scale: 'WS-MS', ball: 'seated',
    name: 'Zhang Heng + official flank the jar, west column clear, faces clear of ring',
    move: 'slow orbit rack focus flank faces',
    // v8 agent07 slab moderate alpha0.35.
    cam0: [0.32, 1.71, 6.56], cam1: [-0.14, 1.91, 6.19],
    look0: [0.02, 1.80, -0.65], look1: [0.02, 1.74, -0.65],
    fov0: 53.3, fov1: 55,
    cast: {
      zhangHeng: {x: 1.32, z: -0.25, activity: 'grip-cloth-earnest'},
      courtOfficial: {x: -1.38, z: -0.35, activity: 'raised-brow-react'},
    },
  },
  {
    id: 5, f0: 249, f1: 327, place: 'palace', scale: 'MS', ball: 'seated',
    name: 'Unveil MS: west dragon + ball left, jar centre, Zhang Heng face right whole',
    move: 'crane up pull-back unveil reveal',
    // v8 agent07 slab moderate alpha0.15 (zyada par sar edge + feet
    // caption band mein jata tha).
    cam0: [-0.99, 1.86, 5.18], cam1: [-0.52, 2.04, 5.61],
    look0: [0.34, 1.35, -0.48], look1: [0.38, 1.34, -0.48],
    fov0: 53, fov1: 51,
    cast: {
      zhangHeng: {x: 1.18, z: 0.32, activity: 'unveil-cloth-whip'},
    },
  },
  // ---- 6-8: bronze workshop, forge montage (v6.1 fix02 primary). All three
  // cast front lanes every shot: pour/bellows/inspect, hammer/bellows/count,
  // overhead CU peer — gate deviations header mein likhe hain.
  {
    id: 6, f0: 327, f1: 396, place: 'workshop', scale: 'WS-MS', ball: 'none',
    name: 'Workshop WS-MS: founder pouring right, bellows boy left, Zhang inspecting centre',
    move: 'crane down push-in workshop pour',
    // v8 agent07 slab moderate alpha0.22 (caption-feet cap).
    cam0: [-0.58, 2.31, 5.41], cam1: [-0.05, 1.97, 5.03],
    look0: [-0.05, 1.43, -0.95], look1: [-0.02, 1.37, -0.90],
    fov0: 61.6, fov1: 60,
    cast: {
      bronzeFounder: {x: 0.98, z: 0.02, activity: 'pour-molten'},
      apprenticeBoy: {x: -1.08, z: 0.08, activity: 'bellows'},
      zhangHeng: {x: 0.00, z: 0.42, activity: 'inspect-dragon-mould'},
    },
  },
  {
    id: 7, f0: 396, f1: 477, place: 'workshop', scale: 'MS', ball: 'seated',
    name: 'Workshop MS: founder hammering right, bellows boy left, Zhang counting centre',
    move: 'west orbit MS hammer forge',
    // v8 agent07 slab moderate alpha0.15 (founder sar edge + caption-feet cap).
    cam0: [-1.02, 2.19, 5.07], cam1: [-1.41, 1.99, 4.69],
    look0: [0.00, 1.30, -0.65], look1: [-0.18, 1.28, -0.58],
    fov0: 57.9, fov1: 57.5,
    cast: {
      bronzeFounder: {x: 0.92, z: -0.22, activity: 'hammer-forge'},
      apprenticeBoy: {x: -1.08, z: 0.08, activity: 'bellows'},
      zhangHeng: {x: -0.19, z: 0.30, activity: 'count-dragons'},
    },
  },
  {
    id: 8, f0: 477, f1: 561, place: 'workshop', scale: 'CU', ball: 'seated',
    name: 'Overhead CU ring: founder hammering NE, bellows boy west, Zhang south peer',
    move: 'overhead orbit push-in insert',
    // v8 agent07 slab moderate alpha0.15 (overhead tilt + boy sar edge).
    cam0: [-0.60, 3.92, 4.05], cam1: [-0.98, 3.72, 3.70],
    look0: [-0.08, 1.09, -0.12], look1: [-0.20, 1.09, -0.06],
    fov0: 54.4, fov1: 53,
    cast: {
      bronzeFounder: {x: 0.72, z: -0.10, activity: 'hammer-forge'},
      apprenticeBoy: {x: -1.08, z: 0.08, activity: 'bellows'},
      zhangHeng: {x: -0.28, z: 0.70, activity: 'peer-into-jar'},
    },
  },
  // ---- 9-12: jar hall, dusk install -> lantern night -> the drop (f762 CLANG).
  // v8: 9 WS (slab push + honest relabel), 10 vigil ECU Zhang andar,
  // 11 true ECU Zhang poora bahar, 12 reaction CU (close-count comp.).
  {
    id: 9, f0: 561, f1: 639, place: 'jarHall', scale: 'WS', ball: 'seated',
    name: 'Jar hall dusk WS: installed jar, Zhang + scribe + servant + guard',
    move: 'crane down push-in reveal',
    // v8 agent07 slab moderate alpha0.25; body EWS-WS band (<=24%) se
    // oopar gaya is liye honest relabel WS (band 18-32%). cam1 z5.95
    // (alpha interpolation par z-delta gate gir raha tha), Zhang lane
    // x1.48->1.30 (agent07 suggestion 1.35 ke qareeb; warna sar edge crop).
    cam0: [-1.20, 2.58, 6.33], cam1: [0.53, 1.36, 5.95],
    look0: [-0.01, 1.91, -0.90], look1: [0.01, 1.85, -0.84], // look1 x0.01: Zhang sar principal band margin
    fov0: 58, fov1: 54.5,
    cast: {
      zhangHeng: {x: 1.30, z: -0.45, activity: 'vigil-watch-jar'}, // x1.30: scribe head-gap >=0.45 widths
      scribeWoman: {x: 0.35, z: -0.10, activity: 'write-brush'},
      servantGirl: {x: -0.45, z: -0.05, activity: 'carry-tray'},
      guard: {x: -1.45, z: -0.85, activity: 'march-scan'},
    },
  },
  {
    id: 10, f0: 639, f1: 738, place: 'jarHall', scale: 'ECU', ball: 'tremble',
    name: 'Lantern night ECU: west column left-third, Zhang face right whole',
    move: 'slow orbit insert rack focus',
    // v8 agent09: moderate push (az -38->-47deg), Zhang aage-west robe
    // toad ring se alag. Gate/visual deviations: cam0 x-3.40 (agent09
    // -3.60 par x-delta 0.15 fail tha); look east +0.12 aur Zhang
    // (0.60,0.24) + halka pull-back — agent09 values par head box x79-108%
    // edge crop tha (un ka span approx chhota tha), ab sar poora andar,
    // ball seat x~18-21% left-third mein rehta hai.
    cam0: [-3.40, 2.85, 3.85], cam1: [-3.80, 2.55, 3.50],
    look0: [0.14, 1.00, -0.20], look1: [0.04, 0.98, -0.20],
    fov0: 39, fov1: 38,
    cast: {
      zhangHeng: {x: 0.60, z: 0.24, activity: 'watch-eyes'},
    },
  },
  {
    id: 11, f0: 738, f1: 792, place: 'jarHall', scale: 'ECU', ball: 'falling',
    name: 'THE DROP: release f748, camera plunges with ball, lands f762 CLANG',
    move: 'vertical plunge insert with falling ball',
    // v8 agent09 TRUE ECU: Zhang poora bahar east (reaction shot12 mein),
    // ball f762 centre-left bara. f748/f762 timing untouched. Gate
    // deviations: cam0 peeche [-4.65,2.75,3.60] (agent09 cam0 par cut
    // jump into11 sirf 0.38m tha; ab plunge push-in bhi banta hai),
    // cam1 x-3.34 (x-delta 0.32, agent09 ka exact 0.30 borderline tha).
    cam0: [-4.65, 2.75, 3.60], cam1: [-3.34, 1.45, 1.84],
    look0: [-0.40, 1.20, -0.22], look1: [-0.46, 1.10, -0.22],
    fov0: 39, fov1: 37,
    cast: {
      zhangHeng: {x: 1.90, z: 0.10, activity: 'watch-eyes'}, // x1.90: cam0 pull-back par bhi sar poora bahar (1.50 par start sliver tha)
    },
  },
  {
    id: 12, f0: 792, f1: 873, place: 'jarHall', scale: 'CU', ball: 'resting',
    name: 'Reaction CU: Zhang certain centre, guard + scribe shock at edges',
    move: 'reaction whip-arc orbit push-in',
    // v8 close-count compensation (shot17 CU->MS): honest push-in MS->CU,
    // fov 68/65.5 -> 52/50 (distortion bhi khatm), whip-arc orbit swing
    // barhaya (shot15 ECU orbit 16.7deg reh gaya tha), witnesses andar
    // compress taake edge sliver na banein. Head mid CU band mein.
    cam0: [-1.15, 1.85, 4.05], cam1: [0.80, 1.45, 3.60],
    look0: [-0.10, 1.08, -0.85], look1: [0.10, 1.08, -0.79],
    fov0: 52, fov1: 50,
    cast: {
      guard: {x: -1.02, z: -1.45, activity: 'head-snap-round'},
      scribeWoman: {x: 1.00, z: -1.25, activity: 'brush-halt-shock'},
      zhangHeng: {x: 0.05, z: 0.55, activity: 'certain-eyes-to-west-dragon'}, // z0.55: CU head mid band margin ke saath
    },
  },
  // ---- 13-14: market square, next morning calm -> laughter. 13 look dy-1.0
  // feet caption-clear (v6.1 fix03); 14 MS low crane pull-back feet-clear,
  // witnesses spread MS head-gap ke liye, frame ke andar.
  {
    id: 13, f0: 873, f1: 948, place: 'market', scale: 'WS-MS', ball: 'none',
    name: 'Market morning: stalls, still banners, steady tea stream, no shaking',
    move: 'low push-in orbit market square',
    // v7 fix2 f910 low cam; blue oval ka asal fix env medallion medX=2.6
    // hai (v8 agent03, env integrator) — camera se blob nahi gaya tha.
    // v8 agent03 cast lanes: official back-gap centre (-0.02,-2.90),
    // principals halka spread. Gate tune: agent03 exact spread par
    // tea/Zhang + market/scribe head-gap/body-overlap strict allowlist
    // envelope (gap>=0.10 widths, overlap<=22%) se bahar chala gaya tha,
    // is liye darmiyani lanes + witnesses halka bahar + fov +1.5 —
    // official ka sar/hat phir bhi gap mein poora, paanchon sar alag.
    cam0: [0.20, 0.62, 4.35], cam1: [-0.12, 0.44, 4.03],
    look0: [0.00, 1.60, -1.65], look1: [-0.07, 1.50, -1.60],
    fov0: 63.5, fov1: 62,
    cast: {
      teaSeller: {x: -1.70, z: -2.30, activity: 'tea-pour-steady'},
      marketWoman: {x: 1.48, z: -2.00, activity: 'carry-silk-bolt'},
      zhangHeng: {x: -0.62, z: -0.45, activity: 'cross-with-scroll'},
      scribeWoman: {x: 0.50, z: -0.42, activity: 'cross-write-scroll'},
      courtOfficial: {x: -0.02, z: -2.90, activity: 'watch-sceptical'},
    },
  },
  {
    id: 14, f0: 948, f1: 1032, place: 'market', scale: 'MS', ball: 'none',
    name: 'Official laughs + points, market witnesses behind, feet caption-clear',
    move: 'low crane push MS laughing official',
    // v8 agent07 slab moderate alpha0.20 (caption-feet cap; v6.1
    // fix03 feet-clear design zyada tor-na nahi tha).
    cam0: [0.20, 0.59, 4.82], cam1: [-0.15, 1.55, 3.73],
    look0: [0.08, 1.18, -0.65], look1: [0.08, 1.18, -0.65],
    fov0: 49, fov1: 48.5,
    cast: {
      courtOfficial: {x: 0.12, z: -0.6, activity: 'laugh-point-fan'},
      marketWoman: {x: -0.78, z: -1.45, activity: 'grin-laugh'},
      teaSeller: {x: 1.10, z: -1.95, activity: 'chuckle-pour'},
    },
  },
  // ---- 15: jar hall afternoon, empty jaw above fallen ball (doubt).
  // v8 agent09 true ECU orbit: west column centre mein, Zhang poora bahar.
  {
    id: 15, f0: 1032, f1: 1131, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Afternoon ECU: empty west jaw above, ball in toad below, one column',
    move: 'slow push orbit insert empty jaw',
    // v8 agent09 TRUE ECU orbit (az -34->-50deg): hero column kinare se
    // centre mein, Zhang poora bahar east (doubt beat column ka hai).
    cam0: [-2.74, 2.50, 3.46], cam1: [-3.22, 2.05, 2.10],
    look0: [-0.30, 1.04, -0.24], look1: [-0.42, 1.04, -0.24],
    fov0: 44, fov1: 42,
    cast: {
      zhangHeng: {x: 1.85, z: -0.20, activity: 'study-empty-jaw-hover'}, // x1.85: head box poora bahar (1.55 par last-frame sliver tha)
    },
  },
  // ---- 16-18: west gate road, dawn messenger arrival montage. 16 WS:
  // whole WEST GATE board safe-area mein; 17 MS whole horse (v8 agent05,
  // CU mein ghora poora impossible tha); 18 handover WS-MS.
  {
    id: 16, f0: 1131, f1: 1206, place: 'westGate', scale: 'WS', ball: 'none',
    name: 'Dawn road: WEST GATE sign whole in frame, messenger gallops to gate',
    move: 'ground-level low crane up reveal',
    // v7 fix2 f1168: cam neeche/tilt-up/push + fov-4 — ABOUT 400 sign
    // rider ke sar ke oopar khula, foreground slabs caption ke neeche,
    // WEST GATE board poora safe-area mein. Messenger peeche-east.
    cam0: [-2.60, 0.38, 7.45], cam1: [-0.50, 0.82, 6.20],
    look0: [-0.45, 3.15, -2.10], look1: [-0.05, 2.75, -1.90],
    fov0: 60, fov1: 58,
    cast: {
      messenger: {x: 0.05, z: -2.05, activity: 'gallop-horseback'},
      farmerWitness: {x: 1.28, z: -1.55, activity: 'step-off-road-shield-eyes'},
    },
  },
  {
    id: 17, f0: 1206, f1: 1287, place: 'westGate', scale: 'MS', ball: 'none',
    name: 'Under the arch MS: whole horse + messenger, red report tube bouncing',
    move: 'tracking orbit to front three-quarter',
    // v8 agent05: ghora 2.80m lamba hai, CU mein poora 9:16 mein
    // geometrically impossible tha (frame ka 141%). Pull-back + fov
    // widen + look horse-centre, cam1 cam0 se door (naak bahar na nikle),
    // CU->MS honest relabel. Close count shot12 CU push-in se wapas.
    // Gate tune: cam z-0.15 + fov 47.5/46.5 (agent05 50/49 par strict
    // MS body band 32% se neeche 30.2% tha; ab ~32.7%, ghora sweep
    // x~4.5-95% — poora frame mein, safe-area margin halka kam).
    cam0: [-1.60, 1.32, 4.45], cam1: [1.05, 1.68, 4.85],
    look0: [-0.20, 1.18, -2.10], look1: [-0.30, 1.18, -2.35],
    fov0: 47.5, fov1: 46.5,
    cast: {
      messenger: {x: -0.52, z: -2.38, activity: 'gallop-exhausted-report-tube'},
    },
  },
  {
    id: 18, f0: 1287, f1: 1365, place: 'westGate', scale: 'WS-MS', ball: 'none',
    name: 'Gate square: messenger kneels, tube changes hands, direction line drawn',
    move: 'crane down push through crowd arc',
    // v8 agent07 slab moderate alpha0.30 (cam0 y2.48: cut jump into18
    // >=0.8m gate, alpha par 0.75m reh gaya tha).
    cam0: [1.10, 2.48, 4.40], cam1: [0.05, 1.30, 3.71],
    look0: [0.12, 1.62, -0.95], look1: [0.10, 1.46, -0.90],
    fov0: 58, fov1: 56,
    cast: {
      messenger: {x: -0.52, z: -1.30, activity: 'kneel-present-tube'},
      zhangHeng: {x: 0.32, z: -1.20, activity: 'receive-tube'},
      scribeWoman: {x: 1.22, z: -1.95, activity: 'unroll-scroll-draw-line'},
    },
  },
  // ---- 19: jar hall, light line arrives at the toad (match cut from map line).
  // Look y0.60 (v6 agent06) so toad/ball sit above the caption ink.
  {
    id: 19, f0: 1365, f1: 1428, place: 'jarHall', scale: 'ECU', ball: 'resting',
    name: 'Floor light line ECU: line travels to toad + ball centre, no steps',
    move: 'floor-level low dolly insert',
    // v7 fix2 gate: insert qareeb (subject size-range >=8x, pehle 6.8x
    // FAIL tha), Zhang x0.65 taake right-edge sliver na bane.
    cam0: [-3.30, 0.82, 2.05], cam1: [-3.65, 1.05, 1.65],
    // v8 agent09 halki safai: look west/up halka, Zhang peeche-east
    // chhota + jar belly se alag. Cam/fov waisay hi (sab se saaf ECU tha).
    look0: [-0.38, 0.62, -0.16], look1: [-0.38, 0.62, -0.14],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 1.02, z: -0.42, activity: 'hand-rests-near-jar'},
    },
  },
  // ---- 20: palace revisited, flatter light, reversed power. Official CU
  // centre, Zhang beside him; both foreground, nobody behind the jar.
  {
    id: 20, f0: 1428, f1: 1491, place: 'palace', scale: 'CU', ball: 'none',
    name: 'Palace later: official fan lowers + head bows, Zhang watches beside',
    move: 'over-shoulder (OTS) push CU bow',
    // v7 agent03 f1490: orbit 2.95->2.20m symmetric, look cast plane par
    // (parallax khatm), fov1 48, cast halka andar — dono sar poore shot andar.
    // v8 agent07 slab moderate alpha0.30.
    cam0: [-1.39, 0.40, 3.98], cam1: [0.72, 1.00, 4.34],
    look0: [-0.16, 1.18, 0.35], look1: [-0.16, 1.24, 0.35],
    fov0: 50, fov1: 48,
    cast: {
      courtOfficial: {x: 0.08, z: 0.70, activity: 'bow-fan-lower'},
      zhangHeng: {x: -0.55, z: 0.60, activity: 'quiet-watch'},
    },
  },
  // ---- 21-24: terrace night finale. v8: 21 agent02 guard/sign, 22-24
  // agent11 ending hero (22 banner whole->out, 23 ECU hold, 24 hero hold).
  {
    id: 21, f0: 1491, f1: 1560, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Terrace night: jar + group large, armillary + stars behind',
    move: 'slow crane down orbit wide',
    // v8 agent02 f1525: guard west-south (chehra west dragons se alag),
    // cam pull-back z+0.30 + look west 0.15 (sign safe-area andar, shield
    // crop nahi). Sign ooncha y4.45 env mein hai (doosra integrator).
    cam0: [0.24, 2.02, 6.48], cam1: [-0.10, 1.86, 6.15],
    look0: [-0.13, 1.30, -0.70], look1: [-0.13, 1.26, -0.68],
    fov0: 56, fov1: 54.5,
    cast: {
      zhangHeng: {x: 1.05, z: -0.35, activity: 'stand-by-jar-stargaze'},
      scribeWoman: {x: 0.18, z: 0.10, activity: 'stand-record-closed'},
      guard: {x: -1.18, z: 0.05, activity: 'terrace-door-watch'},
    },
  },
  // 22 CU: orbit arc west->east around Zhang (camera-gate swing 23.5deg),
  // face + hand on jar, jar shoulder left background.
  {
    id: 22, f0: 1560, f1: 1617, place: 'terrace', scale: 'CU', ball: 'resting',
    name: 'Zhang Heng face CU orbit, jar shoulder left background',
    move: 'orbit CU hand on jar',
    // v8 agent11: halki safai — banner f1560 whole, phir orbit mein
    // poora out; namePlate poora out; tile patch sikuda. Gate deviation:
    // cam1 x0.65 (agent11 0.55 par orbit swing ~19.9deg, gate >=20 ke
    // kinare par tha; shot15 swing girne ke baad margin chahiye tha).
    cam0: [-1.45, 1.88, 3.55], cam1: [0.65, 1.48, 2.95],
    look0: [0.98, 1.42, -0.35], look1: [1.24, 1.44, -0.30],
    fov0: 42, fov1: 40,
    cast: {
      zhangHeng: {x: 1.06, z: -0.25, activity: 'hand-on-jar-calm'},
    },
  },
  // 23 hero ECU: west column centre (jaw above, ball in toad), Zhang out east.
  {
    id: 23, f0: 1617, f1: 1686, place: 'terrace', scale: 'ECU', ball: 'resting',
    name: 'Hero ECU west column: empty jaw above, ball in toad below, jar edge in frame',
    move: 'west push-in insert hero column hold',
    // v8 agent11 (agent09 se conflict mein agent11 jeeta, merge): asal
    // ECU hold — column ~72-76% frame height, banner/namePlate/plaque
    // poora out (agent09 ke push-in + plaque-out + Zhang-out intents is
    // se zyada poore), tiles <8%. Zhang x2.55 poora bahar hi rakha.
    cam0: [-3.18, 2.04, 2.62], cam1: [-2.84, 1.86, 2.28],
    look0: [-0.88, 1.16, -0.28], look1: [-0.92, 1.22, -0.26],
    fov0: 37, fov1: 35.5,
    cast: {zhangHeng: {x: 2.55, z: 0.60, activity: 'watch-eyes'}},
  },
  // 24 whole-jar hero: crane up to the f1740 hold, pull-back only in
  // the last second (hold pose in camera.ts: cam [-2.66,1.92,3.86],
  // look [0.42,1.34,-0.52], fov 46 at f1740).
  {
    id: 24, f0: 1686, f1: 1770, place: 'terrace', scale: 'WS-MS', ball: 'resting',
    name: 'Whole jar hero + Zhang beside, crane up to clean hold',
    move: 'crane pull-back and up finale',
    // v8 agent11 hero hold: capped pull-back sirf last 1s, banner whole,
    // haath edge crop khatm, tiles <8% hold par. Agent11 ki gate-safe
    // pasand: cam0 x-2.42 + look0 x0.52 (x-delta 0.34 gate ke liye).
    // Hold pose camera.ts mein sync hai.
    cam0: [-2.42, 1.70, 3.72], cam1: [-2.76, 2.02, 4.08],
    look0: [0.52, 1.30, -0.50], look1: [0.44, 1.28, -0.53],
    fov0: 45.5, fov1: 47,
    cast: {
      zhangHeng: {x: 0.64, z: 0.20, activity: 'stand-by-jar'},
    },
  },
];

/** Frame -> shot + progress inside the shot. Hard cuts: t01 resets at each
 *  boundary. Frames clamp to [0, 1770]; frame 1770 reports shot 24, t01 = 1. */
export function shotAt(frame: number): {shot: ShotDef; t01: number} {
  const f = Math.max(0, Math.min(1770, frame));
  for (const shot of SHOTS24) {
    if (f < shot.f1 || shot.id === 24) {
      return {shot, t01: Math.max(0, Math.min(1, (f - shot.f0) / (shot.f1 - shot.f0)))};
    }
  }
  const shot = SHOTS24[SHOTS24.length - 1];
  return {shot, t01: 1};
}
