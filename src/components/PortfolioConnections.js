import React,{useEffect,useRef,useState} from 'react';
import {portfolioConnectionRequest} from '../services/portfolioConnectionsService';

const read='portfolio:read',amounts='portfolio:amounts',names='portfolio:names',history='portfolio:history';
const scopeLabels={[read]:'Posiciones y tasas',[amounts]:'Importes reales',[names]:'Nombres de instituciones',[history]:'Historial de movimientos'};
const button='min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600';
const muted='text-xs leading-relaxed text-slate-600 dark:text-slate-300';
function ConnectionEditor({row,onSave,disabled,hideValues}){
 const [includeAmounts,setAmounts]=useState(false);
 const [includeNames,setNames]=useState(false);
 const [includeHistory,setHistory]=useState(false);
 const [confirmed,setConfirmed]=useState(false);
 const [editing,setEditing]=useState(false);
 const close=()=>{setEditing(false);setConfirmed(false);setAmounts(false);setNames(false);setHistory(false);};
 return <div className='min-w-0 space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700'>
  <div className='flex flex-wrap items-start justify-between gap-2'><div className='min-w-0'><p className='break-all text-sm font-semibold'>{row.clientId}</p><p className={muted}>{row.active?'Autorización activa':'Sin autorización'}</p></div>{row.active&&<button type='button' className={button+' text-rose-700 dark:text-rose-300'} disabled={disabled} onClick={()=>{close();onSave({action:'revoke',clientId:row.clientId});}}>Revocar</button>}</div>
  {row.active&&<p className={muted}>{row.scopes.map(s=>scopeLabels[s]).filter(Boolean).join(' · ')} · vence {new Date(row.expiresAt*1000).toLocaleDateString('es-AR')}</p>}
  {!editing?<button type='button' className={button} disabled={disabled||hideValues} onClick={()=>setEditing(true)}>{row.active?'Cambiar permisos':'Autorizar cliente'}</button>:<fieldset disabled={disabled||hideValues} className='space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700'>
   <legend className='text-sm font-semibold'>Permisos de solo lectura</legend>
   <label className='flex min-h-[44px] items-center gap-2 text-sm'><input type='checkbox' checked disabled/> Posiciones y tasas</label>
   <label className='flex min-h-[44px] items-center gap-2 text-sm'><input type='checkbox' checked={includeAmounts} onChange={e=>{setAmounts(e.target.checked);if(!e.target.checked)setHistory(false);setConfirmed(false);}}/> Saldos e importes reales</label>
   <label className='flex min-h-[44px] items-center gap-2 text-sm'><input type='checkbox' checked={includeNames} onChange={e=>{setNames(e.target.checked);setConfirmed(false);}}/> Nombres de instituciones</label>
   <label className='flex min-h-[44px] items-center gap-2 text-sm'><input type='checkbox' checked={includeHistory} disabled={!includeAmounts} onChange={e=>{setHistory(e.target.checked);setConfirmed(false);}}/> Historial de movimientos y conciliación</label>
   <p className={muted}>El historial incluye fechas, saldos y movimientos registrados. Requiere habilitar importes reales; no incluye notas ni identificadores bancarios.</p>
   <p className={muted}>Válido durante 30 días. Cambiar permisos invalida tokens anteriores; el proveedor deberá emitir uno nuevo. El cliente puede conservar datos ya recibidos.</p>
   <label className='flex min-h-[44px] items-center gap-2 text-sm'><input type='checkbox' checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Confirmo que autorizo este cliente con estos permisos.</label>
   <div className='flex flex-wrap gap-2'><button type='button' className={button+' bg-violet-600 text-white'} disabled={!confirmed||disabled||hideValues} onClick={()=>{const scopes=[read,...(includeAmounts?[amounts]:[]),...(includeNames?[names]:[]),...(includeAmounts&&includeHistory?[history]:[])];close();onSave({action:'authorize',clientId:row.clientId,scopes,confirmed:true});}}>Confirmar autorización</button><button type='button' className={button} onClick={close}>Cancelar</button></div>
  </fieldset>}
 </div>;
}
export default function PortfolioConnections({hideValues=false}){
 const [status,setStatus]=useState('loading'),[connections,setConnections]=useState([]),[remote,setRemote]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const current=useRef(null);
 const request=async(action)=>{
  current.current?.abort();const controller=new AbortController();current.current=controller;
  setBusy(true);setError('');
  try{
   const data=await portfolioConnectionRequest(action,{signal:controller.signal});
   if(controller.signal.aborted)return;
   if(!data.available){setStatus('disabled');setConnections([]);setRemote(false);return;}
   if(action.action==='list'){
    if(!Array.isArray(data.connections))throw Error('Respuesta inválida.');
    setConnections(data.connections);setRemote(data.remoteEnabled===true);setStatus('ready');
   }else if(data.connection){
    setConnections(old=>old.map(row=>row.clientId===data.connection.clientId?data.connection:row));
   }else throw Error('Respuesta inválida.');
  }catch(e){if(!controller.signal.aborted){setError(e.message||'No se pudo gestionar la conexión.');if(action.action==='list')setStatus('error');}}
  finally{if(!controller.signal.aborted)setBusy(false);}
 };
 useEffect(()=>{request({action:'list'});return()=>current.current?.abort();},[]);
 return <div className='min-w-0 space-y-3' data-testid='portfolio-ai-connections'>
  <p className='text-sm'>Gestioná permisos de lectura de asistentes externos registrados. Ninguno puede realizar transferencias ni modificar inversiones.</p>
  {status==='loading'&&<p role='status' className={muted}>Consultando conexiones…</p>}
  {status==='disabled'&&<p role='status' className={muted}>Las conexiones remotas todavía no están habilitadas. Podés seguir usando Exportar para otras IA y MCP local.</p>}
  {error&&<p role='alert' className='text-sm text-amber-800 dark:text-amber-200'>{error}</p>}
  {status!=='loading'&&<button type='button' className={button} disabled={busy} onClick={()=>request({action:'list'})}>Actualizar conexiones</button>}
  {status==='ready'&&<>
   <p className={muted}>{remote?'El servidor remoto está configurado; el cliente necesita además autorización OAuth.':'El acceso remoto permanece deshabilitado. Autorizar aquí no conecta automáticamente un asistente.'}</p>
   {hideValues&&<p className={muted}>Modo privacidad activo: podés revocar conexiones, pero no conceder permisos nuevos hasta mostrar valores.</p>}
   {connections.map(row=><ConnectionEditor key={row.clientId} row={row} disabled={busy} hideValues={hideValues} onSave={request}/>)}
   {!connections.length&&<p className={muted}>No hay clientes registrados.</p>}
  </>}
  <p className={muted}>Revocar impide futuras consultas a LTC; no elimina información que el asistente ya recibió. No se almacenan tokens OAuth en esta pantalla.</p>
 </div>;
}
