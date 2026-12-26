import React from 'react';
import '@testing-library/jest-dom';
import {render,screen} from '@testing-library/react';
import HabitEvaluation from './HabitEvaluation';
const challenge={answer:'Redis almacena claves',award:{xp:18,base:10,bonus:8},evaluation:{status:'graded',version:1,rubric:{relevance:2,clarity:2,application:1},evidence:{relevance:'Redis almacena claves',clarity:'Inventado'}}};
test('shows validated rubric and literal evidence with both theme surfaces',()=>{
 render(<HabitEvaluation challenge={challenge}/>);
 expect(screen.getByRole('region',{name:'Evaluación de conocimientos'})).toHaveClass('bg-white','dark:bg-slate-800');
 expect(screen.getAllByText('2/2')).toHaveLength(2);
 expect(screen.getByText('1/2')).toBeInTheDocument();
 expect(screen.getByText('“Redis almacena claves”')).toBeInTheDocument();
 expect(screen.queryByText(/Inventado/)).not.toBeInTheDocument();
});
test('ungraded and legacy are not displayed as zero scores',()=>{
 const {rerender}=render(<HabitEvaluation challenge={{award:{xp:10,base:10,bonus:0},evaluation:{status:'ungraded',version:1}}}/>);
 expect(screen.getByText(/sin calificación/)).toBeInTheDocument();
 rerender(<HabitEvaluation challenge={{award:{xp:10,base:10,bonus:0}}}/>);
 expect(screen.getByText(/No hay una evaluación/)).toBeInTheDocument();
 expect(screen.queryByText('0/2')).not.toBeInTheDocument();
});
test('inconsistent bonus is not displayed as graded',()=>{
 render(<HabitEvaluation challenge={{...challenge,award:{xp:11,base:10,bonus:1}}}/>);
 expect(screen.getByText(/No hay una evaluación/)).toBeInTheDocument();
});

test.each(['auto','reflection','action'])('non-quiz %s shows response quality, not knowledge mastery',mode=>{
 render(<HabitEvaluation challenge={{...challenge,mode}}/>);
 expect(screen.getByRole('region',{name:'Calidad de la respuesta'})).toBeInTheDocument();
 expect(screen.getByText(/Desarrollo y aplicación/)).toBeInTheDocument();
 expect(screen.queryByText('Evaluación de conocimientos')).not.toBeInTheDocument();
});
