import React,{useState} from 'react';
import '@testing-library/jest-dom';
import {fireEvent,render,screen,within} from '@testing-library/react';
import PlannerNavigation from './PlannerNavigation';
const Icon=props=><svg {...props}/>;
const destinations=[['today','Mi día',Icon],['calendar','Agenda',Icon],['habits','Hábitos',Icon],['journal','Diario',Icon],['goals','Metas',Icon],['ideas','Ideas',Icon],['reminders','Recordatorios',Icon]];
function Harness({initial='today'}){const [active,setActive]=useState(initial);return <><PlannerNavigation destinations={destinations} active={active} onSelect={setActive}/><button>Fuera</button></>;}
const match=matches=>({matches,addEventListener:jest.fn(),removeEventListener:jest.fn()});
beforeEach(()=>{window.matchMedia=jest.fn(()=>match(false));});
test('mobile retains three primary sections and only reveals secondary sections on demand',()=>{
 render(<Harness/>);const nav=screen.getByRole('navigation',{name:'Secciones de tu agenda'});
 expect(within(nav).getAllByRole('button')).toHaveLength(4);
 const more=within(nav).getByRole('button',{name:'Más secciones'});
 expect(more).toHaveAttribute('aria-expanded','false');
 fireEvent.click(more);
 expect(within(nav).getAllByRole('button')).toHaveLength(8);
 fireEvent.click(within(nav).getByRole('button',{name:'Diario'}));
 expect(more).toHaveAccessibleName('Más secciones, actual: Diario');
 expect(more).toHaveAttribute('aria-expanded','false');expect(more).toHaveFocus();
 fireEvent.click(more);expect(within(nav).getByRole('button',{name:'Diario'})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(within(nav).getByRole('button',{name:'Recordatorios'}));
 expect(more).toHaveAccessibleName('Más secciones');expect(more).toHaveAttribute('aria-expanded','false');
});
test('deep linked secondary destination is identified and disclosure closes on Escape and outside tap',()=>{
 render(<Harness initial="ideas"/>);const more=screen.getByRole('button',{name:'Más secciones, actual: Ideas'});
 fireEvent.click(more);fireEvent.keyDown(document,{key:'Escape'});expect(more).toHaveAttribute('aria-expanded','false');expect(more).toHaveFocus();
 fireEvent.click(more);fireEvent.pointerDown(screen.getByRole('button',{name:'Fuera'}));expect(more).toHaveAttribute('aria-expanded','false');
});
test('desktop displays all seven destinations without a More trigger',()=>{
 window.matchMedia=jest.fn(()=>match(true));render(<Harness/>);
 const nav=screen.getByRole('navigation',{name:'Secciones de tu agenda'});
 expect(within(nav).getAllByRole('button')).toHaveLength(7);
 expect(within(nav).queryByRole('button',{name:/Más secciones/})).not.toBeInTheDocument();
});

test('mobile keeps an icon and visible text for each primary destination and More',()=>{
 render(<Harness/>);
 const nav=screen.getByRole('navigation',{name:'Secciones de tu agenda'});
 for(const name of ['Mi día','Agenda','Recordatorios','Más secciones']){
  const button=within(nav).getByRole('button',{name,exact:true});
  const icon=button.querySelector('svg');
  expect(icon).not.toBeNull();
  expect(icon).toHaveAttribute('aria-hidden','true');
  expect(icon).not.toHaveClass('hidden');
  expect(button).toHaveClass('flex-col');
 }
});
