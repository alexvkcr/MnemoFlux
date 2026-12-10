import {isAssistedDirection,isIncompleteGrade,meaningProgress} from './engine.mjs';

export const indexAttempts=attempts=>{
 const index=new Map();
 for(const a of attempts){const list=index.get(a.wordId);if(list)list.push(a);else index.set(a.wordId,[a]);}
 return index;
};
const counter=()=>({tested:0,correct:0,failed:0});
const add=(target,correct)=>{target.tested++;target.correct+=Number(correct);target.failed+=Number(!correct);};
const merge=(target,source)=>{for(const key of ['tested','correct','failed'])target[key]+=source[key];};
const assistedCounter=()=>({total:0,complete:0,partial:0,miss:0,other:0,wordKnown:0,wordCorrect:0,withoutEvidence:0});
export function reviewStatistics(attempts){
 const result={total:0,correct:0,partial:0,miss:0,retries:0,withoutEvidence:0,grades:{immediate:0,association:0,hint:0,partial:0,miss:0},directions:{inverse:0,direct:0,legacy:0},association:assistedCounter(),keys:assistedCounter()};
 for(const a of attempts){
  if(isAssistedDirection(a.direction)){
   if(a.repeatInSession)continue;
   const mode=a.direction==='keys-to-word-meaning'?result.keys:result.association;
   mode.total++;
   if(a.grade==='immediate')mode.complete++;
   else if(a.grade==='association'||a.grade==='partial')mode.partial++;
   else if(a.grade==='miss')mode.miss++;
   else mode.other++;
   if(typeof a.meaningRecall?.wordRecalled==='boolean'){mode.wordKnown++;mode.wordCorrect+=Number(a.meaningRecall.wordRecalled);}
   if(!a.meaningRecall?.tested?.length)mode.withoutEvidence++;
   continue;
  }
  if(a.repeatInSession){result.retries++;continue;}
  result.total++;result.correct+=Number(!isIncompleteGrade(a.grade));result.partial+=Number(a.grade==='partial');result.miss+=Number(a.grade==='miss');
  if(Object.hasOwn(result.grades,a.grade))result.grades[a.grade]++;
  result.directions[a.direction==='meaning-to-word'?'inverse':a.direction==='word-to-meaning'?'direct':'legacy']++;
  if(!a.meaningRecall?.tested?.length||a.direction==='meaning-to-word'&&typeof a.meaningRecall.wordRecalled!=='boolean'||!['meaning-to-word','word-to-meaning'].includes(a.direction))result.withoutEvidence++;
 }
 return result;
}
export function entryMeaningStatistics(entry,attempts){
 const relevant=attempts.filter(a=>a.wordId===entry.id);
 // Use the very same traditional evidence as adaptive selection.
 const rows=meaningProgress(entry,relevant.filter(a=>a.direction!=='meaning-to-word'||typeof a.meaningRecall?.wordRecalled==='boolean')).map(row=>({...row,association:counter(),keys:counter()}));
 const byId=new Map(rows.map(row=>[row.id,row]));
 let obsoleteTraditional=0,obsoleteAssisted=0;
 for(const a of relevant){
  if(a.repeatInSession||!a.meaningRecall?.tested?.length)continue;
  const assisted=isAssistedDirection(a.direction);
  for(const tested of a.meaningRecall.tested){
   const row=byId.get(tested.id);
   if(!row||row.revision!==tested.revision){if(assisted)obsoleteAssisted++;else obsoleteTraditional++;continue;}
   if(assisted)add(a.direction==='keys-to-word-meaning'?row.keys:row.association,a.grade!=='miss'&&a.meaningRecall.recalledIds.includes(tested.id));
  }
 }
 return {rows,obsoleteTraditional,obsoleteAssisted,reviews:reviewStatistics(relevant)};
}
export function catalogMeaningStatistics(entries,attempts){
 const index=indexAttempts(attempts);
 const result={total:0,evaluated:0,evoked:0,recognized:0,lastFailed:0,recognition:counter(),recall:counter(),association:counter(),keys:counter(),obsoleteTraditional:0,obsoleteAssisted:0};
 for(const entry of entries){
  const summary=entryMeaningStatistics(entry,index.get(entry.id)||[]);
  result.obsoleteTraditional+=summary.obsoleteTraditional;result.obsoleteAssisted+=summary.obsoleteAssisted;
  for(const row of summary.rows){
   result.total++;result.evaluated+=Number(row.tested>0);result.evoked+=Number(row.recallSuccessful>0);result.recognized+=Number(row.recognitionSuccessful>0);result.lastFailed+=Number(row.lastFailed);
   merge(result.recognition,{tested:row.recognitionTested,correct:row.recognitionSuccessful,failed:row.recognitionTested-row.recognitionSuccessful});
   merge(result.recall,{tested:row.recallTested,correct:row.recallSuccessful,failed:row.recallTested-row.recallSuccessful});
   merge(result.association,row.association);merge(result.keys,row.keys);
  }
 }
 return result;
}
// Only use the current text if ID AND revision match. Old text was not stored
// in the attempt; never pass a replacement definition off as the old one.
export function attemptEvidence(entry,attempt){
 const tested=attempt.meaningRecall?.tested;
 const assisted=isAssistedDirection(attempt.direction);
 const inverse=attempt.direction==='meaning-to-word';
 const wordKnown=typeof attempt.meaningRecall?.wordRecalled==='boolean';
 if(!tested?.length)return {known:false,rows:[],wordRecalled:null,inverse,assisted};
 const active=new Map((entry?.meanings||[]).map(m=>[m.id,m]));
 return {known:true,inverse,assisted,wordRecalled:wordKnown?attempt.meaningRecall.wordRecalled:null,rows:tested.map(ref=>{
  const current=active.get(ref.id);
  return {...ref,text:current?.revision===ref.revision?current.text:null,
    recalled:inverse?(wordKnown?attempt.meaningRecall.wordRecalled&&!isIncompleteGrade(attempt.grade):null):
     attempt.direction==='word-to-meaning'||assisted?attempt.grade!=='miss'&&attempt.meaningRecall.recalledIds.includes(ref.id):null};
 })};
}
