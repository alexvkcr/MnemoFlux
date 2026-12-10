import test from 'node:test';
import assert from 'node:assert/strict';
import {attachmentMap,validateChange} from '../scripts/catalog-issue.mjs';
const url='https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc';
test('las issues identifican un único adjunto por palabra',()=>{
 const found=attachmentMap(`\`\`\`json\n{"image":"set"}\n\`\`\`\n![es-gaban](${url})`);
 assert.equal(found.get('es-gaban'),url);
 assert.throws(()=>attachmentMap(`![es-gaban](${url})\n![es-gaban](${url})`),/Varias imágenes/);
});
test('se aceptan parches de imágenes sin reenviar el vocabulario',()=>{
 assert.doesNotThrow(()=>validateChange({id:'es-gaban',language:'es',operation:'patch',image:'set'}));
 assert.doesNotThrow(()=>validateChange({id:'es-gaban',language:'es',operation:'patch',image:'remove'}));
 assert.throws(()=>validateChange({id:'es-gaban',language:'es',operation:'patch',image:['a','b']}),/Imagen/);
 assert.throws(()=>validateChange({id:'es-gaban',language:'es',operation:'delete',image:'set'}),/No adjuntes/);
});

test('solo el propietario puede aprobar issues externas mediante la etiqueta',async()=>{
 const {isAuthorizedCatalogIssue}=await import('../scripts/catalog-issue.mjs');
 const base={repo:{owner:'alexvkcr'},payload:{action:'opened',issue:{title:'catalog: prueba',state:'open',user:{login:'colaborador'}},sender:{login:'colaborador'}}};
 assert.equal(isAuthorizedCatalogIssue(base),false);
 assert.equal(isAuthorizedCatalogIssue({...base,payload:{...base.payload,issue:{...base.payload.issue,user:{login:'alexvkcr'}}}}),true);
 assert.equal(isAuthorizedCatalogIssue({...base,payload:{...base.payload,action:'labeled',label:{name:'catalog:approved'},sender:{login:'colaborador'}}}),false);
 assert.equal(isAuthorizedCatalogIssue({...base,payload:{...base.payload,action:'labeled',label:{name:'catalog:approved'},sender:{login:'alexvkcr'}}}),true);
 assert.equal(isAuthorizedCatalogIssue({...base,payload:{...base.payload,action:'labeled',label:{name:'enhancement'},sender:{login:'alexvkcr'}}}),false);
 assert.equal(isAuthorizedCatalogIssue({...base,payload:{...base.payload,action:'labeled',label:{name:'catalog:approved'},sender:{login:'alexvkcr'},issue:{...base.payload.issue,state:'closed'}}}),false);
});

test('el agente propietario puede referenciar un objeto Git binario sin adjunto nativo',()=>{
 const valid='a'.repeat(40);
 assert.doesNotThrow(()=>validateChange({id:'es-obsecuente',language:'es',operation:'upsert',image:'set',imageBlobSha:valid}));
 assert.throws(()=>validateChange({id:'es-obsecuente',language:'es',operation:'upsert',image:'set',imageBlobSha:'invalido'}),/imageBlobSha/);
 assert.throws(()=>validateChange({id:'es-obsecuente',language:'es',operation:'upsert',imageBlobSha:valid}),/imageBlobSha/);
});

test('publicación schema 2 traslada ficha y conserva imagen; schema 1 no destruye acepciones',async()=>{
 const {processCatalogIssue}=await import('../scripts/catalog-issue.mjs');
 const original={id:'es-prueba',language:'es',word:'Prueba',meaning:'Original',bridge:'Puente',association:'Escena',image:'images/es-prueba.webp'};
 const files=new Map([['public/catalog/es.json',[original]]]);
 const published=new Map();const blobs=new Map();let seq=0,commits=0,refUpdates=0,closed=0;
 const parent='parent-sha';
 const owner='alexvkcr';const context={repo:{owner,repo:'MnemoFlux'},issue:{number:1},payload:{action:'opened',issue:{state:'open',title:'catalog: prueba',user:{login:owner},body:''}}};
 const github={rest:{
  issues:{get:async()=>({data:{state:'open',body:context.payload.issue.body}}),createComment:async()=>{},update:async()=>{closed++}},
  repos:{getContent:async({path,ref})=>{assert.equal(ref,parent);if(!files.has(path))throw Object.assign(Error('Missing'),{status:404});return {data:{type:'file',content:Buffer.from(JSON.stringify(files.get(path))).toString('base64')}}}},
  git:{getRef:async()=>({data:{object:{sha:parent}}}),getCommit:async()=>({data:{tree:{sha:'base-tree'}}}),createBlob:async({content,encoding})=>{assert.equal(encoding,'utf-8');const sha='blob-'+(++seq);blobs.set(sha,JSON.parse(content));return {data:{sha}}},createTree:async({tree,base_tree})=>{assert.equal(base_tree,'base-tree');for(const item of tree){assert.ok(item.path.startsWith('public/catalog/'));published.set(item.path,blobs.get(item.sha))}return {data:{sha:'tree'}}},createCommit:async()=>{commits++;return {data:{sha:'new-commit'}}},updateRef:async({force})=>{assert.equal(force,false);refUpdates++}}
 }};
 const core={setOutput:(k,v)=>{assert.equal(k,'changed');assert.equal(v,'true')}};
 const run=async(schema,change)=>{context.payload.issue.body='\x60\x60\x60json\n'+JSON.stringify({schema,changes:[change]})+'\n\x60\x60\x60';return processCatalogIssue({github,context,core})};
 await run(2,{id:'es-prueba',language:'es',newLanguage:'de',operation:'patch',meaningChanges:[{operation:'add',text:'Adicional'}]});
 assert.equal(commits,1);assert.equal(refUpdates,1);assert.equal(closed,1);
 assert.deepEqual(published.get('public/catalog/es.json').entries,[]);
 const moved=published.get('public/catalog/de.json').entries[0];
 assert.equal(moved.id,original.id);assert.equal(moved.image,original.image);assert.equal(moved.language,'de');assert.equal(moved.meanings.length,2);
 for(const [path,value] of published)files.set(path,value);
 await assert.rejects(run(1,{id:'es-prueba',language:'de',operation:'patch',meaning:'No perder'}),/varias acepciones/);
 assert.equal(commits,1);assert.equal(refUpdates,1);assert.equal(closed,1);
 await run(1,{id:'es-prueba',language:'de',operation:'patch',association:'Otra escena'});
 assert.equal(commits,2);assert.equal(refUpdates,2);assert.equal(closed,2);
 assert.deepEqual(published.get('public/catalog/de.json').entries[0].meanings,moved.meanings);
});
