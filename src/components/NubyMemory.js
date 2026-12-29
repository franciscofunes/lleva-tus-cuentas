import React,{useEffect,useRef,useState} from 'react';
import {NUBY_MEMORY_LIMIT,NUBY_MEMORY_LENGTH,NUBY_MEMORY_TOPICS} from '../utils/nubyMemoryLimits';

const labels={achievements:'Logro',goals:'Meta',learning:'Aprendizaje'};
const action='min-h-[44px] rounded-full border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:opacity-50';
const secondary=action+' border-violet-400/60 bg-slate-900 text-violet-100';
const primary=action+' border-violet-300 bg-violet-200 text-slate-950';
const field='w-full min-w-0 rounded-xl border border-violet-300/60 bg-slate-900 p-3 text-base text-white focus:outline-none focus:ring-2 focus:ring-violet-300';

export default function NubyMemory({uid,onBack}){
 const session=useRef(null),locked=useRef(false),back=useRef(null);
 useEffect(()=>{back.current?.focus();},[]);
 const [accepted,setAccepted]=useState(false),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [records,setRecords]=useState([]),[topic,setTopic]=useState('learning'),[text,setText]=useState(''),[editing,setEditing]=useState(null),[confirm,setConfirm]=useState(null);
 useEffect(()=>()=>{session.current?.controller.abort();session.current=null;locked.current=false;},[uid]);
 const resetForm=()=>{setTopic('learning');setText('');setEditing(null);setConfirm(null);};
 const hide=()=>{
  session.current?.controller.abort();session.current=null;locked.current=false;
  setAccepted(false);setLoaded(false);setRecords([]);setBusy(false);setError(false);resetForm();
 };
 const perform=async(operation)=>{
  const current=session.current;
  if(!current||locked.current)return;
  locked.current=true;setBusy(true);setError(false);
  try{
   const service=await import('../services/nubyMemoryService');
   if(session.current!==current)return;
   const result=await operation(service,current.access);
   if(session.current!==current)return;
   setRecords(result);setLoaded(true);resetForm();
  }catch{
   if(session.current===current)setError(true);
  }finally{
   if(session.current===current){locked.current=false;setBusy(false);}
  }
 };
 const read=()=>perform((service,access)=>service.loadNubyMemories(uid,access));
 const open=()=>{
  if(session.current||!uid)return;
  const controller=new AbortController();
  session.current={controller,access:{consent:true,signal:controller.signal}};
  setAccepted(true);read();
 };
 const change=operation=>perform((service,access)=>service.changeNubyMemory(uid,access,operation));
 const save=event=>{
  event.preventDefault();
  if(!loaded||busy||error||confirm||!text.trim()||text.length>NUBY_MEMORY_LENGTH)return;
  change(editing?{kind:'update',slot:editing.slot,revision:editing.revision,topic,text}:{kind:'create',topic,text});
 };
 return <section aria-label="Mis recuerdos de Nuby" className="mx-auto flex w-full max-w-xl min-w-0 flex-col gap-3">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h3 className="text-lg font-bold text-violet-100">Mis recuerdos</h3>
   <button ref={back} type="button" className={secondary} onClick={()=>{hide();onBack();}}>Volver a Nuby</button>
  </div>
  {!accepted?<div className="space-y-3 rounded-2xl border border-violet-300/50 bg-slate-900 p-4">
   <p className="text-sm">Creá un cuaderno privado de hasta diez recuerdos que vos elijas: logros, metas o aprendizajes. Se guardan en tu cuenta de LTC; no se envían a la IA ni se importan de la conversación. Evitá información sensible.</p>
   <p className="text-xs text-slate-300">Podés editarlos o eliminarlos. Cerrar el cuaderno oculta su contenido; los recuerdos guardados permanecen hasta que los borres. Cerrar no deshace una escritura ya enviada. No generan XP.</p>
   <button type="button" className={primary} onClick={open}>Acepto abrir mis recuerdos</button>
  </div>:<>
   <div className="flex flex-wrap items-center justify-between gap-2">
    <p className="text-sm text-teal-200">{loaded?records.length+'/'+NUBY_MEMORY_LIMIT+' recuerdos privados':'Cuaderno privado'}</p>
    <button type="button" className={secondary} onClick={hide}>Cerrar cuaderno</button>
   </div>
   {busy&&<p role="status" className="text-sm text-slate-200">Actualizando recuerdos…</p>}
   {error&&<div role="alert" className="space-y-2 rounded-xl border border-amber-300/50 bg-slate-900 p-3 text-sm text-amber-200"><p>No se pudo confirmar el acceso o el cambio. Actualizá el cuaderno antes de volver a editar.</p><button type="button" className={secondary} disabled={busy} onClick={read}>Actualizar recuerdos</button></div>}
   {loaded&&<>
    {records.length===0&&<p className="text-sm text-slate-200">Todavía no guardaste recuerdos.</p>}
    {records.map(record=><article key={record.slot} className="space-y-2 rounded-2xl border border-violet-300/40 bg-slate-900 p-3">
     <p className="text-xs font-semibold text-teal-200">{labels[record.topic]}</p>
     <p className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{record.text}</p>
     <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={busy||error||!!confirm} onClick={()=>{setEditing(record);setText(record.text);setTopic(record.topic);}}>Editar recuerdo</button><button type="button" className={secondary} disabled={busy||error||!!confirm} onClick={()=>setConfirm(record)}>Eliminar recuerdo</button></div>
    </article>)}
    {records.length>0&&<button type="button" className={secondary+' self-start'} disabled={busy||error||!!confirm} onClick={()=>setConfirm('all')}>Eliminar todos los recuerdos</button>}
    {confirm&&<div role="group" aria-label="Confirmar eliminación de recuerdos" className="space-y-2 rounded-xl border border-amber-300/50 bg-slate-900 p-3 text-sm">
     <p>{confirm==='all'?'¿Eliminar todos tus recuerdos?':'¿Eliminar este recuerdo?'}</p>
     <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={busy} onClick={()=>setConfirm(null)}>Cancelar eliminación</button><button type="button" className={primary} disabled={busy||error} onClick={()=>change(confirm==='all'?{kind:'erase',expected:records.map(({slot,revision})=>({slot,revision}))}:{kind:'delete',slot:confirm.slot,revision:confirm.revision})}>Confirmar eliminación</button></div>
    </div>}
    {(editing||records.length<NUBY_MEMORY_LIMIT)&&<form onSubmit={save} className="space-y-2 rounded-2xl border border-violet-300/40 bg-slate-900 p-3">
     <p className="text-sm font-semibold text-violet-100">{editing?'Editar recuerdo':'Nuevo recuerdo'}</p>
     <label htmlFor="nuby-memory-topic" className="block text-sm">Tipo de recuerdo</label>
     <select id="nuby-memory-topic" className={field} value={topic} disabled={busy||error||!!confirm} onChange={e=>setTopic(e.target.value)}>{NUBY_MEMORY_TOPICS.map(value=><option key={value} value={value}>{labels[value]}</option>)}</select>
     <label htmlFor="nuby-memory-text" className="block text-sm">Recuerdo</label>
     <textarea id="nuby-memory-text" className={field+' resize-none'} rows={3} maxLength={NUBY_MEMORY_LENGTH} value={text} disabled={busy||error||!!confirm} onChange={e=>setText(e.target.value)}/>
     <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-300">{text.length}/{NUBY_MEMORY_LENGTH} · Sin XP</span><div className="flex flex-wrap gap-2">{editing&&<button type="button" className={secondary} disabled={busy} onClick={resetForm}>Cancelar edición</button>}<button type="submit" className={primary} disabled={busy||error||!!confirm||!text.trim()}>Guardar recuerdo</button></div></div>
    </form>}
   </>}
  </>}
 </section>;
}
