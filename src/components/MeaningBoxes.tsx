import {useState} from 'react';
import {Check} from 'lucide-react';
import type {Meaning} from '../types';
import {isPartialSelection} from '../lib/recall';
import type {PartialSelection} from '../lib/recall';

/** Span-only markup also works inside the clickable rows of Revisar. */
export function MeaningBoxes({meanings,compact=false}:{meanings:readonly Meaning[];compact?:boolean}){
 return <span className={'meaning-boxes'+(compact?' compact':'')}>{meanings.map(m=><span className="meaning-box" key={m.id}>{m.text}</span>)}</span>;
}
export function PartialRecall({meanings,word,onConfirm,onCancel}:{meanings:readonly Meaning[];word?:string;onConfirm:(selection:PartialSelection)=>void;onCancel:()=>void}){
 const [ids,setIds]=useState<string[]>([]);const [wordRecalled,setWordRecalled]=useState(false);
 const selection:PartialSelection={recalledIds:ids,...(word!==undefined?{wordRecalled}:{})};
 const valid=isPartialSelection(meanings,selection,word!==undefined);
 return <fieldset className="partial-recall">
  <legend>¿Qué has recordado?</legend>
  <p>Marca únicamente lo que recordabas antes de revelar la respuesta.</p>
  {word!==undefined&&<label className="meaning-choice"><input type="checkbox" checked={wordRecalled} onChange={e=>setWordRecalled(e.target.checked)}/><span><strong>Palabra: </strong>{word}</span></label>}
  {meanings.map(m=><label className="meaning-choice" key={m.id}><input type="checkbox" checked={ids.includes(m.id)} onChange={e=>setIds(prev=>e.target.checked?[...prev,m.id]:prev.filter(id=>id!==m.id))}/><span>{m.text}</span></label>)}
  {!valid&&<p className="small-note" role="status">Selecciona una parte de la respuesta. Si recordaste todo o nada, vuelve a los botones de evaluación.</p>}
  <div className="card-actions"><button type="button" className="secondary-button" onClick={onCancel}>Volver</button><button type="button" className="primary-button" disabled={!valid} onClick={()=>{if(valid)onConfirm(selection)}}>Confirmar recuerdo parcial <Check size={17}/></button></div>
 </fieldset>;
}
