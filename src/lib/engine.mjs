import {INITIAL_MIGRATION_AT,INITIAL_MEANINGS,INITIAL_ADDITIONS} from '../config/catalog-baseline.mjs';

export const DAY = 86_400_000;
export const DEFAULT_POLICY = {
  consolidation: { minSuccessfulReviews: 2, minDistinctDays: 2 },
  mastery: { minSuccessfulReviews: 4, minElapsedDays: 7, lastImmediateCount: 2 },
  intervals: { immediateDays: [2, 4, 7, 14, 30], associationDays: 2, hintDays: 1, partialDays: 1, missDays: 1 },
  failure: { consecutiveMissesToLearning: 2, interleaveCardsBeforeRetry: 3 },
};
export function isAssistedDirection(direction) {
  return direction === 'association-to-word-meaning' || direction === 'keys-to-word-meaning';
}
// Partial recall is incomplete, never a successful review.
export function isIncompleteGrade(grade) { return grade === 'miss' || grade === 'partial'; }
export function normalizedAnswer(value) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('es-ES');
}
export function isWrittenCorrect(answer, entry) {
  const key = normalizedAnswer(answer);
  return [entry.word, ...(entry.variants || [])].some(v => normalizedAnswer(v) === key);
}
export function entryWordLabel(entry) {
  return [entry.word, ...(entry.variants || [])].join(' / ');
}
export function matchesEntrySearch(entry, query) {
  const needle = normalizedAnswer(query);
  return [entry.word, ...(entry.variants || []), entry.meaning, entry.bridge]
    .some(value => normalizedAnswer(value || '').includes(needle));
}
export function distinctReviewDays(attempts) {
  return new Set(attempts.map(a => new Date(a.timestamp).toISOString().slice(0, 10))).size;
}
// One chronological stream of first traditional attempts. No fabricated sense evidence.
export function traditionalAttempts(wordId, attempts) {
  return attempts.filter(a=>a.wordId===wordId&&!a.repeatInSession&&!isAssistedDirection(a.direction)).sort((a,b)=>a.timestamp-b.timestamp);
}
const refs=meanings=>meanings.map(({id,revision})=>({id,revision}));
const covers=(known, required)=>Array.isArray(known)&&required.every(m=>known.some(k=>k.id===m.id&&k.revision===m.revision));
const direct=a=>a.direction==='word-to-meaning';
const fullDirectTest=(a,meanings)=>direct(a)&&covers(a.meaningRecall?.tested,meanings);
const completeDirect=(a,meanings)=>fullDirectTest(a,meanings)&&!isIncompleteGrade(a.grade)&&meanings.every(m=>a.meaningRecall.recalledIds.includes(m.id));
const snapshot=a=>a.catalogMeanings||(direct(a)&&a.meaningRecall?.tested.length?a.meaningRecall.tested:undefined);

// Compatibility classification at the migration boundary; matches the old
// qualification rule, rather than inventing individual recall from legacy grades.
function legacyMastered(attempts,policy){
 if(!attempts.length)return false;
 const successes=attempts.filter(a=>!isIncompleteGrade(a.grade)).length;
 const count=policy.mastery.lastImmediateCount;
 return successes>=policy.mastery.minSuccessfulReviews&&
   (attempts.at(-1).timestamp-attempts[0].timestamp)/DAY>=policy.mastery.minElapsedDays&&
   attempts.length>=count&&attempts.slice(-count).every(a=>a.grade==='immediate');
}

function catalogStatus(entry,attempts){
 const meanings=refs(entry.meanings);
 const baseline=Object.hasOwn(INITIAL_MEANINGS,entry.id)?INITIAL_MEANINGS[entry.id]:undefined;
 const previous=baseline?attempts.filter(a=>a.timestamp<INITIAL_MIGRATION_AT):[];
 const afterInitial=baseline?attempts.filter(a=>a.timestamp>=INITIAL_MIGRATION_AT):attempts;
 // Splitting the original definition is not new content. The explicit phase-5
 // additions are; later added/revised references are detected by the immutable
 // migration reference and/or the full catalog snapshot captured on each attempt.
 const initialExpansion=previous.length>0&&meanings.some(m=>INITIAL_ADDITIONS.has(m.id));
 const laterChange=attempts.length>0&&(
   (baseline&&(previous.length>0||afterInitial.some(a=>!snapshot(a)))&&!covers(baseline,meanings))||
   afterInitial.some(a=>{const known=snapshot(a);return known&&!covers(known,meanings)})
 );
 const changed=Boolean(initialExpansion||laterChange);
 const complete=attempts.some(a=>completeDirect(a,meanings));
 const jointImmediate=attempts.some(a=>a.grade==='immediate'&&completeDirect(a,meanings));
 const lastJoint=attempts.filter(a=>fullDirectTest(a,meanings)).at(-1);
 return {meanings,previous,changed,complete,jointImmediate,lastJoint,baseline};
}

function intervalDays(attempts,policy){
 const last=attempts.at(-1);
 if(last.grade==='partial')return policy.intervals.partialDays??policy.intervals.missDays;
 if(last.grade==='miss')return policy.intervals.missDays;
 if(last.grade==='hint')return policy.intervals.hintDays;
 if(last.grade==='association')return policy.intervals.associationDays;
 let streak=0;for(let i=attempts.length-1;i>=0&&attempts[i].grade==='immediate';i--)streak++;
 return policy.intervals.immediateDays[Math.max(0,Math.min(streak-1,policy.intervals.immediateDays.length-1))];
}

/** Word-level projection, computed from immutable attempts and the active catalog.
 * A string id remains supported for legacy callers/tests without catalog context. */
export function learningSummary(entryOrId,discoveries,allAttempts,policy=DEFAULT_POLICY){
 const entry=typeof entryOrId==='string'?null:entryOrId;
 const id=entry?entry.id:entryOrId;
 const discovered=discoveries.find(d=>d.wordId===id);
 if(!discovered)return {state:'new',dueAt:null,needsFullReview:false,needsJointProof:false};
 const attempts=traditionalAttempts(id,allAttempts);
 const info=entry?catalogStatus(entry,attempts):null;
 if(!attempts.length)return {state:'learning',dueAt:discovered.timestamp,needsFullReview:false,needsJointProof:Boolean(info&&info.meanings.length>1)};
 const requireJoint=Boolean(info&&(info.meanings.length>1||info.changed));
 const needsFullReview=Boolean(info?.changed&&!info.complete);
 const needsJointProof=requireJoint&&!info.jointImmediate;
 const grandfather=Boolean(info?.baseline&&!info.changed&&legacyMastered(info.previous,policy));
 let successes=0,streak=0,failures=0,mastered=false,joint=false,seeded=false;
 const successDays=new Set();
 const first=attempts[0].timestamp;
 for(const attempt of attempts){
   if(grandfather&&!seeded&&attempt.timestamp>=INITIAL_MIGRATION_AT){mastered=true;seeded=true}
   if(info&&attempt.grade==='immediate'&&completeDirect(attempt,info.meanings))joint=true;
   if(isIncompleteGrade(attempt.grade)){failures++;streak=0;if(failures>=policy.failure.consecutiveMissesToLearning)mastered=false;}
   else{
     successes++;failures=0;successDays.add(new Date(attempt.timestamp).toISOString().slice(0,10));
     streak=attempt.grade==='immediate'?streak+1:0;
   }
   if(!mastered&&successes>=policy.mastery.minSuccessfulReviews&&
      (attempt.timestamp-first)/DAY>=policy.mastery.minElapsedDays&&streak>=policy.mastery.lastImmediateCount&&
      (!requireJoint||joint))mastered=true;
 }
 if(grandfather&&!seeded)mastered=true;
 // A change cannot be satisfied by recognition alone, including after a
 // successful inverse review. A complete aided direct review clears the
 // immediate review requirement but only an immediate one qualifies mastery.
 if(info?.changed&&!info.jointImmediate)mastered=false;
 const state=mastered?'mastered':failures>=policy.failure.consecutiveMissesToLearning?'learning':
   successes>=policy.consolidation.minSuccessfulReviews&&successDays.size>=policy.consolidation.minDistinctDays?'consolidating':'learning';
 let dueAt=attempts.at(-1).timestamp+intervalDays(attempts,policy)*DAY;
 if(needsFullReview){
   const fullDue=info.lastJoint?info.lastJoint.timestamp+(info.lastJoint.grade==='partial'?(policy.intervals.partialDays??policy.intervals.missDays):policy.intervals.missDays)*DAY:discovered.timestamp;
   dueAt=Math.min(dueAt,fullDue);
 }
 return {state,dueAt,needsFullReview,needsJointProof};
}
export function stateFor(entryOrId,discoveries,allAttempts,policy=DEFAULT_POLICY){return learningSummary(entryOrId,discoveries,allAttempts,policy).state}
export function nextDueAt(entryOrId,discoveries,allAttempts,policy=DEFAULT_POLICY){return learningSummary(entryOrId,discoveries,allAttempts,policy).dueAt}

/** Current-revision evidence only; recognition and evocation remain separate.
 * Retried cards and assisted modes do not influence adaptive selection. */
export function meaningProgress(entry,allAttempts){
 const attempts=traditionalAttempts(entry.id,allAttempts);
 const rows=entry.meanings.map(m=>({id:m.id,revision:m.revision,tested:0,successful:0,failed:0,recognitionTested:0,recognitionSuccessful:0,recallTested:0,recallSuccessful:0,lastTested:null,lastFailed:false}));
 const byId=new Map(rows.map(row=>[row.id,row]));
 for(const a of attempts){
   if(!a.meaningRecall||(!direct(a)&&a.direction!=='meaning-to-word')||(a.direction==='meaning-to-word'&&typeof a.meaningRecall.wordRecalled!=='boolean'))continue;
   for(const tested of a.meaningRecall.tested){
     const row=byId.get(tested.id);if(!row||row.revision!==tested.revision)continue;
     const inverse=a.direction==='meaning-to-word';
     const correct=inverse?a.meaningRecall.wordRecalled===true&&!isIncompleteGrade(a.grade):a.meaningRecall.recalledIds.includes(row.id)&&a.grade!=='miss';
     row.tested++;row.successful+=Number(correct);row.failed+=Number(!correct);row.lastTested=a.timestamp;row.lastFailed=!correct;
     if(inverse){row.recognitionTested++;row.recognitionSuccessful+=Number(correct)}
     else{row.recallTested++;row.recallSuccessful+=Number(correct)}
   }
 }
 return rows;
}
export function chooseMeaningForReview(entry,allAttempts,random=Math.random){
 if(!entry.meanings.length)throw Error('La ficha no tiene acepciones.');
 const rows=meaningProgress(entry,allAttempts);
 // First guarantee coverage, then focus on the last forgotten sense, weaker
 // success counts, accumulated failures and the oldest practice; random ties.
 const compare=(a,b)=>Number(b.tested===0)-Number(a.tested===0)||
   Number(b.lastFailed)-Number(a.lastFailed)||a.successful-b.successful||
   b.failed-a.failed||(a.lastTested??-Infinity)-(b.lastTested??-Infinity)||0;
 rows.sort(compare);
 const tied=rows.filter(row=>compare(row,rows[0])===0);
 return tied[Math.min(tied.length-1,Math.max(0,Math.floor(random()*tied.length)))].id;
}
export function shuffle(list, random=Math.random) {
  const copy=[...list]; for(let i=copy.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];} return copy;
}
export function orderEntries(entries, mode, attempts, discoveries, now=Date.now(),policy=DEFAULT_POLICY) {
 if(mode==='random')return shuffle(entries);
 if(mode==='alphabetical')return [...entries].sort((a,b)=>a.word.localeCompare(b.word,'es'));
 // Evaluate once per entry, never re-filter the entire history in the comparator.
 const score=new Map(entries.map(e=>{
   const summary=learningSummary(Array.isArray(e.meanings)?e:e.id,discoveries,attempts,policy);
   const failed=isIncompleteGrade(traditionalAttempts(e.id,attempts).at(-1)?.grade);
   const pending=summary.dueAt!==null&&summary.dueAt<=now;
   const rank=mode==='failed'?failed?0:1:mode==='due'?pending?0:1:failed&&pending?0:failed?1:pending?2:3;
   return [e.id,rank];
 }));
 return shuffle(entries).sort((a,b)=>score.get(a.id)-score.get(b.id));
}
