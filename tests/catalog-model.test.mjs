import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {normalizeCatalog,combineCatalogs,exportCatalog} from '../src/lib/catalog.ts';

const base={id:'es-example',language:'es',word:'Ejemplo',meaning:'Primera idea; también, otra.',bridge:'Eje',association:'Un eje',variants:['Ejemplos'],image:'images/es-example.webp',category:'Español'};
test('legacy catalogs preserve every entry and exact text, without semantic splitting',()=>{
 const collections=[];
 for(const file of readdirSync(new URL('../public/catalog/',import.meta.url)).filter(f=>/^[a-z]{2}\.json$/.test(f))){
  const input=JSON.parse(readFileSync(new URL('../public/catalog/'+file,import.meta.url),'utf8'));
  const normalized=normalizeCatalog(input,file.slice(0,2));collections.push(normalized);
  const entries=Array.isArray(input)?input:input.entries;
  assert.equal(normalized.length,entries.length);
  for(let i=0;i<entries.length;i++){
   const {meaning,meanings,...rest}=normalized[i];
   const raw=entries[i];
   if(raw.meanings===undefined){
    assert.deepEqual(JSON.parse(JSON.stringify({...rest,meaning})),raw);
    assert.deepEqual(meanings,[{id:raw.id+'-1',text:raw.meaning,revision:1}]);
   }else{
    const {meaning: _legacy,...native}=raw;
    assert.deepEqual(JSON.parse(JSON.stringify({...rest,meanings})),native);
    assert.equal(meaning,meanings.map(m=>m.text).join('\n'));
   }
  }
 }
 const all=combineCatalogs(collections);
 assert.deepEqual(JSON.parse(JSON.stringify(normalizeCatalog(exportCatalog(all)))),JSON.parse(JSON.stringify(all)));
});
test('native v1 one-to-many meanings retain stable ids, order and revisions',()=>{
 const {meaning,...entry}=base;
 const m=[{id:'es-example-1',text:'Primera',revision:1},{id:'es-example-2',text:'Segunda',revision:2}];
 const native={version:1,entries:[{...entry,meanings:m}]};
 const result=normalizeCatalog(native);
 assert.deepEqual(result[0].meanings,m);
 assert.equal(result[0].meaning,'Primera\nSegunda');
 assert.deepEqual(JSON.parse(JSON.stringify(exportCatalog(result))),native);
 assert.deepEqual(normalizeCatalog({version:1,entries:[{...entry,meanings:[...m].reverse()}]})[0].meanings,[...m].reverse());
});
test('reject invalid versions, empty/duplicate meanings, mismatched text and duplicate ids',()=>{
 const {meaning,...entry}=base;
 const m={id:'es-example-1',text:'A',revision:1};
 for(const value of [
  {version:2,entries:[]},
  {version:1,entries:[{...entry,meanings:[]}]},
  {version:1,entries:[{...entry,meanings:[m,m]}]},
  {version:1,entries:[{...entry,meanings:[{...m,revision:0}]}]},
  {version:1,entries:[{...entry,meanings:[{...m,text:' '}]}]},
  {version:1,entries:[{...base,meanings:[m]}]},
  [base,base],
  {version:1,entries:[{...entry,meanings:[m]},{...entry,id:'es-other',meanings:[m]}]}
 ])assert.throws(()=>normalizeCatalog(value));
 assert.throws(()=>normalizeCatalog([base],'de'));
 assert.throws(()=>combineCatalogs([normalizeCatalog([base]),normalizeCatalog([base])]));
});
