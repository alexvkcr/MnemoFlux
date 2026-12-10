import {useEffect,useRef,useState} from 'react';
import {X} from 'lucide-react';
import type {VocabEntry} from '../types';

/** One optional image per entry, loaded only when rendered. Native modal
 * keeps the current exercise, scroll position and keyboard focus intact. */
export function AssociationImage({entry}:{entry:VocabEntry}){
 const dialog=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const closeButton=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false);
 const [failed,setFailed]=useState(false);
 const src=entry.image?import.meta.env.BASE_URL+entry.image.replace(/^\/+/, ''):'';
 const alt=`Ilustración de la asociación mnemotécnica de ${entry.word}`;
 useEffect(()=>{
  if(!open)return;
  const node=dialog.current;if(!node)return;
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  node.showModal();
  closeButton.current?.focus({preventScroll:true});
  return()=>{
   if(node.open)node.close();
   document.body.style.overflow=previousOverflow;
   if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});
  };
 },[open]);
 // If an entry changes while its component is reused, close the previous image.
 useEffect(()=>{setOpen(false);setFailed(false)},[entry.id,src]);
 if(!src)return null;
 return <figure className="association-figure">
  <button ref={trigger} type="button" className="association-image-trigger" aria-label={`Ampliar ilustración de ${entry.word}`} aria-haspopup="dialog" title="Ampliar ilustración" onClick={()=>{setFailed(false);setOpen(true)}}>
   <img src={src} loading="lazy" alt={alt}/>
  </button>
  {open&&<dialog ref={dialog} className="association-lightbox" aria-label={`Imagen ampliada de ${entry.word}`}
    onCancel={e=>{e.preventDefault();e.stopPropagation();setOpen(false)}}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false)}}}
    onClick={e=>{if(e.target===e.currentTarget)setOpen(false)}}>
    <button ref={closeButton} type="button" className="association-lightbox-close" aria-label="Cerrar imagen ampliada" title="Cerrar imagen" onClick={()=>setOpen(false)}><X size={28} aria-hidden="true" focusable="false"/></button>
    {failed?<p role="alert" className="association-lightbox-error">No se pudo cargar la ilustración.</p>:<img src={src} alt={alt} onError={()=>setFailed(true)}/>}
  </dialog>}
 </figure>;
}
