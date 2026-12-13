// Semmelweis set assembly — FIX ROUND 3 (set.tsx only; set_a..d/props/stage/takes untouched).
// Audit-v2 targets handled here by repositioning/scaling the built sets and adding
// overlay dressing in this file only:
//  * VOID: every beat gets a full floor apron (planks/stone/cobble/tile + runner)
//    running from behind the set to well past the camera, so no frame can end on
//    the blue gradient below a floating set. Low foreground dressing in the
//    bottom corners on every beat.
//  * BASIN/UFO + OVAL TABLE: the autopsy set is scaled 0.7 and pushed back so its
//    1.38 m white dome (sphere poking through the water disc = the UFO that ate
//    torsos) sits behind a new, smaller wash station built here: tiled
//    backsplash, cabinet labelled CHLORINATED LIME, OPEN bowl with a tilted,
//    visible milky-liquid surface, foam, an upright nail brush, lime jug and
//    towel. Rim y=0.76 (waist height), width 1.2 — torsos/heads stay clear.
//  * 18.3% -> 2.2%: beat 6 (clue) passes chart=0 and the blackboard's spoiler
//    zone (bars + "18.3% -> 2.2%" summary + "WASHING BEGINS MAY 1847") is covered
//    by a chalk "WHY?" panel; the foreground desk paper with the blurred giant
//    18.3% is covered by a book stack in both lecture beats. The numbers get
//    their hero board only on beat 9, popping in on "eighteen" (lf14-24, full scale 35.1s; underlying chart
//    complete 35.5s) and holding, fully readable, through the hero hold. Lecture set pushed back so benches no
//    longer eat the speaker's torso (head-on-desk in v2).
//  * SIGNS: background WASH HANDS is re-hung complete inside the frame on every
//    autopsy beat (the original at x=2.45 was right-edge cut for ~17 s; it is
//    covered by a framed anatomy panel). Direction signs re-hung lower.
//    Gate: exterior shifted so the gate sits BEHIND the cast, the cut gold
//    "MA..." plaque is stone-covered (Klein clear of it), and a complete
//    MATERNITY CLINIC plaque + lowered 1849 board are mounted centre-frame.
//    PASTEUR / AUGUST headers: set_d beats scaled down AND a complete header
//    board mounted lower, so push-ins cannot crop the only readable copy.
//  * ENDING: ModernHero is passed progress=0 so its title band (which rose
//    through the floor plane and ended sliced) stays below floor; a new
//    floor-standing title plaque (base on the floor, never behind it) rises
//    lf40-56 (fully up before the 60.2s camera lock) and holds to the last
//    frame, top at y=0.64 so mother+baby and
//    the doctor stay in frame above it. A complete MOTHER + BABY monitor
//    board, cradle and flowers are added in-frame.
//  * WARDS: doctors vs midwives now differ by props in frame, not just sign /
//    colour — overlay beds with mothers (fever-grey + damp cloth + bottles +
//    red-X chart vs sitting-up mother + baby bundle + flowers + cradle),
//    brought in from x=+-2.5 (off-frame in 9:16) to x=+-1.18.
import React from 'react';
import * as THREE from 'three';
import {shotAt, type V3} from '../../engine/core/clock';
import {lookToon} from '../../engine/look/look';
import {SetAExterior} from './set_a';
import {DoctorsWard, MidwivesWard} from './set_b';
import {AutopsyBasinSet, LectureHallSet} from './set_c';
import {ProfessorOffice, BudapestStudy, AsylumRoom, PasteurLab, ModernHero} from './set_d';
import {SignBoard, ViennaSign, WashHandsSign, DirectionSign, AnatomyChart,
  BottleSet, LimeJug, Book1861, EnvelopeStack} from './props';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'semmelweis/voice.wav', bed: 'semmelweis/bed.wav'};
export const useSetData = () => null;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };

// ---------- tiny local builders (cached toon materials, shared geometry) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 18),
  CYLT = new THREE.CylinderGeometry(0.78, 1, 1, 18), SPH = new THREE.SphereGeometry(1, 14, 10),
  CIRC = new THREE.CircleGeometry(1, 28), TOR = new THREE.TorusGeometry(1, 0.05, 8, 32);
const MC = new Map<string, THREE.Material>();
const M = (c: string, gloss = 0) => { const k = `${c}:${gloss}`;
  if (!MC.has(k)) MC.set(k, lookToon({color: c}, gloss)); return MC.get(k)!; };
const Bx: React.FC<{m: THREE.Material; p: V3; s: V3; r?: V3; g?: THREE.BufferGeometry; sh?: boolean}> =
  ({m, p, s, r, g = BOX, sh = true}) =>
    <mesh geometry={g} material={m} position={p} scale={s} rotation={r} castShadow={sh} receiveShadow />;
const Tb: React.FC<{a: V3; b: V3; r?: number; m: THREE.Material}> = ({a, b, r = 0.016, m}) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(),
    q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return <mesh geometry={CYL} material={m} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]}
    quaternion={q} scale={[r, len, r]} castShadow />;
};
const INK = '#241726';

// ---------- full-frame floor apron: kills the blue void on every beat ----------
const Apron: React.FC<{base: string; line: string; runner?: string; tile?: boolean}> =
  ({base, line, runner, tile}) => <>
    <Bx m={M(base)} p={[0, -0.014, 6.5]} s={[22, 0.028, 21]} sh={false} />
    {Array.from({length: 15}, (_, i) =>
      <Bx key={i} m={M(line)} p={[0, -0.004, -2.6 + i * 1.05]} s={[22, 0.006, 0.045]} sh={false} />)}
    {tile && Array.from({length: 15}, (_, i) =>
      <Bx key={`v${i}`} m={M(line)} p={[-7.35 + i * 1.05, -0.004, 6.5]} s={[0.045, 0.006, 21]} sh={false} />)}
    {runner && <>
      <Bx m={M(runner)} p={[0, -0.002, 5.2]} s={[1.55, 0.008, 15.5]} sh={false} />
      {Array.from({length: 9}, (_, i) =>
        <Bx key={`d${i}`} m={M('#f2e3c2')} p={[0, 0.003, 0.4 + i * 1.35]} s={[0.34, 0.006, 0.34]}
          r={[0, Math.PI / 4, 0]} sh={false} />)}
    </>}
  </>;

// low foreground corner dressing (no text; pushed to x*1.28/z2.5 in stills QA so bucket/crate clear hands/torsos)
const Corner: React.FC<{x: number; kind: 'crate' | 'bucket' | 'flowers' | 'books' | 'plant'}> = ({x, kind}) =>
  <group position={[x * 1.28, 0, 2.5]} rotation={[0, x < 0 ? 0.35 : -0.35, 0]}>
    {kind === 'crate' && <>
      <Bx m={M('#8a6a44')} p={[0, 0.17, 0]} s={[0.52, 0.34, 0.42]} />
      <Bx m={M('#75582f')} p={[0, 0.35, 0]} s={[0.56, 0.05, 0.46]} sh={false} />
      <Bx m={M('#c9b48a')} g={SPH} p={[-0.1, 0.42, 0]} s={[0.17, 0.1, 0.15]} />
      <Bx m={M('#e8dcc0')} g={SPH} p={[0.13, 0.41, 0.05]} s={[0.14, 0.09, 0.13]} /></>}
    {kind === 'bucket' && <>
      <Bx m={M('#7d8a94', 0.8)} g={CYLT} p={[0, 0.17, 0]} s={[0.21, 0.34, 0.21]} r={[Math.PI, 0, 0]} />
      <Bx m={M('#eef2e2', 0.8)} g={CIRC} p={[0, 0.335, 0]} s={[0.18, 0.18, 1]} r={[-Math.PI / 2, 0, 0]} sh={false} />
      <Bx m={M('#f2f0e6')} p={[0.14, 0.3, 0.14]} s={[0.2, 0.3, 0.05]} r={[0.25, 0.2, 0.1]} /></>}
    {kind === 'flowers' && <>
      <Bx m={M('#a85a3a')} g={CYLT} p={[0, 0.14, 0]} s={[0.16, 0.28, 0.16]} r={[Math.PI, 0, 0]} />
      {[[-0.12, 0.52, '#e86aa8'], [0.02, 0.62, '#f2c46a'], [0.14, 0.5, '#e86a5a'], [-0.03, 0.44, '#ffffff']]
        .map(([dx, y, c], i) => <group key={i}>
          <Tb a={[0, 0.26, 0]} b={[dx as number, (y as number) - 0.06, 0]} r={0.011} m={M('#3f8a4e')} />
          <Bx m={M(c as string)} g={SPH} p={[dx as number, y as number, 0]} s={[0.075, 0.06, 0.075]} sh={false} />
        </group>)}</>}
    {kind === 'books' && <>
      {[['#6e2430', 0], ['#2e5a4a', 0.11], ['#3a4a5a', 0.22]].map(([c, y], i) =>
        <Bx key={i} m={M(c as string)} p={[(i - 1) * 0.03, 0.055 + (y as number), 0]}
          s={[0.5 - i * 0.05, 0.1, 0.36]} r={[0, (i - 1) * 0.14, 0]} />)}</>}
    {kind === 'plant' && <>
      <Bx m={M('#0e7c86')} g={CYLT} p={[0, 0.15, 0]} s={[0.18, 0.3, 0.18]} r={[Math.PI, 0, 0]} />
      {[-0.4, -0.15, 0.1, 0.35].map((a, i) => <group key={i}>
        <Tb a={[0, 0.3, 0]} b={[Math.sin(a) * 0.3, 0.68 - Math.abs(a) * 0.25, 0]} r={0.014} m={M('#2e7a4e')} />
        <Bx m={M(i % 2 ? '#3f9a5e' : '#2e7a4e')} g={SPH}
          p={[Math.sin(a) * 0.32, 0.7 - Math.abs(a) * 0.25, 0]} s={[0.09, 0.13, 0.05]} sh={false} />
      </group>)}</>}
  </group>;

// ---------- ward bed with mother (doctors: fever/grey/bottles; midwives: sitting/baby/flowers) ----------
const WardBed: React.FC<{x: number; kind: 'doctors' | 'midwives'; plate: string; flip?: boolean}> =
  ({x, kind, plate, flip}) => {
    const doc = kind === 'doctors', s = flip ? -1 : 1;
    return <group position={[x, 0, -2.05]} rotation={[0, s * -0.22, 0]}>
      <Bx m={M(doc ? '#4a4238' : '#7a5a3a')} p={[s * -0.52, 0.52, 0]} s={[0.08, 1.04, 0.62]} />{/* headboard */}
      <Bx m={M(doc ? '#4a4238' : '#7a5a3a')} p={[s * 0.52, 0.34, 0]} s={[0.08, 0.68, 0.62]} />{/* footboard */}
      <Bx m={M('#e8e2d2')} p={[0, 0.42, 0]} s={[1.06, 0.16, 0.6]} />{/* mattress */}
      <Bx m={M(doc ? '#6e7c88' : '#d88a92')} g={SPH} p={[s * 0.14, 0.5, 0]} s={[0.42, 0.17, 0.31]} />{/* blanket mound */}
      <Bx m={M(doc ? '#54626e' : '#fbf2dc')} p={[s * 0.3, 0.56, 0.2]} s={[0.5, 0.05, 0.1]} sh={false} />
      <Bx m={M('#f7f1de')} p={[s * -0.36, 0.54, 0]} s={[0.3, 0.12, 0.44]} />{/* pillow */}
      {doc ? <>
        {/* fever mother lying flat, damp cloth, pale */}
        <Bx m={M('#e8e0d8')} g={SPH} p={[s * -0.36, 0.66, 0]} s={[0.15, 0.14, 0.14]} />
        <Bx m={M('#4a3a34')} g={SPH} p={[s * -0.42, 0.72, 0]} s={[0.13, 0.1, 0.14]} sh={false} />
        <Bx m={M('#cfe0da')} p={[s * -0.34, 0.78, 0.06]} s={[0.18, 0.04, 0.16]} r={[0.2, 0, 0.1]} sh={false} />
        <BottleSet p={[s * -0.62, 0.52, 0.42]} s={0.75} />
        <SignBoard p={[s * 0.52, 0.62, 0.34]} w={0.3} h={0.34} bg="#f4e8c8" fg={INK} border="#b2391f"
          lines={[{t: '✕ ✕', font: 'sans', size: 1.1, color: '#b2391f'}, {t: 'fever', size: 0.8}]} />
      </> : <>
        {/* mother sitting up, baby bundle in arms */}
        <Bx m={M('#c97a84')} p={[s * -0.34, 0.72, 0]} s={[0.3, 0.44, 0.34]} r={[0, 0, s * 0.16]} />
        <Bx m={M('#f2c6a0')} g={SPH} p={[s * -0.4, 1.02, 0]} s={[0.15, 0.15, 0.14]} />
        <Bx m={M('#5a3a2a')} g={SPH} p={[s * -0.46, 1.1, 0]} s={[0.14, 0.1, 0.14]} sh={false} />
        <Bx m={M('#fbf2dc')} g={SPH} p={[s * -0.16, 0.72, 0.18]} s={[0.2, 0.13, 0.14]} />{/* baby bundle */}
        <Bx m={M('#f2c6a0')} g={SPH} p={[s * -0.26, 0.8, 0.24]} s={[0.075, 0.07, 0.07]} sh={false} />
        <Bx m={M('#e8a8c0')} p={[s * -0.16, 0.66, 0.3]} s={[0.3, 0.05, 0.04]} sh={false} />
      </>}
      <SignBoard p={[0, 0.3, 0.34]} w={0.36} h={0.15} bg={doc ? '#e2e0d0' : '#fbf2dc'} fg={INK}
        border={doc ? '#43534a' : '#7a8c60'} lines={[{t: plate, font: 'sans', size: 1}]} />
    </group>;
  };
const Cradle: React.FC<{x: number; z: number}> = ({x, z}) => <group position={[x, 0, z]} rotation={[0, 0.3, 0]}>
  <Bx m={M('#a8743a')} p={[0, 0.3, 0]} s={[0.62, 0.24, 0.4]} />
  <Bx m={M('#fbf2dc')} g={SPH} p={[0, 0.42, 0]} s={[0.26, 0.1, 0.16]} />
  <Bx m={M('#f2c6a0')} g={SPH} p={[-0.16, 0.48, 0.05]} s={[0.07, 0.065, 0.065]} sh={false} />
  {[-0.24, 0.24].map((dx) => <Bx key={dx} m={M('#7a5a3a')} g={TOR} p={[dx, 0.1, 0]}
    s={[0.2, 0.2, 0.6]} r={[0, Math.PI / 2, 0]} sh={false} />)}
</group>;

// ---------- redesigned open wash basin (replaces the UFO dome read) ----------
const WashStation: React.FC<{f: number; scrub: number}> = ({f, scrub}) => {
  const bob = Math.sin(f * 0.3) * 0.008, brushA = -0.55 + Math.sin(f * 0.55) * 0.16 * scrub;
  return <group position={[0.02, 0, 0.98]}>
    {/* tiled backsplash hiding the old dome, small complete sign on it */}
    <Bx m={M('#e8e2d2')} p={[0, 0.8, -0.3]} s={[1.34, 0.66, 0.07]} />
    <Bx m={M('#2e6a4a')} p={[0, 1.1, -0.29]} s={[1.34, 0.07, 0.08]} sh={false} />
    {[-0.45, -0.15, 0.15, 0.45].map((dx) =>
      <Bx key={dx} m={M('#c9c2ae')} p={[dx, 0.8, -0.26]} s={[0.025, 0.6, 0.02]} sh={false} />)}
    <SignBoard p={[0, 0.96, -0.24]} w={0.82} h={0.26} bg="#f6efdb" fg={INK} border="#2e6a4a"
      lines={[{t: 'WASH HANDS', font: 'sans', size: 1.1, color: '#2e6a4a'}]} />
    {/* cabinet, waist height, labelled front */}
    <Bx m={M('#5a4632')} p={[0, 0.29, 0]} s={[1.22, 0.58, 0.56]} />
    <Bx m={M('#6e5438')} p={[0, 0.6, 0]} s={[1.3, 0.06, 0.64]} />
    <SignBoard p={[-0.07, 0.3, 0.3]} w={0.88} h={0.34} bg="#f6efdb" fg={INK} border="#2e6a4a"
      lines={[{t: 'CHLORINATED LIME', font: 'sans', size: 1, color: '#2e6a4a'},
        {t: 'scrub — or stay out', size: 0.72}]} />
    {/* OPEN bowl: enamel shell, rim ring, tilted visible liquid, foam */}
    <Bx m={M('#f7f3e8', 0.7)} g={CYLT} p={[-0.14, 0.68, 0.02]} s={[0.44, 0.17, 0.4]} r={[Math.PI, 0, 0]} />
    <Bx m={M('#2e6a4a', 0.5)} g={TOR} p={[-0.14, 0.765, 0.02]} s={[0.43, 0.39, 0.55]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M(INK)} g={TOR} p={[-0.14, 0.785, 0.02]} s={[0.44, 0.4, 0.4]} r={[Math.PI / 2, 0, 0]} sh={false} />
    <Bx m={M('#dcead2', 1.1)} g={CIRC} p={[-0.14, 0.772, 0.045]} s={[0.4, 0.36, 1]} r={[-Math.PI / 2 + 0.34, 0, 0]} sh={false} />
    {Array.from({length: 14}, (_, i) => { const a = i * 2.4, d = 0.1 + (i % 4) * 0.075;
      return <Bx key={i} m={M('#ffffff', 0.8)} g={SPH} sh={false}
        p={[-0.14 + Math.cos(a) * d, 0.79 + bob + (i % 3) * 0.012, 0.06 + Math.sin(a) * d * 0.7]}
        s={[0.032, 0.024, 0.032]} />; })}
    {/* upright nail brush standing in the liquid — reads at phone size */}
    <group position={[0.1, 0.8, 0.1]} rotation={[0.25, 0.3, brushA]}>
      <Bx m={M('#a8743a')} p={[0, 0.13, 0]} s={[0.07, 0.3, 0.045]} />
      {Array.from({length: 5}, (_, i) =>
        <Bx key={i} m={M('#e8d8ae')} p={[0, -0.03, -0.035 + i * 0.018]} s={[0.055, 0.07, 0.012]} sh={false} />)}
      <Bx m={M('#f6efdb')} p={[0, 0.2, 0.026]} s={[0.05, 0.1, 0.008]} sh={false} />
    </group>
    {/* lime jug + towel on the counter */}
    <LimeJug p={[0.42, 0.63, -0.05]} s={0.92} />
    <Bx m={M('#f7f1de')} p={[0.53, 0.44, 0.3]} s={[0.24, 0.4, 0.03]} r={[0.06, 0, 0.04]} />
    <Bx m={M('#3a6a9a')} p={[0.53, 0.3, 0.32]} s={[0.24, 0.05, 0.02]} sh={false} />
  </group>;
};

export const SetBefore: React.FC<any> = ({f}) => {
  const s = shotAt(f);
  const bi = Math.min(14, Math.max(0, parseInt(s.name.replace('beat', '')) - 1));
  const lf = s.lf;
  const autopsy = (wash: number, doorOpen: number) =>
    <group position={[0, 0, -0.35]} scale={0.7}><AutopsyBasinSet f={lf} wash={wash} doorOpen={doorOpen} /></group>;
  const lecture = (chart: number) =>
    <group position={[0, 0, -0.75]} scale={0.85}><LectureHallSet f={lf} chart={chart} /></group>;
  const sets = [
    <DoctorsWard key="0" f={lf} />,                                            // 1 hook
    <DoctorsWard key="1" f={lf} />,                                            // 2 Vienna 1847
    <MidwivesWard key="2" f={lf} />,                                           // 3 midwives
    autopsy(0.25, 0.55),                                                       // 4 students from corpses
    autopsy(0, 0.25),                                                          // 5 Kolletschka nick
    lecture(0),                                                                // 6 understood (NO spoiler chart)
    autopsy(0.4, 0.35),                                                        // 7 invisible particles
    autopsy(clamp01(lf / 45), 0),                                              // 8 guarded basin
    lecture(clamp01((lf - 6) / 30)),                                          // 9 proof: chart complete lf36=35.5s, before hero hold
    <group key="9" scale={0.82}><ProfessorOffice f={lf} /></group>,            // 10 mockery
    <SetAExterior key="10" f={lf} position={[0.45, 0, -1.1]} />,               // 11 gate behind cast
    <group key="11" scale={0.82}><BudapestStudy f={lf} /></group>,             // 12 Budapest 1861
    <group key="12" scale={0.74}><AsylumRoom f={lf} /></group>,                // 13 asylum 1865
    <group key="13" scale={0.74}><PasteurLab f={lf} /></group>,                // 14 Pasteur/Lister
    <group key="14" position={[0, 0, -0.35]} scale={0.82}><ModernHero f={lf} progress={0} /></group>, // 15 hero
  ];
  const aprons: {base: string; line: string; runner?: string; tile?: boolean}[] = [
    {base: '#a8835c', line: '#8a6a44', runner: '#8a4a3a'}, {base: '#a8835c', line: '#8a6a44', runner: '#8a4a3a'},
    {base: '#b08a5e', line: '#96754e', runner: '#c94a4a'},
    {base: '#8d8271', line: '#756a5a'}, {base: '#8d8271', line: '#756a5a'},
    {base: '#7a5a3a', line: '#64482c'}, {base: '#8d8271', line: '#756a5a'},
    {base: '#8d8271', line: '#756a5a', runner: '#2e6a4a'}, {base: '#7a5a3a', line: '#64482c'},
    {base: '#6e4a2c', line: '#5a3c22'}, {base: '#8b7d68', line: '#756a5a', runner: '#6e5a3a'},
    {base: '#4c3826', line: '#3e2c1e'}, {base: '#7a7468', line: '#655f54'},
    {base: '#8a6c48', line: '#755a3a'}, {base: '#dce9ea', line: '#9fb8ba', tile: true, runner: '#5e9ea6'},
  ];
  const isAutopsy = bi === 3 || bi === 4 || bi === 6 || bi === 7;
  const heroIn = ease((lf - 14) / 10);          // beat 9: numbers pop lf14-24 (34.8-35.1s, on "eighteen"), full before hero hold
  const titleIn = ease((lf - 40) / 16);         // beat 15: plaque rises lf40-56 (59.6-60.13s) DURING pull-back, fully up before the 60.2s camera lock-off, then holds to last frame
  return <>{sets[bi]}<Apron {...aprons[bi]} />
    {/* ---- wards: beds/mothers/props in frame, doctors vs midwives ---- */}
    {(bi === 0 || bi === 1) && <>
      <WardBed x={-1.2} kind="doctors" plate="BED 4" />
      <WardBed x={1.2} kind="doctors" plate="BED 7" flip />
      <Bx m={M('#5c665e')} p={[1.32, 1.25, -2.8]} s={[0.55, 2.5, 0.06]} sh={false} />{/* mask cut tally fragment */}
      <Corner x={-1.4} kind="bucket" /><Corner x={1.4} kind="crate" />
    </>}
    {bi === 2 && <>
      <WardBed x={-1.2} kind="midwives" plate="BED 4" />
      <WardBed x={1.2} kind="midwives" plate="BED 7" flip />
      <Bx m={M('#e8d8b4')} p={[1.32, 1.25, -2.8]} s={[0.55, 2.5, 0.06]} sh={false} />
      <Cradle x={-1.05} z={-0.55} />
      <Corner x={-1.4} kind="flowers" /><Corner x={1.4} kind="flowers" />
    </>}
    {/* ---- autopsy beats: open basin, complete signs ---- */}
    {isAutopsy && <>
      <WashStation f={lf} scrub={bi === 7 ? clamp01(lf / 45) : 0.25} />
      {/* cover the right-edge-cut original WASH HANDS board (x=2.45 in set_c) */}
      <Bx m={M('#a99e86')} p={[1.72, 2.6, -1.42]} s={[1.75, 0.95, 0.06]} sh={false} />
      <AnatomyChart p={[1.68, 2.58, -1.36]} s={1.35} title="ANATOMY" />
      <DirectionSign p={[0, 2.52, -1.34]} s={0.92} />
      {bi !== 7 && <SignBoard p={[0.8, 1.9, -1.3]} w={0.94} h={0.5} bg="#f6efdb" fg={INK} border="#2e6a4a"
        lines={[{t: 'WASH HANDS', font: 'sans', size: 1.15, color: '#2e6a4a'},
          {t: 'Chlorinated lime', size: 0.72}]} />}
      <Corner x={-1.4} kind="crate" /><Corner x={1.4} kind="bucket" />
    </>}
    {/* ---- lecture beats: spoiler cover / hero numbers / desk-paper cover ---- */}
    {(bi === 5 || bi === 8) && <>
      {/* book stack over the foreground desk paper (blurred giant 18.3% in v2) */}
      <group position={[0, 0.72, 1.32]} rotation={[0, 0.1, 0]}>
        <Bx m={M('#5a3c22')} p={[0, 0, 0]} s={[1.25, 0.09, 0.7]} />
        {[['#6e2430', -0.32], ['#2e5a4a', 0.3]].map(([c, dx], i) =>
          <Bx key={i} m={M(c as string)} p={[dx as number, 0.11, 0]} s={[0.52, 0.13, 0.4]} r={[0, (i ? -1 : 1) * 0.12, 0]} />)}
        <Bx m={M('#f4ecd6')} p={[0, 0.09, 0.18]} s={[0.44, 0.03, 0.3]} r={[-0.12, 0.2, 0]} sh={false} />
      </group>
      <Corner x={-1.4} kind="books" /><Corner x={1.4} kind="books" />
    </>}
    {bi === 5 && /* chalk cover over bars/summary/WASHING line — no spoiler before the order */
      <SignBoard p={[0.05, 2.28, -1.98]} w={2.3} h={1.12} bg="#22332b" fg="#f4f1e6" border="#8a5a30"
        frame="#5a3c22" lines={[{t: 'WHY?', font: 'sans', size: 1.5, color: '#e9b64a'},
          {t: 'same hospital — two wards', size: 0.68}]} />}
    {bi === 8 && heroIn > 0.01 && /* the proof numbers, hero size, only on their beat */
      <group position={[0, 2.02, -1.72]} scale={0.7 + heroIn * 0.3}>
        <SignBoard w={1.95} h={1.18} bg="#22332b" fg="#f4f1e6" border="#e9b64a" frame="#5a3c22"
          lines={[{t: 'CHILD-BED FEVER DEATHS', size: 0.52},
            {t: '18.3% → 2.2%', font: 'sans', size: 1.3, color: '#7ee08a'},
            {t: 'washing begins — May 1847', size: 0.56, color: '#e9b64a'}]} />
      </group>}
    {/* ---- office / Budapest / asylum / Pasteur dressing + headers ---- */}
    {bi === 9 && <><Corner x={-1.4} kind="books" /><Corner x={1.4} kind="crate" /></>}
    {bi === 11 && <>
      <EnvelopeStack p={[-1.05, 0.02, 0.55]} s={1.15} />
      <Corner x={-1.4} kind="books" /><Corner x={1.4} kind="crate" />
    </>}
    {bi === 12 && <>
      {/* complete AUGUST 1865 header, mounted below the crop line */}
      <SignBoard p={[-0.41, 2.3, -1.5]} w={1.18} h={0.3} bg="#eef0ea" fg="#3e4642" border="#5a625c"
        lines={[{t: 'AUGUST 1865', font: 'sans', size: 1}]} />
      <Corner x={-1.4} kind="bucket" /><Corner x={1.4} kind="books" />
    </>}
    {bi === 13 && <>
      {/* complete PASTEUR header on the chalkboard rail, below the crop line */}
      <SignBoard p={[0.41, 2.02, -1.5]} w={1.75} h={0.52} bg="#24352e" fg="#f2f5ee" border="#6e4a2a"
        frame="#5a3c22" lines={[{t: 'PASTEUR — GERMS', font: 'sans', size: 1.15},
          {t: '1879 · Lister · antisepsis', size: 0.72, color: '#cfe0d4'}]} />
      <Corner x={-1.4} kind="crate" /><Corner x={1.4} kind="books" />
    </>}
    {/* ---- gate beat: stone-cover cut plaque, complete plaque centre-frame ---- */}
    {bi === 10 && <>
      <Bx m={M('#b9ab8e')} p={[1.73, 1.06, 2.26]} s={[1.78, 0.5, 0.08]} sh={false} />
      <Bx m={M('#a99e86')} p={[1.73, 1.34, 2.26]} s={[1.86, 0.07, 0.1]} sh={false} />
      <SignBoard posts p={[0.05, 1.74, 0.55]} w={1.52} h={0.4} bg="#c9a85a" fg="#3a2e1c" border="#6e5426"
        frame="#6e5426" lines={[{t: 'MATERNITY CLINIC', font: 'sans', size: 1.05}]} />
      <Corner x={-1.45} kind="crate" /><Corner x={1.45} kind="bucket" />
    </>}
    {/* ---- modern hero: mother+baby in frame, floor-standing title plaque ---- */}
    {bi === 14 && <>
      <SignBoard p={[1.02, 1.98, -1.72]} w={1.08} h={0.56} bg="#10242e" fg="#ffffff" border="#2ac5d8"
        frame="#3a444c" lines={[{t: 'MOTHER + BABY ♥', font: 'sans', size: 0.95},
          {t: '72 bpm · healthy', size: 0.8, color: '#7ee08a'}]} />
      <Cradle x={1.12} z={-0.35} />
      <Corner x={-1.4} kind="plant" /><Corner x={1.4} kind="flowers" />
      {titleIn > 0.01 && <group position={[0, -0.72 + titleIn * 0.72, 2.28]}>
        {[-0.78, 0.78].map((dx) => <Bx key={dx} m={M('#0b3a44')} p={[dx, 0.17, -0.04]} s={[0.07, 0.36, 0.07]} />)}
        <SignBoard p={[0, 0.36, 0]} w={1.86} h={0.6} bg="#0b3a44" fg="#ffffff" border="#e86a5a"
          frame="#082830" lines={[{t: 'TRUTH CAN WAIT.', font: 'sans', size: 1.12},
            {t: 'MOTHERS CANNOT.', font: 'sans', size: 1.12, color: '#ffe9b8'}]} />
      </group>}
    </>}
    {/* ---- hero boards kept from v2 (they passed) ---- */}
    {bi === 0 && <SignBoard posts p={[-0.05, 2.0, -2.75]} w={1.55} h={0.95} bg="#f4e8c8" fg={INK} border="#b2391f"
      lines={[{t: 'CHILD-BED FEVER', size: 0.6}, {t: '18 / 100', font: 'sans', size: 1.55, color: '#b2391f'}]} />}
    {bi === 1 && <ViennaSign p={[-0.05, 2.35, -3.1]} s={1.2} />}
    {bi === 2 && <SignBoard posts p={[-0.05, 2.0, -2.75]} w={1.55} h={0.95} bg="#fbf3e0" fg={INK} border="#2e5a4a"
      lines={[{t: 'CHILD-BED FEVER', size: 0.6}, {t: '2 / 100', font: 'sans', size: 1.55, color: '#2e5a4a'}]} />}
    {bi === 7 && <WashHandsSign p={[0.05, 2.02, -1.3]} s={1.18} />}
    {bi === 10 && <SignBoard p={[0.05, 2.52, -0.55]} w={1.32} h={0.74} bg="#d8cdb4" fg="#3a3226" border="#8a7a5a"
      lines={[{t: '1849', font: 'sans', size: 1.5}, {t: 'VIENNA', size: 0.65, color: '#5a4a3a'}]} />}
  </>;
};
export const SetAfter: React.FC<any> = () => null;
