import {useMemo} from 'react';
import type {Attempt,VocabEntry} from '../types';
import {attemptEvidence,catalogMeaningStatistics,entryMeaningStatistics} from '../lib/statistics.mjs';
import type {AssistedCounts,Counts} from '../lib/statistics.mjs';

const date=(t:number)=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',year:'numeric'}).format(t);
const percent=(n:number,d:number)=>d?Math.round(n/d*100):0;
export function DirectionResult({label,counts}:{label:string;counts:Counts}){
 return <div className="sense-result"><span>{label}</span>{counts.tested?<><strong>{counts.correct}/{counts.tested} · {percent(counts.correct,counts.tested)} %</strong><div className="progress" role="progressbar" aria-label={label} aria-valuenow={percent(counts.correct,counts.tested)} aria-valuemin={0} aria-valuemax={100}><span style={{width:percent(counts.correct,counts.tested)+'%'}}/></div><small>{counts.correct} aciertos · {counts.failed} fallos</small></>:<small>Sin evaluaciones</small>}</div>;
}
export function AssistedStatistics({label,counts}:{label:string;counts:AssistedCounts}){
 return <div className="panel"><h3>{label}</h3><div className="sense-metrics"><div><strong>{counts.total}</strong><span>Ejercicios</span></div><div><strong>{counts.complete}</strong><span>Completos</span></div><div><strong>{counts.partial}</strong><span>Parciales</span></div><div><strong>{counts.miss}</strong><span>Fallos</span></div>{counts.other>0&&<div><strong>{counts.other}</strong><span>Otros grados</span></div>}</div><p className="small-note">{counts.wordKnown?('Palabra recordada: '+counts.wordCorrect+'/'+counts.wordKnown+' ejercicios con evidencia.'):'Sin evidencia individual sobre la palabra.'} {counts.withoutEvidence>0&&counts.withoutEvidence+' ejercicios históricos sin detalle por acepción. '}No afecta al dominio ni a los vencimientos.</p></div>;
}
export function CatalogMeaningStatistics({entries,attempts,fullReviewCount,jointProofCount}:{entries:VocabEntry[];attempts:Attempt[];fullReviewCount:number;jointProofCount:number}){
 const s=useMemo(()=>catalogMeaningStatistics(entries,attempts),[entries,attempts]);
 return <section className="panel sense-section"><h3>Seguimiento de acepciones</h3><p className="small-note">Acepciones vigentes del catálogo seleccionado; solo primeros intentos tradicionales para la cobertura y los resultados principales.</p>
  <div className="sense-metrics"><div><strong>{s.total}</strong><span>Acepciones</span></div><div><strong>{s.evaluated}/{s.total}</strong><span>Evaluadas</span></div><div><strong>{s.total-s.evaluated}</strong><span>Sin evaluar</span></div><div><strong>{s.lastFailed}</strong><span>Último resultado fallido</span></div></div>
  <div className="bar-line"><div><span>Cobertura de evaluación</span><b>{s.evaluated}/{s.total} · {s.total?percent(s.evaluated,s.total)+' %':'—'}</b></div><div className="progress"><span style={{width:percent(s.evaluated,s.total)+'%'}}/></div></div>
  <div className="sense-direction-grid"><DirectionResult label="Reconocimiento · acepción → palabra" counts={s.recognition}/><DirectionResult label="Evocación · palabra → acepciones" counts={s.recall}/></div>
  <p className="small-note">{s.recognized} acepciones con reconocimiento correcto al menos una vez · {s.evoked} evocadas correctamente al menos una vez.</p>
  <h4>Práctica asistida por acepción</h4><div className="sense-direction-grid"><DirectionResult label="Asociación visible" counts={s.association}/><DirectionResult label="Solo claves" counts={s.keys}/></div>
  <div className="sense-note"><strong>{fullReviewCount}</strong> fichas requieren un repaso conjunto por cambios · <strong>{jointProofCount}</strong> fichas sin prueba conjunta inmediata vigente. Estas cantidades pueden solaparse y no representan pérdidas automáticas de dominio.</div>
  {(s.obsoleteTraditional+s.obsoleteAssisted)>0&&<p className="small-note">Se conservan {s.obsoleteTraditional} evaluaciones tradicionales y {s.obsoleteAssisted} asistidas de acepciones revisadas o retiradas; no se atribuyen a las actuales.</p>}
  <p className="small-note">Consulta Revisar → ficha para ver cada acepción y su historial. Los repasos antiguos sin detalle individual no generan aciertos ni fallos ficticios.</p>
 </section>;
}
export function EntryMeaningStatistics({entry,attempts,needsFullReview,needsJointProof}:{entry:VocabEntry;attempts:Attempt[];needsFullReview:boolean;needsJointProof:boolean}){
 const s=useMemo(()=>entryMeaningStatistics(entry,attempts),[entry,attempts]);
 return <section className="sense-section"><h3>Seguimiento por acepción</h3>
  {needsFullReview&&<p className="sense-note">Acepciones nuevas o revisadas: falta un repaso completo en Palabra → acepciones.</p>}
  {needsJointProof&&<p className="small-note">Sin prueba conjunta inmediata vigente. El dominio anterior puede conservarse durante la transición.</p>}
  <p className="small-note">{s.reviews.withoutEvidence} repasos tradicionales sin detalle individual. Se conservan en las estadísticas de la palabra, pero no se imputan a ninguna acepción.</p>
  {s.rows.map((row,i)=><article className="sense-stat-card" key={row.id}><div className="sense-stat-heading"><strong>Acepción {i+1}</strong><span className={'pill '+(!row.tested?'neutral':row.lastFailed?'miss':'immediate')}>{!row.tested?'Sin evaluar':row.lastFailed?'Último resultado fallido':'Último resultado correcto'}</span></div><p className="sense-stat-text">{entry.meanings[i].text}</p>
   <div className="sense-direction-grid"><DirectionResult label="Reconocimiento" counts={{tested:row.recognitionTested,correct:row.recognitionSuccessful,failed:row.recognitionTested-row.recognitionSuccessful}}/><DirectionResult label="Evocación" counts={{tested:row.recallTested,correct:row.recallSuccessful,failed:row.recallTested-row.recallSuccessful}}/></div>
   <p className="small-note">Última evaluación tradicional: {row.lastTested===null?'—':date(row.lastTested)}</p>
   <details><summary>Práctica asistida (independiente)</summary><div className="sense-direction-grid"><DirectionResult label="Asociación visible" counts={row.association}/><DirectionResult label="Solo claves" counts={row.keys}/></div></details>
  </article>)}
  {(s.obsoleteTraditional+s.obsoleteAssisted)>0&&<p className="small-note">{s.obsoleteTraditional} evaluaciones tradicionales y {s.obsoleteAssisted} asistidas de revisiones anteriores o acepciones retiradas se conservan en el historial, sin sumarlas a los resultados vigentes.</p>}
 </section>;
}
export function AttemptMeaningEvidence({entry,attempt}:{entry:VocabEntry|undefined;attempt:Attempt}){
 const e=attemptEvidence(entry,attempt);
 if(!e.known)return <small className="attempt-evidence-note">Sin detalle histórico por acepción.</small>;
 return <details className="attempt-evidence"><summary>{e.rows.length} {e.rows.length===1?'acepción evaluada':'acepciones evaluadas'} · ver detalle</summary>
  {e.assisted&&<p>Palabra: {e.wordRecalled===null?'sin evidencia':e.wordRecalled?'recordada':'no recordada'}</p>}
  <ul>{e.rows.map(row=><li key={row.id}><span className={row.recalled===null?'':row.recalled?'evidence-correct':'evidence-miss'}>{row.recalled===null?'Sin evidencia':e.inverse?(row.recalled?'Palabra reconocida':'Palabra no reconocida'):(row.recalled?'Recordada':'No recordada')}</span><span>{row.text??('ID '+row.id+' · revisión '+row.revision+' (texto anterior no disponible)')}</span></li>)}</ul>
 </details>;
}
