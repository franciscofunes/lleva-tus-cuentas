import React,{useEffect,useMemo,useRef,useState} from 'react';
import {FaRegCalendarCheck} from 'react-icons/fa';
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
 return <GenericModal show dialogLabel="Cierre mensual masivo" mobileFullScreen closeModal={close} component={
  <div className="min-w-0 space-y-4 text-slate-900 dark:text-slate-50">
   <div className="pr-10"><div className="mb-2 flex items-center gap-2 text-violet-700 dark:text-violet-300"><FaRegCalendarCheck aria-hidden="true"/><span className="text-xs font-semibold uppercase tracking-wide">Portfolio</span></div><h2 className="text-xl font-bold">Cierre mensual masivo</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Seleccioná inversiones y meses para consolidar rendimientos ya verificados.</p></div>
   {loadError?<div className="space-y-2"><p role="alert">No se pudo cargar la información desde Firebase.</p><button type="button" className={secondary} onClick={refresh}>Reintentar</button></div>:!data?<p role="status" className="py-6 text-sm">Cargando cierres…</p>:<>
    <div role="group" aria-label="Operación" className="grid grid-cols-2 gap-2">{[['close','Cerrar meses'],['register','Registrar cierres']].map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={mode===id} className={mode===id?primary:secondary} onClick={()=>changeMode(id)}>{label}</button>)}</div>
    <p className="text-xs text-slate-600 dark:text-slate-300">{mode==='close'?'Solo meses terminados con rendimientos clasificados. No modifica saldos ni crea transacciones.':'Registra solo cierres positivos ya guardados. Cada cierre crea su propio ingreso, sin duplicados.'} Los FCI/NAV no se incluyen.</p>
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
     <label className="min-w-0 text-sm font-semibold">Mes<select className="portfolio-input mt-1" disabled={busy} value={month} onChange={e=>{setMonth(e.target.value);setSelected([]);}}><option value="all">Todos los meses</option>{months.map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
     <label className="min-w-0 text-sm font-semibold">Inversión<select className="portfolio-input mt-1" disabled={busy} value={investment} onChange={e=>{setInvestment(e.target.value);setSelected([]);}}><option value="all">Todas las inversiones</option>{investments.map(p=><option key={p.id} value={p.id}>{p.name} · {p.institution}</option>)}</select></label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={allSelected} disabled={busy||!visible.length} onChange={()=>setSelected(allSelected?[]:visible.map(row=>row.id))}/>Seleccionar todos ({visible.length})</label><button type="button" className={secondary} disabled={busy} onClick={refresh}>Actualizar lista</button></div>
    {!visible.length&&<p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">No hay cierres pendientes para estos filtros.</p>}
    <div className="space-y-2">{visible.map(row=><label key={row.id} className="flex min-h-[44px] min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70">
     <input type="checkbox" className="mt-1 shrink-0" checked={selected.includes(row.id)} disabled={busy} onChange={()=>setSelected(old=>old.includes(row.id)?old.filter(id=>id!==row.id):[...old,row.id])}/>
     <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{row.position.name}</span><span className="block break-words text-xs text-slate-600 dark:text-slate-300">{row.position.institution} · {monthLabel(row.month)}</span><span className="mt-1 block break-words text-sm font-semibold tabular-nums">{money(row.amount,row.currency)}</span><span className="block text-xs text-slate-600 dark:text-slate-300">{mode==='close'?row.rows.length+' rendimientos verificados':'Cierre guardado'}</span></span>
    </label>)}</div>
    {outcome&&<div role="status" className="space-y-1 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"><p className="font-semibold">{outcome.succeeded} completados · {outcome.failed.length} pendientes</p>{outcome.failed.map(row=><p key={row.id} className="break-words text-rose-700 dark:text-rose-300">{row.label}: {row.message}</p>)}{mode==='close'&&outcome.succeeded>0&&<button className={secondary} type="button" onClick={()=>changeMode('register')}>Ver cierres para registrar</button>}</div>}
    <div className="sticky bottom-0 space-y-2 border-t border-slate-200 bg-white/95 py-3 dark:border-slate-700 dark:bg-slate-900/95">
     <p aria-live="polite" className="text-sm font-semibold">{picked.length} seleccionados</p>
     <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">{Object.entries(totals).map(([currency,amount])=><span key={currency}>{money(amount,currency)}</span>)}</div>
     {progress&&<p role="status" className="text-sm">Procesando {progress.done} de {progress.total}…</p>}
     <div className="grid grid-cols-2 gap-2"><button type="button" className={secondary} disabled={busy} onClick={close}>Cerrar ventana</button><button type="button" className={primary} disabled={busy||!picked.length} onClick={submit}>{busy?'Guardando…':(mode==='close'?'Cerrar ':'Registrar ')+picked.length+' '+(picked.length===1?'mes':'meses')}</button></div>
    </div>
   </>}
  </div>
 }/>;
}
