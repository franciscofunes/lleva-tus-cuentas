import {createHabitCreatureMotion,nubyPortraitAttention} from "../utils/habitCreatureMotion";
import React from 'react';
import '@testing-library/jest-dom';
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {TextEncoder} from 'util';
import NubyComic from './NubyComic';
import {nubyHabitSnapshot,nubyHabitSnapshotKey,isNubyCompanion} from '../utils/nubyCompanion';
import {loadNubyMemories} from '../services/nubyMemoryService';
jest.mock('../services/nubyMemoryService',()=>({loadNubyMemories:jest.fn()}));
import {auth} from '../shared/config/firebase/firebase.config';
import {nubyTurns,requestNubyReflection,validateNubyReply,isCurrentNubyOwner} from '../services/nubyReflectionService';

jest.mock('../shared/config/firebase/firebase.config',()=>({auth:{currentUser:null,onAuthStateChanged:jest.fn()}}));
let oldFetch,oldEncoder,showModal,closeModal,ownerChanged,oldMemoryFlag;
const progress=Object.freeze({xp:343,completed:34});
const reply={source:'ai',mood:'curious',bubbles:['Una pausa también es avanzar.','¿Qué descubriste hoy?'],context:{status:'not_shared'}};
const response=(data=reply,status=200)=>({ok:status===200,status,json:async()=>data});
const props={uid:'owner-a',progress,form:{name:'Explorador'},renderCreature:(mood,cue)=><div data-testid="creature" data-mood={mood} data-cue={cue}/>,onClose:jest.fn()};
beforeEach(()=>{
 oldMemoryFlag=process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED;delete process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED;loadNubyMemories.mockReset();
 oldFetch=global.fetch;oldEncoder=global.TextEncoder;global.TextEncoder=TextEncoder;global.fetch=jest.fn();
 auth.currentUser={uid:'owner-a',getIdToken:jest.fn().mockResolvedValue('test-owner-token')};
 auth.onAuthStateChanged.mockImplementation(fn=>{ownerChanged=fn;return jest.fn();});
 showModal=HTMLDialogElement.prototype.showModal;closeModal=HTMLDialogElement.prototype.close;
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(()=>{
 if(oldMemoryFlag===undefined)delete process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED;else process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED=oldMemoryFlag;
 global.fetch=oldFetch;global.TextEncoder=oldEncoder;
 HTMLDialogElement.prototype.showModal=showModal;HTMLDialogElement.prototype.close=closeModal;
});
const click=name=>fireEvent.click(screen.getByRole('button',{name}));
const enter=()=>{click('Conversar con IA');click('Acepto conversar con IA');};
const send=text=>{fireEvent.change(screen.getByLabelText('Tu mensaje'),{target:{value:text}});click('Enviar');};
const payload=i=>JSON.parse(global.fetch.mock.calls[i][1].body);

test('no automatic IA call; affirmative consent then real multi-turn comic, mood and no XP writes',async()=>{
 global.fetch.mockResolvedValue(response());
 render(<NubyComic {...props}/>);
 expect(screen.getByText(/Reflexiones guiadas, sin IA/)).toBeInTheDocument();
 click('Mis metas');click('Otra pregunta');
 expect(global.fetch).not.toHaveBeenCalled();
 click('Conversar con IA');
 expect(screen.getByRole('checkbox')).not.toBeChecked();
 expect(global.fetch).not.toHaveBeenCalled();
 click('Acepto conversar con IA');
 expect(global.fetch).not.toHaveBeenCalled();
 send('Quiero leer más.');
 await screen.findByText(reply.bubbles[0]);
 expect(screen.getByTestId('creature')).toHaveAttribute('data-mood','curious');
 expect(payload(0)).toEqual({consent:true,shareProgress:false,topic:'goals',messages:[{role:'user',content:'Quiero leer más.'}]});
 expect(global.fetch.mock.calls[0][0]).toContain('/api/ltc/nuby-reflection');
 expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer test-owner-token');
 send('Puedo leer diez minutos.');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(2));
 expect(payload(1).messages).toEqual([{role:'user',content:'Quiero leer más.'},{role:'assistant',content:reply.bubbles.join('\n')},{role:'user',content:'Puedo leer diez minutos.'}]);
 await waitFor(()=>expect(screen.getByLabelText('Tu mensaje')).toHaveValue(''));
 expect(progress).toEqual({xp:343,completed:34});
 expect(screen.getByText('343 XP')).toHaveClass('text-violet-100');
 expect(screen.getAllByText(reply.bubbles[0],{exact:true})).toHaveLength(2);
});
test('optional progress is separate and revocation clears all prior messages and aborts',async()=>{
 let finish;
 global.fetch.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<NubyComic {...props}/>);
 click('Conversar con IA');fireEvent.click(screen.getByRole('checkbox'));click('Acepto conversar con IA');
 send('Mensaje privado');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 expect(payload(0).shareProgress).toBe(true);
 const signal=global.fetch.mock.calls[0][1].signal;
 fireEvent.click(screen.getByRole('checkbox'));
 expect(signal.aborted).toBe(true);
 await act(async()=>finish(response({...reply,context:{status:'verified',progress:{xp:343,completed:34}}})));
 expect(screen.queryByText('Mensaje privado')).not.toBeInTheDocument();
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 global.fetch.mockResolvedValue(response());
 send('Nuevo tema');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(1).messages).toEqual([{role:'user',content:'Nuevo tema'}]);
 expect(payload(1).shareProgress).toBe(false);
 click('Volver sin IA');
 expect(screen.queryByText('Nuevo tema')).not.toBeInTheDocument();
 expect(screen.getByText(/Reflexiones guiadas, sin IA/)).toBeInTheDocument();
});
test('provider failure preserves draft; retry succeeds; unavailable progress is clearly labeled',async()=>{
 global.fetch.mockResolvedValueOnce(response({source:'unavailable'},503)).mockResolvedValueOnce(response({...reply,context:{status:'unavailable'}}));
 render(<NubyComic {...props}/>);
 click('Conversar con IA');fireEvent.click(screen.getByRole('checkbox'));click('Acepto conversar con IA');
 send('Me cuesta mantener el hábito.');
 await screen.findByRole('alert');
 expect(screen.getByLabelText('Tu mensaje')).toHaveValue('Me cuesta mantener el hábito.');
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 click('Reintentar');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(0)).toEqual(payload(1));
 expect(screen.getByText(/No se pudo verificar tu progreso/)).toBeInTheDocument();
});
test('cancel and close ignore stale replies, prevent double submit and discard session',async()=>{
 let finish;
 global.fetch.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 const {unmount}=render(<NubyComic {...props}/>);
 enter();send('Sin guardar');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 expect(screen.queryByRole('button',{name:'Enviar'})).not.toBeInTheDocument();
 click('Cancelar respuesta');
 expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(true);
 expect(screen.getByLabelText('Tu mensaje')).toHaveValue('Sin guardar');
 await act(async()=>finish(response()));
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 click('Enviar');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(2));
 const signal=global.fetch.mock.calls[1][1].signal;
 unmount();expect(signal.aborted).toBe(true);
 await act(async()=>finish(response()));
 render(<NubyComic {...props}/>);
 expect(screen.queryByText('Sin guardar')).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Tu mensaje')).not.toBeInTheDocument();
});
test('account switch invalidates in-flight request and old UID cannot send',async()=>{
 let finish;
 global.fetch.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 render(<NubyComic {...props}/>);
 enter();send('Solo de A');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 auth.currentUser={uid:'owner-b',getIdToken:jest.fn()};
 act(()=>ownerChanged(auth.currentUser));
 expect(props.onClose).toHaveBeenCalled();
 expect(screen.queryByLabelText('Tu mensaje')).not.toBeInTheDocument();
 expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(true);
 await act(async()=>finish(response()));
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 await expect(requestNubyReflection('owner-a',{consent:true,shareProgress:false,topic:'goals',messages:[]},new AbortController().signal)).rejects.toThrow('Sesión inválida');
 expect(global.fetch).toHaveBeenCalledTimes(1);
});
test('payload and provider result bounds; client never applies returned XP or HTML',()=>{
 const history=Array.from({length:5},()=>({user:'🙂'.repeat(600),bubbles:['é'.repeat(360),'é'.repeat(360),'é'.repeat(360)]}));
 const messages=nubyTurns(history,'🙂'.repeat(600),'learning',false);
 expect(messages.length).toBeLessThanOrEqual(7);
 expect(messages.length%2).toBe(1);
 expect(new TextEncoder().encode(JSON.stringify({consent:true,shareProgress:false,topic:'learning',messages})).byteLength).toBeLessThanOrEqual(10000);
 expect(()=>validateNubyReply({...reply,source:'local'},false)).toThrow();
 expect(()=>validateNubyReply({...reply,mood:'wrong'},false)).toThrow();
 expect(()=>validateNubyReply({...reply,context:{status:'verified',progress:{xp:999,completed:99}}},false)).toThrow();
 expect(validateNubyReply({...reply,xp:999},false)).toEqual({bubbles:reply.bubbles,mood:reply.mood,contextStatus:'not_shared'});
});

test('Nuby owns its scroll and releases both page scroll locks on close',()=>{
 const oldRoot=document.documentElement.style.overflow,oldBody=document.body.style.overflow;
 document.documentElement.style.overflow='auto';document.body.style.overflow='scroll';
 const {unmount}=render(<NubyComic {...props}/>);
 expect(screen.getByRole('dialog')).toHaveClass('ltc-nuby-universe','overflow-hidden');
 expect(screen.getByRole('dialog').querySelector('.ltc-nuby-scroll')).toHaveClass('overflow-y-auto','overflow-x-hidden');
 expect(document.documentElement.style.overflow).toBe('hidden');
 expect(document.body.style.overflow).toBe('hidden');
 unmount();
 expect(document.documentElement.style.overflow).toBe('auto');
 expect(document.body.style.overflow).toBe('scroll');
 document.documentElement.style.overflow=oldRoot;document.body.style.overflow=oldBody;
});

test('motion interpolates moods, blinks, and settles in a static reduced-motion pose',()=>{
 const motion=createHabitCreatureMotion();
 const calm=motion(0,false,'calm');
 const initial=motion(100,true,'curious');
 expect(initial.tilt).toBeCloseTo(calm.tilt);
 const after=motion(160,true,'curious');
 expect(after.tilt).toBeGreaterThan(initial.tilt);
 expect(after.tilt).toBeLessThan(0.11);
 let blink=false,open=false;
 for(let now=200;now<6000;now+=40){
  const pose=motion(now,true,'curious');
  if(pose.eye<0.3)blink=true;
  if(pose.eye>0.9)open=true;
  expect(Object.values(pose).every(Number.isFinite)).toBe(true);
  expect(pose.stretch).toBeGreaterThan(0.95);
  expect(pose.stretch).toBeLessThan(1.05);
 }
 expect(blink&&open).toBe(true);
 const resumed=motion(900000,true,'thoughtful');
 expect(Math.abs(resumed.tilt)).toBeLessThan(0.2);
 const still=motion(900001,false,'thoughtful');
 expect(motion(999999,false,'thoughtful')).toEqual(still);
 expect(still).toMatchObject({stretch:1,arm:0,leaf:0,wing:0});
 expect(motion(0,false,'__proto__')).toEqual(calm);
});

test('local attention follows composition, pending, cancellation and validated replies without changing requests or XP',async()=>{
 let finish;
 global.fetch.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<NubyComic {...props}/>);
 const expression=()=>screen.getByTestId('creature').getAttribute('data-mood');
 expect(expression()).toBe('calm');
 enter();
 fireEvent.change(screen.getByLabelText('Tu mensaje'),{target:{value:'Una reflexión'}});
 expect(expression()).toBe('listening');
 expect(global.fetch).not.toHaveBeenCalled();
 click('Enviar');
 expect(expression()).toBe('processing');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 expect(payload(0)).toEqual({consent:true,shareProgress:false,topic:'achievements',messages:[{role:'user',content:'Una reflexión'}]});
 click('Cancelar respuesta');
 expect(expression()).toBe('listening');
 await act(async()=>finish(response({...reply,mood:'warm'})));
 expect(expression()).toBe('listening');
 global.fetch.mockResolvedValueOnce(response({...reply,mood:'warm'}));
 click('Enviar');
 await screen.findByText(reply.bubbles[0]);
 expect(expression()).toBe('warm');
 click('Volver sin IA');
 expect(expression()).toBe('calm');
 expect(progress).toEqual({xp:343,completed:34});
 expect(()=>validateNubyReply({...reply,mood:'processing'},false)).toThrow();
});

test('body language differentiates attention, processing and warmth with bounded motion and a static aura',()=>{
 const motion=createHabitCreatureMotion();
 const listen=motion(0,false,'listening'),think=motion(0,false,'processing'),warm=motion(0,false,'warm');
 expect(listen.eye).toBeGreaterThan(think.eye);
 expect(listen.gaze).toBeGreaterThan(think.gaze);
 expect(warm.mouth).toBeGreaterThan(think.mouth);
 expect(warm.aura).toBeGreaterThan(think.aura);
 expect(listen.auraWave).toBe(0);
 expect(motion(50000,false,'listening')).toEqual(listen);
 let prev=motion(50010,true,'processing');
 expect(prev.gaze).toBeCloseTo(listen.gaze);
 for(let t=50050;t<54000;t+=40){
  const pose=motion(t,true,'processing');
  expect(Object.values(pose).every(Number.isFinite)).toBe(true);
  expect(Math.abs(pose.gaze)).toBeLessThanOrEqual(.019);
  expect(Math.abs(pose.gazeY)).toBeLessThanOrEqual(.019);
  expect(pose.auraWave).toBeGreaterThanOrEqual(0);
  expect(pose.auraWave).toBeLessThanOrEqual(1);
  expect(Math.abs(pose.nod-prev.nod)).toBeLessThan(.1);
  prev=pose;
 }
 expect(prev.gaze).toBeCloseTo(think.gaze,3);
 expect(motion(900000,false,'processing')).toEqual(think);
});

test('portrait attention normalizes only primary unpressed mouse or pen inside the local bounds',()=>{
 const rect={left:10,top:20,width:100,height:80};
 const event={isPrimary:true,buttons:0,pointerType:'mouse',clientX:110,clientY:20};
 expect(nubyPortraitAttention(event,rect)).toEqual({x:1,y:1});
 expect(nubyPortraitAttention({...event,pointerType:'pen',clientX:10,clientY:100},rect)).toEqual({x:-1,y:-1});
 for(const invalid of [{isPrimary:false},{buttons:1},{pointerType:'touch'},{clientX:111},{clientY:NaN}])
  expect(nubyPortraitAttention({...event,...invalid},rect)).toBeNull();
 expect(nubyPortraitAttention(event,{...rect,width:0})).toBeNull();
});
test('directional gaze, microexpressions and emotional transitions stay bounded and settle',()=>{
 const motion=createHabitCreatureMotion();
 const neutral=motion(0,false,'calm');
 let pose;
 for(let t=100;t<1600;t+=40)pose=motion(t,true,'calm',{x:1,y:1});
 expect(pose.gaze).toBeGreaterThan(.03);
 expect(pose.gazeY).toBeGreaterThan(.02);
 expect(pose.earBias).toBeGreaterThan(.04);
 for(let t=1600;t<3200;t+=40)pose=motion(t,true,'calm',{x:-1,y:-1});
 expect(pose.gaze).toBeLessThan(-.03);
 expect(pose.gazeY).toBeLessThan(-.02);
 const before=pose;
 pose=motion(3240,true,'warm',{x:Infinity,y:NaN});
 expect(Math.abs(pose.gaze-before.gaze)).toBeLessThan(.025);
 for(let t=3280;t<9000;t+=40){
  pose=motion(t,true,'warm');
  expect(Object.values(pose).every(Number.isFinite)).toBe(true);
  expect(Math.abs(pose.gaze)).toBeLessThanOrEqual(.065);
  expect(Math.abs(pose.ear)).toBeLessThan(.07);
  expect(pose.cheek).toBeGreaterThanOrEqual(1);
  expect(pose.cheek).toBeLessThanOrEqual(1.13);
 }
 expect(pose.gaze).toBeCloseTo(0,3);
 expect(motion(9001,false,'calm',{x:1,y:1})).toEqual(neutral);
 motion(9002,true,'calm',{x:1,y:1});
 motion(9400,true,'calm',{x:1,y:1});
 motion.resetAttention();
 expect(motion(999999,true,'calm').gaze).toBeCloseTo(0,3);
});

test('opening memories clears the conversational session and does not send or persist chat',async()=>{
 global.fetch.mockResolvedValue(response());
 render(<NubyComic {...props}/>);
 enter();send('Texto privado de la charla');
 await screen.findByText(reply.bubbles[0]);
 click('Mis recuerdos');
 expect(screen.getByRole('region',{name:'Mis recuerdos de Nuby'})).toBeInTheDocument();
 expect(screen.queryByText('Texto privado de la charla')).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Recuerdo')).not.toBeInTheDocument();
 click('Volver a Nuby');
 expect(screen.getByText(/Reflexiones guiadas, sin IA/)).toBeInTheDocument();
 expect(global.fetch).toHaveBeenCalledTimes(1);
 expect(progress).toEqual({xp:343,completed:34});
});

test('contextual memory defaults off even with AI consent',()=>{
 render(<NubyComic {...props}/>);enter();
 expect(screen.queryByRole('button',{name:'Elegir recuerdos para la IA'})).not.toBeInTheDocument();
 expect(loadNubyMemories).not.toHaveBeenCalled();
});
const notes=Array.from({length:4},(_,i)=>({slot:'m'+i,revision:String(i).repeat(20),topic:'learning',text:'Nota sintética '+i}));
async function chooseMemory(){
 click('Elegir recuerdos para la IA');
 expect(loadNubyMemories).not.toHaveBeenCalled();
 click('Acepto revisar mis recuerdos');
 await screen.findByText(notes[0].text);
}
test('memory review and selection require separate consent; only refs, bounded selection, no XP',async()=>{
 process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED='true';
 loadNubyMemories.mockResolvedValue(notes);
 global.fetch.mockResolvedValueOnce(response({...reply,memoryContext:'shared'})).mockResolvedValueOnce(response());
 render(<NubyComic {...props}/>);enter();
 await chooseMemory();
 const checks=screen.getByRole('region',{name:'Compartir recuerdos con Nuby'}).querySelectorAll('input');
 fireEvent.click(checks[0]);fireEvent.click(checks[1]);fireEvent.click(checks[2]);expect(checks[3]).toBeDisabled();
 expect(global.fetch).not.toHaveBeenCalled();
 click('Compartir selección (3/3)');
 expect(screen.queryByText(notes[0].text)).not.toBeInTheDocument();
 send('¿Cómo puedo seguir?');await screen.findByText(reply.bubbles[0]);
 expect(payload(0).memorySelection).toEqual({consent:true,records:notes.slice(0,3).map(({slot,revision})=>({slot,revision}))});
 expect(JSON.stringify(payload(0))).not.toContain('Nota sintética');
 expect(payload(0).shareProgress).toBe(false);
 click('Dejar de compartir recuerdos');
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 send('Nueva conversación');await screen.findByText(reply.bubbles[0]);
 expect(payload(1)).not.toHaveProperty('memorySelection');
 expect(payload(1).messages).toEqual([{role:'user',content:'Nueva conversación'}]);
 expect(progress).toEqual({xp:343,completed:34});
});
test('revocation aborts a selected-memory request and ignores a late response; cancelled review hides late notes',async()=>{
 process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED='true';
 let finishReview,finishReply;
 loadNubyMemories.mockImplementationOnce(()=>new Promise(resolve=>{finishReview=resolve;})).mockResolvedValueOnce(notes);
 global.fetch.mockImplementationOnce(()=>new Promise(resolve=>{finishReply=resolve;}));
 render(<NubyComic {...props}/>);enter();
 click('Elegir recuerdos para la IA');click('Acepto revisar mis recuerdos');
 await waitFor(()=>expect(loadNubyMemories).toHaveBeenCalledTimes(1));
 click('Cancelar selección');
 await act(async()=>finishReview(notes));
 expect(loadNubyMemories.mock.calls[0][1].signal.aborted).toBe(true);
 expect(screen.queryByText(notes[0].text)).not.toBeInTheDocument();
 click('Elegir recuerdos para la IA');click('Acepto revisar mis recuerdos');
 await screen.findByText(notes[0].text);
 fireEvent.click(screen.getByLabelText(/Nota sintética 0/));click('Compartir selección (1/3)');
 send('Consulta privada');await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 click('Dejar de compartir recuerdos');expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(true);
 await act(async()=>finishReply(response({...reply,memoryContext:'shared'})));
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 expect(screen.queryByText('Consulta privada')).not.toBeInTheDocument();
});
test('changed or denied memory clears selection and volatile prior conversation, never silently retries',async()=>{
 process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED='true';
 loadNubyMemories.mockResolvedValue(notes);
 global.fetch.mockResolvedValueOnce(response({...reply,memoryContext:'shared'})).mockResolvedValueOnce(response({code:'NUBY_MEMORY_UNAVAILABLE'},409));
 render(<NubyComic {...props}/>);enter();await chooseMemory();
 fireEvent.click(screen.getByLabelText(/Nota sintética 0/));click('Compartir selección (1/3)');
 send('Primera consulta');await screen.findByText(reply.bubbles[0]);
 send('Segunda consulta');await screen.findByRole('alert');
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 expect(screen.queryByText('Primera consulta')).not.toBeInTheDocument();
 expect(screen.getByLabelText('Tu mensaje')).toHaveValue('');
 expect(screen.queryByRole('button',{name:'Dejar de compartir recuerdos'})).not.toBeInTheDocument();
 expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('chosen style changes guided language and portrait, and sends only an explicit enum after AI consent',async()=>{
 global.fetch.mockResolvedValue(response());
 render(<NubyComic {...props}/>);
 click('Estilo de Nuby');
 fireEvent.click(screen.getByRole('button',{name:/Exploradora/}));
 click('Volver a Nuby');
 expect(screen.getByText(/Qué descubriste sobre tu manera/)).toBeInTheDocument();
 expect(screen.getByTestId('creature')).toHaveAttribute('data-mood','curious');
 expect(global.fetch).not.toHaveBeenCalled();
 enter();send('Quiero explorar una idea.');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(0).personality).toEqual({consent:true,style:'explorer'});
 expect(payload(0)).not.toHaveProperty('memorySelection');
 expect(progress.xp).toBe(343);
 click('Estilo de Nuby');
 click('Restablecer estilo');
 click('Volver a Nuby');
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 expect(screen.getByTestId('creature')).toHaveAttribute('data-mood','calm');
 enter();send('Otro tema.');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(2));
 expect(payload(1)).not.toHaveProperty('personality');
});

test('local personality access is authorized only for the currently authenticated owner',()=>{
 expect(isCurrentNubyOwner('owner-a')).toBe(true);
 expect(isCurrentNubyOwner('owner-b')).toBe(false);
 expect(isCurrentNubyOwner(undefined)).toBe(false);
 auth.currentUser=null;
 expect(isCurrentNubyOwner('owner-a')).toBe(false);
});

test('four distinct local reflections cycle per topic and chosen style, with no requests or XP',()=>{
 render(<NubyComic {...props}/>);
 const panel=screen.getByRole('dialog',{name:'Universo de Nuby'});
 const glimpse=()=>panel.querySelector('[aria-live="polite"]').textContent;
 for(const style of ['Equilibrada','Serena','Exploradora','Concreta']){
  click('Estilo de Nuby');
  fireEvent.click(screen.getByRole('button',{name:new RegExp('^'+style)}));
  click('Volver a Nuby');
  for(const topic of ['Mis logros','Mis metas','Mis aprendizajes']){
   click(topic);
   const first=glimpse(),seen=new Set([first]),moods=new Set([screen.getByTestId('creature').getAttribute('data-mood')]);
   for(let i=0;i<3;i++){click('Otra pregunta');seen.add(glimpse());moods.add(screen.getByTestId('creature').getAttribute('data-mood'));}
   expect(seen.size).toBe(4);expect(moods.size).toBeGreaterThan(1);
   click('Otra pregunta');expect(glimpse()).toBe(first);
  }
 }
 expect(global.fetch).not.toHaveBeenCalled();
 expect(progress).toEqual({xp:343,completed:34});
});
test('accepted replies alone advance the volatile presentation cue; consent reset removes it',async()=>{
 let finish;global.fetch.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<NubyComic {...props}/>);enter();
 const cue=()=>screen.getByTestId('creature').getAttribute('data-cue');
 expect(cue()).toBe('0');send('Quiero reflexionar.');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 click('Cancelar respuesta');await act(async()=>finish(response()));
 expect(cue()).toBe('0');
 global.fetch.mockResolvedValue(response({...reply,mood:'thoughtful'}));
 click('Enviar');await screen.findByText(reply.bubbles[0]);
 expect(cue()).toBe('1');expect(screen.getByTestId('creature')).toHaveAttribute('data-mood','thoughtful');
 expect(payload(1)).not.toHaveProperty('responseCue');
 click('Volver sin IA');expect(cue()).toBe('0');
 enter();send('Otra reflexión.');await screen.findByText(reply.bubbles[0]);
 expect(cue()).toBe('2');
 expect(Object.keys(payload(2)).sort()).toEqual(['consent','messages','shareProgress','topic']);
 expect(progress).toEqual({xp:343,completed:34});
});
test('validated reply gesture is bounded, happens once, and never replays after a pause or static frame',()=>{
 for(const mood of ['calm','curious','warm','thoughtful']){
  const motion=createHabitCreatureMotion(),control=createHabitCreatureMotion();
  motion(0,false,'processing',null,0);control(0,false,'processing',null,0);
  motion(10,true,'processing',null,0);control(10,true,'processing',null,0);
  let peak=0,different=false,last;
  for(let time=50;time<=1650;time+=40){
   const pose=motion(time,true,mood,null,1),baseline=control(time,true,mood,null,0);
   peak=Math.max(peak,pose.reaction);if(Math.abs(pose.nod-baseline.nod)>.005)different=true;
   expect(pose.reaction).toBeGreaterThanOrEqual(0);expect(pose.reaction).toBeLessThanOrEqual(1);
   expect(pose.auraWave).toBeLessThanOrEqual(1);expect(Object.values(pose).every(Number.isFinite)).toBe(true);
   last=pose;
  }
  expect(peak).toBeGreaterThan(.8);expect(different).toBe(true);expect(last.reaction).toBe(0);
  expect(motion(1690,true,mood,null,1).reaction).toBe(0);
  motion.resetAttention();
  expect(motion(99999,true,mood,null,2).reaction).toBe(0);
  expect(motion(100039,true,mood,null,2).reaction).toBe(0);
  expect(motion(0,false,mood,null,3).reaction).toBe(0);
  expect(motion(10,true,mood,null,3).reaction).toBe(0);
  motion(50,true,mood,null,4);
  expect(motion(90,true,mood,null,4).reaction).toBeGreaterThan(0);
  expect(motion(130,true,'listening',null,4).reaction).toBe(0);
 }
});

test('N6a computes only a bounded aggregate of scheduled habits and does not miscount other days or records',()=>{
 const day='2027-01-02';
 expect(nubyHabitSnapshot(day,['a','b','b'],['other','a'],true)).toEqual({day,state:'partial'});
 expect(nubyHabitSnapshot(day,['a'],['a','other'],true)).toEqual({day,state:'complete'});
 expect(nubyHabitSnapshot(day,['a'],['other'],true)).toEqual({day,state:'pending'});
 expect(nubyHabitSnapshot(day,[],['other'],true)).toEqual({day,state:'none'});
 expect(nubyHabitSnapshot(day,['a'],[],false)).toBeNull();
 expect(nubyHabitSnapshot(day,['a'],null,true)).toBeNull();
 expect(nubyHabitSnapshotKey({day,state:'partial'})).toBe(day+':partial');
 expect(nubyHabitSnapshotKey({day,state:'private detail'})).toBeNull();
 for(const value of [null,{focus:'habits'},{consent:false,focus:'habits'},{consent:true,focus:'goals',habitState:'complete'},{consent:true,focus:'habits',habitState:'partial',day},{consent:true,focus:'portfolio'}]){
  expect(isNubyCompanion(value)).toBe(false);
 }
});
test('N6a only sends separately authorized focus and optional aggregate, then revokes stale context and dialogue',async()=>{
 const snapshot={day:'2027-01-02',state:'partial'};
 global.fetch.mockResolvedValue(response());
 const {rerender}=render(<NubyComic {...props} habitSnapshot={snapshot}/>);
 enter();click('Acompañamiento');click('Hábitos de hoy');
 expect(screen.queryByText(/Estado a compartir/)).not.toBeInTheDocument();
 click('Incluir estado de hoy');
 expect(screen.getByText(/Estado a compartir/)).toHaveTextContent('Hay hábitos realizados y otros pendientes');
 expect(global.fetch).not.toHaveBeenCalled();
 click('Autorizar acompañamiento');
 expect(global.fetch).not.toHaveBeenCalled();
 send('Un paso de prueba');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(0)).toEqual({consent:true,shareProgress:false,topic:'achievements',messages:[{role:'user',content:'Un paso de prueba'}],companion:{consent:true,focus:'habits',habitState:'partial'}});
 expect(JSON.stringify(payload(0))).not.toContain(snapshot.day);
 rerender(<NubyComic {...props} habitSnapshot={{day:snapshot.day,state:'complete'}}/>);
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 expect(screen.getByText(/El estado de tus hábitos cambió/)).toBeInTheDocument();
 send('Sin contexto');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(1).companion).toBeUndefined();
 expect(payload(1).messages).toEqual([{role:'user',content:'Sin contexto'}]);
 expect(progress).toEqual({xp:343,completed:34});
});
test('N6a focus-only without habit data, revocation aborts in-flight and prohibits stale responses',async()=>{
 let finish;
 global.fetch.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<NubyComic {...props}/>);
 enter();click('Acompañamiento');click('Hábitos de hoy');
 expect(screen.getByText(/Estado de hoy no disponible/)).toBeInTheDocument();
 click('Metas personales');click('Autorizar acompañamiento');
 send('Solo una intención');
 await waitFor(()=>expect(global.fetch).toHaveBeenCalledTimes(1));
 expect(payload(0).companion).toEqual({consent:true,focus:'goals'});
 const signal=global.fetch.mock.calls[0][1].signal;
 click('Dejar de compartir acompañamiento');
 expect(signal.aborted).toBe(true);
 await act(async()=>finish(response()));
 expect(screen.queryByText(reply.bubbles[0])).not.toBeInTheDocument();
 expect(screen.queryByText('Solo una intención')).not.toBeInTheDocument();
 click('Acompañamiento');click('Aprendizajes');click('Autorizar acompañamiento');
 global.fetch.mockResolvedValueOnce(response());
 send('Conectar ideas');
 await screen.findByText(reply.bubbles[0]);
 expect(payload(1).companion).toEqual({consent:true,focus:'learning'});
 expect(payload(1).messages).toEqual([{role:'user',content:'Conectar ideas'}]);
 click('Volver sin IA');enter();
 expect(screen.queryByText(/Acompañamiento autorizado/)).not.toBeInTheDocument();
});
test('N6a service rejects malformed optional scopes before auth or fetch',async()=>{
 await expect(requestNubyReflection('owner-a',{consent:true,shareProgress:false,topic:'goals',messages:[],companion:{consent:true,focus:'habits',habitState:'complete',uid:'other'}},new AbortController().signal)).rejects.toThrow('Acompañamiento inválido');
 expect(auth.currentUser.getIdToken).not.toHaveBeenCalled();
 expect(global.fetch).not.toHaveBeenCalled();
});
