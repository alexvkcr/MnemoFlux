import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY,learningSummary,stateFor,nextDueAt,meaningProgress,chooseMeaningForReview,orderEntries} from '../src/lib/engine.mjs';
import {INITIAL_MIGRATION_AT,INITIAL_MEANINGS,INITIAL_ADDITIONS} from '../src/config/catalog-baseline.mjs';
import {validatedState} from '../src/lib/storage.ts';

const t=INITIAL_MIGRATION_AT+DAY;
const reference=(id,revision=1)=>({id,revision,text:id});
const entry=(id='test-word',meanings=[reference('a'),reference('b')])=>({id,word:id,meanings});
const refs=e=>e.meanings.map(({id,revision})=>({id,revision}));
const discovered=(e,at=t-DAY)=>[{wordId:e.id,language:'es',timestamp:at}];
const attempt=(e,day,grade='immediate',direction='word-to-meaning',selected=e.meanings.map(m=>m.id),extras={})=>{
 const tested=direction==='meaning-to-word'?refs(e).filter(m=>selected.includes(m.id)):refs(e);
 return {id:e.id+day+direction,wordId:e.id,language:'es',timestamp:t+day*DAY,sessionId:'s'+day,direction,grade,catalogMeanings:refs(e),
 meaningRecall:{tested,recalledIds:direction==='meaning-to-word'||grade==='miss'?[]:selected,...(direction==='meaning-to-word'?{wordRecalled:grade!=='miss'}:{})},...extras};
};
const reverse=(e,day,id,grade='immediate',extras={})=>attempt(e,day,grade,'meaning-to-word',[id],extras);
const legacy=(e)=>[0,2,5,8].map((day,i)=>({wordId:e.id,timestamp:INITIAL_MIGRATION_AT-(10-day)*DAY,grade:i<2?'association':'immediate'}));
const mastered=e=>[0,2,5,8].map((day,i)=>attempt(e,day,i<2?'association':'immediate'));
test('multiple meanings need direct immediate joint recall plus old temporal thresholds',()=>{
 const e=entry(),d=discovered(e);
 const a=[reverse(e,0,'a'),reverse(e,2,'b'),reverse(e,5,'a'),reverse(e,8,'b')];
 assert.equal(stateFor(e,d,a),'consolidating');
 assert.equal(stateFor(e,d,[...a,attempt(e,9,'association')]),'consolidating');
 assert.equal(stateFor(e,d,[...a,attempt(e,9,'immediate')]),'mastered');
 assert.equal(stateFor(e,d,[...a,attempt(e,9,'immediate','word-to-meaning',['a','b'],{repeatInSession:true})]),'consolidating');
 assert.equal(stateFor(e,d,[attempt(e,0),attempt(e,1),attempt(e,2),attempt(e,3)]),'consolidating');
});
test('single sense keeps previous temporal rule; assisted and retries cannot promote or affect due',()=>{
 const e=entry('single',[reference('one')]),d=discovered(e);
 const a=[0,2,5,8].map(day=>reverse(e,day,'one'));
 assert.equal(stateFor(e,d,a),'mastered');
 const extra=[attempt(e,10,'miss','association-to-word-meaning'),attempt(e,11,'partial','keys-to-word-meaning',[]),attempt(e,12,'miss','word-to-meaning',[],{repeatInSession:true})];
 assert.deepEqual(learningSummary(e,d,a),learningSummary(e,d,[...a,...extra]));
 assert.equal(chooseMeaningForReview(e,[...a,...extra]),'one');
});
test('one partial or miss preserves mastery and schedules tomorrow; two consecutive lapses demote',()=>{
 const e=entry(),d=discovered(e),a=mastered(e);
 const p=attempt(e,9,'partial','word-to-meaning',['a']);
 const retry=attempt(e,9.01,'immediate','word-to-meaning',['a','b'],{repeatInSession:true});
 const miss=attempt(e,10,'miss','word-to-meaning',[]);
 assert.equal(stateFor(e,d,[...a,p,retry]),'mastered');
 assert.equal(nextDueAt(e,d,[...a,p,retry]),t+10*DAY);
 assert.equal(stateFor(e,d,[...a,p,retry,miss]),'learning');
 assert.equal(nextDueAt(e,d,[...a,p,retry,miss]),t+11*DAY);
 const recovered=[...a,p,attempt(e,10),attempt(e,11,'miss','word-to-meaning',[])];
 assert.equal(stateFor(e,d,recovered),'mastered');
});
test('adaptive selection prioritizes unseen and forgotten senses, ignores old revisions, retries and assisted',()=>{
 const e=entry('test-word',[reference('a'),reference('b'),reference('c',2)]);
 const old=entry(e.id,[reference('a'),reference('b'),reference('c')]);
 const a=[attempt(old,0),reverse(e,1,'a'),reverse(e,2,'b','miss')];
 assert.equal(chooseMeaningForReview(e,a,()=>0),'c');
 a.push(reverse(e,3,'c'));
 assert.equal(chooseMeaningForReview(e,a,()=>0),'b');
 a.push(reverse(e,4,'b','immediate',{repeatInSession:true}),attempt(e,5,'immediate','keys-to-word-meaning'));
 assert.equal(chooseMeaningForReview(e,a,()=>0),'b');
 const rows=meaningProgress(e,a);
 assert.deepEqual(rows.map(x=>[x.id,x.tested,x.successful,x.failed,x.recognitionTested,x.recallTested]),[['a',2,2,0,1,1],['b',2,1,1,1,1],['c',1,1,0,1,0]]);
 assert.equal(meaningProgress(e,[{wordId:e.id,timestamp:t,grade:'immediate'}]).every(x=>x.tested===0),true);
 assert.equal(chooseMeaningForReview(e,[],()=>0.99),'c');
});
test('partial direct recall prioritizes forgotten senses without counting a full success',()=>{
 const e=entry(),d=discovered(e);
 const p=attempt(e,0,'partial','word-to-meaning',['a']);
 assert.equal(chooseMeaningForReview(e,[p],()=>0),'b');
 assert.equal(stateFor(e,d,[p]),'learning');
 assert.equal(nextDueAt(e,d,[p]),t+DAY);
});
test('initial split preserves legacy mastery, no invented joint proof, demotion requires two future lapses',()=>{
 const e=entry('es-abigarrar',INITIAL_MEANINGS['es-abigarrar']);
 const a=legacy(e),d=discovered(e,INITIAL_MIGRATION_AT-20*DAY);
 const initial=learningSummary(e,d,a);
 assert.equal(initial.state,'mastered');assert.equal(initial.needsFullReview,false);assert.equal(initial.needsJointProof,true);
 const p=attempt(e,0,'partial','word-to-meaning',[e.meanings[0].id]);
 assert.equal(stateFor(e,d,[...a,p]),'mastered');
 assert.equal(stateFor(e,d,[...a,p,attempt(e,1,'miss','word-to-meaning',[])]),'learning');
 assert.equal(meaningProgress(e,a).every(m=>m.tested===0),true);
});
test('real additions at migration demote legacy mastery, require complete joint review, preserve dates',()=>{
 const e=entry('es-hender',INITIAL_MEANINGS['es-hender']);
 const a=legacy(e),d=discovered(e,INITIAL_MIGRATION_AT-20*DAY);
 const before=JSON.stringify(a);
 const initial=learningSummary(e,d,a);
 assert.equal(initial.state,'consolidating');assert.equal(initial.needsFullReview,true);assert.ok(initial.dueAt<=t);
 const recognition=reverse(e,0,e.meanings[0].id);
 assert.equal(learningSummary(e,d,[...a,recognition]).needsFullReview,true);
 const p=attempt(e,1,'partial','word-to-meaning',[e.meanings[0].id]);
 const r=reverse(e,1.1,e.meanings[1].id);
 assert.equal(nextDueAt(e,d,[...a,recognition,p,r]),t+2*DAY);
 const aided=attempt(e,2,'association');
 assert.equal(learningSummary(e,d,[...a,recognition,p,r,aided]).needsFullReview,false);
 assert.equal(stateFor(e,d,[...a,recognition,p,r,aided]),'consolidating');
 assert.equal(stateFor(e,d,[...a,recognition,p,r,aided,attempt(e,3),attempt(e,4)]),'mastered');
 assert.equal(JSON.stringify(a),before);
 assert.equal(INITIAL_ADDITIONS.size,10);
});
test('future added sense, even after reverse-only mastery of a single sense, requires joint review',()=>{
 const old=entry('future',[reference('x')]),e=entry('future',[reference('x'),reference('y')]),d=discovered(e);
 const a=[0,2,5,8].map(day=>reverse(old,day,'x'));
 assert.equal(stateFor(old,d,a),'mastered');
 assert.equal(stateFor(e,d,a),'consolidating');assert.equal(learningSummary(e,d,a).needsFullReview,true);
 assert.equal(learningSummary(e,d,[...a,reverse(e,9,'y')]).needsFullReview,true);
 assert.equal(stateFor(e,d,[...a,attempt(e,9)]),'mastered');
});
test('revision invalidates stale proof; removal and reorder do not invalidate remaining proof',()=>{
 const old=entry(),d=discovered(old),a=mastered(old);
 assert.equal(stateFor(entry(old.id,[reference('b'),reference('a')]),d,a),'mastered');
 assert.equal(stateFor(entry(old.id,[reference('a')]),d,a),'mastered');
 const updated=entry(old.id,[reference('a',2),reference('b')]);
 assert.equal(stateFor(updated,d,a),'consolidating');assert.equal(learningSummary(updated,d,a).needsFullReview,true);
 assert.equal(chooseMeaningForReview(updated,a,()=>0),'a');
 assert.equal(stateFor(updated,d,[...a,attempt(updated,9)]),'mastered');
});
test('new learner of a changed baseline entry is not falsely marked as previously affected',()=>{
 const e=entry('es-gaban',[...INITIAL_MEANINGS['es-gaban'],reference('es-gaban-2')]);
 const d=discovered(e),a=[reverse(e,0,e.meanings[0].id)];
 assert.equal(learningSummary(e,d,a).needsFullReview,false);
 assert.equal(learningSummary(e,d,a).needsJointProof,true);
});
test('snapshot storage validates references without rewriting legacy records',()=>{
 const e=entry(),a=attempt(e,0);
 const state={version:2,discoveries:discovered(e),attempts:[a],favorites:[e.id]};
 assert.deepEqual(validatedState(state),state);
 const bad={...a,catalogMeanings:[{id:'a',revision:2}]};
 assert.throws(()=>validatedState({...state,attempts:[bad]}));
 assert.throws(()=>validatedState({...state,attempts:[{...a,catalogMeanings:[refs(e)[0],refs(e)[0]]}]}));
 const previous={...a};delete previous.catalogMeanings;
 assert.deepEqual(validatedState({...state,attempts:[previous]}).attempts,[previous]);
});
test('failed and due ordering uses current catalog state',()=>{
 const a=entry('a',[reference('a1')]),b=entry('b',[reference('b1')]);
 const d=[...discovered(a),...discovered(b)];
 assert.equal(orderEntries([a,b],'failed',[reverse(a,0,'a1'),reverse(b,0,'b1','miss')],d,t)[0].id,'b');
});

test('un resultado inverso antiguo sin reconocimiento explícito no altera prioridad ni evidencia',()=>{
 const e=entry(),a=reverse(e,0,'a');
 delete a.meaningRecall.wordRecalled;
 assert.equal(meaningProgress(e,[a]).every(m=>m.tested===0),true);
 assert.equal(chooseMeaningForReview(e,[a],()=>0),'a');
});
