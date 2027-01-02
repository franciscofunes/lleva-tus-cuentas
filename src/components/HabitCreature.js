import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {habitCreatureForm} from '../utils/habitCreatureForm';
import {nubyPortraitAttention} from '../utils/habitCreatureMotion';
import {createHabitCreaturePerformance} from '../utils/habitCreaturePerformance';
import NubyComic from './NubyComic';
import {FiX,FiMessageCircle,FiPlus,FiCompass,FiPause,FiMove} from 'react-icons/fi';
import {evolutionProgress} from '../utils/habitEvolution';
import {chooseNubyVisit,createNubyReactionCycle,nubyConfirmedIncrease,NUBY_VISIT_LIMIT,NUBY_VISIT_DELAY,NUBY_VISIT_INTERVAL} from '../utils/habitCreatureContext';

function FallbackCreature({stage}){
 return <div aria-hidden="true" className="relative flex h-full w-full items-center justify-center">
  <div className={'absolute h-[96px] w-[96px] rounded-full border border-violet-400/40 '+(stage>=2?'shadow-[0_0_14px_rgba(94,234,212,0.3)]':'shadow-[0_0_10px_rgba(167,139,250,0.25)]')}/>
  <div className="absolute bottom-2 h-3 w-16 rounded-full bg-violet-300/40 dark:bg-violet-900/50"/>
  {stage>=2&&<><span className="absolute left-2 top-11 h-12 w-7 -rotate-12 rounded-full bg-teal-300"/><span className="absolute right-2 top-11 h-12 w-7 rotate-12 rounded-full bg-teal-300"/></>}
  <div className="relative mt-3 h-16 w-16 rounded-[42%] bg-gradient-to-br from-violet-200 via-violet-400 to-violet-700 shadow-sm">
   <span className="absolute -top-3 left-6 h-4 w-4 -rotate-45 rounded-full bg-teal-300"/><span className="absolute -top-3 right-5 h-4 w-4 rotate-45 rounded-full bg-teal-300"/>
   <span className="absolute bottom-1 left-4 h-7 w-8 rounded-full bg-violet-200"/>
   <span className="absolute left-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/><span className="absolute right-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/>
   <span className="absolute left-7 top-8 h-1 w-2 rounded-full bg-slate-900"/>
   {stage>=3&&<span className="absolute bottom-3 left-7 h-3 w-3 rotate-45 rounded-sm bg-teal-300"/>}
   {stage>=4&&<><span className="absolute -left-4 top-1 h-2 w-2 rotate-45 bg-violet-200"/><span className="absolute -right-4 top-5 h-2 w-2 rotate-45 bg-teal-200"/></>}
  </div>
 </div>;
}

export function CreatureVisual({form,paused,floating,mood,responseCue}){
 const host=useRef(null),[ready,setReady]=useState(false);
 const attention=useRef(null),attentionEnabled=useRef(false);
 const clearAttention=()=>{attention.current=null;};
 const observeAttention=e=>{
  attention.current=attentionEnabled.current?nubyPortraitAttention(e,e.currentTarget.getBoundingClientRect()):null;
 };
 const {stage,scale,color}=form;
 const [loadingScene,setLoadingScene]=useState(false);
 const pause=useRef(paused),expression=useRef(mood),cue=useRef(responseCue),currentForm=useRef({stage,scale,color}),resync=useRef(null);
 useLayoutEffect(()=>{pause.current=paused;expression.current=mood;cue.current=responseCue;currentForm.current={stage,scale,color};resync.current?.();},[paused,mood,responseCue,stage,scale,color]);
 useEffect(()=>{
  const element=host.current;
  if(!element||typeof window==='undefined'||!window.WebGL2RenderingContext)return undefined;
  let live=true,visible=false,instance=null,loading=false,failed=false,frame=0;
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const budget=createHabitCreaturePerformance({coarse:window.matchMedia?.('(pointer: coarse)')?.matches===true});
  const active=()=>live&&visible&&!pause.current&&!document.hidden;
  const stop=()=>{attentionEnabled.current=false;attention.current=null;instance?.resetAttention?.();if(frame)window.cancelAnimationFrame(frame);frame=0;budget.resetTiming();};
  const remove=()=>{stop();instance?.dispose();instance=null;};
  const draw=(time,animated)=>{
   instance.setQuality?.(budget.quality());
   instance.render(time,animated,expression.current,animated?attention.current:null,cue.current);
  };
  const tick=time=>{
   frame=0;
   if(!instance||!active()||media?.matches){stop();return;}
   let cost;
   if(budget.due(time)){
    const before=performance.now();draw(time,true);cost=performance.now()-before;
   }
   budget.sample(time,cost);
   if(instance&&active()&&!media?.matches)frame=window.requestAnimationFrame(tick);
  };
  const sync=()=>{
   if(!live)return;
   if(!instance){if(active())load();return;}
   const animate=active()&&!media?.matches;
   instance.setForm?.(currentForm.current,animate);
   if(!active()){stop();return;}
   // Static mode draws once, and paused/hidden/offscreen never request a frame.
   if(!animate){stop();draw(0,false);}
   else{attentionEnabled.current=true;if(!frame&&typeof window.requestAnimationFrame==='function')frame=window.requestAnimationFrame(tick);}
  };
  const load=async()=>{
   if(!active()||loading||instance||failed)return;
   loading=true;setLoadingScene(true);
   try{
    const module=await import('../utils/habitCreatureScene');
    if(!active())return;
    instance=module.createHabitCreatureScene(element,currentForm.current,()=>{failed=true;remove();if(live)setReady(false);},budget.quality());
    if(!instance){failed=true;return;}
    draw(0,false);setReady(true);sync();
   }catch{failed=true;remove();if(live)setReady(false);}
   finally{loading=false;if(live)setLoadingScene(false);}
  };
  resync.current=sync;
  const observe=value=>{visible=value;sync();};
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>observe(entries.some(e=>e.isIntersecting)),{rootMargin:'0px'}):null;
  if(observer)observer.observe(element);else observe(true);
  document.addEventListener('visibilitychange',sync);
  media?.addEventListener?.('change',sync);
  return()=>{live=false;resync.current=null;observer?.disconnect();document.removeEventListener('visibilitychange',sync);media?.removeEventListener?.('change',sync);remove();};
 },[]);
 return <div className="flex shrink-0 flex-col items-center">
  <div data-nuby-portrait onPointerMove={observeAttention} onPointerLeave={clearAttention} onPointerDown={clearAttention} onPointerCancel={clearAttention} className={'relative h-[125px] w-[112px] overflow-hidden rounded-2xl '+(floating?'bg-transparent':'bg-violet-100 dark:bg-slate-800')} aria-hidden="true">
   <div className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready?'opacity-0':'opacity-100')}><div className={'h-full w-full '+(loadingScene?'motion-safe:animate-pulse':'')}><FallbackCreature stage={stage}/></div></div>
   <div ref={host} className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready?'opacity-100':'opacity-0')}/>
   {loadingScene&&!ready&&<div className="absolute inset-2 rounded-full border-2 border-dashed border-violet-400/70 motion-safe:animate-spin"/>}
   {loadingScene&&!ready&&<span className="absolute bottom-1 inset-x-0 text-center text-[10px] font-semibold text-violet-900 dark:text-violet-100">Despertando…</span>}
  </div>
  <span className={floating?'sr-only':'mt-1 text-xs font-semibold text-violet-700 dark:text-violet-200'}>Nuby · {form.name}</span>
 </div>;
}

// Keep a single portal target and renderer mounted while moving between dock and body.
const HOLD_MS=2000, MOVE_TOLERANCE=10, TOUCH_HOLD_TOLERANCE=24, TAP_MS=350, EDGE=12, NAV_CLEARANCE=88;
const control='min-h-[44px] w-full rounded-lg px-2 text-xs font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-200';

export function clampNubyPosition(position, size, viewport){
 const left=viewport.left+EDGE,top=viewport.top+EDGE;
 const right=Math.max(left,viewport.left+viewport.width-size.width-EDGE);
 const bottom=Math.max(top,viewport.top+viewport.height-size.height-NAV_CLEARANCE);
 return {x:Math.min(right,Math.max(left,position.x)),y:Math.min(bottom,Math.max(top,position.y))};
}
const dockControl='flex min-h-[44px] w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0 py-1 text-xs font-medium leading-tight text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-200';
const iconControl='pointer-events-auto absolute z-10 flex h-11 w-11 items-center justify-center rounded-full text-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-100';
const size=portal=>({width:portal.firstElementChild?.offsetWidth||112,height:portal.firstElementChild?.offsetHeight||125});
// Hit-test beneath the transparent floating character. Only explicitly marked planner
// surfaces participate; no synthetic clicks and no access to unrelated page content.
export function nubyTargetAt(dock,x,y){
 const scope=dock?.closest('#personal-planner');
 if(!scope||typeof document.elementsFromPoint!=='function')return null;
 for(const node of document.elementsFromPoint(x,y)){
  const target=node.closest?.('[data-nuby-target]');
  if(target&&scope.contains(target))return target;
 }
 return null;
}

function viewport(){
 const v=window.visualViewport;
 return {left:v?.offsetLeft??0,top:v?.offsetTop??0,width:v?.width??window.innerWidth,height:v?.height??window.innerHeight};
}

export default function HabitCreature({progress,uid,habitSnapshot}){
 const form=habitCreatureForm(progress);
 const handleRef=useRef(null),startRef=useRef(null),nativeCleanup=useRef(null),dock=useRef(null),dockZone=useRef(null),hovered=useRef(null),reactionTimer=useRef(null),action=useRef(null),gesture=useRef(null),focusAfterMove=useRef(false),comicTrigger=useRef(null),lastTap=useRef(null);
 const [portal]=useState(()=>document.createElement('div'));
 const [position,setPosition]=useState(null),[holding,setHolding]=useState(false);
 const [comicOpen,setComicOpen]=useState(false),[dragging,setDragging]=useState(false),[overDock,setOverDock]=useState(false),[reaction,setReaction]=useState('');
 const [reactionMood,setReactionMood]=useState('calm'),[exploring,setExploring]=useState(false),[autoMoving,setAutoMoving]=useState(false);
 const excursion=useRef(null),moveTimer=useRef(null),positionRef=useRef(position);
 const [contextReaction]=useState(()=>createNubyReactionCycle());
 positionRef.current=position;
 const progressRef=useRef(progress),previousXp=useRef(evolutionProgress(progress).xp);
 progressRef.current=progress;
 const floating=position!==null;
 const bounded=point=>clampNubyPosition(point,size(portal),viewport());
 const clearTarget=useCallback(()=>{
  hovered.current?.removeAttribute('data-nuby-hover');hovered.current=null;setOverDock(false);
 },[]);
 const markTarget=useCallback(target=>{
  if(hovered.current===target)return;
  hovered.current?.removeAttribute('data-nuby-hover');hovered.current=target;
  target?.setAttribute('data-nuby-hover','true');setOverDock(target?.dataset.nubyTarget==='dock');
 },[]);
 const clearReaction=useCallback(()=>{clearTimeout(reactionTimer.current);setReaction('');setReactionMood('calm');},[]);
 const say=useCallback((message,mood='thoughtful')=>{clearTimeout(reactionTimer.current);setReaction(message);setReactionMood(mood);reactionTimer.current=setTimeout(()=>{setReaction('');setReactionMood('calm');},4200);},[]);
 const stopExploring=useCallback(()=>{
  excursion.current=null;clearTimeout(moveTimer.current);moveTimer.current=null;setExploring(false);setAutoMoving(false);
 },[]);
 const beginExploring=()=>{
  if(exploring){stopExploring();clearReaction();return;}
  excursion.current={visits:0,visited:new Set()};setExploring(true);
 };
 useEffect(()=>{
  const {high,delta}=nubyConfirmedIncrease(previousXp.current,evolutionProgress(progress).xp);previousXp.current=high;
  if(floating&&!comicOpen&&delta){stopExploring();say('+'+delta+' XP confirmados. ¡Seguimos avanzando!','warm');}
 },[progress,floating,comicOpen,say,stopExploring]);
 const cancel=useCallback(()=>{
  if(gesture.current?.timer!=null)clearTimeout(gesture.current.timer);
  nativeCleanup.current?.();nativeCleanup.current=null;
  gesture.current=null;setHolding(false);setDragging(false);clearTarget();
 },[clearTarget]);
 const launchOrigin=useRef(null),suppressHoldClick=useRef(false);
 const release=()=>{
  const rect=portal.firstElementChild.getBoundingClientRect(),v=viewport();
  launchOrigin.current={x:rect.left,y:rect.top};
  const next=clampNubyPosition({x:v.left+EDGE,y:v.top+v.height},{width:112,height:125},v);
  setPosition(next);
  return next;
 };
 const toggle=()=>{
  lastTap.current=null;cancel();clearReaction();stopExploring();focusAfterMove.current=true;
  if(floating)setPosition(null);else release();
 };
 useLayoutEffect(()=>{
  (floating?document.body:dock.current).appendChild(portal);
  if(floating&&launchOrigin.current){
   const origin=launchOrigin.current;launchOrigin.current=null;
   const node=portal.firstElementChild;
   if(!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches&&node?.animate){
    const rect=node.getBoundingClientRect(),dx=origin.x-rect.left,dy=origin.y-rect.top;
    node.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:`translate(${dx/2}px,${dy/2-48}px) scale(1.08)`},{transform:'translate(0,0)'}],{duration:520,easing:'ease-out'});
   }
  }
  if(focusAfterMove.current){focusAfterMove.current=false;action.current?.focus();}
  return()=>{portal.remove();};
 },[floating,portal]);
 useLayoutEffect(()=>{
  if(!floating)return;
  const resize=()=>setPosition(p=>{
   if(!p)return p;
   const next=clampNubyPosition(p,size(portal),viewport());
   return next.x===p.x&&next.y===p.y?p:next;
  });
  resize();
  window.addEventListener('resize',resize);
  const v=window.visualViewport;
  v?.addEventListener('resize',resize);v?.addEventListener('scroll',resize);
  return()=>{window.removeEventListener('resize',resize);v?.removeEventListener('resize',resize);v?.removeEventListener('scroll',resize);};
 },[floating,portal]);
 useEffect(()=>{
  if(!floating||!exploring||comicOpen)return;
  const scope=dockZone.current?.closest('#personal-planner'),session=excursion.current;
  if(!scope||!session){stopExploring();return;}
  let timer;
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const interrupt=event=>{
   if(event?.target instanceof Node&&portal.contains(event.target)&&event.target.closest?.('[data-nuby-explore]')&&(event.type==='pointerdown'||(event.type==='keydown'&&['Enter',' '].includes(event.key))))return;
   const rect=portal.firstElementChild?.getBoundingClientRect();
   if(moveTimer.current&&rect)setPosition(clampNubyPosition({x:rect.left,y:rect.top},size(portal),viewport()));
   stopExploring();clearReaction();
  };
  const visit=()=>{
   const focused=document.activeElement;
   const keyboardExplore=focused?.matches('[data-nuby-explore]:focus-visible');
   if(excursion.current!==session||!scope.isConnected||document.hidden||gesture.current||document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]')||(!keyboardExplore&&focused?.matches('input,textarea,select,[contenteditable="true"],:focus-visible'))){
    stopExploring();return;
   }
   const v=viewport(),s=size(portal),point=positionRef.current;
   if(!point){stopExploring();return;}
   const targets=Array.from(scope.querySelectorAll('[data-nuby-target="habit"],[data-nuby-target="progress"]')).map(node=>({key:node,kind:node.dataset.nubyTarget,done:node.dataset.nubyDone==='true',rect:node.getBoundingClientRect()}));
   const blocked=Array.from(scope.querySelectorAll('button,a,label,input,select,textarea,[tabindex],[role="button"],[contenteditable]')).map(node=>node.getBoundingClientRect()).filter(r=>r.width&&r.height);
   const clear=box=>[[box.left+2,box.top+2],[box.right-2,box.top+2],[(box.left+box.right)/2,(box.top+box.bottom)/2],[box.left+2,box.bottom-2],[box.right-2,box.bottom-2]].every(([x,y])=>{
    const node=document.elementsFromPoint?.(x,y).find(el=>!portal.contains(el));
    return node&&scope.contains(node)&&!node.closest('button,a,label,input,select,textarea,[role="button"],[contenteditable]');
   });
   const choice=chooseNubyVisit({targets,blocked,position:point,size:s,viewport:v,visited:session.visited,clear});
   if(!choice){stopExploring();return;}
   const reflection=contextReaction(choice.target.kind,choice.target.done,evolutionProgress(progressRef.current),habitCreatureForm(progressRef.current).stage);
   if(!reflection){stopExploring();return;}
   session.visited.add(choice.target.key);session.visits++;
   if(choice.position&&!media?.matches&&!keyboardExplore){
    setAutoMoving(true);setPosition(choice.position);
    clearTimeout(moveTimer.current);moveTimer.current=setTimeout(()=>{moveTimer.current=null;setAutoMoving(false);},460);
   }
   say(reflection.message,reflection.mood);
   if(session.visits>=NUBY_VISIT_LIMIT||media?.matches||keyboardExplore){
    // Let the final animation and bubble finish, then return to manual mode.
    timer=setTimeout(stopExploring,470);
   }else timer=setTimeout(visit,NUBY_VISIT_INTERVAL);
  };
  timer=setTimeout(visit,NUBY_VISIT_DELAY);
  window.addEventListener('pointerdown',interrupt,true);
  window.addEventListener('keydown',interrupt,true);
  window.addEventListener('scroll',interrupt,true);
  window.addEventListener('resize',interrupt);
  window.visualViewport?.addEventListener('resize',interrupt);
  window.visualViewport?.addEventListener('scroll',interrupt);
  document.addEventListener('visibilitychange',interrupt);
  window.addEventListener('blur',interrupt);
  media?.addEventListener?.('change',interrupt);
  return()=>{clearTimeout(timer);window.removeEventListener('pointerdown',interrupt,true);window.removeEventListener('keydown',interrupt,true);window.removeEventListener('scroll',interrupt,true);window.removeEventListener('resize',interrupt);window.visualViewport?.removeEventListener('resize',interrupt);window.visualViewport?.removeEventListener('scroll',interrupt);document.removeEventListener('visibilitychange',interrupt);window.removeEventListener('blur',interrupt);media?.removeEventListener?.('change',interrupt);clearTimeout(moveTimer.current);};
 },[floating,exploring,comicOpen,portal,say,stopExploring,clearReaction,contextReaction]);
 useEffect(()=>{
  const move=e=>{
   const g=gesture.current;
   if(!g||e.pointerId!==g.id||(g.nativeTouch!=null&&!e.fromTouch))return;
   const distance=Math.hypot(e.clientX-g.x,e.clientY-g.y);
   if(!g.dragging){
    if(!g.held&&distance>(g.type==='touch'?TOUCH_HOLD_TOLERANCE:MOVE_TOLERANCE)){lastTap.current=null;cancel();}
    return;
   }
   if(distance<=MOVE_TOLERANCE&&!g.moved)return;
   g.moved=true;lastTap.current=null;setDragging(true);markTarget(nubyTargetAt(dockZone.current,e.clientX,e.clientY));
   if(e.cancelable)e.preventDefault();
   setPosition(clampNubyPosition({x:g.left+e.clientX-g.x,y:g.top+e.clientY-g.y},size(portal),viewport()));
  };
  const finish=e=>{
   const g=gesture.current;
   if(!g||g.id!==e.pointerId||(g.nativeTouch!=null&&!e.fromTouch))return;
   const now=Date.now();
   const tap=e.type==='pointerup'&&!g.held&&!g.moved&&now-g.started<=TAP_MS&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=MOVE_TOLERANCE&&e.target instanceof Node&&g.target.contains(e.target);
   const target=e.type==='pointerup'&&g.moved?nubyTargetAt(dockZone.current,e.clientX,e.clientY):null;
   cancel();
   if(target){
    lastTap.current=null;
    if(target.dataset.nubyTarget==='dock'){clearReaction();focusAfterMove.current=portal.contains(document.activeElement);setPosition(null);return;}
    if(target.dataset.nubyTarget==='habit'){
     say(target.dataset.nubyDone==='true'?'¡Un paso más! Tocá Desafío en este hábito para seguir explorando.':'Un pequeño paso cuenta. Completá este hábito a tu ritmo.',target.dataset.nubyDone==='true'?'warm':'curious');
    }else if(target.dataset.nubyTarget==='progress'){
     const p=evolutionProgress(progressRef.current);
     say(p.next?(p.next.xp-p.xp)+' XP para '+p.next.name+'. Cada paso cuenta.':'¡Llegaste al último nivel de esta edición!');
    }
    return;
   }
   if(!tap){lastTap.current=null;return;}
   const previous=lastTap.current;
   if(previous&&now-previous.time<=TAP_MS&&previous.type===g.type&&Math.hypot(g.x-previous.x,g.y-previous.y)<=24){
    lastTap.current=null;stopExploring();clearReaction();comicTrigger.current?.focus();setComicOpen(true);
   }else lastTap.current={time:now,type:g.type,x:g.x,y:g.y};
  };
  const abort=()=>{lastTap.current=null;cancel();};
  // Android/iOS can cancel Pointer Events for their native long-press menu
  // before our two-second hold expires. A non-passive listener on Nuby alone
  // prevents the native default and keeps the actual Touch identifier as the
  // source of truth until touchend/cancel. Pointer-only devices keep the path above.
  const handle=handleRef.current;
  const touchStart=e=>{
   if(e.touches.length!==1){abort();return;}
   const t=e.changedTouches[0];if(!t)return;
   if(!gesture.current)startRef.current?.({pointerId:t.identifier,clientX:t.clientX,clientY:t.clientY,pointerType:'touch',button:0,isPrimary:true,currentTarget:handle});
   const g=gesture.current;
   if(!g||g.type!=='touch')return;
   g.nativeTouch=t.identifier;
   if(e.cancelable)e.preventDefault();
   // Register blocking move/end listeners only during this one Nuby touch,
   // so normal scrolling elsewhere in LTC keeps its compositor path.
   if(!nativeCleanup.current){
    window.addEventListener('touchstart',touchAdditional,true);
    window.addEventListener('touchmove',touchMove,{passive:false,capture:true});
    window.addEventListener('touchend',touchEnd,{passive:false,capture:true});
    window.addEventListener('touchcancel',touchCancel,true);
    nativeCleanup.current=()=>{window.removeEventListener('touchstart',touchAdditional,true);window.removeEventListener('touchmove',touchMove,true);window.removeEventListener('touchend',touchEnd,true);window.removeEventListener('touchcancel',touchCancel,true);};
   }
  };
  const touchAdditional=e=>{if(gesture.current?.nativeTouch!=null&&e.touches.length>1)abort();};
  const touchEvent=(e,type,callback)=>{
   const g=gesture.current;if(!g||g.nativeTouch==null)return;
   const t=Array.from(e.changedTouches).find(item=>item.identifier===g.nativeTouch);
   if(!t)return;
   if(e.cancelable)e.preventDefault();
   callback({type,pointerId:g.id,clientX:t.clientX,clientY:t.clientY,target:t.target||e.target,fromTouch:true,cancelable:e.cancelable,preventDefault:()=>e.preventDefault()});
  };
  const touchMove=e=>touchEvent(e,'pointermove',move);
  const touchEnd=e=>touchEvent(e,'pointerup',finish);
  const touchCancel=e=>touchEvent(e,'pointercancel',finish);
  handle?.addEventListener('touchstart',touchStart,{passive:false});
  const key=e=>{
   if(e.key==='Escape'&&gesture.current)abort();
  };
  // Reparenting during a held touch can retarget its native click to the dock
  // (or another control). Suppress only that gesture's click, never a new
  // pointer gesture or a keyboard/assistive-technology activation.
  const newPointer=()=>{suppressHoldClick.current=false;};
  const click=e=>{
   if(!suppressHoldClick.current||e.detail===0)return;
   suppressHoldClick.current=false;e.preventDefault();e.stopImmediatePropagation();
  };
  window.addEventListener('pointerdown',newPointer,true);
  window.addEventListener('click',click,true);
  window.addEventListener('pointermove',move,{passive:false});
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  window.addEventListener('blur',abort);window.addEventListener('keydown',key);
  document.addEventListener('visibilitychange',abort);
  return()=>{
   if(gesture.current?.timer!=null)clearTimeout(gesture.current.timer);
   gesture.current=null;hovered.current?.removeAttribute('data-nuby-hover');clearTimeout(reactionTimer.current);
   handle?.removeEventListener('touchstart',touchStart);nativeCleanup.current?.();nativeCleanup.current=null;
   window.removeEventListener('pointerdown',newPointer,true);window.removeEventListener('click',click,true);
   window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);
   window.removeEventListener('blur',abort);window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',abort);
  };
 },[portal,cancel,markTarget,clearReaction,say,stopExploring]);
 const start=e=>{
  if(comicOpen||e.button!==0||e.isPrimary===false||gesture.current)return;
  const rect=portal.firstElementChild.getBoundingClientRect();
  const g={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top,dragging:floating,timer:null,started:Date.now(),type:e.pointerType,target:e.currentTarget,moved:false,held:false};
  gesture.current=g;stopExploring();clearReaction();
  if(floating){if(autoMoving)setPosition(bounded({x:rect.left,y:rect.top}));setDragging(true);}
  if(!floating){
   setHolding(true);
   g.timer=setTimeout(()=>{
    if(gesture.current!==g)return;
    g.timer=null;g.dragging=false;g.held=true;suppressHoldClick.current=true;lastTap.current=null;setHolding(false);setDragging(false);
    release();
   },HOLD_MS);
  }
 };
 startRef.current=start;
 const moveWithKeys=e=>{
  if(!floating)return;
  const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
  if(e.key==='Escape'){e.preventDefault();toggle();return;}
  if(delta){e.preventDefault();stopExploring();setPosition(p=>p&&bounded({x:p.x+delta[0],y:p.y+delta[1]}));}
 };
 return <div ref={dockZone} className="w-[136px] shrink-0">
  <div ref={dock}/>
  {floating&&<div data-nuby-target="dock" className={'flex min-h-[125px] flex-col items-center justify-center rounded-2xl border-2 border-dashed px-2 text-center '+(overDock?'border-teal-500 bg-teal-50 ring-2 ring-teal-500 dark:bg-teal-950/40':dragging?'border-violet-500 motion-safe:animate-pulse dark:border-violet-300':'border-violet-300 dark:border-violet-700')}>
   <FiPlus aria-hidden="true" className="mb-1 h-5 w-5 text-violet-600 dark:text-violet-300"/>
   <span className="text-xs text-slate-600 dark:text-slate-300">{overDock?'Soltá para volver':'Arrastrá a Nuby acá'}</span>
   <button type="button" className={control} onClick={toggle}>Volver al lugar</button>
  </div>}
  {createPortal(<div role={floating?'region':undefined} aria-label={floating?'Nuby flotante':undefined}
   className={floating?'pointer-events-none fixed z-40 flex w-[112px] flex-col items-center bg-transparent':'grid w-[136px] grid-cols-[minmax(0,7fr)_minmax(0,9fr)] items-stretch justify-items-center gap-x-1 gap-y-2'}
   style={floating?{left:position.x,top:position.y,transition:autoMoving?'left 440ms ease-out, top 440ms ease-out':undefined}:undefined}>
   <div ref={handleRef} onPointerDown={start} onContextMenu={e=>e.preventDefault()}
    className={'ltc-nuby-handle relative select-none '+(floating?'pointer-events-auto cursor-grab touch-none active:cursor-grabbing':'col-span-2 cursor-pointer touch-none')}
    style={{touchAction:'none',WebkitTouchCallout:'none',WebkitUserSelect:'none',userSelect:'none',WebkitTapHighlightColor:'transparent'}}
    title={floating?'Arrastrá a Nuby o tocá dos veces para reflexionar':'Doble toque para reflexionar; mantené presionado 2 segundos para liberar a Nuby'}>
    <CreatureVisual form={form} paused={comicOpen} floating={floating} mood={holding?'listening':dragging||autoMoving?'curious':reactionMood}/>
    {holding&&<div role="status" className="pointer-events-none absolute inset-x-0 top-0 rounded-lg bg-violet-700 px-1 py-1 text-center text-xs text-white">Liberando…</div>}
   </div>
   <button ref={action} type="button" className={floating?iconControl+' right-0 top-0 '+(dragging?'opacity-100':'opacity-80 hover:opacity-100'):dockControl+' border-slate-300 bg-white hover:bg-violet-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700'} onClick={toggle} onKeyDown={moveWithKeys}
    aria-label={floating?'Volver a colocar a Nuby':'Liberar a Nuby'}
    title={floating?'Usá las flechas para mover a Nuby o Escape para volver':'Liberar a Nuby sin mantener presionado'}>
    {floating?<span className="rounded-full bg-white p-1 shadow-sm dark:bg-slate-900"><FiX aria-hidden="true" size={14}/></span>:<><FiMove aria-hidden="true" size={16}/><span className="max-w-full break-words">Liberar</span></>}
   </button>
   <button ref={comicTrigger} type="button" className={floating?iconControl+' bottom-0 left-0':dockControl+' border-violet-300 bg-violet-50 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950 dark:hover:bg-violet-900'} aria-label="Reflexionar" aria-haspopup="dialog" onClick={()=>{lastTap.current=null;cancel();stopExploring();clearReaction();comicTrigger.current?.focus();setComicOpen(true);}}>{floating?<span className="rounded-full bg-white p-1 shadow-sm dark:bg-slate-900"><FiMessageCircle aria-hidden="true" size={14}/></span>:<><FiMessageCircle aria-hidden="true" size={16}/><span className="max-w-full break-words">Reflexionar</span></>}</button>
   {floating&&<button type="button" data-nuby-explore className={iconControl+' left-0 top-0'} aria-label={exploring?'Pausar exploración de Nuby':'Explorar con Nuby'} aria-pressed={exploring} title={exploring?'Pausar exploración':'Explorar hábitos cercanos'} onClick={beginExploring}><span className={'rounded-full p-1 shadow-sm '+(exploring?'bg-violet-100 dark:bg-violet-900':'bg-white dark:bg-slate-900')}>{exploring?<FiPause aria-hidden="true" size={14}/>:<FiCompass aria-hidden="true" size={14}/>}</span></button>}
  {floating&&reaction&&<div role="status" className={'pointer-events-none absolute z-10 w-44 max-w-[calc(100vw-24px)] rounded-xl border border-violet-300 bg-white p-2 text-xs font-medium text-slate-800 shadow-md dark:border-violet-600 dark:bg-slate-900 dark:text-slate-100 '+(position.y-viewport().top>110?'bottom-full mb-1':'top-full mt-1')} style={{left:Math.max(viewport().left+12-position.x,Math.min(0,viewport().left+viewport().width-position.x-188))}}>{reaction}</div>}
  </div>,portal)}
  {comicOpen&&<NubyComic key={uid} uid={uid} progress={progress} habitSnapshot={habitSnapshot} form={form} renderCreature={(mood,responseCue)=> <CreatureVisual form={form} floating paused={false} mood={mood} responseCue={responseCue}/>} onClose={()=>setComicOpen(false)}/>}
 </div>;
}





