import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitLearningAnalytics from './HabitLearningAnalytics';
import {loadHabitChallengeHistory} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({loadHabitChallengeHistory:jest.fn()}));
const habits=[{id:'learn',title:'Programación'},{id:'read',title:'Lectura'}];
const entry={habitId:'learn',id:'a',mode:'quiz',day:'2026-12-06',question:'¿Cómo funciona Redis?',answer:'Con claves en memoria',feedback:'Probá un caso distinto'};
const open=()=>fireEvent.click(screen.getByRole('button',{name:'Mi aprendizaje'}));
const select=value=>fireEvent.change(screen.getByLabelText('Elegí un hábito'),{target:{value}});
beforeEach(()=>loadHabitChallengeHistory.mockReset());
test('loads only selected habit and shows saved evidence, not fabricated mastery',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry,{...entry,id:'b',mode:'reflection'},{...entry,id:'c',habitId:'read'}]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
 open();expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
 select('learn');
 expect(await screen.findByText(entry.question)).toBeInTheDocument();
 expect(loadHabitChallengeHistory).toHaveBeenCalledWith('qa','learn');
 expect(screen.getByText('Quizzes respondidos')).toBeInTheDocument();
 expect(screen.getByText(entry.feedback)).toBeInTheDocument();
 expect(screen.queryByText(/100%/)).not.toBeInTheDocument();
});
test('switching habits discards late results and empty state is explicit',async()=>{
 let resolve;
 loadHabitChallengeHistory.mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValueOnce([]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 open();select('learn');select('read');
 expect(await screen.findByText(/No hay quizzes de conocimientos/)).toBeInTheDocument();
 resolve([entry]);await waitFor(()=>expect(screen.queryByText(entry.question)).not.toBeInTheDocument());
});
test('read failure can be retried without generating a challenge',async()=>{
 loadHabitChallengeHistory.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([entry]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 open();select('learn');
 await screen.findByText(/No se pudo cargar tu historial/);
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
 expect(await screen.findByText(entry.question)).toBeInTheDocument();
});
