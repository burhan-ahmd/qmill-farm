// Semmelweis set assembly v2 (audit fix).
// ROOT CAUSE of v1 void: the beat index was derived from
// floor(people[0].p[0] / 30); people[0] stood at zone*30 - ~0.9, so the index
// was beat-1 and the set rendered in the previous zone, 30 m behind the
// camera (only beat1, clamped to 0, and beat3, first character at x=zone,
// ever showed a set). Sets 10/12/13/14/15 also never received `position`
// (set_d has no position prop at all), so they sat at the origin regardless.
// FIX: one stage at the origin (stage.ts marks are local), beat taken from
// shotAt(f) — the same source stage.ts uses — local shot frame passed to the
// sets (set_d title band / progress animations assume local frames), and a
// Sets are scaled 0.8-0.88 (built for 1.7 m characters; cast is ~1.15 m,
// so unscaled basin rim/counter/title sat at chin height and cropped).
// A readable hero board is placed centre-back in the ward/autopsy beats where the
// set's own tally/sign sits too far/high to read in 9:16 (ward tally is at
// z=-10.9, autopsy WASH HANDS board at x=2.45,y=3.72).
import React from 'react';
import {shotAt} from '../../engine/core/clock';
import {SetAExterior} from './set_a';
import {DoctorsWard, MidwivesWard} from './set_b';
import {AutopsyBasinSet, LectureHallSet} from './set_c';
import {ProfessorOffice, BudapestStudy, AsylumRoom, PasteurLab, ModernHero} from './set_d';
import {SignBoard, ViennaSign, WashHandsSign} from './props';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'semmelweis/voice.wav', bed: 'semmelweis/bed.wav'};
export const useSetData = () => null;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const SetBefore: React.FC<any> = ({f}) => {
  const s = shotAt(f);
  const bi = Math.min(14, Math.max(0, parseInt(s.name.replace('beat', '')) - 1));
  const lf = s.lf;
  // one set per beat, all at the origin; cast marks in stage.ts match these
  const sets = [
    <DoctorsWard key="0" f={lf} />,                                            // 1 hook, doctors' ward
    <DoctorsWard key="1" f={lf} />,                                            // 2 Vienna 1847, mothers die
    <MidwivesWard key="2" f={lf} />,                                           // 3 midwives next door
    <group key="3" scale={0.8}><AutopsyBasinSet f={lf} wash={0.25} doorOpen={0.55} /></group>,            // 4 students from corpses
    <group key="4" scale={0.8}><AutopsyBasinSet f={lf} wash={0} doorOpen={0.25} /></group>,               // 5 Kolletschka autopsy nick
    <group key="5" scale={0.85}><LectureHallSet f={lf} chart={0.3} /></group>,                             // 6 understood, horrified
    <group key="6" scale={0.8}><AutopsyBasinSet f={lf} wash={0.4} doorOpen={0.35} /></group>,             // 7 invisible particles, unwashed hands
    <group key="7" scale={0.8}><AutopsyBasinSet f={lf} wash={clamp01(lf / 45)} doorOpen={0} /></group>,   // 8 guarded basin, scrub or stay out
    <group key="8" scale={0.85}><LectureHallSet f={lf} chart={clamp01(lf / 80)} /></group>,                // 9 deaths 18 -> ~2, proof
    <group key="9" scale={0.88}><ProfessorOffice f={lf} /></group>,                                        // 10 proud doctors, insult
    <SetAExterior key="10" f={lf} />,                                          // 11 mocked, 1849 contract dies
    <group key="11" scale={0.88}><BudapestStudy f={lf} /></group>,                                         // 12 Budapest, 1861 book, letters
    <group key="12" scale={0.88}><AsylumRoom f={lf} /></group>,                                            // 13 1865 asylum
    <group key="13" scale={0.88}><PasteurLab f={lf} /></group>,                                            // 14 Pasteur + Lister vindication
    <group key="14" scale={0.88}><ModernHero f={lf} /></group>,                                            // 15 wash hands, title band rises lf78-104
  ];
  return <>{sets[bi]}
    {bi === 0 && <SignBoard posts p={[-0.05, 2.0, -2.75]} w={1.55} h={0.95} bg="#f4e8c8" fg="#241726" border="#b2391f"
      lines={[{t: 'CHILD-BED FEVER', size: 0.6}, {t: '18 / 100', font: 'sans', size: 1.55, color: '#b2391f'}]} />}
    {bi === 1 && <ViennaSign p={[-0.05, 2.35, -3.1]} s={1.2} />}
    {bi === 2 && <SignBoard posts p={[-0.05, 2.0, -2.75]} w={1.55} h={0.95} bg="#fbf3e0" fg="#241726" border="#2e5a4a"
      lines={[{t: 'CHILD-BED FEVER', size: 0.6}, {t: '2 / 100', font: 'sans', size: 1.55, color: '#2e5a4a'}]} />}
    {bi === 7 && <WashHandsSign p={[0.05, 2.05, -1.25]} s={1.3} />}
    {bi === 10 && <SignBoard p={[0, 2.85, 0.18]} w={1.6} h={0.85} bg="#d8cdb4" fg="#3a3226" border="#8a7a5a"
      lines={[{t: '1849', font: 'sans', size: 1.5}, {t: 'VIENNA', size: 0.65, color: '#5a4a3a'}]} />}
  </>;
};
export const SetAfter: React.FC<any> = () => null;
