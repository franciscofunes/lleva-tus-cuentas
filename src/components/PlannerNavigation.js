import React,{useEffect,useRef,useState} from 'react';
import {FaChevronDown} from 'react-icons/fa';

const WIDE='(min-width: 1024px)';
const primaryIds=['today','calendar','reminders'];
const base='flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-3 sm:text-sm';
const selected='bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200';
const idle='text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

export default function PlannerNavigation({destinations,active,onSelect}){
 const [wide,setWide]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia(WIDE).matches);
 const [open,setOpen]=useState(false);
 const nav=useRef(null),trigger=useRef(null);
 useEffect(()=>{
  if(typeof window.matchMedia!=='function')return undefined;
  const media=window.matchMedia(WIDE);
  const change=()=>{setWide(media.matches);setOpen(false);};
  change();
  if(media.addEventListener){media.addEventListener('change',change);return()=>media.removeEventListener('change',change);}
  if(media.addListener){media.addListener(change);return()=>media.removeListener(change);}
  return undefined;
 },[]);
 useEffect(()=>{setOpen(false);},[active]);
 useEffect(()=>{
  if(!open)return undefined;
  const outside=event=>{if(!nav.current?.contains(event.target))setOpen(false);};
  const escape=event=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus();}};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 const remaining=destinations.filter(([id])=>!primaryIds.includes(id));
 const activeExtra=remaining.find(([id])=>id===active);
 const shown=wide?destinations:primaryIds.map(id=>destinations.find(entry=>entry[0]===id)).filter(Boolean);
 const item=([id,label,Icon],extra=false)=><button key={id} type="button" aria-pressed={active===id} className={base+' '+(extra?'w-full justify-start px-3 text-sm':'flex-auto whitespace-nowrap')+' '+(active===id?selected:idle)} onClick={()=>{setOpen(false);onSelect(id);if(extra)trigger.current?.focus();}}>
  <Icon aria-hidden="true" className={extra?'h-4 w-4 shrink-0':'hidden h-4 w-4 shrink-0 lg:block'}/><span>{label}</span>
 </button>;
 return <nav ref={nav} aria-label="Secciones de tu agenda" className="relative min-w-0">
  <div className="flex min-w-0 items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800/70">
   {shown.map(entry=>item(entry))}
   {!wide&&<button ref={trigger} type="button" aria-expanded={open} aria-controls="planner-more-sections" aria-label={activeExtra?'Más secciones, actual: '+activeExtra[1]:'Más secciones'} className={base+' flex-auto whitespace-nowrap '+(activeExtra?selected:idle)} onClick={()=>setOpen(value=>!value)}><span>Más</span><FaChevronDown aria-hidden="true" className={'h-2.5 w-2.5 shrink-0 '+(open?'rotate-180':'')}/></button>}
  </div>
  {!wide&&<div id="planner-more-sections" hidden={!open} className="mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800">
   <div className="grid grid-cols-2 gap-1">{remaining.map(entry=>item(entry,true))}</div>
  </div>}
 </nav>;
}
