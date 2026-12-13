import type {Tod} from '../../engine/look/look';
export const TOD: [number,Tod][]=[[0,'indoor'],[9,'day'],[17,'indoor'],[34,'indoor'],[45,'golden'],[54.6,'indoor'],[58.3,'day']];
export const INTERIOR={shots:[] as string[],centre:[0,0] as [number,number],pool:[0,0,0] as [number,number,number],lamp:[0,3,0] as [number,number,number],lampPt:[0,2.8,2] as [number,number,number],cool:[0,2.2,4] as [number,number,number],warm:[0,2.8,2] as [number,number,number]};
export const MOOD=(_f:number)=>0; export const STORE_FX=false;
