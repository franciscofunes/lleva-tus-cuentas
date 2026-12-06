import React,{useEffect,useRef,useState} from 'react';
import {dailyQuoteDay,stableDailyQuote} from '../utils/plannerDailyQuote';
import {recommendedQuote,quoteByText,quoteSearchUrl} from '../utils/quoteCatalog';
import {watchQuoteFavorites,setQuoteFavorite} from '../services/quoteFavoritesService';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {FaQuoteLeft,FaRegCopy,FaHeart,FaRegHeart,FaExternalLinkAlt} from 'react-icons/fa';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES} from './CollapsibleHeading';
import InfoTooltip from './InfoTooltip';
import useLitaPreference from '../shared/hooks/useLitaPreference';

export default function PlannerDailyQuote({uid,className,canRequest=true}){
 const [day,setDay]=useState(dailyQuoteDay);
 const [enabled,setEnabled]=useLitaPreference(uid,'quote');
 const [result,setResult]=useState(null),[loading,setLoading]=useState(false),[unavailable,setUnavailable]=useState(false);
 const [copyStatus,setCopyStatus]=useState('');
 const [favorites,setFavorites]=useState([]),[favoritesReady,setFavoritesReady]=useState(false);
 const [favoriteError,setFavoriteError]=useState(''),[savingFavorite,setSavingFavorite]=useState(false);
 const lock=useRef(false);
 const [localChoice,setLocalChoice]=useState(null);
 useEffect(()=>{
   let active=true;
   setFavorites([]);setFavoritesReady(false);setFavoriteError('');
   const unsubscribe=watchQuoteFavorites(uid,ids=>{if(active){setFavorites(ids);setFavoritesReady(true);setFavoriteError('');}},()=>{if(active){setFavoritesReady(true);setFavoriteError('No se pudieron cargar tus favoritos.');}});
   return ()=>{active=false;unsubscribe();};
 },[uid]);
 useEffect(()=>{
   if(favoritesReady)setLocalChoice(old=>old?.uid===uid&&old?.day===day?old:{uid,day,entry:stableDailyQuote(day,uid,favorites)});
 },[uid,day,favoritesReady,favorites]);
 useEffect(()=>{
   const tick=()=>setDay(dailyQuoteDay());
   const timer=setInterval(tick,60000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[]);
 useEffect(()=>{
   setResult(null);setUnavailable(false);setCopyStatus('');
   if(!enabled||!canRequest||!favoritesReady){setLoading(false);return undefined;}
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
 },[uid,day,enabled,canRequest,favoritesReady]);
 const quote=enabled&&canRequest&&result?.day===day?result:null;
 const serverEntry=quote&&!quote.pending?quoteByText(quote.text):null;
 const entry=serverEntry||(localChoice?.day===day&&localChoice?.uid===uid?localChoice.entry:recommendedQuote(day,uid));
 const {text,author,reference,category,paraphrase}=entry;
 const liked=favorites.includes(entry.id);
 const favorite=async()=>{
   if(lock.current||!favoritesReady)return;
   lock.current=true;setSavingFavorite(true);setFavoriteError('');
   try{const ids=await setQuoteFavorite(uid,entry.id,!liked);setFavorites(ids);}
   catch{setFavoriteError('No se pudo guardar el cambio. Volvé a intentar.');}
   finally{lock.current=false;setSavingFavorite(false);}
 };
 const toggle=e=>{
   const value=e.target.checked;
   setEnabled(value);setResult(null);setCopyStatus('');
 };
 const copy=async()=>{
   try{await navigator.clipboard.writeText(text+' — '+author);setCopyStatus('Copiada.');}
   catch{setCopyStatus('No se pudo copiar.');}
 };
 return <section className={className} aria-labelledby="daily-inspiration-heading">
   <div className="flex min-w-0 items-center justify-between gap-2">
     <h2 id="daily-inspiration-heading" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FaQuoteLeft className="shrink-0 text-xs" aria-hidden="true"/>Frase del día</h2>
     <div className="flex shrink-0 items-center gap-1">
       <button type="button" aria-label="Me gusta esta frase" aria-pressed={liked} title={liked?'Quitar me gusta':'Me gusta'} disabled={!favoritesReady||savingFavorite} onClick={favorite} className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-w-11 justify-center disabled:opacity-50 '+(liked?'text-rose-600 dark:text-rose-300':'text-slate-600 dark:text-slate-300')}>{liked?<FaHeart aria-hidden="true"/>:<FaRegHeart aria-hidden="true"/>}</button>
       <button type="button" aria-label="Copiar frase" title="Copiar frase" onClick={copy} className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-w-11 justify-center'}><FaRegCopy aria-hidden="true"/></button>
     </div>
   </div>
   <a href={quoteSearchUrl(text,author,reference)} target="_blank" rel="noopener noreferrer" aria-label={'Buscar en Google: '+text+' — '+author+' (abre otra pestaña)'} className="group block rounded-lg break-words text-lg font-semibold leading-relaxed text-slate-900 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-100 dark:hover:text-violet-300 sm:text-xl">
     {paraphrase?text:'“'+text+'”'} <FaExternalLinkAlt className="ml-1 inline h-3 w-3 align-baseline text-violet-700 dark:text-violet-300" aria-hidden="true"/>
   </a>
   <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{paraphrase?'Idea de ':'— '}{author} <span className="font-normal text-slate-600 dark:text-slate-300">· {category}</span></p>
   <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{reference}{paraphrase?'':' · Traducción al español'}</p>
   <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Tocá la frase para explorar su contexto en Google.</p>
   {liked&&<p className="mt-1 text-xs text-rose-700 dark:text-rose-300" role="status">Guardada. Tendremos en cuenta tus gustos para las próximas frases.</p>}
   {favoriteError&&<p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{favoriteError}</p>
   <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
     <p className="text-xs text-slate-500 dark:text-slate-400">{serverEntry?'Selección de Lita':'Inspiración de LTC'}</p>
     <div className="flex min-w-0 items-center gap-1"><label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" className="h-4 w-4 shrink-0 accent-violet-600" checked={enabled} onChange={toggle}/>Personalizar con Lita</label><InfoTooltip compact label="Privacidad de la personalización" content="Tus me gusta orientan las próximas frases. Lita selecciona citas del catálogo sin usar tu diario, tareas ni saldos. Para personalizar avisos con LTC cerrado, activalo en Preferencias → Notificaciones. Desactivar no borra tus favoritos." placement="bottom" isInteractive={false}/></div>
   </div>
   <span aria-live="polite" className="text-xs">{copyStatus}</span>
   {enabled&&canRequest&&loading&&<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Preparando tu frase…</p>}
   {enabled&&canRequest&&!loading&&(unavailable||quote?.pending)&&<p className="text-xs text-slate-500 dark:text-slate-400">Por ahora, una frase de LTC.</p>}
 </section>;
}
