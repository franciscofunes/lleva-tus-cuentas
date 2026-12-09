import React,{useEffect,useMemo,useRef,useState} from 'react';
import {FaRegCalendarCheck,FaSyncAlt} from 'react-icons/fa';
import GenericModal from './GenericModal';
import {loadPortfolioBulkCloseData,savePortfolioReconciliation,registerReconciliationTransaction} from '../services/portfolioService';
import {buildBulkCloseRows,sameBulkCloseRow,bulkCurrencyTotals} from '../utils/portfolioBulkClose';

const secondary='inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200';
const primary='inline-flex min-h-[44px] items-center justify-center rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50';
const monthLabel = month => new Date(month+'-01T12:00:00').toLocaleDateString('es-AR',{month:'long',year:'numeric'});
const money = (amount,currency) => new Intl.NumberFormat('es-AR',{maximumFractionDigits:6}).format(amount)+' '+(currency||'');
export default function PortfolioBulkClose({uid,onClose}) {
 const [data,setData]=useState(null),[loadError,setLoadError]=useState(false),[revision,setRevision]=useState(0);
 const [mode,setMode]=useState('close'),[month,setMonth]=useState('all'),[investment,setInvestment]=useState('all');
 const [selected,setSelected]=useState([]),[busy,setBusy]=useState(false),[progress,setProgress]=useState(null),[outcome,setOutcome]=useState(null);
 const lock=useRef(false),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 useEffect(()=>{
  let alive=true;setData(null);setLoadError(false);
  loadPortfolioBulkCloseData(uid).then(value=>{if(alive)setData(value);},()=>{if(alive)setLoadError(true);});
  return()=>{alive=false;};
 },[uid,revision]);
 const rows=useMemo(()=>data?buildBulkCloseRows(data):[],[data]);
 const modeRows=rows.filter(row=>row.status===mode);
 const months=[...new Set(modeRows.map(row=>row.month))];
 const investments=[...new Map(modeRows.map(row=>[row.position.id,row.position])).values()];
 const visible=modeRows.filter(row=>(month==='all'||row.month===month)&&(investment==='all'||row.position.id===investment));
 const picked=visible.filter(row=>selected.includes(row.id));
 const totals=bulkCurrencyTotals(picked);
 const allSelected=visible.length>0&&picked.length===visible.length;
 const selectAllRef=useRef(null);
 useEffect(()=>{if(selectAllRef.current)selectAllRef.current.indeterminate=picked.length>0&&!allSelected;},[picked.length,allSelected]);
 const showMonth=months.length>1||month!=='all';
 const showInvestment=investments.length>1||investment!=='all';
 const changeMode=value=>{setMode(value);setMonth('all');setInvestment('all');setSelected([]);setOutcome(null);};
 const refresh=()=>{setSelected([]);setOutcome(null);setMonth('all');setInvestment('all');setRevision(n=>n+1);};
 const close=()=>{if(!lock.current)onClose();};
 const submit=async()=>{
  if(lock.current||!picked.length||!data)return;
  lock.current=true;setBusy(true);setOutcome(null);setProgress({done:0,total:picked.length});
  const failed=[],succeeded=[];
  let latest;
  try{
   latest=await loadPortfolioBulkCloseData(uid);
   const fresh=new Map(buildBulkCloseRows(latest).map(row=>[row.id,row]));
   for(const row of picked){
    if(!active.current)break;
    try{
     const current=fresh.get(row.id);
     if(!sameBulkCloseRow(row,current))throw Error('Los datos cambiaron. Actualizá la lista.');
     if(mode==='close'){
      await savePortfolioReconciliation(uid,current.position,current.month,current.rows,{createOnly:true});
      latest={...latest,reconciliations:[...latest.reconciliations,{id:current.id,positionId:current.position.id,month:current.month,currency:current.currency,amount:current.amount,transactionId:null}]};
     }else{
      const result=await registerReconciliationTransaction(uid,current.reconciliation,{requireReviewedAmount:true});
      latest={...latest,reconciliations:latest.reconciliations.map(r=>r.id===current.id?{...r,transactionId:result.transactionId}:r)};
     }
     succeeded.push(row.id);
    }catch(error){
     failed.push({id:row.id,label:row.position.name+' · '+monthLabel(row.month),message:error?.message==='Los datos cambiaron. Actualizá la lista.'?'Los datos cambiaron. Actualizá la lista.':'No se pudo guardar. Revisá la conexión o actualizá la lista.'});
    }
    if(active.current)setProgress({done:succeeded.length+failed.length,total:picked.length});
   }
   if(active.current){
    // Preserve the reviewed rows for failures; never silently accept changed amounts.
    setData(previous=>({...previous,reconciliations:mode==='close'?[...previous.reconciliations,...latest.reconciliations.filter(r=>succeeded.includes(r.id))]:previous.reconciliations.map(r=>succeeded.includes(r.id)?latest.reconciliations.find(x=>x.id===r.id):r)}));
    setSelected(failed.map(row=>row.id));setOutcome({succeeded:succeeded.length,failed});
   }
  }catch{
   if(active.current)setOutcome({succeeded:0,failed:picked.map(row=>({id:row.id,label:row.position.name+' · '+monthLabel(row.month),message:'No se pudo verificar el estado en Firebase. Reintentá.'}))});
  }finally{lock.current=false;if(active.current){setBusy(false);setProgress(null);}}
 };
 return <GenericModal show dialogLabel="Cierre mensual masivo" compact closeDisabled={busy} closeModal={close} component={
  <div className="min-w-0 space-y-3 text-slate-900 dark:text-slate-50" data-testid="bulk-close-content">
   <div className="flex min-h-[44px] items-center gap-2 pr-14">
    <FaRegCalendarCheck className="shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true"/>
    <h2 className="min-w-0 text-lg font-bold leading-snug">Cierre mensual masivo</h2>
   </div>
   {loadError?<div className="space-y-2"><p role="alert">No se pudo cargar la información desde Firebase.</p><button type="button" className={secondary} onClick={refresh}>Reintentar</button></div>:!data?<p role="status" className="py-6 text-sm">Cargando cierres…</p>:<>
    <div role="group" aria-label="Operación" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
     {[['close','Cerrar meses'],['register','Registrar cierres']].map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={mode===id} className={'flex min-h-[44px] min-w-0 items-center justify-center rounded-lg px-2 py-2 text-center text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 '+(mode===id?'bg-white text-violet-700 shadow-sm dark:bg-violet-500/20 dark:text-violet-200':'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700')} onClick={()=>changeMode(id)}>{label}</button>)}
    </div>
    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{mode==='close'?'Consolida rendimientos verificados de meses terminados, sin modificar saldos ni crear transacciones.':'Registra cada cierre positivo como un ingreso, sin duplicados.'} Los FCI/NAV no se incluyen.</p>
    {(showMonth||showInvestment)&&<div className={'grid min-w-0 gap-2 '+(showMonth&&showInvestment?'grid-cols-2':'grid-cols-1')}>
     {showMonth&&<label className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-300">Mes<select className="portfolio-input mt-1 w-full min-w-0" disabled={busy} value={month} onChange={e=>{setMonth(e.target.value);setSelected([]);}}><option value="all">Todos los meses</option>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>}
     {showInvestment&&<label className="min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-300">Inversión<select className="portfolio-input mt-1 w-full min-w-0" disabled={busy} value={investment} onChange={e=>{setInvestment(e.target.value);setSelected([]);}}><option value="all">Todas las inversiones</option>{investments.map(p=><option key={p.id} value={p.id}>{p.name} · {p.institution}</option>)}</select></label>}
    </div>}
    <div className="flex min-h-[44px] items-center justify-between gap-2">
     {visible.length>1?<label className="flex min-h-[44px] min-w-0 items-center gap-2 text-sm font-semibold"><input ref={selectAllRef} type="checkbox" className="h-4 w-4 shrink-0 accent-violet-600 focus-visible:ring-2 focus-visible:ring-violet-500" checked={allSelected} disabled={busy} onChange={()=>setSelected(allSelected?[]:visible.map(row=>row.id))}/>Seleccionar todos ({visible.length})</label>:<p className="text-sm font-semibold">{visible.length===1?'1 cierre pendiente':'Sin cierres pendientes'}</p>}
     <button type="button" aria-label="Actualizar lista" title="Actualizar lista" className={secondary+' h-11 w-11 shrink-0 px-0'} disabled={busy} onClick={refresh}><FaSyncAlt aria-hidden="true"/></button>
    </div>
    {!visible.length&&<p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">No hay cierres pendientes para estos filtros.</p>}
    <div className="space-y-2">{visible.map(row=><label key={row.id} className={'flex min-h-[44px] min-w-0 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors '+(selected.includes(row.id)?'border-violet-500 bg-violet-50 dark:bg-violet-500/10':'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60')}>
     <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-violet-600 focus-visible:ring-2 focus-visible:ring-violet-500" checked={selected.includes(row.id)} disabled={busy} onChange={()=>setSelected(old=>old.includes(row.id)?old.filter(id=>id!==row.id):[...old,row.id])}/>
     <span className="min-w-0 flex-1">
      <span className="block break-words text-sm font-semibold leading-snug">{row.position.name}</span>
      <span className="mt-0.5 block break-words text-xs text-slate-600 dark:text-slate-300">{row.position.institution} · {monthLabel(row.month)}</span>
      <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
       <span className="text-xs text-slate-600 dark:text-slate-300">{mode==='close'?row.rows.length+(row.rows.length===1?' rendimiento verificado':' rendimientos verificados'):'Cierre guardado'}</span>
       <span className="max-w-full break-words text-sm font-bold tabular-nums">{money(row.amount,row.currency)}</span>
      </span>
     </span>
    </label>)}</div>
    {outcome&&<div role="status" className="space-y-1 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><p className="font-semibold">{outcome.succeeded} completados · {outcome.failed.length} pendientes</p>{outcome.failed.map(row=><p key={row.id} className="break-words text-rose-700 dark:text-rose-300">{row.label}: {row.message}</p>)}{mode==='close'&&outcome.succeeded>0&&<button className={secondary} type="button" disabled={busy} onClick={()=>changeMode('register')}>Ver cierres para registrar</button>}</div>}
    {visible.length>0&&<div className="sticky bottom-0 space-y-2 border-t border-slate-200 bg-white pt-3 dark:border-slate-700 dark:bg-slate-900" data-testid="bulk-close-actions">
     <div className="flex flex-wrap items-baseline justify-between gap-2"><p aria-live="polite" className="text-xs font-semibold text-slate-600 dark:text-slate-300">{picked.length?picked.length+(picked.length===1?' cierre seleccionado':' cierres seleccionados'):'Seleccioná los cierres'}</p><div className="flex flex-wrap gap-x-3 gap-y-1 text-sm font-bold tabular-nums">{Object.entries(totals).map(([currency,amount])=><span key={currency} className="break-all">{money(amount,currency)}</span>)}</div></div>
     {progress&&<p role="status" className="text-sm">Procesando {progress.done} de {progress.total}…</p>}
     <button type="button" className={primary+' w-full'} disabled={busy||!picked.length} onClick={submit}>{busy?'Guardando…':!picked.length?'Seleccioná un cierre':(mode==='close'?'Cerrar ':'Registrar ')+picked.length+' '+(picked.length===1?'mes':'meses')}</button>
    </div>}
   </>}
  </div>
 }/>;
}
