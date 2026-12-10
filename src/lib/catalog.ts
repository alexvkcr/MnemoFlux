import type { Language, Meaning, VocabEntry } from '../types';

export const CATALOG_VERSION=1 as const;
const LANGUAGES:readonly string[]=['es','en','de','fr','it'];
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const nonempty=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
const validId=(value:unknown):value is string=>nonempty(value)&&/^[a-z0-9][a-z0-9_-]*$/.test(value);
export const legacyMeaningId=(entryId:string)=>entryId+'-1';

export function normalizeMeanings(value:unknown,entryId:string):Meaning[]{
  if(!Array.isArray(value)||!value.length)throw new Error('La ficha '+entryId+' debe tener al menos una acepción.');
  const ids=new Set<string>();
  return value.map((m:unknown)=>{
    if(!record(m)||!validId(m.id)||!nonempty(m.text)||typeof m.revision!=='number'||!Number.isSafeInteger(m.revision)||m.revision<1||ids.has(m.id))throw new Error('Acepción o identificador inválido en '+entryId);
    ids.add(m.id);
    return {...m,id:m.id,text:m.text,revision:m.revision};
  });
}

/** Read the legacy array or the explicit v1 envelope. Do not split semantics here. */
export function normalizeCatalog(source:unknown,expectedLanguage?:Language):VocabEntry[]{
  const legacy=Array.isArray(source);
  if(!legacy&&(!record(source)||source.version!==CATALOG_VERSION||!Array.isArray(source.entries)))throw new Error('Formato o versión de catálogo no compatible.');
  const values:unknown[]=legacy?source:((source as {entries:unknown[]}).entries);
  const ids=new Set<string>();const meaningIds=new Set<string>();
  return values.map(value=>{
    if(!record(value)||!validId(value.id)||ids.has(value.id)||!nonempty(value.word)||!nonempty(value.bridge)||!nonempty(value.association)||typeof value.language!=='string'||!LANGUAGES.includes(value.language)||(expectedLanguage&&value.language!==expectedLanguage))throw new Error('Ficha de catálogo inválida o duplicada.');
    const {id,word,bridge,association}=value;
    if(value.variants!==undefined&&(!Array.isArray(value.variants)||!value.variants.every(nonempty)))throw new Error('Variantes inválidas en '+id);
    if(value.category!==undefined&&typeof value.category!=='string')throw new Error('Categoría inválida en '+id);
    if(value.image!==undefined&&typeof value.image!=='string')throw new Error('Imagen inválida en '+id);
    let meanings:Meaning[];
    if(legacy&&value.meanings===undefined){
      if(!nonempty(value.meaning))throw new Error('Definición inválida en '+id);
      meanings=[{id:legacyMeaningId(id),text:value.meaning,revision:1}];
    }else{
      meanings=normalizeMeanings(value.meanings,id);
      if(value.meaning!==undefined&&value.meaning!==meanings.map(m=>m.text).join('\n'))throw new Error('Definición y acepciones incompatibles en '+id);
    }
    ids.add(id);
    for(const m of meanings){if(meaningIds.has(m.id))throw new Error('Identificador de acepción duplicado: '+m.id);meaningIds.add(m.id)}
    return {...value,id,word,bridge,association,language:value.language as Language,variants:value.variants as string[]|undefined,category:value.category as string|undefined,image:value.image as string|undefined,meanings,meaning:meanings.map(m=>m.text).join('\n')};
  });
}

export function combineCatalogs(collections:VocabEntry[][]):VocabEntry[]{
  // Cross-language uniqueness is important when progress is indexed by id.
  return normalizeCatalog({version:CATALOG_VERSION,entries:collections.flat()});
}
export function exportCatalog(entries:VocabEntry[]){
  // The legacy projection is deliberately omitted from the native export.
  return {version:CATALOG_VERSION,entries:entries.map(({meaning: _legacy,...entry})=>entry)};
}
