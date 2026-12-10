import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,validatedState,loadState,persistState,readRecoveryState} from '../src/lib/storage.ts';

const original={version:1,discoveries:[{wordId:'es-a',language:'es',timestamp:1}],attempts:[{id:'a',wordId:'es-a',language:'es',timestamp:2,sessionId:'s',grade:'immediate',extra:'legacy'}],favorites:['es-a'],extra:'preserved'};
test('valid v1 retains all records, extra fields and absent legacy direction',()=>{
  assert.deepEqual(validatedState(original),original);
  assert.equal(validatedState(original).attempts[0].direction,undefined);
  assert.notEqual(emptyState(),emptyState());
});
test('invalid or unknown backups are rejected, never normalized into empty history',()=>{
  for(const input of [null,{},[],{...original,version:2},{...original,attempts:[{...original.attempts[0],grade:'unknown'}]},{...original,favorites:[42]},{...original,discoveries:null}])assert.throws(()=>validatedState(input));
  assert.deepEqual(validatedState(emptyState()),emptyState());
});

// Minimal transactional IDB double: serialize transactions and commit a snapshot
// only on successful completion. Browser behavior still needs integration testing.
const records=new Map();
let queue=Promise.resolve();
let failPut=false;
const database={objectStoreNames:{contains:()=>true},close(){},transaction(){
  let finish;
  const done=new Promise(resolve=>{finish=resolve});
  const preceding=queue;queue=done;
  let request,key,snapshot,aborted=false;
  const tx={error:null,objectStore(){return {
    get(k){key=k;request={result:undefined};return request},
    put(value,k){if(failPut&&k==='v1')throw new Error('simulated failed write');snapshot.set(k,structuredClone(value))}
  }},abort(){aborted=true;tx.onabort?.();finish()}};
  preceding.then(()=>{
    snapshot=new Map(records);
    request.result=snapshot.has(key)?structuredClone(snapshot.get(key)):undefined;
    request.onsuccess?.();
    if(!aborted){records.clear();for(const [k,v] of snapshot)records.set(k,v);tx.oncomplete?.();finish()}
  });
  return tx;
}};
globalThis.indexedDB={open(){const req={result:database};queueMicrotask(()=>req.onsuccess());return req}};

test('saving, conflict detection, replacement recovery and failed-write rollback',async()=>{
  assert.deepEqual(await loadState(),emptyState());
  await persistState(original,emptyState());
  const first=structuredClone(original);first.favorites.push('es-b');
  const stale=structuredClone(original);stale.favorites.push('es-c');
  const outcomes=await Promise.allSettled([persistState(first,original),persistState(stale,original)]);
  assert.deepEqual(outcomes.map(x=>x.status),['fulfilled','rejected']);
  assert.deepEqual(await loadState(),first);
  assert.deepEqual(await readRecoveryState('previous'),original);
  await persistState(emptyState(),first,true);
  assert.deepEqual(await readRecoveryState('replacement'),first);
  await persistState(original,emptyState());
  assert.deepEqual(await readRecoveryState('replacement'),first);
  const before=await readRecoveryState('previous');
  failPut=true;
  await assert.rejects(persistState(first,original,true));
  failPut=false;
  assert.deepEqual(await loadState(),original);
  assert.deepEqual(await readRecoveryState('previous'),before);
  assert.deepEqual(await readRecoveryState('replacement'),first);
  records.set('v1',{...original,version:99});
  await assert.rejects(loadState());
  await assert.rejects(persistState(emptyState(),original));
  assert.equal((await readRecoveryState('saved')).version,99);
});
