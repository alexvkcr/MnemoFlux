import {useEffect,useMemo,useState} from 'react';
import {Heart,Search,X} from 'lucide-react';
import {entryWordLabel,matchesEntrySearch,isAssistedDirection,isIncompleteGrade,learningSummary} from '../lib/engine';
import type {Language,LocalState,RecallGrade,VocabEntry} from '../types';
import {AssociationImage} from './AssociationImage';
import {MeaningBoxes} from './MeaningBoxes';
import {EntryMeaningStatistics,AttemptMeaningEvidence} from './MeaningStatistics';
import {indexAttempts} from '../lib/statistics.mjs';

type Filter='all'|'new'|'discovered'|'due'|'learning'|'consolidating'|'mastered'|'joint'|'proof';
type Item={entry:VocabEntry;status:string;dueAt:number|null;needsFullReview:boolean;needsJointProof:boolean};
const labels:Record<string,string>={new:'Nueva',learning:'Aprendiendo',consolidating:'Consolidando',mastered:'Dominada'};
const grades:Record<RecallGrade,string>={immediate:'Inmediatamente',association:'Mediante asociación',hint:'Con pista',partial:'Recuerdo parcial',miss:'Fallada'};
const formatDate=(ts:number)=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric'}).format(ts);
type Props={entries:VocabEntry[];state:LocalState;languages:Language[]};

export default function ReviewLibrary({entries,state,languages}:Props){
 const [filter,setFilter]=useState<Filter>('all');
 const [query,setQuery]=useState('');
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const indexed=useMemo(()=>indexAttempts(state.attempts),[state.attempts]);
 const items=useMemo<Item[]>(()=>entries.filter(e=>languages.includes(e.language)).map(entry=>{
  const s=learningSummary(entry,state.discoveries,indexed.get(entry.id)||[]);
  return {entry,status:s.state,dueAt:s.dueAt,needsFullReview:s.needsFullReview,needsJointProof:s.needsJointProof};
 }),[entries,state.discoveries,indexed,languages]);
 const now=Date.now();
 const needle=query.trim().toLocaleLowerCase('es-ES');
 const visible=items.filter(({entry,status,dueAt,needsFullReview,needsJointProof})=>
  (filter==='all'||filter==='discovered'&&status!=='new'||filter==='due'&&dueAt!==null&&dueAt<=now||filter==='joint'&&needsFullReview||filter==='proof'&&needsJointProof||filter===status) &&
  matchesEntrySearch(entry,needle)
 ).sort((a,b)=>a.entry.word.localeCompare(b.entry.word,'es'));
 const detail=items.find(x=>x.entry.id===selectedId);
 const attempts=detail?[...(indexed.get(detail.entry.id)||[])].sort((a,b)=>a.timestamp-b.timestamp):[];
 const reviews=attempts.filter(a=>!a.repeatInSession && !isAssistedDirection(a.direction));
 const assisted=attempts.filter(a=>!a.repeatInSession && a.direction==='association-to-word-meaning');
 const keys=attempts.filter(a=>!a.repeatInSession && a.direction==='keys-to-word-meaning');
 const correct=reviews.filter(a=>!isIncompleteGrade(a.grade)).length;
 const misses=reviews.filter(a=>a.grade==='miss').length;
 const discoveredAt=state.discoveries.find(d=>d.wordId===selectedId)?.timestamp;
 const lastReview=reviews.at(-1);
 const totalDiscovered=items.filter(x=>x.status!=='new').length;
 const totalDue=items.filter(x=>x.dueAt!==null&&x.dueAt<=now).length;
 useEffect(()=>{
  if(!selectedId)return;
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('.association-lightbox[open]'))setSelectedId(null)};
  document.addEventListener('keydown',close);
  return()=>document.removeEventListener('keydown',close);
 },[selectedId]);
 return <section className="review-section">
  <header className="heading"><div className="eyebrow">SEGUIMIENTO DEL VOCABULARIO</div><h1>Revisar</h1><p>Consulta todas las palabras o filtra las descubiertas y las pendientes. Toca una para ver su asociación y estadísticas.</p></header>
  <div className="review-overview">
   <div><strong>{items.length}</strong><span>Disponibles</span></div>
   <div><strong>{totalDiscovered}</strong><span>Descubiertas</span></div>
   <div><strong>{totalDue}</strong><span>Pendientes de repaso</span></div>
  </div>
  <div className="library-toolbar review-toolbar">
   <div className="search-field"><Search size={18}/><input aria-label="Buscar palabras para revisar" placeholder="Buscar palabra, significado o puente…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
   <select aria-label="Filtrar palabras para revisar" value={filter} onChange={e=>setFilter(e.target.value as Filter)}>
    <option value="all">Todas las palabras</option>
    <option value="new">Nuevas</option>
    <option value="discovered">Descubiertas</option>
    <option value="due">Pendientes de repaso</option>
    <option value="learning">Aprendiendo</option>
    <option value="consolidating">Consolidando</option>
    <option value="mastered">Dominadas</option>
    <option value="joint">Repaso conjunto pendiente</option>
    <option value="proof">Sin prueba conjunta inmediata</option>
   </select>
  </div>
  <p className="review-count">{visible.length} de {items.length} palabras</p>
  <div className="review-word-list">
   {visible.map(({entry,status,dueAt})=><button key={entry.id} type="button" className="review-word-row" onClick={()=>setSelectedId(entry.id)} aria-label={'Ver ficha y estadísticas de '+entryWordLabel(entry)}>
    <span className="review-word-info"><span className="review-word-heading"><strong>{entryWordLabel(entry)}</strong><span className={'pill '+status}>{labels[status]}</span>{dueAt!==null&&dueAt<=now&&<span className="review-due">Pendiente</span>}</span><MeaningBoxes meanings={entry.meanings} compact/></span>
    <span className="review-word-open" aria-hidden="true">›</span>
   </button>)}
   {!visible.length&&<div className="empty">No hay palabras que coincidan con estos filtros.</div>}
  </div>
  {detail&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedId(null)}}>
   <div className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
    <header className="review-modal-header">
     <div><span className="review-modal-eyebrow">FICHA DE VOCABULARIO · {detail.entry.language.toUpperCase()}</span><h2 id="review-modal-title">{entryWordLabel(detail.entry)}</h2><span className={'pill '+detail.status}>{labels[detail.status]}</span>{state.favorites.includes(detail.entry.id)&&<span className="review-favorite"><Heart size={14} fill="currentColor"/> Favorita</span>}</div>
     <button type="button" autoFocus className="icon-button" aria-label="Cerrar ficha" onClick={()=>setSelectedId(null)}><X size={20}/></button>
    </header>
    <div className="review-detail">
     <h3>Acepciones</h3><MeaningBoxes meanings={detail.entry.meanings}/>
     <h3>Imagen o palabra puente</h3><p>{detail.entry.bridge}</p>
     <h3>Asociación inverosímil</h3><p className="review-association">{detail.entry.association}</p><AssociationImage entry={detail.entry}/>
     {!!detail.entry.category&&<p className="review-category">Categoría: {detail.entry.category}</p>}
    </div>
    <section className="review-progress">
     <h3>Estadísticas de esta palabra</h3>
     <div className="review-numbers">
      <div><strong>{reviews.length}</strong><span>Repasos</span></div>
      <div><strong>{correct}</strong><span>Aciertos</span></div>
      <div><strong>{misses}</strong><span>Fallos</span></div><div><strong>{reviews.filter(a=>a.grade==='partial').length}</strong><span>Parciales</span></div>
      <div><strong>{attempts.filter(a=>a.repeatInSession && !isAssistedDirection(a.direction)).length}</strong><span>Segundas oportunidades</span></div><div><strong>{assisted.length}</strong><span>Asociación visible</span></div><div><strong>{keys.length}</strong><span>Solo claves</span></div>
     </div>
     <div className="review-meta">
      <span>Descubierta</span><strong>{discoveredAt===undefined?'Sin descubrir':formatDate(discoveredAt)}</strong>
      <span>Último repaso</span><strong>{lastReview?formatDate(lastReview.timestamp)+' · '+grades[lastReview.grade]:'Sin repasos'}</strong>
      <span>Próximo repaso</span><strong>{detail.dueAt===null?'No programado':detail.dueAt<=now?'Pendiente':formatDate(detail.dueAt)}</strong>
     </div>
     <EntryMeaningStatistics entry={detail.entry} attempts={attempts} needsFullReview={detail.needsFullReview} needsJointProof={detail.needsJointProof}/>
     {!!attempts.length&&<div className="review-history"><h3>Últimos intentos</h3>{attempts.slice(-5).reverse().map(a=><div key={a.id} className="history-evidence-item"><div className="review-history-row"><span>{formatDate(a.timestamp)}{a.direction==='keys-to-word-meaning'?' · solo claves':a.direction==='association-to-word-meaning'?' · asociación visible':a.direction==='word-to-meaning'?' · palabra → acepciones':a.direction==='meaning-to-word'?' · acepción → palabra':''}{a.repeatInSession?' · segunda oportunidad':''}</span><span className={'pill '+a.grade}>{isAssistedDirection(a.direction)?({immediate:'Completo',association:'Parcial',hint:'Con pista',partial:'Parcial',miss:'Fallo'} as Record<RecallGrade,string>)[a.grade]:grades[a.grade]}</span></div><AttemptMeaningEvidence entry={detail.entry} attempt={a}/></div>)}</div>}
    </section>
   </div>
  </div>}
 </section>
}
