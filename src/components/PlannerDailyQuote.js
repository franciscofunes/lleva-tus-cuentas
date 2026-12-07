import React,{useEffect,useRef,useState} from 'react';
import './PlannerDailyQuote.css';
import {dailyQuoteDay,readDisplayedDailyQuote,rememberDisplayedDailyQuote} from '../utils/plannerDailyQuote';
import {recommendedQuote,quoteByText,quoteSearchUrl} from '../utils/quoteCatalog';
import {watchQuoteFavorites,setQuoteFavorite} from '../services/quoteFavoritesService';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {FaQuoteLeft,FaRegCopy,FaHeart,FaRegHeart,FaExternalLinkAlt} from 'react-icons/fa';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES} from './CollapsibleHeading';
import useLitaPreference from '../shared/hooks/useLitaPreference';

export default function PlannerDailyQuote({uid,className,canRequest=true}){
 const [day,setDay]=useState(dailyQuoteDay);
 const [enabled]=useLitaPreference(uid,'quote');
 const [selection,setSelection]=useState(()=>({uid,day,entry:readDisplayedDailyQuote(day,uid)}));
 const [copyStatus,setCopyStatus]=useState('');
 const [favorites,setFavorites]=useState([]),[favoritesReady,setFavoritesReady]=useState(false);
 const [favoriteError,setFavoriteError]=useState(''),[savingFavorite,setSavingFavorite]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{
   let active=true;
   setFavorites([]);setFavoritesReady(false);setFavoriteError('');
   const unsubscribe=watchQuoteFavorites(uid,ids=>{if(active){setFavorites(ids);setFavoritesReady(true);setFavoriteError('');}},()=>{if(active){setFavoritesReady(true);setFavoriteError('No se pudieron cargar tus favoritos.');}});
   return ()=>{active=false;unsubscribe();};
 },[uid]);
 useEffect(()=>{
   const tick=()=>setDay(dailyQuoteDay());
   const timer=setInterval(tick,60000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[]);
 useEffect(()=>{
   setCopyStatus('');
   const cached=readDisplayedDailyQuote(day,uid);
   if(cached){setSelection({uid,day,entry:cached});return undefined;}
   if(enabled&&!canRequest)return undefined;
   const controller=new AbortController();
   let active=true,poll,deadline;
   const finish=entry=>{
     if(!active)return;
     active=false;clearTimeout(poll);clearTimeout(deadline);controller.abort();
     const chosen=rememberDisplayedDailyQuote(day,uid,entry);
     if(chosen)setSelection({uid,day,entry:chosen});
   };
   const fallback=()=>finish(recommendedQuote(day,uid));
   if(!enabled){fallback();return undefined;}
   const load=async(attempt=0)=>{
     try{
       const quote=await requestDailyQuote({uid,day,signal:controller.signal});
       if(!active)return;
       if(quote?.day===day&&!quote.pending){
         const entry=quoteByText(quote.text);
         if(entry){finish(entry);return;}
       }
       if(quote?.day===day&&quote.pending&&attempt<2){poll=setTimeout(()=>load(attempt+1),2500);return;}
       fallback();
     }catch{if(active)fallback();}
   };
   deadline=setTimeout(fallback,28000);
   load();
   return ()=>{active=false;clearTimeout(poll);clearTimeout(deadline);controller.abort();};
 },[uid,day,enabled,canRequest]);
 const entry=selection?.uid===uid&&selection?.day===day?selection.entry:null;
 const {text,author,reference,category,paraphrase}=entry||{};
 const liked=!!entry&&favorites.includes(entry.id);
 const favorite=async()=>{
   if(lock.current||!entry||!favoritesReady)return;
   lock.current=true;setSavingFavorite(true);setFavoriteError('');
   try{const ids=await setQuoteFavorite(uid,entry.id,!liked);setFavorites(ids);}
   catch{setFavoriteError('No se pudo guardar el cambio. Volvé a intentar.');}
   finally{lock.current=false;setSavingFavorite(false);}
 };
 const copy=async()=>{
   if(!entry)return;
   try{await navigator.clipboard.writeText(text+' — '+author);setCopyStatus('Copiada.');}
   catch{setCopyStatus('No se pudo copiar.');}
 };
 return <section className={className} aria-labelledby="daily-inspiration-heading">
   <div className="flex min-w-0 items-center justify-between gap-2">
     <h2 id="daily-inspiration-heading" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FaQuoteLeft className="shrink-0 text-xs" aria-hidden="true"/>Frase del día</h2>
     <div className="flex shrink-0 items-center gap-1">
       <button type="button" aria-label="Me gusta esta frase" aria-pressed={liked} title={liked?'Quitar me gusta':'Me gusta'} disabled={!entry||!favoritesReady||savingFavorite} onClick={favorite} className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-w-11 justify-center disabled:opacity-50 '+(liked?'text-rose-600 dark:text-rose-300':'text-slate-600 dark:text-slate-300')}>{liked?<FaHeart aria-hidden="true"/>:<FaRegHeart aria-hidden="true"/>}</button>
       <button type="button" aria-label="Copiar frase" title="Copiar frase" disabled={!entry} onClick={copy} className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-w-11 justify-center'}><FaRegCopy aria-hidden="true"/></button>
     </div>
   </div>
   {!entry?<div role="status" aria-label="Cargando frase del día" className="min-h-[112px] space-y-3 py-3"><div aria-hidden="true" className="h-5 w-11/12 rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700"/><div aria-hidden="true" className="h-5 w-3/4 rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700"/><div aria-hidden="true" className="mt-4 h-3 w-1/2 rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700"/></div>:<>
   <a href={quoteSearchUrl(text,author,reference)} target="_blank" rel="noopener noreferrer" aria-label={'Buscar en Google: '+text+' — '+author+' (abre otra pestaña)'} className="group block rounded-lg break-words font-serif text-xl font-medium italic leading-relaxed text-slate-900 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-100 dark:hover:text-violet-300 sm:text-2xl">
     <span key={entry.id} className="ltc-quote-ink">{(paraphrase?text:'“'+text+'”').split(/(\s+)/).map((part,i)=>/^\s+$/.test(part)?part:<span key={i} className="ltc-quote-word" style={{'--ink-delay':Math.min(i*24,480)+'ms'}}>{part}</span>)}</span> <FaExternalLinkAlt className="ml-1 inline h-3 w-3 align-baseline text-violet-700 dark:text-violet-300" aria-hidden="true"/>
   </a>
   <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{paraphrase?'Idea de ':'— '}{author} <span className="font-normal text-slate-600 dark:text-slate-300">· {category}</span></p>
   <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{reference}{paraphrase?'':' · Traducción al español'}</p></>}
   {favoriteError&&<p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{favoriteError}</p>}
   <span aria-live="polite" className="sr-only">{liked?'Frase guardada.':''}</span>
   <span aria-live="polite" className={copyStatus?'mt-1 block text-xs text-slate-600 dark:text-slate-300':'sr-only'}>{copyStatus}</span>
 </section>;
}
