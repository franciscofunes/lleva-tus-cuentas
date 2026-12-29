import React,{useEffect,useRef,useState} from 'react';

const MAX_SELECTED=3;
const labels={achievements:'Logro',goals:'Meta',learning:'Aprendizaje'};

// A separate, volatile consent flow: review first, then deliberately authorize
// only chosen revisions for the current conversation. No automatic retrieval.
export default function NubyMemoryShare({uid,onApply,onCancel,primary,secondary}){
 const request=useRef(null),first=useRef(null);
 const [records,setRecords]=useState(null),[selected,setSelected]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{first.current?.focus();return()=>{request.current?.abort();request.current=null;};},[uid]);
 const read=async()=>{
  if(request.current||!uid)return;
  const controller=new AbortController();request.current=controller;setBusy(true);setError(false);
  try{
   const service=await import('../services/nubyMemoryService');
   if(controller.signal.aborted)return;
   const notes=await service.loadNubyMemories(uid,{consent:true,signal:controller.signal});
   if(request.current===controller&&!controller.signal.aborted)setRecords(notes);
  }catch{if(request.current===controller&&!controller.signal.aborted)setError(true);}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 };
 const apply=()=>{
  if(!selected.length||busy||!records)return;
  onApply(records.filter(note=>selected.includes(note.slot)).map(({slot,revision})=>({slot,revision})));
 };
 return <section aria-label="Compartir recuerdos con Nuby" className="space-y-3 rounded-2xl border border-violet-300/50 bg-slate-900 p-4 text-white">
  <h3 className="text-sm font-bold text-violet-100">Elegí lo que querés que Nuby recuerde</h3>
  <p className="text-sm text-slate-200">Podés compartir hasta tres recuerdos escritos por vos. Primero revisalos y elegí cuáles; solo al enviar un mensaje se verifican y se comparten con el proveedor de IA de Lita. Se pueden reenviar en cada turno de esta charla. El proveedor puede procesarlos o retenerlos según sus políticas.</p>
  <p className="text-xs text-slate-300">No genera XP, no crea recuerdos nuevos y no accede a tus finanzas. Cambiar o quitar la selección reinicia la conversación. Evitá información sensible.</p>
  {records===null&&<button ref={first} type="button" className={primary} disabled={busy} onClick={read}>{busy?'Cargando recuerdos…':error?'Reintentar revisar recuerdos':'Acepto revisar mis recuerdos'}</button>}
  {error&&<p role="alert" className="text-sm text-amber-200">No se pudieron cargar los recuerdos. Podés continuar sin compartirlos.</p>}
  {records?.length===0&&<p className="text-sm text-slate-200">Todavía no hay recuerdos disponibles para compartir.</p>}
  {records?.map(note=><label key={note.slot} className="flex min-h-[44px] min-w-0 items-start gap-3 rounded-xl border border-violet-300/40 bg-slate-900 p-3 text-sm">
   <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-violet-400" checked={selected.includes(note.slot)}
    disabled={!selected.includes(note.slot)&&selected.length>=MAX_SELECTED} onChange={e=>setSelected(old=>e.target.checked?(old.length<MAX_SELECTED&&!old.includes(note.slot)?[...old,note.slot]:old):old.filter(slot=>slot!==note.slot))}/>
   <span className="min-w-0 break-words [overflow-wrap:anywhere]"><span className="block text-xs font-semibold text-teal-200">{labels[note.topic]}</span>{note.text}</span>
  </label>)}
  <div className="flex flex-wrap gap-2">
   {records?.length>0&&<button type="button" className={primary} disabled={!selected.length} onClick={apply}>Compartir selección ({selected.length}/3)</button>}
   <button type="button" className={secondary} onClick={onCancel}>Cancelar selección</button>
  </div>
 </section>;
}
