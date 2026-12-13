import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitLearningAnalytics from './HabitLearningAnalytics';
import {loadHabitChallengeHistory,loadHabitReviewEvidence} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({loadHabitChallengeHistory:jest.fn(),loadHabitReviewEvidence:jest.fn()}));
const habits=[{id:'learn',title:'Programación'},{id:'read',title:'Lectura'}];
const entry={habitId:'learn',id:'a',mode:'quiz',day:'2026-12-06',question:'¿Cómo funciona Redis?',answer:'Con claves en memoria',feedback:'Probá un caso distinto'};
const open=()=>fireEvent.click(screen.getByRole('button',{name:'Mi aprendizaje'}));
const select=value=>fireEvent.change(screen.getByLabelText('Elegí un hábito'),{target:{value}});
beforeEach(()=>{loadHabitChallengeHistory.mockReset();loadHabitReviewEvidence.mockReset();});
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

const savedReview={...entry,title:'Programación',day:'2020-01-01',period:'2020-01-01',frequency:'daily',knowledgeDay:'2020-01-01',answer:'Redis guarda claves en memoria',knowledgeObservation:JSON.stringify({concept:'Redis',quote:'Redis guarda claves en memoria',status:'partial'})};
test('review evidence loads only when opened and shows real saved concept',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry]);
 loadHabitReviewEvidence.mockResolvedValue([savedReview]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 open();select('learn');
 await screen.findByText(entry.question);
 expect(loadHabitReviewEvidence).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 expect(await screen.findByText('Redis')).toBeInTheDocument();
 expect(screen.getByText('Repasar ahora')).toBeInTheDocument();
 expect(screen.getByText('Refuerzo sugerido')).toBeInTheDocument();
 expect(loadHabitReviewEvidence).toHaveBeenCalledWith('qa','learn',expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
});
test('review failure is independent of practice history and can be retried',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry]);
 loadHabitReviewEvidence.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 open();select('learn');await screen.findByText(entry.question);
 fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 await screen.findByText(/No se pudieron consultar los repasos/);
 expect(screen.getByText(entry.question)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Reintentar repasos'}));
 expect(await screen.findByText(/Todavía no hay observaciones de aprendizaje guardadas/)).toBeInTheDocument();
});
test('switching habit closes queue and ignores an in-flight prior habit result',async()=>{
 let resolve;
 loadHabitChallengeHistory.mockResolvedValue([]);
 loadHabitReviewEvidence.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 open();select('learn');fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 select('read');resolve([savedReview]);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Próximos repasos'})).toHaveAttribute('aria-expanded','false'));
 expect(screen.queryByText('Redis')).not.toBeInTheDocument();
});
