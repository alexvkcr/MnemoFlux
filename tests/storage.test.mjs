import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validatedState,loadState,persistState,readRecoveryState,restoreLatestV2} from '../src/lib/storage.ts';

const original={version:1,discoveries:[{wordId:'es-a',language:'es',timestamp:1}],attempts:[{id:'a',wordId:'es-a',language:'es',timestamp:2,sessionId:'s',grade:'immediate',extra:'legacy'}],favorites:['es-a'],extra:'preserved'};
const migrated={...original,version:2};
test('v1 migrates losslessly and does not invent sense evidence',()=>{
  assert.deepEqual(validatedState(original),migrated);
  assert.equal(original.version,1);
  assert.equal(validatedState(original).attempts[0].direction,undefined);
  assert.equal(validatedState(original).attempts[0].meaningRecall,undefined);
  assert.deepEqual(validatedState(migrated),migrated);
  assert.notEqual(emptyState(),emptyState());
});
test('invalid or unknown backups are rejected, never normalized into empty history',()=>{
  for(const input of [null,{},[],{...original,version:3},{...original,attempts:[{...original.attempts[0],grade:'unknown'}]},{...original,favorites:[42]},{...original,discoveries:null}])assert.throws(()=>validatedState(input));
  assert.deepEqual(validatedState(emptyState()),emptyState());
});
test('v2 supports optional sense evidence without changing recall grades',()=>{
 const attempt={...original.attempts[0],meaningRecall:{tested:[{id:'es-a-1',revision:1},{id:'es-a-2',revision:2}],recalledIds:['es-a-1'],wordRecalled:true}};
 const v2={...migrated,attempts:[attempt]};
 assert.deepEqual(validatedState(v2),v2);
 assert.throws(()=>validatedState({...v2,attempts:[{...attempt,meaningRecall:{...attempt.meaningRecall,recalledIds:['unseen']}}]}));
});

// Transactional IDB double. Multiple requests execute in creation order; writes
// commit only after the transaction succeeds. This is not a real browser test.
const records=new Map();
let queue=Promise.resolve();
let failPut=false;
const database={objectStoreNames:{contains:()=>true},close(){},transaction(_store,mode){
  let finish;const done=new Promise(resolve=>{finish=resolve});
  const preceding=queue;queue=done;
  const requests=[];let snapshot,aborted=false;
  const tx={error:null,objectStore(){return {
    get(k){const request={result:undefined};requests.push([k,request]);return request},
    put(value,k){if(failPut&&k==='v1')throw new Error('simulated failed write');snapshot.set(k,structuredClone(value))}
  }},abort(){aborted=true;tx.onabort?.();finish()}};
  preceding.then(()=>{
    snapshot=new Map(records);
    for(const [key,request] of requests){
      request.result=snapshot.has(key)?structuredClone(snapshot.get(key)):undefined;
      request.onsuccess?.();if(aborted)break;
    }
    if(!aborted){if(mode==='readwrite'){records.clear();for(const [k,v] of snapshot)records.set(k,v)}tx.oncomplete?.();finish()}
  });
  return tx;
}};
globalThis.indexedDB={open(){const req={result:database};queueMicrotask(()=>req.onsuccess());return req}};

test('migration is lazy and atomic, conflicts and legacy overwrites are recoverable',async()=>{
  assert.deepEqual(await loadState(),emptyState());
  records.set('v1',structuredClone(original));
  assert.deepEqual(await loadState(),migrated);
  assert.equal(records.get('v1').version,1);
  assert.equal(await readRecoveryState('migration'),undefined);
  const first=structuredClone(migrated);first.favorites.push('es-b');
  const stale=structuredClone(migrated);stale.favorites.push('es-c');
  failPut=true;await assert.rejects(persistState(first,migrated));failPut=false;
  assert.deepEqual(records.get('v1'),original);
  assert.equal(await readRecoveryState('migration'),undefined);
  const outcomes=await Promise.allSettled([persistState(first,migrated),persistState(stale,migrated)]);
  assert.deepEqual(outcomes.map(x=>x.status),['fulfilled','rejected']);
  assert.deepEqual(await loadState(),first);
  assert.deepEqual(await readRecoveryState('previous'),original);
  assert.deepEqual(await readRecoveryState('migration'),original);
  await persistState(emptyState(),first,true);
  assert.deepEqual(await readRecoveryState('replacement'),first);
  await persistState(migrated,emptyState());
  assert.deepEqual(await readRecoveryState('replacement'),first);
  const before=await readRecoveryState('previous');
  failPut=true;await assert.rejects(persistState(first,migrated,true));failPut=false;
  assert.deepEqual(await loadState(),migrated);
  assert.deepEqual(await readRecoveryState('previous'),before);
  assert.deepEqual(await readRecoveryState('replacement'),first);
  assert.deepEqual(await readRecoveryState('migration'),original);
  // A pre-protection tab overwrites v1: both copies survive and further writes stop.
  const legacyOverwrite={...original,favorites:['es-other']};
  records.set('v1',legacyOverwrite);
  await assert.rejects(loadState());
  await assert.rejects(persistState(emptyState(),migrated));
  assert.deepEqual(await readRecoveryState('saved'),legacyOverwrite);
  assert.deepEqual(await readRecoveryState('latest-v2'),migrated);
  await restoreLatestV2();
  assert.deepEqual(await loadState(),migrated);
  assert.deepEqual(await readRecoveryState('replacement'),legacyOverwrite);
  await assert.rejects(restoreLatestV2());
  records.set('v1',{...original,version:99});
  await assert.rejects(loadState());await assert.rejects(persistState(emptyState(),migrated));
  assert.equal((await readRecoveryState('saved')).version,99);
});
