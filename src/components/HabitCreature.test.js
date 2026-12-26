import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,act,fireEvent} from '@testing-library/react';
import HabitCreature,{clampNubyPosition} from './HabitCreature';
import {habitCreatureForm} from '../utils/habitCreatureForm';
import {createHabitCreatureScene} from '../utils/habitCreatureScene';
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


function pointer(target,type,x=20,y=30,id=1){
 const event=new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});
 Object.defineProperties(event,{pointerId:{value:id},isPrimary:{value:true}});
 act(()=>target.dispatchEvent(event));
}
test('two-second hold floats the existing visual, drag clamps, and return preserves progress',()=>{
 jest.useFakeTimers();
 try{
  const progress={xp:330,completed:33};
  const {container}=render(<HabitCreature progress={progress}/>);
  const visual=screen.getByText('Nuby · Explorador').parentElement;
  const handle=visual.parentElement;
  pointer(handle,'pointerdown');
  act(()=>jest.advanceTimersByTime(1999));
  expect(screen.queryByRole('region',{name:'Nuby flotante'})).not.toBeInTheDocument();
  act(()=>jest.advanceTimersByTime(1));
  const floating=screen.getByRole('region',{name:'Nuby flotante'});
  expect(container.contains(floating)).toBe(false);
  expect(floating).toHaveClass('bg-white','dark:bg-slate-800');
  expect(floating.contains(visual)).toBe(true);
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
