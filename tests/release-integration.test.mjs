import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import sharp from 'sharp';
import {normalizeCatalog,combineCatalogs,exportCatalog} from '../src/lib/catalog.ts';
import {readCatalog,checkCatalogs,applyChange,serializeCatalog} from '../scripts/catalog-model.mjs';
import {validatedState} from '../src/lib/storage.ts';
import {recordMeaningRecall,testedMeanings} from '../src/lib/recall.ts';
import {learningSummary,meaningProgress,chooseMeaningForReview,DAY} from '../src/lib/engine.mjs';
import {entryMeaningStatistics,reviewStatistics,attemptEvidence} from '../src/lib/statistics.mjs';
import {INITIAL_MEANINGS,INITIAL_ADDITIONS,INITIAL_MIGRATION_AT} from '../src/config/catalog-baseline.mjs';

test('catálogos publicados: lectores compatibles, IDs globales únicos, imágenes canónicas y decodificables',async()=>{
 const root=new URL('../public/',import.meta.url);
 const languages=readdirSync(new URL('catalog/',root)).filter(f=>/^[a-z]{2}\.json$/.test(f));
 const sources=languages.map(f=>[f.slice(0,2),JSON.parse(readFileSync(new URL('catalog/'+f,root),'utf8'))]);
 const editors=new Map(sources.map(([l,s])=>[l,readCatalog(s,l)]));checkCatalogs(editors);
 const entries=combineCatalogs(sources.map(([l,s])=>normalizeCatalog(s,l)));
 assert.ok(entries.length>0);
 const paths=new Set();
 for(const entry of entries){
  assert.ok(entry.meanings.length);
  assert.deepEqual(normalizeCatalog(exportCatalog([entry]))[0],entry);
  if(entry.image){
   assert.equal(entry.image,'images/'+entry.id+'.webp');assert.ok(!paths.has(entry.image));paths.add(entry.image);
   const image=readFileSync(new URL(entry.image,root));
   const meta=await sharp(image).metadata();
   // Decode pixels too, rather than only checking the WebP header.
   await sharp(image).stats();
   assert.equal(meta.format,'webp');assert.ok(meta.width>0&&meta.height>0);assert.ok((meta.pages||1)===1);
  }
 }
 const files=readdirSync(new URL('images/',root)).filter(f=>f.endsWith('.webp')).map(f=>'images/'+f).sort();
 assert.deepEqual([...paths].sort(),files);
 const baseline=Object.values(INITIAL_MEANINGS).flat();assert.equal(Object.keys(INITIAL_MEANINGS).length,55);assert.equal(baseline.length,82);
 assert.equal(INITIAL_ADDITIONS.size,10);for(const id of INITIAL_ADDITIONS)assert.ok(baseline.some(m=>m.id===id));
});

test('exportación histórica → catálogo revisado → parcial → reintento → reconocimiento → ampliación por issue',()=>{
 const id='es-integration',old={id,language:'es',word:'Prueba',meaning:'A; B',bridge:'Puente',association:'Escena',image:'images/es-integration.webp'};
 const files=new Map([['es',readCatalog([old],'es')]]);
 applyChange(files,{id,language:'es',operation:'patch',meaningChanges:[{operation:'edit',id:id+'-1',text:'A'},{operation:'add',text:'B'}]},2);
 const entry=normalizeCatalog(JSON.parse(serializeCatalog(files.get('es'))),'es')[0];const [a,b]=entry.meanings;
 const start=INITIAL_MIGRATION_AT+DAY;
 const legacy={version:1,discoveries:[{wordId:id,language:'es',timestamp:start-DAY}],favorites:[id],attempts:[{id:'legacy',wordId:id,language:'es',timestamp:start-DAY,sessionId:'old',grade:'association',custom:'preservado'}]};
 const progress=validatedState(legacy);
 const attempt=(attemptId,day,direction,grade,selected,repeatInSession=false)=>({id:attemptId,wordId:id,language:'es',timestamp:start+day*DAY,sessionId:'test',direction,grade,repeatInSession,catalogMeanings:entry.meanings.map(({id,revision})=>({id,revision})),meaningRecall:recordMeaningRecall(direction,testedMeanings(entry.meanings,direction,selected?.id),grade,selected?.selection)});
 const p=attempt('partial',0,'word-to-meaning','partial',{selection:{recalledIds:[a.id]}});
 const retry=attempt('retry',0.001,'word-to-meaning','immediate',undefined,true);
 const assisted=attempt('assist',0.002,'keys-to-word-meaning','immediate');
 const withPartial=validatedState({...progress,attempts:[...progress.attempts,p,retry,assisted]});
 assert.equal(learningSummary(entry,withPartial.discoveries,withPartial.attempts).dueAt,start+DAY);
 assert.equal(chooseMeaningForReview(entry,withPartial.attempts,()=>0),b.id);
 assert.deepEqual(meaningProgress(entry,withPartial.attempts).map(r=>[r.tested,r.successful]),[[1,1],[1,0]]);
 const inv=attempt('inverse',1,'meaning-to-word','immediate',{id:b.id});
 const full=attempt('joint',2,'word-to-meaning','immediate');
 const saved=validatedState(JSON.parse(JSON.stringify({...withPartial,attempts:[...withPartial.attempts,inv,full]})));
 assert.deepEqual(saved.attempts[0],legacy.attempts[0]);assert.deepEqual(saved.favorites,legacy.favorites);assert.deepEqual(saved.discoveries,legacy.discoveries);
 const s=reviewStatistics(saved.attempts);assert.equal(s.total,4);assert.equal(s.correct,3);assert.equal(s.partial,1);assert.equal(s.retries,1);assert.equal(s.keys.complete,1);
 const individual=entryMeaningStatistics(entry,saved.attempts);assert.equal(individual.rows[1].recognitionSuccessful,1);assert.equal(individual.rows[1].recallSuccessful,1);
 applyChange(files,{id,language:'es',operation:'patch',meaningChanges:[{operation:'add',text:'C'}]},2);
 const updated=normalizeCatalog(JSON.parse(serializeCatalog(files.get('es'))),'es')[0];
 assert.equal(updated.image,old.image);assert.equal(updated.association,old.association);
 assert.equal(learningSummary(updated,saved.discoveries,saved.attempts).needsFullReview,true);
 assert.equal(chooseMeaningForReview(updated,saved.attempts,()=>0),id+'-3');
 assert.equal(attemptEvidence(updated,p).rows.length,2);
 assert.equal(entryMeaningStatistics(updated,saved.attempts).rows[2].tested,0);
 assert.deepEqual(saved.attempts[0],legacy.attempts[0]);
});
