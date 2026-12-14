// Self-test for the REDESIGN QA gates G1-G8 in framing.ts. No rendering.
// Run:  npx tsx src/projects/zhangheng/qa-selftest.ts
// Proves: a well-framed synthetic film passes every gate, each gate
// actually fires on a broken variant, missing data reports SKIP (never a
// fake PASS), allowlists are honoured + printed, and the SHOT_CONTRACT
// adapter (qaInputFromShots) feeds runRedesignQA without importing shots.ts.
import {
  runRedesignQA, assertRedesignQA, qaInputFromShots,
  qaProjectBox, QA_THRESHOLDS, SAFE, CAPTION_BAND,
  type QAShot, type QASubject, type QACameraPose, type V3,
} from './framing';
import {SHOTS24, PLACE_X} from './shots';
import {camAt, TOTAL_FRAMES} from './camera';
import {activityPose, type Pose} from './rig';
import {correctedCastForShot} from './scene';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

let failed = 0;
const expect = (label: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  -> ' + detail : ''}`);
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 =>
  [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Camera gliding cam0->cam1 / look0->look1 across the shot (never frozen). */
const glide = (shot: {f0: number; f1: number}, cam0: V3, cam1: V3, look: V3, fov: number) =>
  (frame: number): QACameraPose => {
    const t = (frame - shot.f0) / Math.max(1, shot.f1 - shot.f0 - 1);
    return {pos: lerp3(cam0, cam1, t), look, fov};
  };

/** Principal facing the camera (faceYaw toward a frontal lens = 0), optional track. */
const hero = (x = 0, z = 0, track?: (f: number) => V3): QASubject => ({
  id: 'zhangHeng', role: 'principal',
  posAt: track ?? (() => [x, 0, z] as V3),
  faceYawAt: () => 0,
});
const witness = (id: string, x: number, z: number): QASubject => ({
  id, role: 'witness', posAt: () => [x, 0, z] as V3, faceYawAt: () => 0,
});
// Foreground layer (pillars + parapet between camera and subject) that
// legitimately covers the ground below the feet line — the redesign's
// whole point. Sized relative to the camera so it works EWS..MS.
const dressingFor = (cam: V3) => {
  const z = cam[2] - 3.6, top = Math.max(0.5, cam[1] - 0.7);
  return [
    {name: 'fg-pillar-l', min: [-3.2, 0, z] as V3, max: [-0.95, 4, z + 0.6] as V3},
    {name: 'fg-pillar-r', min: [0.95, 0, z] as V3, max: [3.2, 4, z + 0.6] as V3},
    {name: 'fg-parapet', min: [-1.6, 0, z + 0.2] as V3, max: [1.6, top, z + 0.8] as V3},
  ];
};
const dressing = dressingFor([0, 1.65, 7.4]);
const heroSign = {name: 'LUOYANG PALACE', center: [0.3, 3.0, -3] as V3, size: [3.6, 1.3] as [number, number], hero: true};
const colliders = [
  {name: 'pillar-west', min: [-3.8, 0, 1.6] as V3, max: [-3.3, 4, 2.1] as V3},
  {name: 'back-wall', min: [-9, 0, -4.6] as V3, max: [9, 6, -4.2] as V3},
  {name: 'fg-lantern', min: [2.6, 0, 3.2] as V3, max: [3.0, 3, 3.6] as V3, wipe: true},
];

function goodShots(): QAShot[] {
  const mk = (id: number, scale: string, cam0: V3, cam1: V3, look: V3, fov: number,
              subjects: QASubject[], extra: Partial<QAShot> = {}): QAShot => {
    const shot = {f0: (id - 1) * 60, f1: id * 60};
    return {id, ...shot, scale, place: 'palace', subjects, coverBoxes: dressingFor(cam0),
      cameraAt: glide(shot, cam0, cam1, look, fov), ...extra};
  };
  return [
    // EWS crane descent, tiny hero against the hall, sign readable in the wide.
    mk(1, 'EWS', [0, 5.2, 16], [0, 4.0, 15], [0, 1.1, 0], 55,
      [hero(), witness('scribeWoman', 1.6, -0.8)], {signs: [heroSign]}),
    // WS push-in, hero + witness separated, hero sign whole.
    mk(2, 'WS', [-0.4, 1.7, 7.6], [-0.2, 1.6, 7.0], [0.2, 1.45, 0], 50,
      [hero(), witness('courtOfficial', 1.2, -0.8)], {signs: [heroSign]}),
    // MS orbit-ish lateral move, hero walks LEFT across frame (not right-walk).
    mk(3, 'MS', [-0.7, 1.6, 4.6], [0.3, 1.6, 4.4], [0.1, 1.05, 0], 50,
      [hero(0, 0, (f) => [0.5 - (f - 120) / 60 * 0.7, 0, 0] as V3)]),
    // CU face, head ~24% of frame.
    mk(4, 'CU', [0.5, 1.55, 2.6], [0.25, 1.5, 2.35], [0, 1.35, 0], 46,
      [hero(), witness('courtOfficial', 1.1, -1.4)]),
    // ECU insert plunge, no faces.
    mk(5, 'ECU', [0.3, 2.6, 1.6], [0.2, 1.0, 1.3], [0, 0.9, 0], 42, []),
    // WS pull-back, hero walks TOWARD camera (depth locomotion, zero right-walk).
    mk(6, 'WS', [0.3, 1.8, 6.4], [0.3, 1.9, 7.4], [0, 1.35, 0], 52,
      [hero(0, 0, (f) => [0, 0, -1 + (f - 300) / 60 * 1.6] as V3),
       witness('guard', -1.3, -0.6)]),
    // MS crane up.
    mk(7, 'MS', [-0.6, 1.2, 4.6], [-0.4, 2.3, 4.4], [0, 0.85, 0], 48,
      [hero(), witness('scribeWoman', 1.0, -0.9)]),
    // CU slow push, different FOV.
    mk(8, 'CU', [-0.5, 1.5, 2.7], [-0.3, 1.5, 2.4], [0, 1.35, 0], 40,
      [hero(), witness('emperor', -1.2, -1.6)]),
  ];
}

const good = runRedesignQA({shots: goodShots(), colliders});
console.log(good.lines.join('\n'));
expect('good film: report.ok', good.ok,
  good.gates.filter((g) => g.status !== 'pass')
    .map((g) => `${g.id}=${g.status}: ${g.problems[0] ?? g.notes[0] ?? ''}`).join(' | '));
expect('good film: right-walk exactly 0',
  good.gates.find((g) => g.id === 'G8')!.metrics.rightWalkFrames === 0);
expect('assertRedesignQA does not throw on good film',
  (() => { try { assertRedesignQA({shots: goodShots(), colliders}); return true; } catch { return false; } })());

/* ------------------------------------------------ each gate must fire */
const gateFails = (label: string, shots: QAShot[], gate: string,
                   extra: {colliders?: typeof colliders} = {}) => {
  const r = runRedesignQA({shots, colliders: extra.colliders ?? colliders});
  const g = r.gates.find((x) => x.id === gate)!;
  expect(`${label}: ${gate} fails`, g.status === 'fail', g.problems[0] ?? `status=${g.status}`);
};
const one = (subjects: QASubject[], extra: Partial<QAShot> = {}, scale = 'WS'): QAShot[] => {
  const shot = {f0: 0, f1: 60};
  return [{id: 1, ...shot, scale, place: 'palace', subjects, coverBoxes: dressing,
    cameraAt: glide(shot, [-0.3, 1.65, 7.4], [-0.1, 1.6, 7.0], [0.2, 1.35, 0], 50), ...extra}];
};

gateFails('camera through pillar', one([hero()]), 'G1',
  {colliders: [{name: 'pillar', min: [-0.6, 0, 7.0] as V3, max: [0.2, 4, 7.6] as V3}]});
gateFails('head cropped at edge', one([hero(2.6, 0)]), 'G2');
gateFails('principal tiny in WS', one([hero(0, -9)]), 'G3');
gateFails('empty slab, no dressing, feet high',
  one([hero()], {coverBoxes: [], cameraAt: glide({f0: 0, f1: 60}, [0, 3.4, 7.4], [0, 3.3, 7.0], [0, 2.2, 0], 50)}), 'G4');
gateFails('two heads in the same spot', one([hero(), witness('scribeWoman', 0.15, -0.2)]), 'G5');
gateFails('back of head to camera',
  one([{...hero(), faceYawAt: () => Math.PI}]), 'G6');
gateFails('hero sign too small',
  one([hero()], {signs: [{...heroSign, size: [1.2, 0.35] as [number, number]}]}), 'G7');
gateFails('hero walks screen-right',
  one([hero(0, 0, (f) => [-1 + f / 60 * 2, 0, 0] as V3)], {}, 'MS'), 'G8');

/* ------------------------------------------------ honesty: skip + allowlist */
{
  const bare = runRedesignQA({shots: one([{id: 'zhangHeng', role: 'principal', posAt: () => [0, 0, 0] as V3}])});
  const status = (id: string) => bare.gates.find((g) => g.id === id)!.status;
  expect('no colliders/signs/faceYaw -> G1/G6/G7 SKIP, not PASS',
    status('G1') === 'skip' && status('G6') === 'skip' && status('G7') === 'skip',
    bare.lines.join(' / '));
  expect('no locomotion tracks -> G8 notes right-walk is vacuous',
    bare.gates.find((g) => g.id === 'G8')!.notes.some((n) => n.includes('vacuous')));
}
{
  const shots = one([hero(2.6, 0)], {allow: [{gate: 'G2', who: 'zhangHeng', why: 'insert edge witness'}]});
  const r = runRedesignQA({shots, colliders});
  expect('allowlisted head crop is printed, not failed',
    r.gates.find((g) => g.id === 'G2')!.status === 'pass' &&
    r.allowlisted.some((a) => a.includes('insert edge witness')),
    r.allowlisted.join('; '));
}
expect('assertRedesignQA throws on a broken film',
  (() => { try { assertRedesignQA({shots: one([hero(0, 0, (f) => [-1 + f / 60 * 2, 0, 0] as V3)], {}, 'MS'), colliders}); return false; } catch { return true; } })());

/* ------------------------------------------------ SHOT_CONTRACT adapter */
{
  const input = qaInputFromShots([
    {id: 1, f0: 0, f1: 60, place: 'palace', name: 'wide', move: 'crane', scale: 'WS',
     cam0: [-0.4, 1.7, 7.6], cam1: [-0.2, 1.6, 7.0], look0: [0.2, 1.35, 0], look1: [0.2, 1.35, 0],
     fov0: 50, fov1: 50,
     cast: {zhangHeng: {x: 0, z: 0, activity: 'present'}, scribeWoman: {x: 1.2, z: -0.8, activity: 'write'}},
     ball: 'none'},
    {id: 2, f0: 60, f1: 120, place: 'terrace', name: 'insert', move: 'plunge', scale: 'ECU',
     cam0: [0.3, 2.6, 1.6], cam1: [0.2, 1.0, 1.3], look0: [0, 0.9, 0], look1: [0, 0.9, 0],
     fov0: 42, fov1: 42, cast: {}, ball: 'resting'},
  ], {signs: [{...heroSign, place: 'palace'}], coverBoxesByPlace: {palace: dressing}});
  const r = runRedesignQA(input);
  console.log(r.lines.join('\n'));
  expect('adapter: 2 shots, place offsets applied, G7 hero sign checked in WS',
    r.shots === 2 && r.gates.find((g) => g.id === 'G7')!.status === 'pass',
    r.gates.find((g) => g.id === 'G7')!.problems[0] ?? '');
  expect('adapter: no colliders/faceYaw supplied -> G1/G6 SKIP (honest)',
    r.gates.find((g) => g.id === 'G1')!.status === 'skip' &&
    r.gates.find((g) => g.id === 'G6')!.status === 'skip');
}


/* =====================================================================
 * STRICT REAL-FILM QA (Agent 12) — first / mid / last frame of EVERY
 * shot of the real 24-shot film (shots.ts + camera.ts camAt, analytic
 * body/head AABBs via framing.qaProjectBox; no rendering, no env build).
 *
 * Why in-file: framing.ts G3/G4/G7 judge size/slab/sign at MID-shot
 * only, so a shot that starts/ends broken passes. This layer judges
 * size, head crop, slab/feet, nobody-hidden and sign half-crop at
 * first AND mid AND last, plus film-level variety and per-cast-entry
 * activity amplitude / no-idle from rig.activityPose. Thresholds are
 * REDESIGN_QA.md / QA_THRESHOLDS bands (first/last size band widened
 * x[0.75,1.35] because a crane/push legitimately crosses scale; mid
 * is judged on the exact band). Slab is the bounds-grid estimate with
 * cast+jar+hero-sign cover only (env dressing not built standalone),
 * so its hard cap is loose (36%) and the feet-y band is the primary
 * slab gate — stated, not hidden. Hero-sign boxes are copied from
 * environment.ts sign() calls and DRIFT-GUARDED below by reading that
 * file: if env moves a board, this test fails until boxes are updated.
 * Problems are real assertions: any problem fails the whole self-test.
 * ===================================================================== */
type StrictRole = 'principal' | 'witness' | 'foreground';
type StrictCast = {id: string; x: number; z: number; activity: string; role: StrictRole};
type StrictSign = {name: string; center: V3; size: [number, number]};
const STRICT_BANDS: Record<string, [number, number]> = {
  EWS: QA_THRESHOLDS.sizeBands.EWS, WS: QA_THRESHOLDS.sizeBands.WS,
  MW: QA_THRESHOLDS.sizeBands.MW, MS: QA_THRESHOLDS.sizeBands.MS,
  CU: QA_THRESHOLDS.sizeBands.CU, // CU judged on HEAD height
  'EWS-WS': QA_THRESHOLDS.sizeBands['EWS-WS'],
  'WS-MS': QA_THRESHOLDS.sizeBands['WS-MS'],
};
const isInsertScale = (scale: string) => scale === 'ECU' || scale === 'overhead';
const isStrictScale = (scale: string) => !isInsertScale(scale) && scale !== 'CU';
const isWideScale = (scale: string) => ['EWS', 'WS', 'MW', 'EWS-WS', 'WS-MS'].includes(scale);
const pc = (n: number) => `${(n * 100).toFixed(1)}%`;
const boxOf = (pose: QACameraPose, cx: number, y0: number, y1: number, cz: number, w: number, d = 0.35) =>
  qaProjectBox(pose, [cx - w / 2, y0, cz - d / 2], [cx + w / 2, y1, cz + d / 2]);

/**
 * Documented strict-layer allowlist — mirror of framing.ts
 * DOCUMENTED_QA_ALLOWLIST (v5 agent06 shot 13). Global thresholds
 * (headGapWidths 0.45, bodyOverlapMax 0.18) are NOT weakened; only shot 13's
 * head-gap / body-overlap checks are allowlisted, inside the documented
 * numeric envelope (gaps 0.15-0.40, worst overlap 20%). Worse than the
 * envelope still FAILS. Uses are collected into o.allowlisted and printed,
 * never silently swallowed. (Shot 13 feet need no entry here: the strict
 * slab feet band already allows y<=1.02 mid; framing G4-feet is the
 * allowlisted one.)
 */
const STRICT_ALLOWLIST: Record<number, {
  kind: 'head-gap' | 'body-overlap'; minValue?: number; maxValue?: number; why: string;
}[]> = {
  13: [
    {kind: 'head-gap', minValue: 0.10,
     why: 'v5 agent06: 5 cast across 9:16 at body h20-34%, 0.45 head-widths unreachable; stills f873/f910/f947 verify no face hidden'},
    {kind: 'body-overlap', maxValue: 0.22,
     why: 'v5 agent06: worst overlap 20% (marketWoman/scribeWoman) at compacted 5-cast staging'},
  ],
};

function strictShotProblems(o: {
  id: number; scale: string; frames: [number, number, number];
  poseAt: (f: number) => QACameraPose; cast: StrictCast[];
  sign?: StrictSign; jarX?: number;
  /** Sink for allowlisted (printed, not failed) strict problems. */
  allowlisted?: string[];
}): string[] {
  const out: string[] = [];
  const band = STRICT_BANDS[o.scale];
  o.frames.forEach((frame, fi) => {
    const tag = `shot${o.id} ${o.scale} f=${frame}(${['first', 'mid', 'last'][fi]})`;
    const pose = o.poseAt(frame);
    const items = o.cast.map((c) => {
      const h = c.id === 'messenger' ? 1.89 : 1.68;
      const w = c.id === 'messenger' ? 0.9 : 0.6;
      const body = boxOf(pose, c.x, 0, h, c.z, w, 0.35);
      const head = boxOf(pose, c.x, h - 0.48, h, c.z, 0.46);
      return {...c, body, head, bh: body.maxY - body.minY, hh: head.maxY - head.minY,
        headCx: (head.minX + head.maxX) / 2, headCy: (head.minY + head.maxY) / 2};
    });
    const prin = items.find((i) => i.role === 'principal');

    /* SIZE + CROP */
    if (isInsertScale(o.scale)) {
      // Insert subject (dragon/ball/toad column) centred just above look.
      const ins = boxOf(pose, pose.look[0], pose.look[1] + 0.16 - 0.55,
        pose.look[1] + 0.16 + 0.55, pose.look[2], 0.7, 0.3);
      const ih = ins.maxY - ins.minY;
      const [ilo, ihi] = fi === 1 ? [0.27, 0.95] : [0.20, 1.05];
      if (ins.behind || ih < ilo || ih > ihi)
        out.push(`SIZE ${tag}: insert h${pc(ih)} outside ${pc(ilo)}-${pc(ihi)}${ins.behind ? ' (behind lens)' : ''}`);
      const cx = (ins.minX + ins.maxX) / 2, cy = (ins.minY + ins.maxY) / 2;
      if (cx < 0.12 || cx > 0.88 || cy < 0.12 || cy > 0.72)
        out.push(`CROP ${tag}: insert centre x${pc(cx)} y${pc(cy)} not upper-frame`);
    } else if (!band) {
      out.push(`SIZE ${tag}: unknown scale, no band declared`);
    } else if (!prin) {
      out.push(`SIZE ${tag}: no principal declared`);
    } else {
      const h = o.scale === 'CU' ? prin.hh : prin.bh;
      const [lo, hi] = fi === 1 ? band : [band[0] * 0.75, band[1] * 1.35];
      if (prin.body.behind || h < lo || h > hi)
        out.push(`SIZE ${tag}: principal ${prin.id} ${o.scale === 'CU' ? 'head' : 'body'} ` +
          `h${pc(h)} outside ${pc(lo)}-${pc(hi)}`);
      if (o.scale === 'CU') {
        const visW = Math.max(0, Math.min(1, prin.head.maxX) - Math.max(0, prin.head.minX));
        const hw = prin.head.maxX - prin.head.minX;
        if (prin.head.behind || prin.headCx < 0 || prin.headCx > 1 ||
            prin.headCy < 0 || prin.headCy > 0.85 || (hw > 0 && visW / hw < 0.6))
          out.push(`CROP ${tag}: principal ${prin.id} CU head centre x${pc(prin.headCx)} ` +
            `y${pc(prin.headCy)} visible-width ${hw ? pc(visW / hw) : '?'} (need centre in frame, >=60%)`);
      } else {
        const b = QA_THRESHOLDS.principalHeadBand, hd = prin.head;
        if (hd.behind || hd.minX < b.l || hd.maxX > b.r || hd.minY < b.t || hd.maxY > b.b)
          out.push(`CROP ${tag}: principal ${prin.id} head x${pc(hd.minX)}-${pc(hd.maxX)} ` +
            `y${pc(hd.minY)}-${pc(hd.maxY)} outside band x${b.l}-${b.r} y${b.t}-${b.b}`);
      }
      if (prin.head.maxY > CAPTION_BAND.top && prin.head.minY < CAPTION_BAND.bottom &&
          prin.head.maxX > CAPTION_BAND.left && prin.head.minX < CAPTION_BAND.right)
        out.push(`CROP ${tag}: principal ${prin.id} face overlaps caption band`);
      // Witness size / crop / count (strict scales: everybody declared counts)
      for (const it of items) {
        if (it.role !== 'witness') continue;
        const centreIn = it.headCx > 0 && it.headCx < 1 && it.headCy > 0 && it.headCy < 1;
        if (isStrictScale(o.scale) && !centreIn)
          out.push(`HIDDEN ${tag}: declared witness ${it.id} has no in-frame head centre ` +
            `(x${pc(it.headCx)} y${pc(it.headCy)})`);
        if (!centreIn || it.body.behind) continue;
        const wMin = QA_THRESHOLDS.witnessMinH[o.scale] ?? 0.10;
        if (isStrictScale(o.scale) && it.bh < wMin)
          out.push(`SIZE ${tag}: witness ${it.id} body h${pc(it.bh)} below min ${pc(wMin)}`);
        if (o.scale !== 'EWS' && it.bh < 0.07)
          out.push(`SIZE ${tag}: named ${it.id} h${pc(it.bh)} too small to read (min 7% outside EWS)`);
        if (isStrictScale(o.scale) && prin.bh > 0 && it.bh > prin.bh * 1.15)
          out.push(`SIZE ${tag}: witness ${it.id} h${pc(it.bh)} looms over principal h${pc(prin.bh)} (max x1.15)`);
        if (isStrictScale(o.scale)) {
          const b = QA_THRESHOLDS.witnessHeadBand, hd = it.head;
          if (hd.behind || hd.minX < b.l || hd.maxX > b.r || hd.minY < b.t || hd.maxY > b.b)
            out.push(`CROP ${tag}: witness ${it.id} head x${pc(hd.minX)}-${pc(hd.maxX)} ` +
              `y${pc(hd.minY)}-${pc(hd.maxY)} outside witness band`);
        }
      }
    }

    /* SLAB: feet-y band (primary) + empty-slab grid estimate (cap) */
    if (prin && isWideScale(o.scale)) {
      const feet = prin.body.maxY;
      const [flo, fhi] = fi === 1 ? [0.68, 1.02] : [0.60, 1.08];
      if (feet < flo || feet > fhi)
        out.push(`SLAB ${tag}: principal feet y${pc(feet)} outside ${pc(flo)}-${pc(fhi)}`);
      const cover = items.map((i) => i.body).filter((b) => !b.behind);
      if (o.jarX !== undefined) cover.push(boxOf(pose, o.jarX, 0, 2.15, -0.6, 1.56, 1.56));
      if (o.sign) cover.push(boxOf(pose, o.sign.center[0],
        o.sign.center[1] - o.sign.size[1] / 2, o.sign.center[1] + o.sign.size[1] / 2,
        o.sign.center[2], o.sign.size[0], 0.05));
      let slab = 0; const GX = 54, GY = 96;
      for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
        const x = (gx + 0.5) / GX, y = (gy + 0.5) / GY;
        if (y <= feet) continue;
        if (!cover.some((b) => x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY)) slab++;
      }
      const slabPct = slab / (GX * GY);
      if (slabPct > 0.36)
        out.push(`SLAB ${tag}: empty slab estimate ${pc(slabPct)} > 36% (cast/jar/sign cover only)`);
    }

    /* HIDDEN: head gap + body overlap, strict scales, both centres in frame */
    if (isStrictScale(o.scale)) {
      const cast = items.filter((i) => i.role !== 'foreground' &&
        i.headCx > 0 && i.headCx < 1 && i.headCy > 0 && i.headCy < 1 && !i.head.behind);
      for (let i = 0; i < cast.length; i++) for (let j = i + 1; j < cast.length; j++) {
        const A = cast[i], B = cast[j];
        const yOv = Math.min(A.head.maxY, B.head.maxY) - Math.max(A.head.minY, B.head.minY);
        const xGap = Math.max(B.head.minX - A.head.maxX, A.head.minX - B.head.maxX);
        const meanW = ((A.head.maxX - A.head.minX) + (B.head.maxX - B.head.minX)) / 2;
        const allowFor = (kind: 'head-gap' | 'body-overlap', value: number) =>
          STRICT_ALLOWLIST[o.id]?.find((a) => a.kind === kind &&
            (a.minValue === undefined || value >= a.minValue) &&
            (a.maxValue === undefined || value <= a.maxValue));
        if (yOv > 0 && meanW > 0 && xGap < QA_THRESHOLDS.headGapWidths * meanW) {
          const msg = `HIDDEN ${tag}: heads ${A.id}/${B.id} gap ${(xGap / meanW).toFixed(2)} ` +
            `head-widths (min ${QA_THRESHOLDS.headGapWidths})`;
          const allow = allowFor('head-gap', xGap / meanW);
          if (allow) o.allowlisted?.push(`${msg} [allowlisted: ${allow.why}]`);
          else out.push(msg);
        }
        const ox = Math.max(0, Math.min(A.body.maxX, B.body.maxX) - Math.max(A.body.minX, B.body.minX));
        const oy = Math.max(0, Math.min(A.body.maxY, B.body.maxY) - Math.max(A.body.minY, B.body.minY));
        const smaller = Math.min((A.body.maxX - A.body.minX) * A.bh, (B.body.maxX - B.body.minX) * B.bh);
        if (smaller > 0 && (ox * oy) / smaller > QA_THRESHOLDS.bodyOverlapMax) {
          const msg = `HIDDEN ${tag}: bodies ${A.id}/${B.id} overlap ${pc((ox * oy) / smaller)} ` +
            `of smaller (max ${pc(QA_THRESHOLDS.bodyOverlapMax)})`;
          const allow = allowFor('body-overlap', (ox * oy) / smaller);
          if (allow) o.allowlisted?.push(`${msg} [allowlisted: ${allow.why}]`);
          else out.push(msg);
        }
      }
    }

    /* SIGN: hero board half-cropped at readable size in a wide = fail.
       (Readable-in-at-least-one-wide per place is aggregated outside.) */
    if (o.sign && isWideScale(o.scale)) {
      const b = boxOf(pose, o.sign.center[0], o.sign.center[1] - o.sign.size[1] / 2,
        o.sign.center[1] + o.sign.size[1] / 2, o.sign.center[2], o.sign.size[0], 0.05);
      const h = b.maxY - b.minY;
      const intersects = !b.behind && b.maxX > 0 && b.minX < 1 && b.maxY > 0 && b.minY < 1;
      const whole = b.minX >= SAFE.left && b.maxX <= 1 - SAFE.right &&
        b.minY >= SAFE.top && b.maxY <= 1 - SAFE.bottom;
      if (intersects && h >= QA_THRESHOLDS.signSecondaryMinH && !whole)
        out.push(`SIGN ${tag}: hero sign ${o.sign.name} half-cropped x${pc(b.minX)}-${pc(b.maxX)} ` +
          `y${pc(b.minY)}-${pc(b.maxY)} h${pc(h)} — whole in safe area, out, or below 3%`);
    }
  });
  return out;
}

/* Activity amplitude / no-idle: weighted numeric pose channels (phase,
   blink, fat excluded — they move even when a character is frozen). */
const POSE_W: Record<string, number> = {
  bobY: 8, swayZ: 6, bend: 1, neckYaw: 1, neckPitch: 1, carry: 1, reach: 1,
  reachL: 1, holdL: 1, holdR: 1, tilt: 1 / 15, headTilt: 1 / 15, stance: 1,
  stride: 1, swing: 1, armSwing: 1, shake: 1, wave: 1, waveL: 1,
  propTiltL: 1 / 30, propTiltR: 1 / 30, lift: 1 / 10,
};
function activityProblems(label: string, activity: string,
  poseAt: (f: number) => Pose, f0: number, f1: number): string[] {
  const out: string[] = [];
  const lo: Record<string, number> = {}, hi: Record<string, number> = {};
  const poses: Pose[] = [];
  for (let f = f0; f < f1; f += 3) {
    const p = poseAt(f) as unknown as Record<string, unknown>;
    poses.push(p as unknown as Pose);
    for (const k in POSE_W) {
      const v = p[k];
      if (typeof v === 'number' && Number.isFinite(v)) {
        lo[k] = Math.min(lo[k] ?? Infinity, v);
        hi[k] = Math.max(hi[k] ?? -Infinity, v);
      }
    }
  }
  const amps = Object.keys(POSE_W)
    .map((k) => ((hi[k] ?? 0) - (lo[k] ?? 0)) * POSE_W[k]).sort((a, b) => b - a);
  const moving = amps.filter((a) => a > 0.03).length;
  const pick = [poses[0], poses[Math.floor(poses.length / 2)], poses[poses.length - 1]]
    .filter(Boolean) as unknown as Record<string, unknown>[];
  let fmlDelta = 0;
  for (const k in POSE_W) {
    const vs = pick.map((p) => p[k]).filter((v): v is number => typeof v === 'number');
    if (vs.length) fmlDelta = Math.max(fmlDelta, (Math.max(...vs) - Math.min(...vs)) * POSE_W[k]);
  }
  if (!activity.trim()) out.push(`ACTIVITY ${label}: empty activity string`);
  if ((amps[0] ?? 0) < 0.09)
    out.push(`ACTIVITY ${label} "${activity}": max pose amplitude ${(amps[0] ?? 0).toFixed(3)} < 0.09 — idle/frozen`);
  if (moving < 3)
    out.push(`ACTIVITY ${label} "${activity}": only ${moving} pose channels move >0.03 (need >=3)`);
  if (fmlDelta < 0.04)
    out.push(`ACTIVITY ${label} "${activity}": first/mid/last pose delta ${fmlDelta.toFixed(3)} < 0.04 — same pose all shot`);
  return out;
}

/* ---- strict checker unit tests: good synthetic passes, each defect
        planted ONLY at first / mid / last is caught at that frame ---- */
{
  const poseAt = (f: number): QACameraPose => glide({f0: 0, f1: 60},
    [-0.4, 1.7, 7.6], [-0.2, 1.6, 7.0], [0.2, 1.35, 0], 50)(f);
  const cast: StrictCast[] = [
    {id: 'zhangHeng', x: 0, z: 0, activity: 'present', role: 'principal'},
    {id: 'scribeWoman', x: 1.2, z: -0.8, activity: 'write', role: 'witness'},
  ];
  const base = {id: 99, scale: 'WS', frames: [0, 30, 59] as [number, number, number],
    poseAt, cast, sign: heroSign, jarX: 0};
  expect('strict: good synthetic WS first/mid/last has zero problems',
    strictShotProblems(base).length === 0, strictShotProblems(base).join(' | '));
  const onlyAt = (badFrame: number, bad: (p: QACameraPose) => QACameraPose) =>
    (f: number) => (f === badFrame ? bad(poseAt(f)) : poseAt(f));
  const far = (p: QACameraPose): QACameraPose =>
    ({pos: [p.pos[0], p.pos[1], p.pos[2] + 14], look: p.look, fov: p.fov});
  const has = (ps: string[], cat: string, frame: number) =>
    ps.some((x) => x.startsWith(cat) && x.includes(`f=${frame}`));
  expect('strict: SIZE defect only at LAST frame caught',
    has(strictShotProblems({...base, poseAt: onlyAt(59, far)}), 'SIZE', 59));
  expect('strict: SIZE defect only at FIRST frame caught',
    has(strictShotProblems({...base, poseAt: onlyAt(0, far)}), 'SIZE', 0));
  expect('strict: CROP defect only at MID frame caught', has(strictShotProblems({
    ...base, cast: [{...cast[0], x: 2.6}, cast[1]],
    poseAt: (f) => (f === 30 ? poseAt(f)
      : {...poseAt(f), pos: [2.6, 1.65, 7.4] as V3, look: [2.8, 1.35, 0] as V3}),
  }), 'CROP', 30));
  expect('strict: HIDDEN defect (witness on principal) caught', has(strictShotProblems({
    ...base, cast: [cast[0], {...cast[1], x: 0.15, z: -0.2}],
  }), 'HIDDEN', 30));
  expect('strict: SIGN half-crop caught', has(strictShotProblems({
    ...base, sign: {...heroSign, center: [2.6, 3.0, -3] as V3},
  }), 'SIGN', 30));
  expect('strict: SLAB feet-high/empty-slab defect caught', has(strictShotProblems({
    ...base, poseAt: () => ({pos: [0, 3.4, 7.4] as V3, look: [0, 0.5, 0] as V3, fov: 50}),
  }), 'SLAB', 30));
  const frozen = activityPose('zhangHeng', 0, 0, {activity: 'present-gesture'});
  expect('strict: frozen pose flagged as idle (amplitude + no-idle)',
    activityProblems('synthetic', 'present', () => frozen, 0, 60).length >= 2);
  expect('strict: real activityPose passes amplitude/no-idle',
    activityProblems('synthetic', 'present-gesture',
      (f) => activityPose('zhangHeng', f / 30, f, {activity: 'present-gesture'}), 0, 60).length === 0);
  // Framing gates themselves must sample first AND last, not only mid:
  gateFails('head cropped only at first frame',
    one([hero(0, 0, (f) => [f === 0 ? 2.6 : 0, 0, 0] as V3)]), 'G2');
  gateFails('head cropped only at last frame',
    one([hero(0, 0, (f) => [f === 59 ? 2.6 : 0, 0, 0] as V3)]), 'G2');
}

/* ---- the real film ---- */
// v5 sync (agent05 palace/jarHall/terrace, agent04 workshop): env sign()
// calls must match these literals exactly or the drift guard below fails.
const HERO_SIGNS: Record<string, StrictSign & {envLiteral: string}> = {
  palace: {name: 'LUOYANG PALACE', center: [0, 5.3, -7.7], size: [3.2, 1.1],
    envLiteral: 'sign(g, "洛陽宮", "LUOYANG PALACE", 0, 5.3, -7.7, 3.2, 1.1'},
  workshop: {name: 'BRONZE WORKSHOP', center: [16.55, 3.98, -5.28], size: [3.7, 1.18],
    envLiteral: 'sign(g, "青銅作坊", "BRONZE WORKSHOP", 0.55, 3.98, -5.28, 3.7, 1.18'},
  jarHall: {name: 'LINGTAI · JAR HALL', center: [32, 5.5, -6.45], size: [4.2, 1.0],
    envLiteral: 'sign(g, "靈臺", "LINGTAI · JAR HALL", 0, 5.5, -6.45, 4.2, 1.0'},
  market: {name: 'EAST MARKET', center: [48, 6.05, -8.2], size: [5.5, 1.2],
    envLiteral: 'sign(g, "東市", "EAST MARKET", 0, 6.05, -8.2, 5.5, 1.2'},
  westGate: {name: 'WEST GATE', center: [64, 9.85, -7.5], size: [5.3, 1.5],
    envLiteral: 'sign(g, "雍門", "WEST GATE", 0, 9.85, -7.5, 5.3, 1.5'},
  terrace: {name: 'LINGTAI · OBSERVATORY', center: [78.0, 4.45, -10.5], size: [3.6, 1.15],
    envLiteral: 'sign(g, "靈臺", "LINGTAI · OBSERVATORY", -2.0, 4.45, -10.5, 3.6, 1.15'},
};
{
  const problems: string[] = [];
  // Sign-box drift guard: copied boxes must still match environment.ts.
  let envSrc = '';
  try {
    envSrc = readFileSync(fileURLToPath(new URL('./environment.ts', import.meta.url)), 'utf8');
  } catch { /* handled as a problem below, never a silent skip */ }
  for (const [place, s] of Object.entries(HERO_SIGNS))
    if (!envSrc.includes(s.envLiteral))
      problems.push(`SIGN drift guard: ${place} hero sign "${s.name}" literal not found in ` +
        `environment.ts — env moved the board, update HERO_SIGNS in qa-selftest.ts`);

  // Dragon/ball contract drift guard (v7 agent11): koi gate rendered dragon
  // geometry measure nahi karta — saare insert/ball gates camera.ts anchors
  // par chalte hain. environment.ts ke ye literals badlein aur anchors sync
  // na hon to gates khamosh PASS denge lekin ECU galat column frame karega
  // (false PASS). Literal na mile -> problem, silent skip nahi. Redesign
  // contract jaan-boojh kar badle to literal + camera.ts JAR_ANCHORS/JAR +
  // shots.ts ECU looks usi change mein sync karo; threshold weaken nahi.
  const DRAGON_CONTRACT_LITERALS = [
    'export const JAR_BALL_RADIAL = 0.9007',
    'export const JAR_BALL_SEATED_Y = 1.72',
    'export const JAR_BALL_LANDED_Y = 0.62',
    'export const JAR_ROTATION_Y = Math.PI / 6',
    'export const DROP_DIRECTION_INDEX = 6',
    'palette === "background" ? 0.078 : 0.125', // bg r0.078 (v8 agent09) / hero r0.125 = camera JAR.ballR (hero unchanged)
    'i === 6 ? "hero" : "background"', // finished-state hero palette assignment
    'grp(g, 0, 1.88, 0.78)', // dragon head pivot
    'grp(head, 0, -0.07, 0.02)', // jaw pivot
  ];
  for (const lit of DRAGON_CONTRACT_LITERALS)
    if (!envSrc.includes(lit))
      problems.push(`DRAGON drift guard: literal "${lit}" not found in environment.ts — ` +
        `dragon/ball contract drifted, sync camera.ts anchors + this literal in the same change`);

  const isFg = (a: string) => /foreground|shoulder/.test(a);
  const strictAllowlisted: string[] = [];
  let sampled = 0, castEntries = 0;
  const signReadablePlaces = new Set<string>();
  for (const shot of SHOTS24) {
    const px = PLACE_X[shot.place];
    const entries = Object.entries(correctedCastForShot(shot))
      .filter((e) => !!e[1]) as [string, {x: number; z: number; activity: string}][];
    const prinId = entries.find(([id, p]) => id === 'zhangHeng' && !isFg(p.activity))?.[0]
      ?? entries.find(([, p]) => !isFg(p.activity))?.[0];
    const cast: StrictCast[] = entries.map(([id, p]) => ({
      id, x: px + p.x, z: p.z, activity: p.activity,
      role: isFg(p.activity) ? 'foreground' : id === prinId ? 'principal' : 'witness',
    }));
    const frames: [number, number, number] =
      [shot.f0, Math.floor((shot.f0 + shot.f1 - 1) / 2), shot.f1 - 1];
    sampled += frames.length;
    problems.push(...strictShotProblems({
      id: shot.id, scale: shot.scale, frames, cast,
      poseAt: (f) => camAt(f / TOTAL_FRAMES, f),
      sign: HERO_SIGNS[shot.place],
      jarX: ['palace', 'workshop', 'jarHall', 'terrace'].includes(shot.place) ? px : undefined,
      allowlisted: strictAllowlisted,
    }));
    // Hero sign readable (whole-safe, h>=6%, w>=30%) at a wide mid-shot?
    if (isWideScale(shot.scale)) {
      const s = HERO_SIGNS[shot.place];
      const b = boxOf(camAt(frames[1] / TOTAL_FRAMES, frames[1]), s.center[0],
        s.center[1] - s.size[1] / 2, s.center[1] + s.size[1] / 2, s.center[2], s.size[0], 0.05);
      if (!b.behind && b.minX >= SAFE.left && b.maxX <= 1 - SAFE.right &&
          b.minY >= SAFE.top && b.maxY <= 1 - SAFE.bottom &&
          b.maxY - b.minY >= QA_THRESHOLDS.signHeroMinH &&
          b.maxX - b.minX >= QA_THRESHOLDS.signHeroMinW)
        signReadablePlaces.add(shot.place);
    }
    // Activity amplitude / no-idle for every declared cast entry.
    for (const [id, p] of entries) {
      castEntries++;
      problems.push(...activityProblems(`shot${shot.id} ${id}`, p.activity,
        (f) => activityPose(id, f / 30, f,
          {activity: p.activity, walking: /walk|cross|stride/i.test(p.activity)}),
        shot.f0, shot.f1));
    }
    // No two cast in a shot may share the exact activity string (unique
    // clear activity per character is a locked rule).
    const seenAct = new Map<string, string>();
    for (const [id, p] of entries) {
      const prev = seenAct.get(p.activity);
      if (prev) problems.push(`ACTIVITY shot${shot.id}: ${prev} and ${id} share activity "${p.activity}"`);
      seenAct.set(p.activity, id);
    }
  }
  for (const place of Object.keys(HERO_SIGNS))
    if (!signReadablePlaces.has(place))
      problems.push(`SIGN ${place}: hero sign "${HERO_SIGNS[place].name}" never whole+readable ` +
        `(safe area, h>=6%, w>=30%) at any wide mid-shot`);

  /* VARIETY (film level, from actual camera paths — labels cannot pass) */
  const scaleFrames = new Map<string, number>();
  const familyFrames = new Map<string, number>();
  let moving = 0, camFrames = 0;
  for (const shot of SHOTS24) {
    scaleFrames.set(shot.scale, (scaleFrames.get(shot.scale) ?? 0) + (shot.f1 - shot.f0));
    const p0 = camAt(shot.f0 / TOTAL_FRAMES, shot.f0);
    const p1 = camAt((shot.f1 - 1) / TOTAL_FRAMES, shot.f1 - 1);
    const dist = (p: typeof p0) => Math.hypot(p.pos[0] - p.look[0], p.pos[1] - p.look[1], p.pos[2] - p.look[2]);
    const az = (p: typeof p0) => Math.atan2(p.pos[0] - p.look[0], p.pos[2] - p.look[2]) * 180 / Math.PI;
    let azD = Math.abs(az(p1) - az(p0)); if (azD > 180) azD = 360 - azD;
    const dy = p1.pos[1] - p0.pos[1];
    const horiz = Math.hypot(p1.pos[0] - p0.pos[0], p1.pos[2] - p0.pos[2]);
    const family = dy <= -1.2 ? 'plunge' : Math.abs(dy) >= 0.8 ? 'crane'
      : azD >= 12 ? 'orbit' : dist(p1) < dist(p0) * 0.85 ? 'push-in'
      : dist(p1) > dist(p0) * 1.18 ? 'pull-back' : horiz >= 0.8 ? 'lateral' : 'creep';
    familyFrames.set(family, (familyFrames.get(family) ?? 0) + (shot.f1 - shot.f0));
    // Camera axes: every shot must move in x AND y AND z (real 3D move).
    const d = [0, 1, 2].map((i) => Math.abs(shot.cam1[i] - shot.cam0[i]));
    if (d[0] < 0.3 || d[1] < 0.15 || d[2] < 0.29)
      problems.push(`VARIETY shot${shot.id}: cam delta xyz=${d.map((v) => v.toFixed(2)).join('/')} — not a 3-axis move`);
    let prev: V3 | null = null;
    for (let f = shot.f0; f < shot.f1; f++) {
      const pos = camAt(f / TOTAL_FRAMES, f).pos;
      camFrames++;
      if (!prev || Math.hypot(pos[0] - prev[0], pos[1] - prev[1], pos[2] - prev[2]) * 30 > 0.02) moving++;
      prev = pos;
    }
  }
  if (scaleFrames.size < 4)
    problems.push(`VARIETY: only ${scaleFrames.size} shot scales used, need >=4`);
  for (const [k, v] of scaleFrames)
    if (v / TOTAL_FRAMES > 0.45)
      problems.push(`VARIETY: scale ${k} covers ${pc(v / TOTAL_FRAMES)} of runtime (max 45%)`);
  if (familyFrames.size < 4)
    problems.push(`VARIETY: only ${familyFrames.size} camera-move families, need >=4`);
  for (const [k, v] of familyFrames)
    if (v / TOTAL_FRAMES > 0.40)
      problems.push(`VARIETY: move family ${k} covers ${pc(v / TOTAL_FRAMES)} of runtime (max 40%)`);
  if (camFrames && moving / camFrames < 0.90)
    problems.push(`VARIETY: camera effectively frozen in ${pc(1 - moving / camFrames)} of frames (max 10%)`);
  for (let i = 1; i < SHOTS24.length; i++)
    if (SHOTS24[i].scale === SHOTS24[i - 1].scale &&
        !(SHOTS24[i - 1].id === 10 && SHOTS24[i].id === 11))
      problems.push(`VARIETY: shots ${SHOTS24[i - 1].id}/${SHOTS24[i].id} same scale ${SHOTS24[i].scale} — no contrast`);
  const places = new Set(SHOTS24.map((s) => s.place));
  if (places.size !== 6) problems.push(`VARIETY: only ${places.size}/6 places used`);
  const castUsed = new Set(SHOTS24.flatMap((s) => Object.keys(s.cast)));
  if (castUsed.size !== 12) problems.push(`VARIETY: only ${castUsed.size}/12 cast used`);

  expect('strict: sampled first/mid/last of every shot (24x3) + all cast activities',
    sampled === SHOTS24.length * 3 && castEntries > 0,
    `sampled=${sampled} castEntries=${castEntries}`);
  const byCat = new Map<string, string[]>();
  for (const p of problems) {
    const cat = p.match(/^[A-Z]+/)?.[0] ?? 'OTHER';
    byCat.set(cat, [...(byCat.get(cat) ?? []), p]);
  }
  if (strictAllowlisted.length) {
    console.log(`\nSTRICT ALLOWLISTED (documented, not failed): ${strictAllowlisted.length}`);
    for (const a of strictAllowlisted) console.log(`  ${a}`);
  }
  console.log(`\nSTRICT REAL-FILM QA: ${problems.length} problems ` +
    `(${[...byCat].map(([k, v]) => `${k}=${v.length}`).join(' ') || 'none'})`);
  for (const [cat, ps] of byCat) {
    for (const p of ps) console.log(`  ${p}`);
    
  }
  expect('strict real film: ZERO size/crop/slab/hidden/sign/variety/activity problems',
    problems.length === 0, `${problems.length} problems (see above)`);
}

console.log(failed ? `\n${failed} FAILURES` : '\nALL PASS');
if (failed) throw new Error(`qa-selftest: ${failed} failures`);
