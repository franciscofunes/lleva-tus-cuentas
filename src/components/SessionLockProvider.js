import React,{useCallback,useEffect,useRef,useState} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import {useLocation} from 'react-router-dom';
import Cookies from 'js-cookie';
import {auth} from '../shared/config/firebase/firebase.config';
import {idleExpired,lockActivityKey,lockLoginUrl,lockPreferenceKey,readActivity,readLockPreference,initialLockActivity} from '../utils/sessionLock';

import {SessionLockContext} from './SessionLockContext';
import {FiLock} from 'react-icons/fi';
import {COLLAPSIBLE_SURFACE_STYLES} from './CollapsibleHeading';
export {useSessionLock} from './SessionLockContext';
const storage=()=>{try{return window.localStorage;}catch{return null;}};

export default function SessionLockProvider({children}){
 const user=useSelector(state=>state.auth.user),uid=user?.uid;
 const lastSignIn=user?.metadata?.lastSignInTime;
 const dispatch=useDispatch(),location=useLocation();
 const [preference,setPreference]=useState(()=>({uid,enabled:readLockPreference(storage(),uid)}));
 const [lockState,setLockState]=useState('idle');
 const pending=useRef(false),lastActivity=useRef(Date.now()),lastWrite=useRef(0);
 const path=useRef(location.pathname);path.current=location.pathname;
 const enabled=preference.uid===uid?preference.enabled:readLockPreference(storage(),uid);
 const lock=useCallback(async()=>{
   if(pending.current)return;
   pending.current=true;setLockState('locking');
   const target=lockLoginUrl(path.current);
   try{
     // A real Firebase sign-out, not a client-side PIN overlay. Sign-out is
     // local to this browser/persistence; it is not global token revocation.
     await auth.signOut();
     Cookies.remove('userContext');
     dispatch({type:'SET_USER',payload:null});
     window.location.replace(target);
   }catch{
     pending.current=false;
     setLockState('error');
   }
 },[dispatch]);
 const setAutoLock=value=>{
   if(!uid)return;
   const store=storage();
   try{
     if(value)store.setItem(lockActivityKey(uid),String(Date.now()));
     store.setItem(lockPreferenceKey(uid),value?'yes':'no');
   }catch{/* applies in this tab only if storage is unavailable */}
   lastActivity.current=Date.now();lastWrite.current=0;
   setPreference({uid,enabled:value});
 };
 useEffect(()=>{
   if(!uid)return;
   const listener=e=>{
     if(e.key===lockPreferenceKey(uid)||e.key===null)setPreference({uid,enabled:readLockPreference(storage(),uid)});
   };
   window.addEventListener('storage',listener);
   return()=>window.removeEventListener('storage',listener);
 },[uid]);
 useEffect(()=>{
   if(!uid||!enabled||lockState!=='idle')return;
   const store=storage(),now=Date.now();
   lastActivity.current=initialLockActivity(readActivity(store,uid),lastSignIn,now);
   lastWrite.current=0;
   const sharedLast=()=>Math.max(lastActivity.current,readActivity(store,uid)||0);
   const check=()=>{
     if(idleExpired(sharedLast())){lock();return true;}
     return false;
   };
   // On returning from a backgrounded mobile tab, check BEFORE resetting
   // activity. Other active tabs share timestamps to avoid false timeouts.
   const activity=e=>{
     if(e?.isTrusted===false||document.visibilityState==='hidden'||check())return;
     const now=Date.now();lastActivity.current=now;
     if(now-lastWrite.current>=1000){
       try{store.setItem(lockActivityKey(uid),String(now));}catch{}
       lastWrite.current=now;
     }
   };
   const visibility=()=>{if(document.visibilityState!=='hidden')check();};
   const onStorage=e=>{if(e.key===lockActivityKey(uid)){const next=readActivity(store,uid);if(next)lastActivity.current=Math.max(lastActivity.current,next);}};
   if(lastActivity.current!==readActivity(store,uid)){try{store.setItem(lockActivityKey(uid),String(lastActivity.current));}catch{}}
   if(check())return;
   const events=['pointerdown','keydown','touchstart','scroll'];
   events.forEach(event=>window.addEventListener(event,activity,{passive:true,capture:true}));
   window.addEventListener('storage',onStorage);
   window.addEventListener('focus',visibility);
   document.addEventListener('visibilitychange',visibility);
   const timer=setInterval(check,5000);
   return()=>{
     clearInterval(timer);
     events.forEach(event=>window.removeEventListener(event,activity,true));
     window.removeEventListener('storage',onStorage);window.removeEventListener('focus',visibility);
     document.removeEventListener('visibilitychange',visibility);
   };
 },[uid,enabled,lockState,lock,lastSignIn]);
 if(lockState!=='idle')return <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 font-sans text-slate-900 dark:bg-gray-900 dark:text-slate-100">
   <section className={COLLAPSIBLE_SURFACE_STYLES.root+" w-full max-w-sm p-6 text-center"}>
     <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><FiLock className="text-xl" aria-hidden="true"/></div>
     <h1 className="text-xl font-bold">{lockState==='error'?'No se pudo cerrar la sesión':'Bloqueando sesión'}</h1>
     <p role="status" className="mt-3 text-sm">{lockState==='error'?'Los datos permanecen ocultos. Reintentá cerrar la sesión.':'Volvé a ingresar para continuar.'}</p>
     {lockState==='error'&&<button type="button" onClick={lock} className="mt-4 min-h-[44px] w-full rounded-xl bg-purple-600 px-4 py-2 text-white font-semibold">Reintentar</button>}
   </section>
 </main>;
 return <SessionLockContext.Provider value={{lock,enabled,setAutoLock}}>{children}</SessionLockContext.Provider>;
}
