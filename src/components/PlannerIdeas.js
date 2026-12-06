import React,{useEffect,useRef,useState} from 'react';
import {FiPlus,FiArrowLeft,FiCopy,FiFileText,FiLink,FiRefreshCw,FiTrash2,FiChevronRight,FiEdit3} from 'react-icons/fi';
import {loadIdeas,saveIdea,removeIdea} from '../services/plannerIdeasService';
import {buildIdeaPrompt,emptyIdea,IDEA_LIMITS,normalizeIdea} from '../utils/plannerIdeas';
import {plannerErrorMessage,isFirestoreQuotaError} from '../utils/firestoreQuota';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES as quiet} from './CollapsibleHeading';

function message(e){
 return e?.code==='permission-denied'?'No hay permiso para acceder a tus ideas. Revisá la regla plannerIdeas de Firestore.':isFirestoreQuotaError(e)?plannerErrorMessage(e):plannerErrorMessage(e,'No se pudo completar la operación.');
}
export default function PlannerIdeas({uid,surface,field,primary}){
 const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState('');
 const [draft,setDraft]=useState(null),[id,setId]=useState(null),[baseline,setBaseline]=useState(null),[contextOpen,setContextOpen]=useState(false),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState('');
 const active=useRef(false),loadLock=useRef(false),writeLock=useRef(false);
 const fetchPage=async(after=null)=>{
  if(loadLock.current||writeLock.current)return;
  loadLock.current=true;setLoading(true);setLoadError('');
  try{
   const page=await loadIdeas(uid,after);
   if(!active.current)return;
   setItems(old=>after?[...new Map([...old,...page.ideas].map(item=>[item.id,item])).values()]:page.ideas);
   setCursor(page.cursor);setMore(page.more);
  }catch(e){if(active.current)setLoadError(message(e));}
  finally{loadLock.current=false;if(active.current)setLoading(false);}
 };
 useEffect(()=>{active.current=true;fetchPage();return()=>{active.current=false;}; // only mount, no background polling
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[uid]);
 const open=item=>{
  const data=item?Object.fromEntries(Object.keys(emptyIdea()).map(key=>[key,item[key]??emptyIdea()[key]])):emptyIdea();
  setDraft(data);setBaseline(data);setId(item?.id||null);setContextOpen(!!(data.sourceUrl||data.transcript));setError('');setNotice('');setConfirm('');
 };
 const dirty=!!draft&&JSON.stringify(draft)!==JSON.stringify(baseline);
 const set=(key,value)=>{setDraft(old=>({...old,[key]:value}));setNotice('');setConfirm('');};
 const back=()=>{if(busy)return;if(dirty&&confirm!=='discard'){setConfirm('discard');return;}setDraft(null);setConfirm('');setError('');};
 const generate=()=>{try{set('prompt',buildIdeaPrompt(draft));setError('');setNotice('Prompt preparado. Podés editarlo antes de copiarlo.');}catch(e){setError(message(e));}};
 const save=async e=>{
  e.preventDefault();if(writeLock.current)return;
  writeLock.current=true;setBusy(true);setError('');setNotice('');
  try{const result=await saveIdea(uid,id,normalizeIdea(draft));if(!active.current)return;setItems(old=>[result,...old.filter(item=>item.id!==result.id)]);const value=normalizeIdea(result);setId(result.id);setDraft(value);setBaseline(value);setNotice('Idea guardada.');setConfirm('');}
  catch(e){if(active.current)setError(message(e));}finally{writeLock.current=false;if(active.current)setBusy(false);}
 };
 const del=async()=>{
  if(!id||writeLock.current)return;
  if(confirm!=='delete'){setConfirm('delete');return;}
  writeLock.current=true;setBusy(true);setError('');
  try{await removeIdea(uid,id);if(active.current){setItems(old=>old.filter(item=>item.id!==id));setDraft(null);setConfirm('');setNotice('Idea eliminada.');}}
  catch(e){if(active.current)setError(message(e));}finally{writeLock.current=false;if(active.current)setBusy(false);}
 };
 const copy=async()=>{try{await navigator.clipboard.writeText(draft.prompt);setNotice('Prompt copiado.');}catch{setNotice('No se pudo copiar automáticamente. Seleccioná el texto del prompt.');}};
 const control=field+' min-h-[44px]';
 if(draft)return <section className={surface+' space-y-4'} aria-label="Editor de ideas">
  <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" className={quiet} onClick={back} disabled={busy}><FiArrowLeft aria-hidden="true"/> {dirty&&confirm==='discard'?'Descartar cambios':'Mis ideas'}</button>{id&&<button type="button" className={quiet+' text-red-600 dark:text-red-300'} disabled={busy} onClick={del}><FiTrash2 aria-hidden="true"/>{confirm==='delete'?'Confirmar eliminar':'Eliminar'}</button>}</div>
  <h2 className="text-xl font-bold">{id?'Editar idea':'Nueva idea'}</h2>
  <form className="space-y-4" onSubmit={save}>
   <label className="block text-sm font-semibold">Título<input className={control+' mt-1'} required maxLength={IDEA_LIMITS.title} value={draft.title} onChange={e=>set('title',e.target.value)} disabled={busy} placeholder="Ej. Automatizar una tarea"/></label>
   <label className="block text-sm font-semibold">Mi idea<textarea className={control+' mt-1 resize-y leading-relaxed'} rows={5} required maxLength={IDEA_LIMITS.idea} value={draft.idea} onChange={e=>set('idea',e.target.value)} disabled={busy} placeholder="¿Qué se te ocurrió?"/></label>
   <div className="border-y border-slate-200 py-2 dark:border-slate-700">
    <button type="button" aria-expanded={contextOpen} onClick={()=>setContextOpen(v=>!v)} className={quiet+' w-full justify-between'}><span className="inline-flex items-center gap-2"><FiLink aria-hidden="true"/> Contexto y referencias</span><FiChevronRight className={contextOpen?'rotate-90':''} aria-hidden="true"/></button>
    {contextOpen&&<div className="space-y-3 pb-2">
     <label className="block text-sm font-medium">Enlace (opcional)<input type="url" className={control+' mt-1'} maxLength={IDEA_LIMITS.sourceUrl} value={draft.sourceUrl} onChange={e=>set('sourceUrl',e.target.value)} disabled={busy} placeholder="https://www.instagram.com/reel/…"/></label>
     <label className="block text-sm font-medium">Subtítulos / transcripción<textarea className={control+' mt-1 resize-y'} rows={6} maxLength={IDEA_LIMITS.transcript} value={draft.transcript} onChange={e=>set('transcript',e.target.value)} disabled={busy} placeholder="Pegá los CC de un reel, notas o extractos de otra fuente."/></label>
    </div>}
   </div>
   <div className="space-y-3">
    <h3 className="text-base font-bold">Convertir en prompt</h3>
    <label className="block text-sm font-medium">Destino<select className={control+' mt-1'} value={draft.target} disabled={busy} onChange={e=>set('target',e.target.value)}><option value="general">General</option><option value="chatgpt">ChatGPT</option><option value="claude-code">Claude Code</option><option value="codex">Codex</option></select></label>
    <button type="button" className={quiet+' border border-slate-200 dark:border-slate-600'} disabled={busy||!draft.title.trim()||!draft.idea.trim()} onClick={()=>{if(draft.prompt&&confirm!=='regenerate'){setConfirm('regenerate');return;}generate();}}><FiEdit3 aria-hidden="true"/>{confirm==='regenerate'?'Confirmar reemplazo':draft.prompt?'Regenerar prompt':'Preparar prompt'}</button>
    {draft.prompt&&<><label className="block text-sm font-medium">Prompt editable<textarea className={control+' mt-1 resize-y font-mono text-sm leading-relaxed'} rows={12} maxLength={IDEA_LIMITS.prompt} value={draft.prompt} disabled={busy} onChange={e=>set('prompt',e.target.value)}/></label><button type="button" className={quiet} onClick={copy}><FiCopy aria-hidden="true"/> Copiar prompt</button></>}
    <p className="text-xs text-slate-500 dark:text-slate-400">Se prepara en tu navegador. No se envía a una IA ni se descarga el reel.</p>
   </div>
   {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
   {notice&&<p role="status" className="text-sm text-slate-600 dark:text-slate-300">{notice}</p>}
   <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500 dark:text-slate-400">{busy?'Esperando confirmación…':dirty?'Cambios sin guardar':id?'Guardado':'Borrador'}</span><button type="submit" className={primary+' min-h-[44px]'} disabled={busy||!dirty||!draft.title.trim()||!draft.idea.trim()}>{busy?'Guardando…':'Guardar idea'}</button></div>
  </form>
 </section>;
 const visible=items.filter(item=>[item.title,item.idea,item.transcript].some(value=>String(value||'').toLocaleLowerCase('es-AR').includes(query.toLocaleLowerCase('es-AR').trim())));
 return <section className={surface+' space-y-3'} aria-label="Mis ideas">
  <div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">Mis ideas</h2><button type="button" className={primary+' min-h-[44px]'} disabled={loading} onClick={()=>open(null)}><FiPlus aria-hidden="true"/> Nueva idea</button></div>
  <div className="flex items-center gap-2"><input type="search" aria-label="Buscar ideas cargadas" placeholder="Buscar ideas…" value={query} onChange={e=>setQuery(e.target.value)} className={control+' flex-1'}/><button type="button" aria-label="Actualizar ideas" title="Actualizar ideas" className={quiet+' shrink-0'} disabled={loading} onClick={()=>fetchPage()}><FiRefreshCw aria-hidden="true"/></button></div>
  {loadError&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{loadError}</p>}
  {loading&&<p role="status" className="text-sm text-slate-500 dark:text-slate-400">Cargando ideas…</p>}
  {notice&&<p role="status" className="text-sm">{notice}</p>}
  {!loading&&!loadError&&!visible.length&&<p className="py-3 text-sm text-slate-500 dark:text-slate-400">{items.length?'No hay coincidencias.':'Guardá lo que te inspira, desde una idea rápida hasta los subtítulos de un reel.'}</p>}
  <div className="divide-y divide-slate-200 dark:divide-slate-700">{visible.map(item=><button type="button" key={item.id} disabled={loading} onClick={()=>open(item)} className="flex min-h-[64px] w-full min-w-0 items-center gap-3 rounded-lg py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><FiFileText className="shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true"/><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{item.title}</span><span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{item.prompt?'Prompt listo':'Idea'}{item.transcript?' · Con transcripción':''}</span></span><FiChevronRight className="shrink-0 text-slate-400" aria-hidden="true"/></button>)}</div>
  {more&&<button type="button" className={quiet} disabled={loading} onClick={()=>fetchPage(cursor)}>Cargar más ideas</button>}
 </section>;
}
