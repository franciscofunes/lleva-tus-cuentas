import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import NubyMemory from './NubyMemory';
import NubyMemoryShare from './NubyMemoryShare';
import {NUBY_DEFAULT_STYLE,NUBY_PERSONALITIES,personalityPayload,nubyPersonalityKey,readNubyPersonality,writeNubyPersonality,nubyGuidedMood} from '../utils/nubyPersonality';
import {NUBY_COMPANION_FOCUSES,NUBY_HABIT_STATES,nubyHabitSnapshotKey} from '../utils/nubyCompanion';
import {evolutionProgress} from '../utils/habitEvolution';
import {NUBY_TOPICS,nubyTurns,requestNubyReflection,watchNubyOwner,isCurrentNubyOwner} from '../services/nubyReflectionService';

const topics=[
 {name:'Mis logros',lines:['Lo que repetís con intención puede convertirse en parte de quien sos. ¿Qué pequeño logro merece que lo reconozcas hoy?','A veces el progreso parece invisible. ¿Qué cambió en tu manera de actuar, aunque nadie más lo haya notado?','Un logro puede ser pedir ayuda, cambiar de idea o empezar otra vez. ¿Qué gesto merece atención hoy?','¿Qué parte de un avance conservarías aunque nadie pudiera medirlo?']},
 {name:'Mis metas',lines:['Una meta no tiene por qué ser una carrera. ¿Qué dirección te gustaría elegir, aun si avanzaras despacio?','¿Cuál sería un paso pequeño y concreto que podrías dar sin exigirte perfección?','¿Qué valor querés cuidar mientras avanzás hacia esa meta?','Si el camino cambia, ¿qué parte de tu intención seguiría siendo importante?']},
 {name:'Mis aprendizajes',lines:['Aprender también es cambiar de perspectiva. ¿Qué idea de estos días te gustaría llevar a tu vida cotidiana?','¿Qué pregunta sigue abierta para vos? No siempre necesitamos una respuesta inmediata.','¿Qué idea nueva te gustaría contrastar con algo que ya conocías?','¿Qué te sorprendió cuando miraste un problema de otra manera?']},
];
const action='min-h-[44px] rounded-full border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:opacity-50';
const secondary=action+' border-violet-400/60 bg-slate-900 text-violet-100';
const primary=action+' border-violet-300 bg-violet-200 text-slate-950';
const moods={calm:'Serena',curious:'Curiosa',warm:'Cálida',thoughtful:'Pensativa'};

function Bubble({children,own=false,delay=0}){
 return <div className={'relative min-w-0 max-w-[92%] break-words [overflow-wrap:anywhere] rounded-3xl border px-4 py-3 text-base leading-relaxed shadow-lg motion-safe:animate-nuby-bubble '+(own?'ml-auto rounded-br-md border-teal-300/50 bg-teal-950 text-teal-50':'mr-auto rounded-bl-md border-violet-300/50 bg-slate-900 text-white')} style={{animationDelay:delay+'ms'}}>
  {children}
 </div>;
}

export default function NubyComic({uid,progress,form,renderCreature,onClose,habitSnapshot}){
 const dialog=useRef(null),close=useRef(null),composer=useRef(null),latest=useRef(null),active=useRef(null),closeFn=useRef(onClose);
 closeFn.current=onClose;
 const [memoryOpen,setMemoryOpen]=useState(false),memoryButton=useRef(null),wasMemory=useRef(false);
 useEffect(()=>{if(!memoryOpen&&wasMemory.current)memoryButton.current?.focus();wasMemory.current=memoryOpen;},[memoryOpen]);
 // Default disabled until N5.5a's deployed rules, privacy and QA gates pass.
 const memoryEnabled=process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED==='true';
 const [memoryPicker,setMemoryPicker]=useState(false),[memorySelection,setMemorySelection]=useState(null);
 const [topic,setTopic]=useState(0),[step,setStep]=useState(0),[optIn,setOptIn]=useState(false),[consent,setConsent]=useState(false),[share,setShare]=useState(false);
 const [companionOpen,setCompanionOpen]=useState(false),[companionFocus,setCompanionFocus]=useState(''),[companionPreview,setCompanionPreview]=useState(null),[companion,setCompanion]=useState(null),[companionNotice,setCompanionNotice]=useState('');
 const habitKey=nubyHabitSnapshotKey(habitSnapshot);
 const [draft,setDraft]=useState(''),[exchanges,setExchanges]=useState([]),[pending,setPending]=useState(false),[error,setError]=useState(''),[mood,setMood]=useState('calm'),[context,setContext]=useState(null);
 const [styleState,setStyleState]=useState({owner:uid,style:NUBY_DEFAULT_STYLE,saved:NUBY_DEFAULT_STYLE,key:null});
 const [personalityOpen,setPersonalityOpen]=useState(false),[styleNotice,setStyleNotice]=useState('');
 const personalityButton=useRef(null),wasPersonality=useRef(false),styleTouched=useRef(false),replySequence=useRef(0);
 const ownerStyle=styleState.owner===uid?styleState:{style:NUBY_DEFAULT_STYLE,saved:NUBY_DEFAULT_STYLE,key:null};
 const style=ownerStyle.style,profile=NUBY_PERSONALITIES[style],selection=personalityPayload(style);
 useEffect(()=>{
  let active=true;styleTouched.current=false;
  setStyleState({owner:uid,style:NUBY_DEFAULT_STYLE,saved:NUBY_DEFAULT_STYLE,key:null});
  if(isCurrentNubyOwner(uid))nubyPersonalityKey(uid).then(key=>{
   if(!active||!isCurrentNubyOwner(uid)||!key)return;
   let saved=NUBY_DEFAULT_STYLE;try{saved=readNubyPersonality(window.localStorage,key);}catch{}
   setStyleState(previous=>({owner:uid,key,saved,style:styleTouched.current&&previous.owner===uid?previous.style:saved}));
  });
  return()=>{active=false;};
 },[uid]);
 useEffect(()=>{if(!personalityOpen&&wasPersonality.current)personalityButton.current?.focus();wasPersonality.current=personalityOpen;},[personalityOpen]);
 const p=evolutionProgress(progress);
 // Local visual state only: do not inspect message meaning or add fields to requests.
 const composing=consent&&Boolean(draft.trim());
 const guidedLines=profile.lines?.[topic]||topics[topic].lines;
 const replyCue=exchanges[exchanges.length-1]?.id||0;
 const portraitMood=exchanges.length?mood:consent?profile.mood:nubyGuidedMood(style,step);
 const visualMood=pending?'processing':composing?'listening':portraitMood;
 const cancel=useCallback(()=>{
  const request=active.current;active.current=null;
  if(request){clearTimeout(request.timer);request.controller.abort();}
 },[]);
 const reset=useCallback(()=>{
  cancel();setPending(false);setDraft('');setExchanges([]);setError('');setMood('calm');setContext(null);setMemoryPicker(false);setMemorySelection(null);setCompanionOpen(false);setCompanionFocus('');setCompanionPreview(null);setCompanion(null);setCompanionNotice('');
 },[cancel]);
 // A shared snapshot is frozen. Never silently refresh its scope or reuse echoes after a change.
 useLayoutEffect(()=>{
  if(companion?.sourceKey&&companion.sourceKey!==habitKey){reset();setCompanionNotice('El estado de tus hábitos cambió o dejó de estar disponible. Elegí de nuevo el acompañamiento.');}
  else if(companionPreview&&companionPreview!==habitKey)setCompanionPreview(null);
 },[companion,companionPreview,habitKey,reset]);
 const authorizeCompanion=()=>{
  if(!consent||!isCurrentNubyOwner(uid)||!Object.prototype.hasOwnProperty.call(NUBY_COMPANION_FOCUSES,companionFocus))return;
  const include=companionFocus==='habits'&&habitKey&&companionPreview===habitKey;
  const payload={consent:true,focus:companionFocus,...(include?{habitState:habitSnapshot.state}:{})};
  reset();setCompanion({payload,sourceKey:include?habitKey:null});
 };
 const leaveAi=()=>{reset();setConsent(false);setOptIn(false);setShare(false);};
 const chooseStyle=next=>{
  if(!isCurrentNubyOwner(uid)||!Object.prototype.hasOwnProperty.call(NUBY_PERSONALITIES,next)||next===style)return;
  styleTouched.current=true;leaveAi();setStep(0);setStyleNotice('');
  setStyleState(previous=>({...previous,owner:uid,style:next}));
 };
 const rememberStyle=next=>{
  if(!isCurrentNubyOwner(uid))return;
  styleTouched.current=true;
  let saved=false;try{saved=writeNubyPersonality(window.localStorage,ownerStyle.key,next);}catch{}
  if(saved){
   setStyleState(previous=>({...previous,saved:next}));
   setStyleNotice(next===NUBY_DEFAULT_STYLE?'Preferencia borrada de este dispositivo.':'Estilo guardado en este dispositivo.');
  }else setStyleNotice('No pudimos guardar o borrar la preferencia en este navegador.');
 };
 const resetStyle=()=>{chooseStyle(NUBY_DEFAULT_STYLE);if(ownerStyle.key)rememberStyle(NUBY_DEFAULT_STYLE);};
 useEffect(()=>{
  const element=dialog.current,previous=document.activeElement;
  const body=document.body,root=document.documentElement;
  const bodyOverflow=body.style.overflow,rootOverflow=root.style.overflow;
  const viewport=window.visualViewport;
  const fit=()=>{
   // Use the keyboard-reduced visual viewport at normal zoom; do not fight pinch zoom.
   if(viewport?.scale===1){
    element.style.setProperty('--nuby-height',viewport.height+'px');
    element.style.setProperty('--nuby-top',viewport.offsetTop+'px');
   }else{
    element.style.removeProperty('--nuby-height');
    element.style.removeProperty('--nuby-top');
   }
  };
  element.showModal();body.style.overflow='hidden';root.style.overflow='hidden';
  fit();viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);
  close.current?.focus({preventScroll:true});
  return()=>{
   cancel();
   if(element.open)element.close();
   viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);
   body.style.overflow=bodyOverflow;root.style.overflow=rootOverflow;
   if(previous?.isConnected)previous.focus({preventScroll:true});
  };
 },[cancel]);
 useEffect(()=>{
  if(!uid)return undefined;
  return watchNubyOwner(uid,()=>{reset();setConsent(false);setOptIn(false);setShare(false);setMemoryOpen(false);setPersonalityOpen(false);setStyleState({owner:null,style:NUBY_DEFAULT_STYLE,saved:NUBY_DEFAULT_STYLE,key:null});closeFn.current();});
 },[uid,reset]);
 useEffect(()=>{
  if(consent&&exchanges.length)latest.current?.scrollIntoView?.({block:'nearest',behavior:'auto'});
 },[consent,exchanges]);
 useEffect(()=>{if(consent&&!memoryPicker&&!personalityOpen&&!companionOpen)composer.current?.focus();},[consent,memoryPicker,personalityOpen,companionOpen]);
 const selectTopic=i=>{if(i!==topic){reset();setTopic(i);setStep(0);}};
 const submit=async event=>{
  event.preventDefault();
  if(!uid||!consent||active.current||memoryPicker||personalityOpen||companionOpen||!draft.trim())return;
  if(companion?.sourceKey&&companion.sourceKey!==habitKey){reset();setCompanionNotice('El estado de tus hábitos cambió. Elegí de nuevo el acompañamiento.');return;}
  let messages;
  try{messages=nubyTurns(exchanges,draft,NUBY_TOPICS[topic],share,memorySelection,selection,companion?.payload);}catch{setError('Escribí un mensaje de hasta 1200 caracteres.');return;}
  const user=draft.trim(),controller=new AbortController();
  const request={controller,timer:null};active.current=request;
  setPending(true);setError('');setCompanionNotice('');
  request.timer=setTimeout(()=>{
   if(active.current!==request)return;
   cancel();setPending(false);setError('Nuby tardó demasiado. Podés reintentar con tu mensaje.');
  },32000);
  try{
   const reply=await requestNubyReflection(uid,{consent:true,shareProgress:share,topic:NUBY_TOPICS[topic],messages,...(memorySelection?{memorySelection}:{}),...(selection?{personality:selection}:{}),...(companion?{companion:companion.payload}:{})},controller.signal);
   if(active.current!==request||controller.signal.aborted)return;
   const id=++replySequence.current; // volatile render cue, never sent or persisted
   setExchanges(previous=>[...previous.slice(-3),{id,user,bubbles:reply.bubbles}]);setDraft('');setMood(reply.mood);setContext(reply.contextStatus);
  }catch(e){
   if(active.current===request&&!controller.signal.aborted){
    if(e?.code==='NUBY_MEMORY_UNAVAILABLE'){reset();setError('Los recuerdos ya no están disponibles o cambiaron. Volvé a elegirlos para iniciar una nueva charla.');}
    else setError(e?.message||'Nuby no pudo responder ahora.');
   }
  }finally{
   if(active.current===request){clearTimeout(request.timer);active.current=null;setPending(false);}
  }
 };
 return createPortal(<dialog ref={dialog} aria-label="Universo de Nuby"
  onCancel={e=>{e.preventDefault();cancel();setMemoryOpen(false);onClose();}}
  className="ltc-nuby-universe fixed inset-x-0 m-0 items-center justify-center open:flex max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-white backdrop:bg-slate-950/70 backdrop:backdrop-blur-md"
  style={{paddingTop:'max(8px, env(safe-area-inset-top))',paddingBottom:'max(8px, env(safe-area-inset-bottom))',paddingLeft:'max(8px, env(safe-area-inset-left))',paddingRight:'max(8px, env(safe-area-inset-right))'}}>
  <div className="relative isolate mx-auto flex h-full max-h-full min-h-0 w-full max-w-4xl flex-col overflow-hidden rounded-2xl sm:h-auto sm:rounded-3xl bg-[#17132d] text-white shadow-2xl">
   <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"><div className="absolute inset-0 scale-110 opacity-60 blur-sm motion-safe:animate-pulse" style={{backgroundImage:'radial-gradient(circle at 25% 30%, #7653b5, transparent 35%), radial-gradient(circle at 80% 70%, #247e85, transparent 40%), repeating-linear-gradient(0deg, transparent 0 18px, #30264e 18px 36px), repeating-linear-gradient(90deg, transparent 0 18px, #49336a 18px 36px)'}}/><div className="absolute inset-0 opacity-50" style={{backgroundImage:'radial-gradient(circle, #e4d5ff 1px, transparent 2px)',backgroundSize:'39px 43px'}}/></div>
   <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2">
    <div><h2 className="font-mono text-lg font-bold tracking-wide text-violet-100">{uid&&!memoryOpen?<button ref={personalityButton} type="button" aria-label="Estilo de Nuby" aria-expanded={personalityOpen} disabled={pending||memoryPicker} className="min-h-[44px] rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:opacity-50" onClick={()=>setPersonalityOpen(v=>!v)}>NUBY<span className="block font-sans text-xs font-normal tracking-normal text-violet-200">{profile.label} · Estilo</span></button>:'NUBY'}</h2>{(!uid||memoryOpen)&&<p className="text-xs text-slate-200">El aura de Lita</p>}</div>
    <div className="flex flex-wrap gap-2">{uid&&!memoryOpen&&!personalityOpen&&<button ref={memoryButton} type="button" className={secondary} onClick={()=>{leaveAi();setMemoryOpen(true);}}>Mis recuerdos</button>}<button ref={close} type="button" onClick={()=>{cancel();setMemoryOpen(false);onClose();}} className={secondary}>Salir</button></div>
   </header>
   <div data-nuby-layout={memoryOpen?'memory':personalityOpen?'personality':consent?'chat':optIn?'consent':'guided'} className="ltc-nuby-scroll flex min-h-0 min-w-0 flex-auto flex-col gap-3 overflow-x-hidden overflow-y-auto px-4 pb-4 sm:px-6">
    {memoryOpen?<NubyMemory key={uid} uid={uid} onBack={()=>setMemoryOpen(false)}/>:personalityOpen?<section aria-label="Personalidad de Nuby" className="mx-auto w-full max-w-xl space-y-3 rounded-2xl border border-violet-300/50 bg-slate-900 p-4 text-white">
     <h3 className="text-lg font-semibold text-violet-100">¿Cómo preferís conversar?</h3>
     <p className="text-sm text-slate-200">Elegí el estilo de Nuby. Cambia sus preguntas, su expresión y, si aceptás conversar con IA, la forma de responder. Cambiarlo reinicia la charla. No analiza tu personalidad ni otorga XP.</p>
     <div role="group" aria-label="Estilos de conversación" className="grid gap-2 sm:grid-cols-2">
      {Object.entries(NUBY_PERSONALITIES).map(([key,value])=><button key={key} type="button" aria-pressed={style===key} className={(style===key?primary:secondary)+' !rounded-xl text-left'} onClick={()=>chooseStyle(key)}><span className="block">{value.label}</span><span className="block text-xs font-normal">{value.description}</span></button>)}
     </div>
     <p className="text-xs text-slate-300">Si querés, recordá solo el estilo en este navegador. No se guardan mensajes, recuerdos ni progreso. Si no lo guardás, al salir vuelve el último estilo guardado o el equilibrado. No se sincroniza; otras personas con acceso al dispositivo podrían ver datos locales.</p>
     {!ownerStyle.key&&<p className="text-xs text-slate-300">Si el navegador no permite guardar preferencias, el estilo se aplica solo a esta charla.</p>}
     {ownerStyle.saved!==NUBY_DEFAULT_STYLE&&<p className="text-xs text-teal-200">Guardado en este dispositivo: {NUBY_PERSONALITIES[ownerStyle.saved].label}</p>}
     <div className="flex flex-wrap gap-2">
      <button type="button" className={primary} disabled={!ownerStyle.key||style===NUBY_DEFAULT_STYLE||style===ownerStyle.saved} onClick={()=>rememberStyle(style)}>Recordar estilo en este dispositivo</button>
      <button type="button" className={secondary} onClick={resetStyle}>Restablecer estilo</button>
      <button type="button" className={secondary} onClick={()=>setPersonalityOpen(false)}>Volver a Nuby</button>
     </div>
     {styleNotice&&<p role="status" className="text-xs text-teal-200">{styleNotice}</p>}
    </section>:<>
    <div className="ltc-nuby-hero flex shrink-0 items-center justify-center gap-3 sm:gap-8">
     <div className="relative flex min-h-[156px] shrink-0 flex-col items-center justify-center px-2 text-white" data-nuby-mood={pending?'thinking':portraitMood} data-nuby-expression={visualMood}>
      <span aria-hidden="true" className="absolute left-0 top-4 h-3 w-3 bg-teal-200 motion-safe:animate-pulse"/>
      <span aria-hidden="true" className="absolute right-0 top-8 h-2 w-2 bg-amber-200 motion-safe:animate-pulse"/>
      <div className="ltc-nuby-portrait"><div className="motion-safe:animate-nuby-drift">{renderCreature(visualMood,replyCue)}</div></div>
      <p className="relative text-center font-mono text-xs font-semibold text-violet-100">{form.name}</p>
      {consent&&<p className="text-xs text-teal-200">{pending?'Pensando…':composing?'Escuchando…':moods[portraitMood]}</p>}
     </div>
     <div className="ltc-nuby-path flex min-w-0 flex-col gap-1">
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-violet-200">Tu camino</p>
      <p className="text-2xl font-bold tabular-nums text-violet-100">{p.xp} XP</p>
      <p className="text-sm text-slate-100">{p.completed} {p.completed===1?'desafío completado':'desafíos completados'} · Nivel {p.index+1}</p>
      <p className="text-xs text-slate-200">Tu progreso no mide tu valor ni lo que sabés.</p>
     </div>
    </div>
    <div className="flex shrink-0 flex-wrap justify-center gap-2" role="group" aria-label="Elegí una reflexión">
     {topics.map((t,i)=><button type="button" key={t.name} aria-pressed={topic===i} disabled={pending}
      className={topic===i?primary:secondary} onClick={()=>selectTopic(i)}>{t.name}</button>)}
    </div>
    {!consent?<div className="mx-auto flex w-full min-w-0 max-w-xl shrink-0 flex-col gap-3">
     <div aria-live="polite"><Bubble><p className="mb-1 font-mono text-xs font-bold text-violet-200">NUBY · {topics[topic].name}</p>{guidedLines[step%guidedLines.length]}</Bubble></div>
     <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className={secondary} onClick={()=>setStep(s=>(s+1)%guidedLines.length)}>Otra pregunta</button>
      {uid&&!optIn&&<button type="button" className={primary} onClick={()=>{styleTouched.current=true;setOptIn(true);}}>Conversar con IA</button>}
     </div>
     <p className="text-xs text-slate-200">Reflexiones guiadas, sin IA. No se guardan respuestas ni se otorgan XP.</p>
     {optIn&&<section className="space-y-3 rounded-2xl border border-violet-300/50 bg-slate-900 p-4 text-white" aria-label="Consentimiento de Nuby">
      <p className="text-sm">Si aceptás, tus mensajes, el tema y el estilo de conversación elegido (si no es el predeterminado) se envían al proveedor de IA de Lita. Evitá incluir información sensible. No guardamos esta charla en LTC ni en Lita; el proveedor puede procesarla o retenerla según sus políticas.</p>
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)} className="h-5 w-5 shrink-0 accent-violet-400"/> Compartir mis XP y desafíos completados</label>
      <p className="text-xs text-slate-300">Opcional: solo esos dos contadores, nunca tus finanzas ni respuestas de desafíos. Conversar no da XP.</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={()=>{setConsent(true);setOptIn(false);}}>Acepto conversar con IA</button><button type="button" className={secondary} onClick={leaveAi}>Seguir sin IA</button></div>
     </section>}
    </div>:<div className="mx-auto flex w-full min-w-0 max-w-xl flex-auto flex-col gap-3">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-semibold text-teal-200">Conversación con IA</p>
      <button type="button" className={secondary} onClick={leaveAi}>Volver sin IA</button>
     </div>
     <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-100"><input type="checkbox" checked={share} onChange={e=>{reset();setShare(e.target.checked);}} className="h-5 w-5 shrink-0 accent-violet-400"/> Compartir progreso (cambiarlo reinicia esta charla)</label>
     <div className="space-y-2 rounded-xl border border-violet-300/40 bg-slate-900 p-3">
      {companionNotice&&<p role="status" className="text-xs text-amber-200">{companionNotice}</p>}
      {companion?<><p role="status" className="text-sm text-teal-200">Acompañamiento autorizado: {NUBY_COMPANION_FOCUSES[companion.payload.focus].label}{companion.payload.habitState?' · '+NUBY_HABIT_STATES[companion.payload.habitState]:''}</p><button type="button" className={secondary} onClick={reset}>Dejar de compartir acompañamiento</button></>:<>
       <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-200">Sin acompañamiento compartido.</p><button type="button" className={secondary} aria-expanded={companionOpen} aria-controls="nuby-companion" disabled={pending||memoryPicker} onClick={()=>{setCompanionOpen(v=>!v);setCompanionFocus('');setCompanionPreview(null);}}>Acompañamiento</button></div>
       {companionOpen&&<section id="nuby-companion" aria-label="Elegí un acompañamiento" className="space-y-3 border-t border-violet-300/30 pt-3">
        <p className="text-sm text-slate-100">Elegí qué querés conversar. Cambiar el contexto reinicia la charla. No se consultan metas de ahorro, diario ni historial.</p>
        <div role="group" aria-label="Enfoque de acompañamiento" className="flex flex-wrap gap-2">{Object.entries(NUBY_COMPANION_FOCUSES).map(([key,value])=><button key={key} type="button" className={companionFocus===key?primary:secondary} aria-pressed={companionFocus===key} onClick={()=>{setCompanionFocus(key);setCompanionPreview(null);}}>{value.label}</button>)}</div>
        {companionFocus&&<p className="text-sm text-slate-200">{NUBY_COMPANION_FOCUSES[companionFocus].prompt}</p>}
        {companionFocus==='habits'&&(habitKey?<><button type="button" className={secondary} aria-pressed={companionPreview===habitKey} onClick={()=>setCompanionPreview(v=>v===habitKey?null:habitKey)}>Incluir estado de hoy</button>{companionPreview===habitKey&&<p className="text-sm text-violet-100">Estado a compartir: {NUBY_HABIT_STATES[habitSnapshot.state]}. Solo esta categoría, sin nombres, fechas ni cantidades.</p>}</>:<p className="text-xs text-slate-300">Estado de hoy no disponible. Podés conversar sin ese dato.</p>)}
        <p className="text-xs text-slate-300">El enfoque y, si lo elegís, ese estado se enviarán al proveedor de IA al pulsar Enviar. No se guardan ni otorgan XP.</p>
        <div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={()=>{setCompanionOpen(false);setCompanionFocus('');setCompanionPreview(null);}}>Cancelar acompañamiento</button><button type="button" className={primary} disabled={!companionFocus} onClick={authorizeCompanion}>Autorizar acompañamiento</button></div>
       </section>}
      </>}
     </div>
     {memoryEnabled&&<div className="space-y-2 rounded-xl border border-violet-300/40 bg-slate-900 p-3">
      {memorySelection?<><p role="status" className="text-xs text-teal-200">{memorySelection.records.length} recuerdo(s) autorizado(s) para esta charla. Se verifican al enviar.</p><button type="button" className={secondary} onClick={reset}>Dejar de compartir recuerdos</button></>:!memoryPicker&&<><p className="text-xs text-slate-200">Sin recuerdos compartidos. Si elegís recuerdos, se reinicia la charla.</p><button type="button" className={secondary} onClick={()=>{reset();setMemoryPicker(true);}}>Elegir recuerdos para la IA</button></>}
      {memoryPicker&&<NubyMemoryShare key={uid} uid={uid} primary={primary} secondary={secondary} onCancel={()=>setMemoryPicker(false)} onApply={records=>{setMemorySelection({consent:true,records});setMemoryPicker(false);}}/>}
     </div>}
     {context==='unavailable'&&<p role="status" className="text-xs text-amber-200">No se pudo verificar tu progreso. Nuby respondió sin esos datos.</p>}
     {context==='verified'&&<p className="text-xs text-teal-200">Progreso verificado compartido.</p>}
     <div className="flex flex-col gap-3" aria-live="polite" aria-label="Viñetas de la conversación">
      {!exchanges.length&&!pending&&<p className="text-sm text-slate-200">Contale a Nuby algo sobre {topics[topic].name.toLowerCase().replace('mis ','tus ')}.</p>}
      {exchanges.map((exchange,i)=><React.Fragment key={exchange.id}>
       <Bubble own><p className="mb-1 text-xs font-semibold text-teal-200">Vos</p>{exchange.user}</Bubble>
       {exchange.bubbles.map((text,j)=><Bubble key={j} delay={i===exchanges.length-1?j*150:0}><p className="mb-1 text-xs font-mono font-bold text-violet-200">NUBY</p>{text}</Bubble>)}
      </React.Fragment>)}
      {pending&&<><Bubble own>{draft.trim()}</Bubble><Bubble><span className="motion-safe:animate-pulse">Nuby está pensando…</span></Bubble></>}
      <div ref={latest}/>
     </div>
     {error&&<p role="alert" className="text-sm text-amber-200">{error}{draft.trim()?' Tu mensaje sigue acá.':''}</p>}
     <form onSubmit={submit} className="mt-auto flex shrink-0 flex-col gap-2">
      <label htmlFor="nuby-message" className="text-sm font-semibold text-violet-100">Tu mensaje</label>
      <textarea ref={composer} id="nuby-message" rows={3} maxLength={1200} value={draft} disabled={pending||memoryPicker||companionOpen} onChange={e=>setDraft(e.target.value)} placeholder="¿Qué estás descubriendo de vos?" className="w-full min-w-0 resize-none rounded-2xl border border-violet-300/60 bg-slate-900 p-3 text-base text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-300"/>
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-300">{draft.length}/1200 · Sin XP</span>{pending?<button key="cancel" type="button" className={secondary} onClick={e=>{e.preventDefault();cancel();setPending(false);}}>Cancelar respuesta</button>:<button key="send" type="submit" disabled={!draft.trim()||memoryPicker||companionOpen} className={primary}>{error?'Reintentar':'Enviar'}</button>}</div>
     </form>
     <p className="text-xs text-slate-300">Nuby usa los turnos recientes y solo los contextos que autorizaste. Al salir se descarta la charla. No reemplaza asesoramiento profesional.</p>
    </div>}
    </>}
   </div>
  </div>
 </dialog>,document.body);
}

