import React,{useEffect,useState} from 'react';
import {dailyQuoteDay,localDailyQuote} from '../utils/plannerDailyQuote';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {CollapsibleHeading,FINANCIAL_RECORD_DISCLOSURE_STYLES} from './CollapsibleHeading';
import InfoTooltip from './InfoTooltip';

const prefKey=uid=>'ltc:quote-personalize:'+uid;
function initialPreference(uid){try{return localStorage.getItem(prefKey(uid))==='yes';}catch{return false;}}
export default function PlannerDailyQuote({uid,className}){
 const [day,setDay]=useState(dailyQuoteDay);
 const [enabled,setEnabled]=useState(()=>initialPreference(uid));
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
   if(!enabled){setLoading(false);return undefined;}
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
 },[uid,day,enabled]);
 const quote=enabled&&result?.day===day?result:null;
 const text=quote?.text||localDailyQuote(day,uid);
 const toggle=e=>{
   const value=e.target.checked;
   setEnabled(value);setResult(null);setCopyStatus('');
   try{localStorage.setItem(prefKey(uid),value?'yes':'no');}catch{}
 };
 const copy=async()=>{
   try{await navigator.clipboard.writeText(text);setCopyStatus('Copiada.');}
   catch{setCopyStatus('No se pudo copiar.');}
 };
 return <section className={className}>
   <div className="flex flex-wrap items-center justify-between gap-2">
     <CollapsibleHeading title="Frase del día"/>
     {quote?.source==='ai'&&<span className="text-xs text-purple-600 dark:text-purple-300">Por Lita</span>}
   </div>
   <p className="mt-3 break-words text-lg font-semibold leading-relaxed text-slate-900 dark:text-white">{text}</p>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">{quote?.source==='ai'?'Inspiración personalizada': 'Inspiración de LTC'} · {day}</p>
   <div className="mt-3 flex flex-wrap items-center gap-3">
     <button type="button" onClick={copy} className={FINANCIAL_RECORD_DISCLOSURE_STYLES}>Copiar frase</button>
     <span aria-live="polite" className="text-xs">{copyStatus}</span>
   </div>
   <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200 pt-2 dark:border-slate-700"><label className="flex min-h-11 flex-1 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={enabled} onChange={toggle}/>Personalizar con Lita</label><InfoTooltip compact label="Privacidad de la personalización" content="Lita recibe cantidades de hábitos, tareas y metas, no nombres, diario ni saldos. Esta opción personaliza la frase al abrir LTC. Para personalizar avisos con LTC cerrado, activalo en Preferencias → Notificaciones. Desactivar no borra frases guardadas." placement="top" isInteractive={false}/></div>{!enabled&&<p className="text-xs text-slate-500 dark:text-slate-400">Usa conteos de tu actividad para generar la frase.</p>}
   {enabled&&loading&&<p role="status" className="mt-2 text-xs">Buscando tu inspiración de hoy…</p>}
   {enabled&&!loading&&(unavailable||quote?.pending)&&<p className="mt-2 text-xs text-slate-500 dark:text-slate-300">La frase personalizada no está disponible ahora; podés seguir con la inspiración local.</p>}
 </section>;
}
