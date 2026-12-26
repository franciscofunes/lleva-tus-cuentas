import React from 'react';
import '@testing-library/jest-dom';
import {render,screen} from '@testing-library/react';
import HabitCreature from './HabitCreature';
import {habitCreatureForm} from '../utils/habitCreatureForm';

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
