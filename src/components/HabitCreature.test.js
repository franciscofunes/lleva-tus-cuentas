import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,act,fireEvent} from '@testing-library/react';
import HabitCreature,{clampNubyPosition,CreatureVisual} from './HabitCreature';
import {createHabitCreatureEvolutionVisual,NUBY_MAX_PARTICLES} from '../utils/habitCreatureEvolutionVisual';
import {chooseNubyVisit,nubyContextReaction,createNubyReactionCycle,nubyConfirmedIncrease} from '../utils/habitCreatureContext';
import {habitCreatureForm} from '../utils/habitCreatureForm';
import {createHabitCreatureScene} from '../utils/habitCreatureScene';
import {createHabitCreaturePerformance,nubyRenderBudget} from '../utils/habitCreaturePerformance';
jest.mock('../services/nubyReflectionService',()=>({NUBY_TOPICS:['achievements','goals','learning'],nubyTurns:jest.fn(),requestNubyReflection:jest.fn(),isCurrentNubyOwner:jest.fn(()=>false),watchNubyOwner:jest.fn()}));
jest.mock('../utils/habitCreatureScene',()=>({createHabitCreatureScene:jest.fn()}));

test('creature grows from confirmed XP without awarding a separate balance',()=>{
 const values=[0,50,300,800,1800];
 expect(values.map(xp=>habitCreatureForm({xp,completed:0}).stage)).toEqual([0,1,2,3,4]);
 expect(habitCreatureForm({xp:330,completed:33}).name).toBe('Explorador');
 expect(habitCreatureForm({xp:330,completed:33}).scale).toBeGreaterThan(habitCreatureForm({xp:300,completed:30}).scale);
 expect(habitCreatureForm({xp:0,completed:999}).stage).toBe(0);
 expect(habitCreatureForm({xp:-10,completed:1}).stage).toBe(0);
});
test('no WebGL still shows the correct stage with light and dark styles and updates after confirmed progress',()=>{
 const original=window.WebGL2RenderingContext;
 try{
  Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:undefined});
  const {container,rerender}=render(<HabitCreature progress={{xp:330,completed:33}}/>);
  expect(screen.getByText('Nuby · Explorador')).toBeInTheDocument();
  expect(container.querySelector('canvas')).toBeNull();
  expect(container.querySelector('.opacity-100')).toHaveClass('motion-reduce:transition-none');
  expect(screen.queryByText('Despertando…')).not.toBeInTheDocument();
  expect(container.querySelector('.bg-violet-100')).toHaveClass('dark:bg-slate-800');
  rerender(<HabitCreature progress={{xp:800,completed:80}}/>);
  expect(screen.getByText('Nuby · Guardián')).toBeInTheDocument();
 }finally{Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:original});}
});


test('docked Nuby retains two compact labeled icon actions and restores them after returning',()=>{
 render(<HabitCreature progress={{xp:363,completed:36}}/>);
 const release=screen.getByRole('button',{name:'Liberar a Nuby'});
 const reflect=screen.getByRole('button',{name:'Reflexionar'});
 expect(release.parentElement).toBe(reflect.parentElement);
 expect(release.parentElement).toHaveClass('grid','grid-cols-[minmax(0,7fr)_minmax(0,9fr)]');
 expect(screen.getByText('Nuby · Explorador')).toBeVisible();
 for(const [button,label] of [[release,'Liberar'],[reflect,'Reflexionar']]){
  expect(button).toHaveTextContent(label);
  expect(button).toHaveClass('min-h-[44px]');
  expect(button.querySelector('svg')).toHaveAttribute('aria-hidden','true');
 }
 expect(release).toHaveClass('bg-white','dark:bg-slate-800');
 expect(reflect).toHaveClass('bg-violet-50','dark:bg-violet-950');
 expect(reflect).toHaveAttribute('aria-haspopup','dialog');
 fireEvent.click(release);
 expect(screen.getByRole('button',{name:'Volver a colocar a Nuby'})).toBe(release);
 fireEvent.click(release);
 expect(screen.getByRole('button',{name:'Liberar a Nuby'})).toBe(release);
 expect(screen.getByRole('button',{name:'Reflexionar'})).toBe(reflect);
 expect(release).toHaveFocus();
});

function pointer(target,type,x=20,y=30,id=1,pointerType='mouse'){
 const event=new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});
 Object.defineProperties(event,{pointerId:{value:id},isPrimary:{value:true},pointerType:{value:pointerType}});
 act(()=>target.dispatchEvent(event));
}
test('two-second hold floats the existing visual, drag clamps, and return preserves progress',()=>{
 jest.useFakeTimers();
 try{
  const progress={xp:330,completed:33};
  const {container}=render(<HabitCreature progress={progress}/>);
  const visual=screen.getByText('Nuby · Explorador').parentElement;
  const handle=visual.parentElement;
  expect(handle).toHaveClass('touch-none');
  pointer(handle,'pointerdown',20,30,1,'touch');
  act(()=>jest.advanceTimersByTime(1999));
  expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
  act(()=>jest.advanceTimersByTime(1));
  const floating=screen.getByRole('region',{name:'Nuby flotante'});
  expect(container.contains(floating)).toBe(false);
  expect(floating).toHaveClass('bg-transparent','pointer-events-none');
  expect(floating).not.toHaveClass('bg-white','dark:bg-slate-800','border');
  expect(floating.querySelector('.bg-violet-100')).toBeNull();
  expect(floating.querySelector('.ltc-nuby-handle')).toHaveClass('pointer-events-auto');
  expect(floating.contains(visual)).toBe(true);
  expect(parseFloat(floating.style.left)).toBe(12);
  expect(parseFloat(floating.style.top)).toBe(window.innerHeight-125-88);
  expect(container.querySelector('[data-nuby-target="dock"]')).toHaveClass('min-h-[125px]');
  pointer(window,'pointerup',20,30,1,'touch');
  pointer(handle,'pointerdown');
  pointer(window,'pointermove',99999,99999);
  expect(parseFloat(floating.style.left)).toBeLessThan(window.innerWidth);
  expect(parseFloat(floating.style.top)).toBeLessThan(window.innerHeight);
  pointer(window,'pointerup');
  fireEvent.click(screen.getByRole('button',{name:'Volver a colocar a Nuby'}));
  expect(container.contains(visual)).toBe(true);
  expect(progress).toEqual({xp:330,completed:33});
 }finally{jest.useRealTimers();}
});
test('short hold, movement, cancellation and unmount cannot detach Nuby',()=>{
 jest.useFakeTimers();
 try{
  const {unmount}=render(<HabitCreature progress={{xp:0}}/>);
  const handle=screen.getByText(/^Nuby ·/).parentElement.parentElement;
  for(const event of ['pointerup','pointercancel','pointermove']){
   pointer(handle,'pointerdown');
   act(()=>jest.advanceTimersByTime(1000));
   pointer(window,event,60,70);
   act(()=>jest.advanceTimersByTime(2000));
   expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
  }
  pointer(handle,'pointerdown');unmount();
  act(()=>jest.advanceTimersByTime(2000));
  expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
 }finally{jest.useRealTimers();}
});
test('explicit accessible control, keyboard movement, viewport resize and Escape',()=>{
 const {container}=render(<HabitCreature progress={{xp:800}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Liberar a Nuby'}));
 const floating=screen.getByRole('region',{name:'Nuby flotante'});
 const button=screen.getByRole('button',{name:'Volver a colocar a Nuby'});
 expect(button).toHaveFocus();
 const x=parseFloat(floating.style.left);
 fireEvent.keyDown(button,{key:'ArrowRight'});
 expect(parseFloat(floating.style.left)).toBe(x+16);
 fireEvent(window,new Event('resize'));
 fireEvent.keyDown(button,{key:'Escape'});
 expect(container).toContainElement(screen.getByRole('button',{name:'Liberar a Nuby'}));
 expect(screen.getByRole('button',{name:'Liberar a Nuby'})).toHaveFocus();
});
test('viewport bounds reserve space for navigation and support shifted visual viewports',()=>{
 expect(clampNubyPosition({x:999,y:999},{width:136,height:188},{left:0,top:0,width:360,height:640})).toEqual({x:212,y:364});
 expect(clampNubyPosition({x:-999,y:-999},{width:136,height:188},{left:40,top:30,width:360,height:640})).toEqual({x:52,y:42});
});

test('moving an awakened Nuby keeps its single renderer and disposes on unmount',async()=>{
 const original=window.WebGL2RenderingContext;
 const canvas=document.createElement('canvas'),dispose=jest.fn(()=>canvas.remove());
 createHabitCreatureScene.mockImplementation(host=>{
  host.appendChild(canvas);return {render:jest.fn(),dispose};
 });
 try{
  Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:function(){}});
  const {container,unmount}=render(<HabitCreature progress={{xp:330}}/>);
  await act(async()=>{});
  expect(createHabitCreatureScene).toHaveBeenCalledTimes(1);
  expect(container).toContainElement(canvas);
  fireEvent.click(screen.getByRole('button',{name:'Liberar a Nuby'}));
  expect(screen.getByRole('region',{name:'Nuby flotante'})).toContainElement(canvas);
  fireEvent.click(screen.getByRole('button',{name:'Volver a colocar a Nuby'}));
  expect(container).toContainElement(canvas);
  expect(createHabitCreatureScene).toHaveBeenCalledTimes(1);
  expect(dispose).not.toHaveBeenCalled();
  unmount();expect(dispose).toHaveBeenCalledTimes(1);
 }finally{Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:original});}
});


describe('N3 guided comic',()=>{
 let showModal,closeDialog;
 beforeEach(()=>{
  showModal=HTMLDialogElement.prototype.showModal;
  closeDialog=HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 });
 afterEach(()=>{
  HTMLDialogElement.prototype.showModal=showModal;
  HTMLDialogElement.prototype.close=closeDialog;
 });
 const comic=()=>screen.queryByRole('dialog',{name:'Universo de Nuby'});
 const tap=(handle,type='touch')=>{pointer(handle,'pointerdown',20,30,1,type);pointer(handle,'pointerup',20,30,1,type);};
 test('two quick touch taps open from dock; a slow pair or drag does not',()=>{
  jest.useFakeTimers();
  try{
   render(<HabitCreature progress={{xp:330,completed:33}}/>);
   const handle=screen.getByText('Nuby · Explorador').parentElement.parentElement;
   tap(handle);act(()=>jest.advanceTimersByTime(500));tap(handle);
   expect(comic()).not.toBeInTheDocument();
   act(()=>jest.advanceTimersByTime(100));pointer(handle,'pointerdown');pointer(window,'pointermove',90,90);pointer(handle,'pointerup');
   tap(handle,'mouse');expect(comic()).not.toBeInTheDocument();
   act(()=>jest.advanceTimersByTime(100));tap(handle);expect(comic()).not.toBeInTheDocument();
   act(()=>jest.advanceTimersByTime(100));tap(handle);
   expect(comic()).toBeInTheDocument();
   expect(screen.getByRole('button',{name:'Salir'})).toHaveFocus();
   expect(comic()).toHaveTextContent('330 XP');
   expect(comic()).toHaveTextContent('33 desafíos completados');
   expect(comic()).toHaveClass('backdrop:backdrop-blur-md');
   fireEvent.click(screen.getByRole('button',{name:'Salir'}));
   expect(comic()).not.toBeInTheDocument();
   expect(screen.getByRole('button',{name:'Reflexionar'})).toHaveFocus();
  }finally{jest.useRealTimers();}
 });
 test('hold and drag are distinct from double tap; floating position survives comic',()=>{
  jest.useFakeTimers();
  try{
   render(<HabitCreature progress={{xp:800}}/>);
   const handle=screen.getByText('Nuby · Guardián').parentElement.parentElement;
   pointer(handle,'pointerdown');act(()=>jest.advanceTimersByTime(2000));
   pointer(window,'pointermove',200,200);pointer(handle,'pointerup',200,200);
   const floating=screen.getByRole('region',{name:'Nuby flotante'});
   const position=floating.getAttribute('style');
   expect(comic()).not.toBeInTheDocument();
   tap(handle);act(()=>jest.advanceTimersByTime(100));tap(handle);
   expect(comic()).toBeInTheDocument();
   fireEvent.click(screen.getByRole('button',{name:'Salir'}));
   expect(floating).toHaveAttribute('style',position);
  }finally{jest.useRealTimers();}
 });
 test('explicit access selects local guided topics, cycles questions, closes on Escape and restores scroll',()=>{
  const {unmount}=render(<HabitCreature progress={{xp:330,completed:33}}/>);
  const trigger=screen.getByRole('button',{name:'Reflexionar'});
  trigger.focus();fireEvent.click(trigger);
  expect(document.body.style.overflow).toBe('hidden');
  expect(comic()).toHaveTextContent('Reflexiones guiadas, sin IA');
  const goals=screen.getByRole('button',{name:'Mis metas'});
  fireEvent.click(goals);expect(goals).toHaveAttribute('aria-pressed','true');
  expect(comic()).toHaveTextContent('Una meta no tiene por qué ser una carrera');
  fireEvent.click(screen.getByRole('button',{name:'Otra pregunta'}));
  expect(comic()).toHaveTextContent('paso pequeño y concreto');
  fireEvent(comic(),new Event('cancel',{cancelable:true}));
  expect(comic()).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(document.body.style.overflow).toBe('');
  fireEvent.click(trigger);unmount();
  expect(document.body.style.overflow).toBe('');
  expect(comic()).not.toBeInTheDocument();
 });
 test('universe pauses the dock renderer and disposes its own scene on close',async()=>{
  const original=window.WebGL2RenderingContext;
  const hidden=jest.spyOn(document,'hidden','get').mockReturnValue(false);
  const raf=jest.spyOn(window,'requestAnimationFrame').mockReturnValue(42);
  const cancelFrame=jest.spyOn(window,'cancelAnimationFrame').mockImplementation(()=>{});
  const dispose=jest.fn();
  createHabitCreatureScene.mockImplementation(()=>({render:jest.fn(),dispose}));
  try{
   Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:function(){}});
   const {unmount}=render(<HabitCreature progress={{xp:330}}/>);
   await act(async()=>{});
   expect(createHabitCreatureScene).toHaveBeenCalledTimes(1);
   const scheduled=raf.mock.calls.length;
   expect(scheduled).toBeGreaterThan(0);
   fireEvent.click(screen.getByRole('button',{name:'Reflexionar'}));
   expect(cancelFrame).toHaveBeenCalledWith(42);
   expect(raf).toHaveBeenCalledTimes(scheduled);
   await act(async()=>{});
   expect(createHabitCreatureScene).toHaveBeenCalledTimes(2);
   expect(raf.mock.calls.length).toBeGreaterThan(scheduled);
   const universeScheduled=raf.mock.calls.length;
   fireEvent.click(screen.getByRole('button',{name:'Salir'}));
   expect(raf.mock.calls.length).toBeGreaterThan(universeScheduled);
   expect(createHabitCreatureScene).toHaveBeenCalledTimes(2);
   expect(dispose).toHaveBeenCalledTimes(1);
   unmount();expect(dispose).toHaveBeenCalledTimes(2);
  }finally{Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:original});hidden.mockRestore();raf.mockRestore();cancelFrame.mockRestore();}
 });
});



test('dragging to marked planner surfaces reacts without clicking, and dropping in the animated dock returns Nuby',()=>{
 jest.useFakeTimers();
 const original=document.elementsFromPoint;
 const clicked=jest.fn();
 try{
  const {container}=render(<main id="personal-planner"><HabitCreature progress={{xp:343,completed:34}}/><div data-nuby-target="habit" data-nuby-done="true"><button onClick={clicked}>Desafío</button></div><div data-nuby-target="habit" data-nuby-done="false">Pendiente</div><div data-nuby-target="progress">Progreso</div></main>);
  const handle=screen.getByText('Nuby · Explorador').parentElement.parentElement;
  fireEvent.click(screen.getByRole('button',{name:'Liberar a Nuby'}));
  const dock=container.querySelector('[data-nuby-target="dock"]');
  const row=screen.getByRole('button',{name:'Desafío'}).parentElement;
  const pending=screen.getByText('Pendiente'),progress=screen.getByText('Progreso');
  const drop=target=>{
   document.elementsFromPoint=()=>[handle,target];
   pointer(handle,'pointerdown');
   pointer(window,'pointermove',150,200);
   expect(target).toHaveAttribute('data-nuby-hover','true');
   pointer(window,'pointerup',150,200);
   expect(target).not.toHaveAttribute('data-nuby-hover');
  };
  drop(row);expect(screen.getByRole('status')).toHaveTextContent('Tocá Desafío');
  expect(clicked).not.toHaveBeenCalled();
  drop(pending);expect(screen.getByRole('status')).toHaveTextContent('Completá este hábito');
  drop(progress);expect(screen.getByRole('status')).toHaveTextContent('157 XP para Equilibrio');
  act(()=>jest.advanceTimersByTime(4200));expect(screen.queryByRole('status')).not.toBeInTheDocument();
  document.elementsFromPoint=()=>[dock];
  pointer(handle,'pointerdown');expect(dock).toHaveClass('motion-safe:animate-pulse');
  pointer(window,'pointermove',150,200);expect(dock).toHaveClass('border-teal-500');
  pointer(window,'pointercancel',150,200);expect(dock).not.toHaveAttribute('data-nuby-hover');
  drop(dock);expect(container.contains(handle)).toBe(true);
  expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
 }finally{document.elementsFromPoint=original;jest.useRealTimers();}
});
test('floating Nuby celebrates only increased confirmed XP, and clears the message automatically',()=>{
 jest.useFakeTimers();
 try{
  const {rerender}=render(<HabitCreature progress={{xp:330,completed:33}}/>);
  fireEvent.click(screen.getByRole('button',{name:'Liberar a Nuby'}));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  rerender(<HabitCreature progress={{xp:343,completed:34}}/>);
  expect(screen.getByRole('status')).toHaveTextContent('+13 XP confirmados');
  act(()=>jest.advanceTimersByTime(4200));expect(screen.queryByRole('status')).not.toBeInTheDocument();
  rerender(<HabitCreature progress={{xp:343,completed:34}}/>);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
 }finally{jest.useRealTimers();}
});


test('visual evolution is bounded, never replays corrected XP, and snaps for reduced motion',()=>{
 const form=xp=>habitCreatureForm({xp});
 const visual=createHabitCreatureEvolutionVisual(form(299));
 expect(visual.frame(0,true)).toMatchObject({stage:1,evolving:false});
 visual.setForm(form(300),true);
 const start=visual.frame(0,true);
 expect(start).toMatchObject({stage:2,previous:1,evolving:true,progress:0});
 const jumped=visual.frame(50000,true);
 expect(jumped.progress).toBeLessThan(.1);
 for(let i=1;i<=30;i++)visual.frame(50000+i*42,true);
 expect(visual.frame(52000,true)).toMatchObject({stage:2,evolving:false,scale:form(300).scale});
 visual.setForm(form(299),true);
 expect(visual.frame(52042,true)).toMatchObject({stage:1,evolving:false});
 visual.setForm(form(300),true);
 expect(visual.frame(52084,true)).toMatchObject({stage:2,evolving:false});
 visual.setForm(form(1800),true);
 expect(visual.frame(52126,false)).toMatchObject({stage:4,evolving:false,pulse:0,profile:{particles:NUBY_MAX_PARTICLES}});
 expect(visual.frame(52168,true).evolving).toBe(false);
});
test('stage profiles grow the aura without changing the XP form or animating same-stage increments',()=>{
 const stages=[0,50,300,800,1800].map(xp=>habitCreatureForm({xp}));
 const counts=stages.map(form=>createHabitCreatureEvolutionVisual(form).frame(0,false).profile.particles);
 expect(counts).toEqual([3,5,7,9,12]);
 const visual=createHabitCreatureEvolutionVisual(stages[2]);
 visual.setForm(habitCreatureForm({xp:343}),true);
 expect(visual.frame(42,true).evolving).toBe(false);
});

test('contextual visits stay within viewport, avoid controls and never read habit text',()=>{
 const target={key:'a',kind:'habit',done:true,rect:{left:180,top:480,right:290,bottom:524}};
 const options={targets:[target],blocked:[],position:{x:12,y:600},size:{width:112,height:125},viewport:{left:0,top:0,width:390,height:844}};
 const visit=chooseNubyVisit(options);
 expect(visit.target.key).toBe('a');expect(visit.position).not.toBeNull();
 expect(chooseNubyVisit({...options,clear:()=>false}).position).toBeNull();
 expect(chooseNubyVisit({...options,blocked:[{left:0,top:0,right:390,bottom:844}]}).position).toBeNull();
 expect(chooseNubyVisit({...options,previous:'a'})).toBeNull();
 expect(chooseNubyVisit({...options,visited:new Set(['a'])})).toBeNull();
 const alternate={...target,key:'b',rect:{left:180,top:370,right:290,bottom:414}};
 expect(chooseNubyVisit({...options,targets:[target,alternate],visited:new Set(['a']),clear:()=>false}).target.key).toBe('b');
 expect(chooseNubyVisit({...options,targets:[target,alternate],visited:new Set(['a','b'])})).toBeNull();
 expect(chooseNubyVisit({...options,targets:[{...target,rect:{left:180,top:900,right:290,bottom:944}}]})).toBeNull();
 expect(nubyContextReaction('habit',true,{}).mood).toBe('warm');
 expect(nubyContextReaction('habit',false,{}).mood).toBe('curious');
 expect(nubyContextReaction('financial',true,{})).toBeNull();
});
test('corrected and restored XP never replay confirmed celebration',()=>{
 const {high,delta}=nubyConfirmedIncrease(343,330);
 expect(delta).toBe(0);expect(nubyConfirmedIncrease(high,343).delta).toBe(0);
 expect(nubyConfirmedIncrease(high,350).delta).toBe(7);
});

function nativeTouch(target,type,x=20,y=30,identifier=7){
 const event=new Event(type,{bubbles:true,cancelable:true});
 const point={identifier,clientX:x,clientY:y,target};
 Object.defineProperties(event,{touches:{value:['touchend','touchcancel'].includes(type)?[]:[point]},changedTouches:{value:[point]}});
 act(()=>target.dispatchEvent(event));
 return event;
}
test('native hold tolerates finger drift and pointer cancellation, then detaches exactly once',()=>{
 jest.useFakeTimers();
 try{
  const {container}=render(<HabitCreature progress={{xp:343,completed:34}}/>);
  const handle=container.querySelector('.ltc-nuby-handle');
  pointer(handle,'pointerdown',20,30,1,'touch');
  expect(nativeTouch(handle,'touchstart').defaultPrevented).toBe(true);
  act(()=>jest.advanceTimersByTime(650));
  pointer(handle,'pointercancel',20,30,1,'touch');
  nativeTouch(handle,'touchmove',35,38);
  act(()=>jest.advanceTimersByTime(1350));
  const floating=screen.getByRole('region',{name:'Nuby flotante'});
  expect(floating.contains(handle)).toBe(true);
  nativeTouch(handle,'touchend',35,38);
  expect(screen.getByRole('region',{name:'Nuby flotante'})).toBe(floating);
  fireEvent.click(screen.getByRole('button',{name:'Volver a colocar a Nuby'}));
  expect(container.contains(handle)).toBe(true);
 }finally{jest.useRealTimers();}
});
test('native touch without Pointer Events works, but actual cancellation or a swipe does not release',()=>{
 jest.useFakeTimers();
 try{
  const {container}=render(<HabitCreature progress={{xp:343}}/>);
  const handle=container.querySelector('.ltc-nuby-handle');
  for(const type of ['touchcancel','touchend','touchmove']){
   nativeTouch(handle,'touchstart');
   act(()=>jest.advanceTimersByTime(700));
   nativeTouch(handle,type,80,80);
   act(()=>jest.advanceTimersByTime(2000));
   expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
  }
  nativeTouch(handle,'touchstart');
  act(()=>jest.advanceTimersByTime(2000));
  expect(screen.getByRole('region',{name:'Nuby flotante'})).toBeInTheDocument();
  nativeTouch(handle,'touchend');
 }finally{jest.useRealTimers();}
});


test('local graphics budget paces frames, degrades under sustained pressure and recovers slowly',()=>{
 const drive=(budget,start,duration,gap,cost)=>{
  let frames=0;
  for(let t=start;t<start+duration;t+=gap){
   const draw=budget.due(t);if(draw)frames++;
   budget.sample(t,draw?cost:undefined);
  }
  return frames;
 };
 const desktop=createHabitCreaturePerformance();
 expect(desktop.quality().name).toBe('full');
 expect(drive(desktop,0,2000,1000/60,2)).toBeGreaterThanOrEqual(58);
 expect(desktop.quality().name).toBe('full');
 desktop.resetTiming();
 drive(desktop,3000,3000,50,14);
 expect(desktop.quality().name).toBe('balanced');
 drive(desktop,6000,2500,50,14);
 expect(desktop.quality().name).toBe('economy');
 const economyFrames=drive(desktop,8500,2000,1000/60,2);
 expect(economyFrames).toBeLessThanOrEqual(31);
 expect(desktop.quality().name).toBe('economy');
 desktop.resetTiming();
 drive(desktop,20000,6000,1000/60,2);
 expect(desktop.quality().name).toBe('balanced');
 drive(desktop,26000,6000,1000/60,2);
 expect(desktop.quality().name).toBe('full');
 const phone=createHabitCreaturePerformance({coarse:true});
 expect(phone.quality().name).toBe('balanced');
 expect(drive(phone,0,2000,1000/60,2)).toBeGreaterThanOrEqual(46);
 drive(phone,2000,7000,1000/60,2);
 expect(phone.quality().name).toBe('balanced');
 expect(nubyRenderBudget(phone.quality(),3,7)).toEqual({dpr:1.25,particles:6});
 expect(nubyRenderBudget(desktop.quality(),3,12)).toEqual({dpr:1.5,particles:12});
 expect(nubyRenderBudget(desktop.quality(),.8,3)).toEqual({dpr:.8,particles:3});
 phone.resetTiming();
 drive(phone,100000,2500,1000/60,15);
 expect(phone.quality().name).toBe('economy');
 expect(nubyRenderBudget(phone.quality(),3,3)).toEqual({dpr:1,particles:2});
 // Resume after hidden/offscreen: no backlog and no quality reset.
 phone.resetTiming();
 expect(phone.due(999999)).toBe(true);
 expect(phone.due(1000000)).toBe(false);
 expect(phone.quality().name).toBe('economy');
});

 test('Nuby rotates context messages with stage-aware personality and resets on a new mount',()=>{
 const cycle=createNubyReactionCycle();
 const first=cycle('habit',true,{},2);
 expect(first).toEqual(nubyContextReaction('habit',true,{}));
 const second=cycle('habit',true,{},2);
 const third=cycle('habit',true,{},4);
 expect(new Set([first.message,second.message,third.message]).size).toBe(3);
 expect([second.mood,third.mood]).toEqual(['warm','warm']);
 expect(cycle('habit',true,{},4)).toEqual(first);
 expect(cycle('habit',true,{},4).message).toMatch(/constancia/);
 expect(cycle('habit',false,{})).toEqual(nubyContextReaction('habit',false,{}));
 expect(cycle('financial',true,{})).toBeNull();
 expect(createNubyReactionCycle()('habit',true,{})).toEqual(first);
 for(const progress of [{next:{xp:500}},{}]){
  const messages=Array.from({length:3},()=>cycle('progress',false,progress,3));
  expect(new Set(messages.map(x=>x.message)).size).toBe(3);
  expect(messages.every(x=>x.mood==='thoughtful')).toBe(true);
 }
 });

test('portrait hover is local, consumes only the existing budgeted frame, and clears on pause',async()=>{
 const original=window.WebGL2RenderingContext;
 const hidden=jest.spyOn(document,'hidden','get').mockReturnValue(false);
 const raf=jest.spyOn(window,'requestAnimationFrame').mockReturnValue(42);
 const cancel=jest.spyOn(window,'cancelAnimationFrame').mockImplementation(()=>{});
 const scene={render:jest.fn(),dispose:jest.fn(),resetAttention:jest.fn()};
 createHabitCreatureScene.mockImplementation(()=>scene);
 try{
  Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:function(){}});
  const progress=Object.freeze({xp:343,completed:34}),form=habitCreatureForm(progress);
  const view=render(<CreatureVisual form={form} floating={false} paused={false} mood="calm"/>);
  await act(async()=>{});
  const portrait=view.container.querySelector('[data-nuby-portrait]');
  jest.spyOn(portrait,'getBoundingClientRect').mockReturnValue({left:10,top:20,width:100,height:100});
  const frame=(t)=>act(()=>raf.mock.calls[raf.mock.calls.length-1][0](t));
  const scheduled=raf.mock.calls.length;
  pointer(portrait,'pointermove',100,30);
  expect(raf).toHaveBeenCalledTimes(scheduled);
  frame(100);
  expect(scene.render).toHaveBeenLastCalledWith(100,true,'calm',{x:.8,y:.8},undefined);
  pointer(document.body,'pointermove',15,25);
  frame(200);
  expect(scene.render).toHaveBeenLastCalledWith(200,true,'calm',{x:.8,y:.8},undefined);
  pointer(portrait,'pointercancel',100,30);
  frame(300);
  expect(scene.render).toHaveBeenLastCalledWith(300,true,'calm',null,undefined);
  pointer(portrait,'pointermove',100,30,1,'touch');
  frame(400);
  expect(scene.render).toHaveBeenLastCalledWith(400,true,'calm',null,undefined);
  pointer(portrait,'pointermove',100,30);
  view.rerender(<CreatureVisual form={form} floating={false} paused mood="calm"/>);
  expect(scene.resetAttention).toHaveBeenCalled();
  view.rerender(<CreatureVisual form={form} floating={false} paused={false} mood="calm"/>);
  frame(500);
  expect(scene.render).toHaveBeenLastCalledWith(500,true,'calm',null,undefined);
  expect(createHabitCreatureScene).toHaveBeenCalledTimes(1);
  expect(progress).toEqual({xp:343,completed:34});
  view.unmount();
  expect(scene.dispose).toHaveBeenCalledTimes(1);
 }finally{Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:original});hidden.mockRestore();raf.mockRestore();cancel.mockRestore();}
});

test('reduced motion ignores portrait hover without extra redraw or animation scheduling',async()=>{
 const original=window.WebGL2RenderingContext,originalMedia=window.matchMedia;
 const hidden=jest.spyOn(document,'hidden','get').mockReturnValue(false);
 const raf=jest.spyOn(window,'requestAnimationFrame').mockReturnValue(42);
 const scene={render:jest.fn(),dispose:jest.fn(),resetAttention:jest.fn()};
 createHabitCreatureScene.mockImplementation(()=>scene);
 try{
  Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:function(){}});
  window.matchMedia=jest.fn(query=>({matches:query.includes('reduced-motion'),addEventListener:jest.fn(),removeEventListener:jest.fn()}));
  const view=render(<CreatureVisual form={habitCreatureForm({xp:343})} floating paused={false} mood="warm"/>);
  await act(async()=>{});
  const portrait=view.container.querySelector('[data-nuby-portrait]');
  jest.spyOn(portrait,'getBoundingClientRect').mockReturnValue({left:10,top:20,width:100,height:100});
  expect(scene.render).toHaveBeenLastCalledWith(0,false,'warm',null,undefined);
  const draws=scene.render.mock.calls.length;
  pointer(portrait,'pointermove',100,30);
  pointer(portrait,'pointercancel',100,30);
  expect(scene.render).toHaveBeenCalledTimes(draws);
  expect(raf).not.toHaveBeenCalled();
  view.unmount();
 }finally{Object.defineProperty(window,'WebGL2RenderingContext',{configurable:true,value:original});window.matchMedia=originalMedia;hidden.mockRestore();raf.mockRestore();}
});
