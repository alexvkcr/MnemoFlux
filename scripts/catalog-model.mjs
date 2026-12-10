// Pure catalog editor. No GitHub, network or image dependencies.
export const LANGUAGES=new Set(['es','en','de','fr','it']);
export const validId=id=>typeof id==='string'&&/^([a-z]{2})-[a-z0-9-]{1,120}$/.test(id);
const validMeaningId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]*$/.test(id);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=3500;
const fields=['word','bridge','association'];
const own=(o,k)=>Object.hasOwn(o,k);
const assert=(condition,message)=>{if(!condition)throw Error(message)};
const keys=(o,allowed)=>assert(object(o)&&Object.keys(o).every(k=>allowed.includes(k)),'Campos no admitidos en la propuesta.');
const unique=a=>new Set(a).size===a.length;

export function validateChange(change,schema=1){
 assert(object(change)&&validId(change.id)&&LANGUAGES.has(change.language),'Identificador o idioma inválido.');
 assert(schema===1||schema===2,'Esquema de issue no compatible.');
 keys(change,['id','language','operation',...fields,'category','variants','image','imageBlobSha',...(schema===1?['meaning']:['meanings','meaningChanges','meaningOrder','newLanguage'])]);
 assert(['upsert','patch','delete'].includes(change.operation),'Operación inválida.');
 for(const k of [...fields,'meaning'])if(own(change,k))assert(text(change[k]),'Campo '+k+' inválido.');
 if(own(change,'category'))assert(typeof change.category==='string'&&change.category.length<=120,'Categoría inválida.');
 if(own(change,'variants'))assert(Array.isArray(change.variants)&&change.variants.every(v=>typeof v==='string'&&v.trim()&&v.length<=150),'Variantes inválidas.');
 if(own(change,'image'))assert(['set','remove'].includes(change.image),'Imagen: usa "set" o "remove".');
 if(own(change,'imageBlobSha'))assert(typeof change.imageBlobSha==='string'&&/^[0-9a-f]{40}$/i.test(change.imageBlobSha)&&change.image==='set','imageBlobSha requiere SHA de Git válido e image: "set".');
 if(change.operation==='delete'){
  if(own(change,'image'))throw Error('No adjuntes imagen a una eliminación de palabra.');
  keys(change,['id','language','operation']);
 }
 if(schema===1)return;
 if(own(change,'newLanguage'))assert(change.operation!=='delete'&&LANGUAGES.has(change.newLanguage)&&change.newLanguage!==change.language,'Idioma de destino inválido.');
 if(own(change,'meanings')){
  assert(change.operation==='upsert'&&Array.isArray(change.meanings)&&change.meanings.length>0&&change.meanings.every(text),'meanings requiere un array no vacío de textos para crear una ficha.');
  assert(!own(change,'meaningChanges')&&!own(change,'meaningOrder'),'No mezcles meanings con operaciones de edición.');
 }
 if(own(change,'meaningChanges')){
  assert(Array.isArray(change.meaningChanges)&&change.meaningChanges.length>0,'meaningChanges debe contener operaciones.');
  const ids=new Set();
  for(const op of change.meaningChanges){
   assert(object(op)&&['add','edit','remove'].includes(op.operation),'Operación de acepción inválida.');
   keys(op,op.operation==='add'?['operation','text']:op.operation==='edit'?['operation','id','text','expectedRevision']:['operation','id','expectedRevision']);
   if(op.operation!=='add'){
    assert(validMeaningId(op.id)&&!ids.has(op.id),'ID de acepción inválido o repetido.');ids.add(op.id);
    if(own(op,'expectedRevision'))assert(Number.isSafeInteger(op.expectedRevision)&&op.expectedRevision>=1,'Revisión esperada inválida.');
   }
   if(op.operation!=='remove')assert(text(op.text),'Texto de acepción inválido.');
  }
 }
 if(own(change,'meaningOrder'))assert(Array.isArray(change.meaningOrder)&&change.meaningOrder.every(validMeaningId)&&unique(change.meaningOrder),'Orden de acepciones inválido.');
}

export function readCatalog(source,language){
 const legacy=Array.isArray(source);
 assert(legacy||object(source)&&source.version===1&&Array.isArray(source.entries),'Formato de catálogo no compatible.');
 const catalog=legacy?{version:1,entries:source}:structuredClone(source);
 catalog.retiredEntryIds??=[];
 assert(Array.isArray(catalog.retiredEntryIds)&&catalog.retiredEntryIds.every(validId)&&unique(catalog.retiredEntryIds),'Registro de IDs retirados inválido.');
 catalog.entries=catalog.entries.map(raw=>{
  assert(object(raw)&&validId(raw.id)&&raw.language===language&&fields.every(k=>typeof raw[k]==='string'&&raw[k].trim()),'Ficha inválida en catálogo '+language);
  const entry=structuredClone(raw);
  if(legacy&&entry.meanings===undefined){
   assert(typeof entry.meaning==='string'&&entry.meaning.trim(),'Definición histórica inválida.');
   entry.meanings=[{id:entry.id+'-1',text:entry.meaning,revision:1}];
  }
  assert(Array.isArray(entry.meanings)&&entry.meanings.length&&entry.meanings.every(m=>object(m)&&validMeaningId(m.id)&&typeof m.text==='string'&&m.text.trim()&&Number.isSafeInteger(m.revision)&&m.revision>=1),'Acepciones inválidas en '+entry.id);
  if(own(entry,'meaning'))assert(entry.meaning===entry.meanings.map(m=>m.text).join('\n'),'Definición y acepciones incompatibles.');
  delete entry.meaning;
  assert(entry.retiredMeaningIds===undefined||Array.isArray(entry.retiredMeaningIds)&&entry.retiredMeaningIds.every(validMeaningId),'IDs de acepciones retirados inválidos.');
  assert(unique([...entry.meanings.map(m=>m.id),...(entry.retiredMeaningIds||[])]),'IDs de acepciones duplicados.');
  return entry;
 });
 return catalog;
}
export function checkCatalogs(catalogs){
 const entries=new Set(),meanings=new Set(),retired=new Set();
 for(const catalog of catalogs.values()){
  for(const id of catalog.retiredEntryIds){assert(!retired.has(id),'ID retirado duplicado: '+id);retired.add(id)}
  for(const entry of catalog.entries){
   assert(!entries.has(entry.id),'ID de ficha duplicado: '+entry.id);entries.add(entry.id);
   for(const id of [...entry.meanings.map(m=>m.id),...(entry.retiredMeaningIds||[])]){assert(!meanings.has(id),'ID de acepción duplicado: '+id);meanings.add(id)}
  }
 }
 for(const id of retired)assert(!entries.has(id),'ID de ficha retirado reutilizado: '+id);
}
function appendMeaning(entry,value){
 const used=new Set([...entry.meanings.map(m=>m.id),...(entry.retiredMeaningIds||[])]);
 let n=1;while(used.has(entry.id+'-'+n))n++;
 entry.meanings.push({id:entry.id+'-'+n,text:value.trim(),revision:1});
}
function changeMeaning(m,value){
 const next=value.trim();
 if(m.text!==next){assert(m.revision<Number.MAX_SAFE_INTEGER,'Revisión agotada.');m.text=next;m.revision++}
}

/** Apply text/language/identity operations. Image processing is performed by caller. */
export function applyChange(catalogs,change,schema=1){
 validateChange(change,schema);
 const source=catalogs.get(change.language);
 assert(source,'Catálogo de origen no cargado.');
 const index=source.entries.findIndex(e=>e.id===change.id);
 const previous=index<0?null:source.entries[index];
 if(change.operation==='delete'){
  assert(previous,'No existe '+change.id);
  source.entries.splice(index,1);source.retiredEntryIds.push(change.id);
  return {previous,next:null,languages:[change.language]};
 }
 assert(previous||change.operation!=='patch','No existe la entrada que quieres modificar: '+change.id);
 if(!previous){
  assert(change.id.startsWith(change.language+'-'),'El ID de una nueva ficha debe empezar por su idioma.');
  assert(!change.newLanguage,'Una ficha nueva no puede trasladarse.');
  assert([...catalogs.values()].every(c=>!c.entries.some(e=>e.id===change.id)&&!c.retiredEntryIds.includes(change.id)),'ID de ficha existente o retirado: '+change.id);
  assert(fields.every(k=>text(change[k]))&&(schema===1?text(change.meaning):Array.isArray(change.meanings)&&change.meanings.length),'Para crear '+change.id+' hay que aportar palabra, acepciones, puente y asociación.');
  assert(!change.meaningChanges&&!change.meaningOrder,'Para crear una ficha usa meanings.');
 }else{
  assert(!own(change,'meanings'),'Para editar una ficha existente usa meaningChanges; no reemplaces el array completo.');
 }
 const next=previous?structuredClone(previous):{id:change.id,language:change.language,meanings:[],category:'',variants:[]};
 for(const k of fields)if(own(change,k))next[k]=change[k].trim();
 for(const k of ['category','variants'])if(own(change,k))next[k]=structuredClone(change[k]);
 if(schema===1&&own(change,'meaning')){
  if(previous){assert(next.meanings.length===1,'Una issue schema 1 no puede sustituir varias acepciones; usa schema 2.');changeMeaning(next.meanings[0],change.meaning)}
  else appendMeaning(next,change.meaning);
 }
 if(schema===2&&change.meanings)for(const value of change.meanings)appendMeaning(next,value);
 for(const op of change.meaningChanges||[]){
  if(op.operation==='add'){appendMeaning(next,op.text);continue}
  const i=next.meanings.findIndex(m=>m.id===op.id);
  assert(i>=0,'No existe la acepción '+op.id);
  const m=next.meanings[i];
  assert(op.expectedRevision===undefined||m.revision===op.expectedRevision,'La revisión de '+op.id+' ha cambiado; vuelve a revisar la issue.');
  if(op.operation==='edit')changeMeaning(m,op.text);
  else{next.meanings.splice(i,1);(next.retiredMeaningIds??=[]).push(m.id)}
 }
 assert(next.meanings.length>0,'La ficha debe conservar al menos una acepción.');
 if(change.meaningOrder){
  const byId=new Map(next.meanings.map(m=>[m.id,m]));
  assert(change.meaningOrder.length===byId.size&&change.meaningOrder.every(id=>byId.has(id)),'meaningOrder debe enumerar exactamente todas las acepciones activas.');
  next.meanings=change.meaningOrder.map(id=>byId.get(id));
 }
 const targetLanguage=change.newLanguage||change.language;
 const target=catalogs.get(targetLanguage);
 assert(target,'Catálogo de destino no cargado.');
 next.language=targetLanguage;
 if(targetLanguage!==change.language){source.entries.splice(index,1);target.entries.push(next)}
 else if(previous)source.entries[index]=next;
 else source.entries.push(next);
 return {previous,next,languages:[...new Set([change.language,targetLanguage])]};
}
export function serializeCatalog(catalog){
 return JSON.stringify({...catalog,entries:[...catalog.entries].sort((a,b)=>a.word.localeCompare(b.word,'es'))},null,2)+'\n';
}
