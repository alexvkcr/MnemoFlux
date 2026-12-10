import type { Direction, Meaning, MeaningRecall, RecallGrade } from '../types';

export type PartialSelection={recalledIds:string[];wordRecalled?:boolean};
const assisted=(direction:Direction)=>direction==='association-to-word-meaning'||direction==='keys-to-word-meaning';

/** Phase 4: choose once per word/session, so revealing or retrying never changes the prompt.
 * Phase 6 will replace this uniform choice with adaptive scheduling. */
export function chooseMeaningId(meanings:readonly Meaning[],random=Math.random):string{
 if(!meanings.length)throw Error('La ficha no tiene acepciones.');
 return meanings[Math.min(meanings.length-1,Math.max(0,Math.floor(random()*meanings.length)))].id;
}
export function testedMeanings(meanings:Meaning[],direction:Direction,selectedId?:string):Meaning[]{
 if(direction!=='meaning-to-word')return meanings;
 const selected=meanings.find(m=>m.id===selectedId);
 if(!selected)throw Error('No se ha seleccionado una acepción válida.');
 return [selected];
}
export function isPartialSelection(meanings:readonly Meaning[],selection:PartialSelection,isAssisted:boolean):boolean{
 const ids=selection.recalledIds;const valid=new Set(meanings.map(m=>m.id));
 if(new Set(ids).size!==ids.length||!ids.every(id=>valid.has(id)))return false;
 if(isAssisted){
  if(typeof selection.wordRecalled!=='boolean')return false;
  const count=ids.length+Number(selection.wordRecalled);
  return count>0&&count<meanings.length+1;
 }
 return ids.length>0&&ids.length<meanings.length;
}
export function recordMeaningRecall(direction:Direction,meanings:Meaning[],grade:RecallGrade,selection?:PartialSelection):MeaningRecall{
 const tested=meanings.map(({id,revision})=>({id,revision}));
 if(!tested.length)throw Error('No hay acepciones evaluadas.');
 if(direction==='meaning-to-word'){
  if(tested.length!==1||grade==='partial')throw Error('El repaso inverso evalúa una sola acepción.');
  // The definition was shown, not recalled. Record recognition via wordRecalled,
  // never claim that the user evoked the definition.
  return {tested,recalledIds:[],wordRecalled:grade!=='miss'};
 }
 const isAssisted=assisted(direction);
 if(grade==='partial'){
  if(!selection||!isPartialSelection(meanings,selection,isAssisted))throw Error('Selecciona un recuerdo verdaderamente parcial.');
  return {tested,recalledIds:tested.filter(m=>selection.recalledIds.includes(m.id)).map(m=>m.id),...(isAssisted?{wordRecalled:selection.wordRecalled}:{})};
 }
 return {tested,recalledIds:grade==='miss'?[]:tested.map(m=>m.id),...(isAssisted?{wordRecalled:grade!=='miss'}:{})};
}
