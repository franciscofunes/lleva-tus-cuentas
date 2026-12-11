import React,{useEffect,useRef,useState} from 'react';
import {FaChevronDown} from 'react-icons/fa';

const WIDE='(min-width: 1024px)';
const primaryIds=['today','calendar','reminders'];
const base='flex min-h-11 min-w-0 items-center justify-center rounded-lg text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:text-sm';
const compact='min-w-[44px] flex-auto flex-col gap-0.5 px-1 py-1 leading-4 whitespace-nowrap lg:flex-row lg:gap-1.5 lg:px-3 lg:py-2';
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
 const item=([id,label,Icon],extra=false)=><button key={id} type="button" aria-pressed={active===id} className={base+' '+(extra?'w-full justify-start gap-1.5 px-3 py-2 text-sm':compact)+' '+(active===id?selected:idle)} onClick={()=>{setOpen(false);onSelect(id);if(extra)trigger.current?.focus();}}>
  <Icon aria-hidden="true" className="h-4 w-4 shrink-0"/><span>{label}</span>
 </button>;
 return <nav ref={nav} aria-label="Secciones de tu agenda" className="relative min-w-0">
  <div className="flex min-w-0 items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800/70">
   {shown.map(entry=>item(entry))}
   {!wide&&<button ref={trigger} type="button" aria-expanded={open} aria-controls="planner-more-sections" aria-label={activeExtra?'Más secciones, actual: '+activeExtra[1]:'Más secciones'} className={base+' '+compact+' '+(activeExtra?selected:idle)} onClick={()=>setOpen(value=>!value)}><FaChevronDown aria-hidden="true" className={'h-4 w-4 shrink-0 '+(open?'rotate-180':'')}/><span className="max-w-[4.5rem] truncate">{activeExtra?activeExtra[1]:'Más'}</span></button>}
  </div>
  {!wide&&<div id="planner-more-sections" hidden={!open} className="mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-800">
   <p className="px-3 pb-1 pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">Más secciones</p><div className="grid grid-cols-2 gap-1">{remaining.map(entry=>item(entry,true))}</div>
  </div>}
 </nav>;
}
