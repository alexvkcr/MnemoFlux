import type { LocalState } from '../types';

const DB_NAME='mnemoflux';
const STORE='progress';
const KEY='v1';
const BACKUP='v1-recovery';
const BEFORE_REPLACEMENT='v1-before-replacement';
const EMPTY:LocalState={version:1,discoveries:[],attempts:[],favorites:[]};
let dbPromise:Promise<IDBDatabase>|null=null;

export const emptyState=()=>structuredClone(EMPTY);

// Never silently discard records or reinterpret an unknown schema.
export function validatedState(source:unknown):LocalState {
  if(!source||typeof source!=='object')throw new Error('El progreso no es un objeto válido.');
  const s=source as Partial<LocalState>;
  if(s.version!==1||!Array.isArray(s.discoveries)||!Array.isArray(s.attempts)||!Array.isArray(s.favorites))throw new Error('Formato o versión de progreso no compatible.');
  if(!s.discoveries.every(x=>x&&typeof x.wordId==='string'&&Number.isFinite(x.timestamp)&&typeof x.language==='string')||
     !s.attempts.every(x=>x&&typeof x.wordId==='string'&&Number.isFinite(x.timestamp)&&['immediate','association','hint','miss'].includes(x.grade))||
     !s.favorites.every(x=>typeof x==='string'))throw new Error('El progreso contiene registros no válidos. No se ha modificado.');
  // Retain every original field, including legacy attempts without direction.
  return source as LocalState;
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

export async function loadState():Promise<LocalState>{
  const source=await readRecord(KEY);
  return source===undefined?emptyState():validatedState(source);
}

// Raw recovery exports remain available even if a future/invalid schema cannot be loaded.
export function readRecoveryState(kind:'saved'|'previous'|'replacement'):Promise<unknown>{
  return readRecord(kind==='saved'?KEY:kind==='previous'?BACKUP:BEFORE_REPLACEMENT);
}

const same=(a:LocalState,b:LocalState)=>JSON.stringify(a)===JSON.stringify(b);

// Compare and write within a single IndexedDB transaction. A stale tab must never
// replace newer progress. Backups and the new state commit or abort together.
export async function persistState(state:LocalState,expected:LocalState,replacement=false):Promise<void>{
  validatedState(state);
  validatedState(expected);
  const database=await db();
  return new Promise((resolve,reject)=>{
    const tx=database.transaction(STORE,'readwrite');
    const store=tx.objectStore(STORE);
    const request=store.get(KEY);
    let failure:unknown;
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(failure??tx.error??new Error('Guardado cancelado.'));
    tx.onerror=()=>reject(failure??tx.error??new Error('Error de guardado.'));
    request.onsuccess=()=>{
      try{
        const raw=request.result;
        const current=raw===undefined?emptyState():validatedState(raw);
        if(!same(current,expected))throw new Error('Otra pestaña ha modificado el progreso. Recarga antes de continuar.');
        if(same(current,state))return;
        if(raw!==undefined){
          store.put(raw,BACKUP);
          if(replacement)store.put(raw,BEFORE_REPLACEMENT);
        }
        store.put(state,KEY);
      }catch(error){failure=error;tx.abort()}
    };
  });
}
