import React,{useEffect,useState} from 'react';
import {dailyQuoteDay,localDailyQuote} from '../utils/plannerDailyQuote';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {FaQuoteLeft,FaRegCopy} from 'react-icons/fa';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES} from './CollapsibleHeading';
import InfoTooltip from './InfoTooltip';
import useLitaPreference from '../shared/hooks/useLitaPreference';

export default function PlannerDailyQuote({uid,className,canRequest=true}){
 const [day,setDay]=useState(dailyQuoteDay);
 const [enabled,setEnabled]=useLitaPreference(uid,'quote');
 const [result,setResult]=useState(null),[loading,setLoading]=useState(false),[unavailable,setUnavailable]=useState(false);
 const [copyStatus,setCopyStatus]=useState('');
 useEffect(()=>{
   const tick=()=>setDay(dailyQuoteDay());
   const timer=setInterval(tick,60000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[]);
 useEffect(()=>{
   setResult(null);setUnavailable(false);setCopyStatus('');
   if(!enabled||!canRequest){setLoading(false);return undefined;}
   const controller=new AbortController();
   let active=true,poll,deadline;
   const load=async(attempt=0)=>{
     setLoading(true);
     try{
       const quote=await requestDailyQuote({uid,day,signal:controller.signal});
       if(!active)return;
       setResult(quote);
       if(quote.pending&&attempt<2)poll=setTimeout(()=>load(attempt+1),2500);
       else {clearTimeout(deadline);setLoading(false);}
     }catch{
       clearTimeout(deadline);
       if(active){setUnavailable(true);setLoading(false);}
     }
   };
   deadline=setTimeout(()=>{controller.abort();if(active){setUnavailable(true);setLoading(false);}},28000);
   load();
   return ()=>{active=false;clearTimeout(poll);clearTimeout(deadline);controller.abort();};
 },[uid,day,enabled,canRequest]);
 const quote=enabled&&canRequest&&result?.day===day?result:null;
 const text=quote?.text||localDailyQuote(day,uid);
 const toggle=e=>{
   const value=e.target.checked;
   setEnabled(value);setResult(null);setCopyStatus('');
 };
 const copy=async()=>{
   try{await navigator.clipboard.writeText(text);setCopyStatus('Copiada.');}
   catch{setCopyStatus('No se pudo copiar.');}
 };
 return <section className={className} aria-labelledby="daily-inspiration-heading">
   <div className="flex min-w-0 items-center justify-between gap-2">
     <h2 id="daily-inspiration-heading" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FaQuoteLeft className="shrink-0 text-xs" aria-hidden="true"/>Frase del día</h2>
     <button type="button" aria-label="Copiar frase" title="Copiar frase" onClick={copy} className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' shrink-0 justify-center'}><FaRegCopy aria-hidden="true"/><span className="text-xs">Copiar</span></button>
   </div>
   <p className="break-words text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-100 sm:text-xl">{text}</p>
   <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
     <p className="text-xs text-slate-500 dark:text-slate-400">{quote?.source==='ai'?'Personalizada por Lita':'Inspiración de LTC'}</p>
     <div className="flex min-w-0 items-center gap-1"><label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" className="h-4 w-4 shrink-0 accent-violet-600" checked={enabled} onChange={toggle}/>Personalizar con Lita</label><InfoTooltip compact label="Privacidad de la personalización" content="Lita recibe cantidades de hábitos, tareas y metas, no nombres, diario ni saldos. Esta opción personaliza la frase al abrir LTC. Para personalizar avisos con LTC cerrado, activalo en Preferencias → Notificaciones. Desactivar no borra frases guardadas." placement="bottom" isInteractive={false}/></div>
   </div>
   <span aria-live="polite" className="text-xs">{copyStatus}</span>
   {enabled&&canRequest&&loading&&<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Preparando tu frase…</p>}
   {enabled&&canRequest&&!loading&&(unavailable||quote?.pending)&&<p className="text-xs text-slate-500 dark:text-slate-400">Por ahora, una frase de LTC.</p>}
 </section>;
}
