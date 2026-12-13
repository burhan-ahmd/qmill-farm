// Self-test for the REDESIGN QA gates G1-G8 in framing.ts. No rendering.
// Run:  npx tsx src/projects/zhangheng/qa-selftest.ts
// Proves: a well-framed synthetic film passes every gate, each gate
// actually fires on a broken variant, missing data reports SKIP (never a
// fake PASS), allowlists are honoured + printed, and the SHOT_CONTRACT
// adapter (qaInputFromShots) feeds runRedesignQA without importing shots.ts.
import {
  runRedesignQA, assertRedesignQA, qaInputFromShots,
  type QAShot, type QASubject, type QACameraPose, type V3,
} from './framing';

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
       witness('guard', -1.3, -0.6)], {signs: [heroSign]}),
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

console.log(failed ? `\n${failed} FAILURES` : '\nALL PASS');
if (failed) throw new Error(`qa-selftest: ${failed} failures`);
