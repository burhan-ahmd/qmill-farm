
import React from 'react';
import {SetAExterior,SetACorridor} from './set_a';
import {DoctorsWard,MidwivesWard} from './set_b';
import {AutopsyBasinSet,LectureHallSet} from './set_c';
import {ProfessorOffice,BudapestStudy,AsylumRoom,PasteurLab,ModernHero} from './set_d';
import {BasinStation,MortalityDots,SignBoard,Book1861,Microscope} from './props';
export const AUDIO:{voice:string|null;bed:string|null}={voice:'semmelweis/voice.wav',bed:'semmelweis/bed.wav'};
export const useSetData=()=>null;
const zone=(i:number)=>[i*30,0,0] as [number,number,number];
export const SetBefore:React.FC<any>=({f,st})=>{const bi=Math.min(14,Math.max(0,Math.floor((st?.people?.[0]?.p?.[0]??0)/30)));const p=zone(bi);
 const sets=[<DoctorsWard key="0" f={f} position={p}/>,<DoctorsWard key="1" f={f} position={p}/>,<SetACorridor key="2" f={f} position={p}/>,<SetACorridor key="3" f={f} position={p}/>,<AutopsyBasinSet key="4" f={f} position={p}/>,<LectureHallSet key="5" f={f} position={p}/>,<DoctorsWard key="6" f={f} position={p}/>,<SetACorridor key="7" f={f} position={p}/>,<LectureHallSet key="8" f={f} position={p}/>,<ProfessorOffice key="9" f={f}/>,<SetAExterior key="10" f={f} position={p}/>,<BudapestStudy key="11" f={f}/>,<AsylumRoom key="12" f={f}/>,<PasteurLab key="13" f={f}/>,<ModernHero key="14" f={f}/>];
 return <>{sets[bi]}
  {bi===1&&<SignBoard p={[p[0],2.6,-2.5]} lines={[{t:'VIENNA 1847'}]} w={2.4} h={0.8}/>}
  {bi===7&&<BasinStation f={f} scrub={1} p={[p[0],0,0.5]}/>}
  {bi===8&&<MortalityDots progress={0.8} p={[p[0],2.2,-2.5]}/>}
  {bi===10&&<SignBoard p={[p[0],2.6,-2.5]} lines={[{t:'1849'}]} w={1.8} h={0.8}/>}
  {bi===11&&<Book1861 standing p={[p[0]+0.5,0.8,0.5]}/>}
  {bi===13&&<Microscope germs f={f} p={[p[0]+0.5,0.8,0.5]}/>}
  {bi===14&&<SignBoard p={[p[0],2.8,-2.5]} lines={[{t:'TRUTH CAN WAIT.'},{t:'MOTHERS CANNOT.'}]} w={3} h={1}/>}
 </>;};
export const SetAfter:React.FC<any>=()=>null;
