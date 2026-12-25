import React from 'react';
import {render,screen} from '@testing-library/react';
import HabitLearningObjective from './HabitLearningObjective';
test('shows advisory objective only for known quiz strategies',()=>{
 const {rerender}=render(<HabitLearningObjective challenge={{mode:'quiz',learningObjective:'reinforce'}}/>);
 expect(screen.getByText('¿Por qué este desafío?')).toBeInTheDocument();
 for(const challenge of [{mode:'quiz'},{mode:'quiz',learningObjective:'__proto__'},{mode:'reflection',learningObjective:'reinforce'}]){
 rerender(<HabitLearningObjective challenge={challenge}/>);
 expect(screen.queryByText('¿Por qué este desafío?')).not.toBeInTheDocument();
 }
});
