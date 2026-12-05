import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {getPopoverMotion,getPopoverTap,popoverTapTransition} from '../shared/animations/popoverMotion';
import {FiSettings,FiLock,FiLogOut,FiChevronRight} from 'react-icons/fi';
import {Link,useLocation} from 'react-router-dom';
import {useSessionLock} from './SessionLockContext';
import GenericModal from './GenericModal';

const row='flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-200 dark:hover:bg-slate-700';
export default function AvatarDropdown({user,handleLogout}){
 const [open,setOpen]=useState(false),[confirm,setConfirm]=useState(false);
 const lock=useSessionLock(),root=useRef(null),trigger=useRef(null),menu=useRef(null);
 const location=useLocation(),reduced=useReducedMotion();
 const photo=user?.photoURL||user?.providerData?.find(p=>p?.photoURL)?.photoURL;
 const name=user?.displayName||user?.providerData?.find(p=>p?.displayName)?.displayName||'Mi cuenta';
 const email=user?.email||user?.providerData?.find(p=>p?.email)?.email;
 const close=(restore=false)=>{setOpen(false);if(restore)trigger.current?.focus();};
 useEffect(()=>{setOpen(false);setConfirm(false);},[location.pathname,location.search,user?.uid]);
 useEffect(()=>{
   if(!open)return;
   menu.current?.querySelector('[role="menuitem"]')?.focus();
   const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};
   const escape=e=>{if(e.key==='Escape'){e.preventDefault();setOpen(false);trigger.current?.focus();}};
   document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
   return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
 },[open]);
 const keys=e=>{
   const items=Array.from(menu.current?.querySelectorAll('[role="menuitem"]')||[]);
   if(e.key==='Tab'){setOpen(false);return;}
   const index=items.indexOf(document.activeElement);
   const next=e.key==='ArrowDown'?(index+1)%items.length:e.key==='ArrowUp'?(index-1+items.length)%items.length:e.key==='Home'?0:e.key==='End'?items.length-1:null;
   if(next!==null&&items.length){e.preventDefault();items[next]?.focus();}
 };
 return <div ref={root} className="relative inline-block text-left">
  <motion.button ref={trigger} whileTap={getPopoverTap(reduced)} transition={popoverTapTransition} type="button" onClick={()=>setOpen(v=>!v)} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);}}} aria-haspopup="menu" aria-expanded={open} aria-label="Abrir menú de cuenta" className="inline-flex h-[44px] w-[44px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-sm font-extrabold text-slate-700 shadow-sm hover:border-purple-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
   {photo?<img className="h-full w-full object-cover" src={photo} alt="" referrerPolicy="no-referrer"/>:<span aria-hidden="true">{name.trim().charAt(0).toUpperCase()||'U'}</span>}
  </motion.button>
  <AnimatePresence>{open&&<motion.div ref={menu} {...getPopoverMotion(reduced)} role="menu" aria-label="Menú de cuenta" onKeyDown={keys} className="absolute right-0 top-full z-[100] mt-2 max-h-[calc(100dvh-6rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-800">
   <div className="flex min-w-0 items-center gap-3 border-b border-slate-200 px-3 py-4 dark:border-slate-700"><span className="flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-100 font-bold text-violet-700 dark:bg-violet-900/50 dark:text-violet-200" aria-hidden="true">{photo?<img src={photo} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover"/>:name.trim().charAt(0).toUpperCase()||'U'}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900 dark:text-white">{name}</p>{email&&<p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{email}</p>}</div></div>
   <div className="space-y-1 py-2"><Link to="/preferencias" role="menuitem" tabIndex={-1} className={row} onClick={()=>close(true)}><FiSettings className="shrink-0 text-lg" aria-hidden="true"/><span className="flex-1">Preferencias</span><FiChevronRight aria-hidden="true" className="shrink-0 text-slate-400"/></Link>
    {lock&&<button type="button" role="menuitem" tabIndex={-1} className={row} onClick={()=>{close(true);setConfirm(true);}}><FiLock className="shrink-0 text-lg" aria-hidden="true"/>Bloquear sesión</button>}
   </div>
   <div className="border-t border-slate-200 pt-2 dark:border-slate-700"><button type="button" role="menuitem" tabIndex={-1} onClick={()=>{close();handleLogout();}} className={row+' !text-red-600 dark:!text-red-400'}><FiLogOut className="shrink-0 text-lg" aria-hidden="true"/>Cerrar sesión</button></div>
  </motion.div>}</AnimatePresence>
  {confirm&&createPortal(<GenericModal show={confirm} closeModal={()=>setConfirm(false)} dialogLabel="Bloquear sesión" component={<div className="space-y-4 pb-2"><h2 className="pr-12 text-xl font-extrabold">Bloquear sesión</h2><p className="text-sm text-slate-600 dark:text-slate-300">Se cerrará la sesión. Los cambios sin guardar pueden perderse.</p><div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>setConfirm(false)} className="min-h-[44px] rounded-xl border border-slate-300 px-4 text-sm font-semibold dark:border-slate-600">Cancelar</button><button type="button" onClick={()=>{setConfirm(false);lock?.lock();}} className="min-h-[44px] rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">Confirmar bloqueo</button></div></div>}/>,document.body)}
 </div>;
}
