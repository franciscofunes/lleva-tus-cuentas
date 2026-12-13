import React,{useEffect,useRef,useState} from 'react';
import {useSelector} from 'react-redux';
import {Link,useLocation} from 'react-router-dom';
import {readOAuthChallenge,verifiedOAuthRedirect} from '../utils/portfolioOAuthChallenge';
import {portfolioOAuthRequest} from '../services/portfolioOAuthService';
const labels={'portfolio:read':'Posiciones y tasas registradas','portfolio:amounts':'Saldos e importes reales','portfolio:names':'Nombres de instituciones','portfolio:history':'Historial de movimientos y conciliación (fechas, saldos y movimientos)'};
const button='min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600';
function ChallengeReview({request,uid}){
 const [view,setView]=useState(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const controller=useRef(null);
 useEffect(()=>{
  const c=new AbortController();controller.current=c;
  portfolioOAuthRequest({...request,action:'inspect'},{signal:c.signal}).then(data=>{
   if(c.signal.aborted)return;
   if(data.phase!==request.phase||typeof data.clientId!=='string'||!Array.isArray(data.scopes)||!data.scopes.includes('portfolio:read')||(data.scopes.includes('portfolio:history')&&!data.scopes.includes('portfolio:amounts'))||data.scopes.some(s=>!Object.prototype.hasOwnProperty.call(labels,s)))throw Error('Solicitud inválida.');
   setView(data);
  }).catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setBusy(false);});
  return()=>{controller.current?.abort();};
 },[request.phase,request.challenge,uid]); // eslint-disable-line react-hooks/exhaustive-deps
 const decide=async action=>{
  if(!view||busy||(action==='accept'&&!confirmed))return;
  controller.current?.abort();const c=new AbortController();controller.current=c;
  setBusy(true);setError('');
  try{
   const result=await portfolioOAuthRequest({...request,action,...(action==='accept'?{confirmed:true}:{})},{signal:c.signal});
   if(!c.signal.aborted)window.location.replace(verifiedOAuthRedirect(result));
  }catch(e){if(!c.signal.aborted){setError(e.message);setBusy(false);setConfirmed(false);}}
 };
 return <>
  {busy&&<p role='status' className='text-sm'>Validando solicitud…</p>}
  {error&&<p role='alert' className='text-sm text-amber-800 dark:text-amber-200'>{error}</p>}
  {view&&<>
   <div className='rounded-xl border border-slate-200 p-3 dark:border-slate-700'><p className='text-xs text-slate-600 dark:text-slate-300'>Cliente registrado</p><p className='break-all font-semibold'>{view.clientId}</p></div>
   <h2 className='font-semibold text-sm'>Permisos solicitados</h2>
   <ul className='space-y-2 text-sm'>{view.scopes.map(s=><li key={s}>{labels[s]}</li>)}</ul>
   <p className='text-xs leading-relaxed text-slate-600 dark:text-slate-300'>Solo lectura. No puede modificar inversiones ni registrar transacciones. Los permisos deben estar previamente autorizados en Portfolio → Integraciones IA. Revocar evita futuras lecturas, no borra datos ya recibidos.</p>
   <label className='flex min-h-[44px] items-center gap-3 text-sm'><input type='checkbox' checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> {request.phase==='login'?'Confirmo que quiero identificarme con esta cuenta de LTC.':'Confirmo que autorizo los permisos solicitados por este cliente.'}</label>
   <button type='button' disabled={busy||!confirmed} className={button+' w-full bg-violet-600 text-white'} onClick={()=>decide('accept')}>{request.phase==='login'?'Continuar con mi cuenta':'Autorizar acceso'}</button>
   <button type='button' disabled={busy} className={button+' w-full'} onClick={()=>decide('reject')}>Rechazar solicitud</button>
  </>}
 </>;
}
export default function PortfolioOAuthConsent(){
 const location=useLocation(),uid=useSelector(state=>state.auth.user?.uid);
 const request=readOAuthChallenge(location.search,location.hash);
 return <main className='min-h-[calc(100dvh-4.5rem)] bg-slate-50 px-4 py-8 text-slate-900 dark:bg-gray-900 dark:text-slate-100'>
  <section className='mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800'>
   <p className='text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300'>LTC · Integraciones IA</p>
   <h1 className='text-xl font-bold'>{request?.phase==='login'?'Vincular tu cuenta':'Autorizar conexión externa'}</h1>
   {request&&uid?<ChallengeReview key={uid+':'+request.phase+':'+request.challenge} request={request} uid={uid}/>:<p role='alert' className='text-sm'>Solicitud incompleta o inválida. Reiniciá la conexión desde el asistente.</p>}
   <Link to='/portfolio' replace className='inline-flex min-h-[44px] items-center text-sm font-semibold text-violet-700 underline dark:text-violet-300'>Volver a Portfolio sin autorizar</Link>
  </section>
 </main>;
}
