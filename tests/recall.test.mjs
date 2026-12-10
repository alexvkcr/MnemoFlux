import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseMeaningId,testedMeanings,isPartialSelection,recordMeaningRecall} from '../src/lib/recall.ts';
import {stateFor,nextDueAt,DAY,isIncompleteGrade} from '../src/lib/engine.mjs';
import {validatedState} from '../src/lib/storage.ts';
const meanings=[{id:'a',text:'Primera',revision:1},{id:'b',text:'Segunda',revision:2},{id:'c',text:'Tercera',revision:1}];
test('inverse displays exactly the selected sense; other directions test all',()=>{
 assert.equal(chooseMeaningId(meanings,()=>0),'a');
 assert.equal(chooseMeaningId(meanings,()=>0.5),'b');
 assert.equal(chooseMeaningId(meanings,()=>0.99),'c');
 assert.deepEqual(testedMeanings(meanings,'meaning-to-word','b'),[meanings[1]]);
 for(const direction of ['word-to-meaning','association-to-word-meaning','keys-to-word-meaning'])assert.deepEqual(testedMeanings(meanings,direction),meanings);
 assert.throws(()=>testedMeanings(meanings,'meaning-to-word','missing'));
});
test('partial selection rejects none, all, duplicate or untested IDs',()=>{
 for(const recalledIds of [[],['a','b','c'],['a','a'],['wrong']])assert.equal(isPartialSelection(meanings,{recalledIds},false),false);
 assert.equal(isPartialSelection(meanings,{recalledIds:['a','c']},false),true);
 assert.equal(isPartialSelection([meanings[0]],{recalledIds:['a']},false),false);
 assert.equal(isPartialSelection([meanings[0]],{recalledIds:['a'],wordRecalled:false},true),true);
 assert.equal(isPartialSelection([meanings[0]],{recalledIds:[],wordRecalled:true},true),true);
 assert.equal(isPartialSelection([meanings[0]],{recalledIds:['a'],wordRecalled:true},true),false);
 assert.equal(isPartialSelection([meanings[0]],{recalledIds:[],wordRecalled:false},true),false);
});
test('evidence records precise IDs and revisions, and distinguishes recognition from recall',()=>{
 const full=recordMeaningRecall('word-to-meaning',meanings,'immediate');
 assert.deepEqual(full,{tested:[{id:'a',revision:1},{id:'b',revision:2},{id:'c',revision:1}],recalledIds:['a','b','c']});
 const partial=recordMeaningRecall('word-to-meaning',meanings,'partial',{recalledIds:['c','a']});
 assert.deepEqual(partial.recalledIds,['a','c']);
 assert.deepEqual(recordMeaningRecall('meaning-to-word',[meanings[1]],'immediate'),{tested:[{id:'b',revision:2}],recalledIds:[],wordRecalled:true});
 assert.equal(recordMeaningRecall('meaning-to-word',[meanings[1]],'miss').wordRecalled,false);
 assert.throws(()=>recordMeaningRecall('meaning-to-word',[meanings[1]],'partial',{recalledIds:['b']}));
 assert.deepEqual(recordMeaningRecall('keys-to-word-meaning',meanings,'partial',{recalledIds:['b'],wordRecalled:false}).recalledIds,['b']);
 assert.equal(recordMeaningRecall('association-to-word-meaning',meanings,'immediate').wordRecalled,true);
 assert.deepEqual(recordMeaningRecall('word-to-meaning',meanings,'miss').recalledIds,[]);
 const state={version:2,discoveries:[],favorites:[],attempts:[{id:'x',wordId:'w',timestamp:1,language:'es',sessionId:'s',direction:'word-to-meaning',grade:'partial',meaningRecall:partial}]};
 assert.deepEqual(validatedState(state),state);
});
test('partial is not a full success and is due next day; assisted results stay independent',()=>{
 const discoveries=[{wordId:'w',timestamp:0}];
 const first={wordId:'w',timestamp:DAY,grade:'immediate',direction:'word-to-meaning'};
 const partial={...first,timestamp:2*DAY,grade:'partial'};
 assert.equal(isIncompleteGrade('partial'),true);
 assert.equal(stateFor('w',discoveries,[first,partial]),'learning');
 assert.equal(nextDueAt('w',discoveries,[first,partial]),3*DAY);
 const assisted={...partial,direction:'keys-to-word-meaning'};
 assert.equal(nextDueAt('w',discoveries,[first,assisted]),nextDueAt('w',discoveries,[first]));
});
