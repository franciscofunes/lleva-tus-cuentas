import React,{useEffect,useRef,useState} from 'react';
import './PlannerDailyQuote.css';
import {dailyQuoteDay,stableDailyQuote} from '../utils/plannerDailyQuote';
import {recommendedQuote,quoteByText,quoteSearchUrl} from '../utils/quoteCatalog';
import {watchQuoteFavorites,setQuoteFavorite} from '../services/quoteFavoritesService';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {FaQuoteLeft,FaRegCopy,FaHeart,FaRegHeart,FaExternalLinkAlt} from 'react-icons/fa';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES} from './CollapsibleHeading';
import useLitaPreference from '../shared/hooks/useLitaPreference';

export default function PlannerDailyQuote({uid,className,canRequest=true}){
 const [day,setDay]=useState(dailyQuoteDay);
 const [enabled]=useLitaPreference(uid,'quote');
 const [result,setResult]=useState(null);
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
   if(favoritesReady)setLocalChoice(old=>old?.uid===uid&&old?.day===day?old:{uid,day,entry:stableDailyQuote(day,uid,enabled?favorites:[])});
 },[uid,day,favoritesReady,favorites,enabled]);
 useEffect(()=>{
   const tick=()=>setDay(dailyQuoteDay());
   const timer=setInterval(tick,60000);
   document.addEventListener('visibilitychange',tick);
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
 },[]);
 useEffect(()=>{
   setResult(null);setCopyStatus('');
   if(!enabled||!canRequest||!favoritesReady)return undefined;
   const controller=new AbortController();
   let active=true,poll,deadline;
   const load=async(attempt=0)=>{
     try{
       const quote=await requestDailyQuote({uid,day,signal:controller.signal});
       if(!active)return;
       setResult(quote);
       if(quote.pending&&attempt<2)poll=setTimeout(()=>load(attempt+1),2500);
       else clearTimeout(deadline);
     }catch{
       clearTimeout(deadline);
     }
   };
   deadline=setTimeout(()=>{active=false;clearTimeout(poll);controller.abort();},28000);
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
   <a href={quoteSearchUrl(text,author,reference)} target="_blank" rel="noopener noreferrer" aria-label={'Buscar en Google: '+text+' — '+author+' (abre otra pestaña)'} className="group block rounded-lg break-words font-serif text-xl font-medium italic leading-relaxed text-slate-900 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-100 dark:hover:text-violet-300 sm:text-2xl">
     <span key={entry.id} className="ltc-quote-ink">{(paraphrase?text:'“'+text+'”').split(/(\s+)/).map((part,i)=>/^\s+$/.test(part)?part:<span key={i} className="ltc-quote-word" style={{'--ink-delay':Math.min(i*24,480)+'ms'}}>{part}</span>)}</span> <FaExternalLinkAlt className="ml-1 inline h-3 w-3 align-baseline text-violet-700 dark:text-violet-300" aria-hidden="true"/>
   </a>
   <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{paraphrase?'Idea de ':'— '}{author} <span className="font-normal text-slate-600 dark:text-slate-300">· {category}</span></p>
   <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">{reference}{paraphrase?'':' · Traducción al español'}</p>
   {favoriteError&&<p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{favoriteError}</p>}
   <span aria-live="polite" className="sr-only">{liked?'Frase guardada.':''}</span>
   <span aria-live="polite" className={copyStatus?'mt-1 block text-xs text-slate-600 dark:text-slate-300':'sr-only'}>{copyStatus}</span>
 </section>;
}
