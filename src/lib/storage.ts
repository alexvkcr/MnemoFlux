import type { LocalState, MeaningRecall, MeaningReference } from '../types';

const DB_NAME='mnemoflux';
const STORE='progress';
const KEY='v1';
const BACKUP='v1-recovery';
const BEFORE_REPLACEMENT='v1-before-replacement';
const BEFORE_MIGRATION='v1-before-migration';
const LAST_V2='v2-last-good';
export const PROGRESS_VERSION=2 as const;
const EMPTY:LocalState={version:PROGRESS_VERSION,discoveries:[],attempts:[],favorites:[]};
let dbPromise:Promise<IDBDatabase>|null=null;
export const emptyState=()=>structuredClone(EMPTY);

function validMeaningReferences(value:unknown):value is MeaningReference[]{
  if(!Array.isArray(value)||!value.length||!value.every(m=>m&&typeof m.id==='string'&&m.id.trim()&&Number.isSafeInteger(m.revision)&&m.revision>=1))return false;
  return new Set(value.map(m=>m.id)).size===value.length;
}
function validMeaningRecall(value:unknown):value is MeaningRecall{
  if(!value||typeof value!=='object')return false;
  const r=value as Partial<MeaningRecall>;
  if(!Array.isArray(r.tested)||!Array.isArray(r.recalledIds)||!r.tested.every(m=>m&&typeof m.id==='string'&&m.id.trim()&&Number.isSafeInteger(m.revision)&&m.revision>=1))return false;
  const ids=new Set(r.tested.map(m=>m.id));
  return ids.size===r.tested.length&&new Set(r.recalledIds).size===r.recalledIds.length&&r.recalledIds.every(id=>typeof id==='string'&&ids.has(id))&&(r.wordRecalled===undefined||typeof r.wordRecalled==='boolean');
}

// Accept old backups and preserve every field. Do not infer recall at sense level.
export function validatedState(source:unknown):LocalState {
  if(!source||typeof source!=='object')throw new Error('El progreso no es un objeto válido.');
  const s=source as Omit<Partial<LocalState>,'version'>&{version?:unknown};
  if((s.version!==1&&s.version!==PROGRESS_VERSION)||!Array.isArray(s.discoveries)||!Array.isArray(s.attempts)||!Array.isArray(s.favorites))throw new Error('Formato o versión de progreso no compatible.');
  if(!s.discoveries.every(x=>x&&typeof x.wordId==='string'&&Number.isFinite(x.timestamp)&&typeof x.language==='string')||
     !s.attempts.every(x=>x&&typeof x.wordId==='string'&&Number.isFinite(x.timestamp)&&['immediate','association','hint','partial','miss'].includes(x.grade)&&(x.meaningRecall===undefined||validMeaningRecall(x.meaningRecall))&&(x.catalogMeanings===undefined||validMeaningReferences(x.catalogMeanings)&&(!x.meaningRecall||x.meaningRecall.tested.every(m=>x.catalogMeanings!.some(k=>k.id===m.id&&k.revision===m.revision)))))||
     !s.favorites.every(x=>typeof x==='string'))throw new Error('El progreso contiene registros no válidos. No se ha modificado.');
  return {...source,version:PROGRESS_VERSION} as LocalState;
}

function db():Promise<IDBDatabase>{
  if(!dbPromise){
    dbPromise=new Promise<IDBDatabase>((resolve,reject)=>{
      const request=indexedDB.open(DB_NAME,1);
      let blocked=false;
      request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE)};
      request.onblocked=()=>{blocked=true;reject(new Error('La base de datos está bloqueada por otra pestaña.'))};
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const database=request.result;
        if(blocked){database.close();return}
        database.onversionchange=()=>{database.close();dbPromise=null};
        resolve(database);
      };
    }).catch(error=>{dbPromise=null;throw error});
  }
  return dbPromise;
}

async function readRecord(key:string):Promise<unknown>{
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(STORE,'readonly');
    const request=tx.objectStore(STORE).get(key);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error??new Error('Lectura cancelada.'));
    tx.onerror=()=>reject(tx.error??new Error('Error de lectura.'));
  });
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function checkCurrent(raw:unknown,shadow:unknown):LocalState{
  if(shadow!==undefined&&!same(raw,shadow))throw new Error('El historial guardado difiere de la última copia v2. Puede haber una pestaña antigua. Cierra las demás pestañas y exporta ambas copias antes de recuperar.');
  return raw===undefined?emptyState():validatedState(raw);
}
export async function loadState():Promise<LocalState>{
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(STORE,'readonly');const store=tx.objectStore(STORE);
    const current=store.get(KEY);const shadow=store.get(LAST_V2);
    tx.oncomplete=()=>{try{resolve(checkCurrent(current.result,shadow.result))}catch(error){reject(error)}};
    tx.onabort=()=>reject(tx.error??new Error('Lectura cancelada.'));
    tx.onerror=()=>reject(tx.error??new Error('Error de lectura.'));
  });
}
export type RecoveryKind='saved'|'previous'|'replacement'|'migration'|'latest-v2';
export function readRecoveryState(kind:RecoveryKind):Promise<unknown>{
  const keys:Record<RecoveryKind,string>={saved:KEY,previous:BACKUP,replacement:BEFORE_REPLACEMENT,migration:BEFORE_MIGRATION,'latest-v2':LAST_V2};
  return readRecord(keys[kind]);
}

export async function persistState(state:LocalState,expected:LocalState,replacement=false):Promise<void>{
  const next=validatedState(state);const previous=validatedState(expected);
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);
    const request=store.get(KEY);const shadow=store.get(LAST_V2);const migration=store.get(BEFORE_MIGRATION);
    let failure:unknown;
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(failure??tx.error??new Error('Guardado cancelado.'));
    tx.onerror=()=>reject(failure??tx.error??new Error('Error de guardado.'));
    // Requests execute in order in the same transaction. The last success sees all results.
    migration.onsuccess=()=>{
      try{
        const raw=request.result;
        const current=checkCurrent(raw,shadow.result);
        if(!same(current,previous))throw new Error('Otra pestaña ha modificado el progreso. Recarga antes de continuar.');
        if(same(current,next))return;
        if(raw!==undefined){
          store.put(raw,BACKUP);
          if(replacement)store.put(raw,BEFORE_REPLACEMENT);
          if(raw.version===1&&migration.result===undefined)store.put(raw,BEFORE_MIGRATION);
        }
        store.put(next,KEY);
        store.put(next,LAST_V2);
      }catch(error){failure=error;tx.abort()}
    };
  });
}

// Explicit recovery only; preserve the conflicting raw state, never merge or invent history.
export async function restoreLatestV2():Promise<void>{
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);
    const current=store.get(KEY);const shadow=store.get(LAST_V2);
    let failure:unknown;
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(failure??tx.error??new Error('Recuperación cancelada.'));tx.onerror=()=>reject(failure??tx.error??new Error('Error de recuperación.'));
    shadow.onsuccess=()=>{
      try{
        const raw=current.result;const saved=shadow.result;
        if(saved===undefined||saved.version!==PROGRESS_VERSION)throw new Error('No existe una copia v2 recuperable.');
        const recovered=validatedState(saved);
        if(same(raw,saved))throw new Error('La copia v2 ya coincide con el progreso guardado.');
        if(raw!==undefined)store.put(raw,BEFORE_REPLACEMENT);
        store.put(recovered,KEY);store.put(recovered,LAST_V2);
      }catch(error){failure=error;tx.abort()}
    };
  });
}
