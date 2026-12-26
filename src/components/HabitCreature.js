import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {habitCreatureForm} from '../utils/habitCreatureForm';

function FallbackCreature({stage}){
 return <div aria-hidden="true" className="relative flex h-full w-full items-center justify-center">
  <div className="absolute bottom-2 h-3 w-16 rounded-full bg-violet-300/40 dark:bg-violet-900/50"/>
  {stage>=2&&<><span className="absolute left-2 top-11 h-12 w-7 -rotate-12 rounded-full bg-teal-300"/><span className="absolute right-2 top-11 h-12 w-7 rotate-12 rounded-full bg-teal-300"/></>}
  <div className="relative mt-3 h-16 w-16 rounded-[42%] bg-gradient-to-br from-violet-200 via-violet-400 to-violet-700 shadow-sm">
   <span className="absolute -top-3 left-6 h-4 w-4 -rotate-45 rounded-full bg-teal-300"/><span className="absolute -top-3 right-5 h-4 w-4 rotate-45 rounded-full bg-teal-300"/>
   <span className="absolute bottom-1 left-4 h-7 w-8 rounded-full bg-violet-200"/>
   <span className="absolute left-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/><span className="absolute right-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/>
   <span className="absolute left-7 top-8 h-1 w-2 rounded-full bg-slate-900"/>
  </div>
 </div>;
}

function CreatureVisual({form}){
 const host=useRef(null),[ready,setReady]=useState(null);
 const {stage,scale,color}=form,key=stage+':'+scale+':'+color;
 const [loadingScene,setLoadingScene]=useState(false);
 useEffect(()=>{
  const element=host.current;
  if(!element||typeof window==='undefined'||!window.WebGL2RenderingContext)return undefined;
  let live=true,visible=false,instance=null,loading=false,failed=false,frame=0,last=0;
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const stop=()=>{if(frame)window.cancelAnimationFrame(frame);frame=0;};
  const remove=()=>{stop();instance?.dispose();instance=null;};
  const tick=time=>{
   if(!live||!instance||!visible||document.hidden||media?.matches){frame=0;return;}
   if(time-last>=42){last=time;instance.render(time,true);}
   frame=window.requestAnimationFrame(tick);
  };
  const sync=()=>{
   stop();if(!live||!instance||!visible||document.hidden)return;
   instance.render(0,false);
   if(!media?.matches&&typeof window.requestAnimationFrame==='function')frame=window.requestAnimationFrame(tick);
  };
  const load=async()=>{
   if(!live||loading||instance||failed||!visible)return;
   loading=true;setLoadingScene(true);
   try{
    const module=await import('../utils/habitCreatureScene');
    if(!live||!visible)return;
    instance=module.createHabitCreatureScene(element,{stage,scale,color},()=>{failed=true;remove();if(live)setReady(null);});
    if(!instance){failed=true;return;}
    instance.render(0,false);setReady(key);sync();
   }catch{failed=true;remove();if(live)setReady(null);}
   finally{loading=false;if(live)setLoadingScene(false);}
  };
  const observe=value=>{visible=value;if(value){load();sync();}else{stop();}};
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>observe(entries.some(e=>e.isIntersecting)),{rootMargin:'0px'}):null;
  if(observer)observer.observe(element);else observe(true);
  document.addEventListener('visibilitychange',sync);
  media?.addEventListener?.('change',sync);
  return()=>{live=false;observer?.disconnect();document.removeEventListener('visibilitychange',sync);media?.removeEventListener?.('change',sync);remove();};
 },[stage,scale,color,key]);
 return <div className="flex shrink-0 flex-col items-center">
  <div className="relative h-[125px] w-[112px] overflow-hidden rounded-2xl bg-violet-100 dark:bg-slate-800" aria-hidden="true">
   <div className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready===key?'opacity-0':'opacity-100')}><div className={'h-full w-full '+(loadingScene?'motion-safe:animate-pulse':'')}><FallbackCreature stage={stage}/></div></div>
   <div ref={host} className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready===key?'opacity-100':'opacity-0')}/>
   {loadingScene&&ready!==key&&<div className="absolute inset-2 rounded-full border-2 border-dashed border-violet-400/70 motion-safe:animate-spin"/>}
   {loadingScene&&ready!==key&&<span className="absolute bottom-1 inset-x-0 text-center text-[10px] font-semibold text-violet-900 dark:text-violet-100">Despertando…</span>}
  </div>
  <span className="mt-1 text-xs font-semibold text-violet-700 dark:text-violet-200">Nuby · {form.name}</span>
 </div>;
}

// Keep a single portal target and renderer mounted while moving between dock and body.
const HOLD_MS=2000, MOVE_TOLERANCE=10, EDGE=12, NAV_CLEARANCE=88;
const control='min-h-11 w-full rounded-lg px-2 text-xs font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-200';

export function clampNubyPosition(position, size, viewport){
 const left=viewport.left+EDGE,top=viewport.top+EDGE;
 const right=Math.max(left,viewport.left+viewport.width-size.width-EDGE);
 const bottom=Math.max(top,viewport.top+viewport.height-size.height-NAV_CLEARANCE);
 return {x:Math.min(right,Math.max(left,position.x)),y:Math.min(bottom,Math.max(top,position.y))};
}
function viewport(){
 const v=window.visualViewport;
 return {left:v?.offsetLeft??0,top:v?.offsetTop??0,width:v?.width??window.innerWidth,height:v?.height??window.innerHeight};
}

export default function HabitCreature({progress}){
 const form=habitCreatureForm(progress);
 const dock=useRef(null),action=useRef(null),gesture=useRef(null),focusAfterMove=useRef(false);
 const [portal]=useState(()=>document.createElement('div'));
 const [position,setPosition]=useState(null),[holding,setHolding]=useState(false);
 const floating=position!==null;
 const bounded=point=>clampNubyPosition(point,{width:portal.firstElementChild?.offsetWidth||136,height:portal.firstElementChild?.offsetHeight||188},viewport());
 const cancel=()=>{
  if(gesture.current?.timer!=null)clearTimeout(gesture.current.timer);
  gesture.current=null;setHolding(false);
 };
 const release=()=>{
  const rect=portal.firstElementChild.getBoundingClientRect();
  setPosition(bounded({x:rect.left,y:rect.top}));
 };
 const toggle=()=>{
  cancel();focusAfterMove.current=true;
  if(floating)setPosition(null);else release();
 };
 useLayoutEffect(()=>{
  (floating?document.body:dock.current).appendChild(portal);
  if(focusAfterMove.current){focusAfterMove.current=false;action.current?.focus();}
  return()=>{portal.remove();};
 },[floating,portal]);
 useLayoutEffect(()=>{
  if(!floating)return;
  const resize=()=>setPosition(p=>{
   if(!p)return p;
   const next=clampNubyPosition(p,{width:portal.firstElementChild?.offsetWidth||136,height:portal.firstElementChild?.offsetHeight||188},viewport());
   return next.x===p.x&&next.y===p.y?p:next;
  });
  resize();
  window.addEventListener('resize',resize);
  const v=window.visualViewport;
  v?.addEventListener('resize',resize);v?.addEventListener('scroll',resize);
  return()=>{window.removeEventListener('resize',resize);v?.removeEventListener('resize',resize);v?.removeEventListener('scroll',resize);};
 },[floating,portal]);
 useEffect(()=>{
  const move=e=>{
   const g=gesture.current;
   if(!g||e.pointerId!==g.id)return;
   if(!g.dragging){
    if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>MOVE_TOLERANCE)cancel();
    return;
   }
   if(e.cancelable)e.preventDefault();
   setPosition(clampNubyPosition({x:g.left+e.clientX-g.x,y:g.top+e.clientY-g.y},{width:portal.firstElementChild?.offsetWidth||136,height:portal.firstElementChild?.offsetHeight||188},viewport()));
  };
  const finish=e=>{if(gesture.current?.id===e.pointerId)cancel();};
  const abort=()=>cancel();
  const key=e=>{
   if(e.key==='Escape'&&gesture.current)cancel();
  };
  window.addEventListener('pointermove',move,{passive:false});
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  window.addEventListener('blur',abort);window.addEventListener('keydown',key);
  document.addEventListener('visibilitychange',abort);
  return()=>{
   if(gesture.current?.timer!=null)clearTimeout(gesture.current.timer);
   gesture.current=null;
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);
   window.removeEventListener('blur',abort);window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',abort);
  };
 },[portal]);
 const start=e=>{
  if(e.button!==0||e.isPrimary===false||gesture.current)return;
  const rect=portal.firstElementChild.getBoundingClientRect();
  const g={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top,dragging:floating,timer:null};
  gesture.current=g;
  if(!floating){
   setHolding(true);
   g.timer=setTimeout(()=>{
    if(gesture.current!==g)return;
    g.timer=null;g.dragging=true;setHolding(false);
    const next=bounded({x:g.left,y:g.top});g.left=next.x;g.top=next.y;
    setPosition(next);
   },HOLD_MS);
  }
 };
 const moveWithKeys=e=>{
  if(!floating)return;
  const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
  if(e.key==='Escape'){e.preventDefault();toggle();return;}
  if(delta){e.preventDefault();setPosition(p=>p&&bounded({x:p.x+delta[0],y:p.y+delta[1]}));}
 };
 return <div className="w-[136px] shrink-0">
  <div ref={dock}/>
  {floating&&<div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-violet-300 px-1 text-center dark:border-violet-700">
   <span className="text-xs text-slate-600 dark:text-slate-300">Nuby está flotando</span>
   <button type="button" className={control} onClick={toggle}>Volver al lugar</button>
  </div>}
  {createPortal(<div role={floating?'region':undefined} aria-label={floating?'Nuby flotante':undefined}
   className={'flex w-[136px] flex-col items-center rounded-2xl '+(floating?'fixed z-40 border border-violet-300 bg-white p-1 shadow-lg dark:border-violet-700 dark:bg-slate-800':'')}
   style={floating?{left:position.x,top:position.y}:undefined}>
   <div onPointerDown={start} onContextMenu={e=>e.preventDefault()}
    className={'relative select-none '+(floating?'cursor-grab touch-none active:cursor-grabbing':'cursor-pointer touch-pan-y')}
    title={floating?'Arrastrá a Nuby':'Mantené presionado 2 segundos para liberar a Nuby'}>
    <CreatureVisual form={form}/>
    {holding&&<div role="status" className="pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-violet-700 px-1 py-1 text-center text-xs text-white">Liberando…</div>}
   </div>
   <button ref={action} type="button" className={control} onClick={toggle} onKeyDown={moveWithKeys}
    aria-label={floating?'Volver a colocar a Nuby':'Liberar a Nuby'}
    title={floating?'Usá las flechas para mover a Nuby o Escape para volver':'Liberar a Nuby sin mantener presionado'}>
    {floating?'Volver':'Liberar'}
   </button>
  </div>,portal)}
 </div>;
}

