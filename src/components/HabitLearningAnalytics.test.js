import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor,within} from '@testing-library/react';
import HabitLearningAnalytics from './HabitLearningAnalytics';
import {loadHabitChallengeHistory,loadHabitReviewEvidence,loadHabitEvolution} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({loadHabitChallengeHistory:jest.fn(),loadHabitReviewEvidence:jest.fn(),loadHabitEvolution:jest.fn()}));
const habits=[{id:'learn',title:'Programación'},{id:'read',title:'Lectura'}];
const entry={habitId:'learn',id:'a',mode:'quiz',day:'2026-12-06',question:'¿Cómo funciona Redis?',answer:'Con claves en memoria',feedback:'Probá un caso distinto'};
const open=async()=>{fireEvent.click(screen.getByRole('button',{name:'Mi aprendizaje'}));await screen.findByRole('region',{name:'Resumen de evaluaciones'});};
const select=value=>fireEvent.change(screen.getByLabelText('Elegí un hábito'),{target:{value}});
beforeEach(()=>{loadHabitChallengeHistory.mockReset();loadHabitReviewEvidence.mockReset();loadHabitEvolution.mockReset();loadHabitEvolution.mockResolvedValue({awards:[]});});
test('loads only selected habit and shows saved evidence, not fabricated mastery',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry,{...entry,id:'b',mode:'reflection'},{...entry,id:'c',habitId:'read'}]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
 await open();expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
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
 await open();select('learn');select('read');
 expect(await screen.findByText(/No hay quizzes de conocimientos/)).toBeInTheDocument();
 resolve([entry]);await waitFor(()=>expect(screen.queryByText(entry.question)).not.toBeInTheDocument());
});
test('read failure can be retried without generating a challenge',async()=>{
 loadHabitChallengeHistory.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([entry]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');
 await screen.findByText(/No se pudo cargar tu historial/);
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
 expect(await screen.findByText(entry.question)).toBeInTheDocument();
});

const savedReview={...entry,title:'Programación',day:'2020-01-01',period:'2020-01-01',frequency:'daily',knowledgeDay:'2020-01-01',answer:'Redis guarda claves en memoria',knowledgeObservation:JSON.stringify({concept:'Redis',quote:'Redis guarda claves en memoria',status:'partial'})};
test('review evidence loads only when opened and shows real saved concept',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry]);
 loadHabitReviewEvidence.mockResolvedValue([savedReview]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');
 await screen.findByText(entry.question);
 expect(loadHabitReviewEvidence).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 expect(await screen.findByText('Redis')).toBeInTheDocument();
 expect(screen.getByText(/^Desde /)).toBeInTheDocument();
 expect(screen.getByText('Primero se sugieren los conceptos pendientes de refuerzo; después, los repasos por antigüedad. Lita puede elegir otro tema para evitar repetir preguntas.')).toBeInTheDocument();
 expect(screen.getByText('Refuerzo sugerido')).toBeInTheDocument();
 expect(loadHabitReviewEvidence).toHaveBeenCalledWith('qa','learn',expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
});
test('review failure is independent of practice history and can be retried',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([entry]);
 loadHabitReviewEvidence.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');await screen.findByText(entry.question);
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
 await open();select('learn');fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 select('read');resolve([savedReview]);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Próximos repasos'})).toHaveAttribute('aria-expanded','false'));
 expect(screen.queryByText('Redis')).not.toBeInTheDocument();
});

const localDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
function observation(concept,day,status='demonstrated'){
 const answer=concept+' permite organizar información de manera estructurada.';
 return {...savedReview,id:concept,day,period:day,knowledgeDay:day,answer,knowledgeObservation:JSON.stringify({concept,quote:answer,status})};
}
test('due and upcoming topics have independent groups and opening future reviews makes no additional read',async()=>{
 const today=localDay();
 loadHabitChallengeHistory.mockResolvedValue([]);
 loadHabitReviewEvidence.mockResolvedValue([savedReview,observation('SQL',today)]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 await screen.findByText('Redis');
 expect(screen.getByRole('region',{name:'Para repasar'})).toHaveTextContent('Redis');
 expect(screen.queryByText('SQL')).not.toBeInTheDocument();
 const future=screen.getByRole('button',{name:/Más adelante/});
 expect(future).toHaveAttribute('aria-expanded','false');
 expect(future).toHaveTextContent('(1)');
 fireEvent.click(future);
 expect(screen.getByText('SQL')).toBeInTheDocument();
 expect(screen.getByText('Comprensión observada una vez')).toBeInTheDocument();
 expect(loadHabitReviewEvidence).toHaveBeenCalledTimes(1);
 fireEvent.click(future);
 expect(screen.queryByText('SQL')).not.toBeInTheDocument();
 expect(screen.getByText('Redis')).toBeInTheDocument();
});
test('future-only evidence gives an explicit no-due state without hiding scheduled topics',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([]);
 loadHabitReviewEvidence.mockResolvedValue([observation('SQL',localDay())]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 expect(await screen.findByText('No hay repasos sugeridos para hoy.')).toBeInTheDocument();
 expect(screen.queryByText('Primero se sugieren los conceptos pendientes de refuerzo; después, los repasos por antigüedad. Lita puede elegir otro tema para evitar repetir preguntas.')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Más adelante/}));
 expect(screen.getByText('SQL')).toBeInTheDocument();
});
test('each group expands independently beyond five topics without extra evidence reads',async()=>{
 const today=localDay();
 const due=Array.from({length:6},(_,i)=>observation('Tema pendiente '+i,'2020-01-0'+(i+1),'partial'));
 const future=Array.from({length:6},(_,i)=>({...observation('Tema futuro '+i,today),frequency:'weekly',period:'2020-02-0'+(i+1)}));
 // The queue de-duplicates by frequency and period; separate periods are required.
 loadHabitChallengeHistory.mockResolvedValue([]);
 loadHabitReviewEvidence.mockResolvedValue([...due,...future]);
 render(<HabitLearningAnalytics uid="qa" habits={habits}/>);
 await open();select('learn');fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 await screen.findByText('Tema pendiente 0');
 expect(screen.queryByText('Tema pendiente 5')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver todos los repasos pendientes'}));
 expect(screen.getByText('Tema pendiente 5')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Más adelante/}));
 expect(screen.queryByText('Tema futuro 5')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver todos los repasos futuros'}));
 expect(screen.getByText('Tema futuro 5')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver menos los repasos pendientes'}));
 expect(screen.queryByText('Tema pendiente 5')).not.toBeInTheDocument();
 expect(screen.getByText('Tema futuro 5')).toBeInTheDocument();
 expect(loadHabitReviewEvidence).toHaveBeenCalledTimes(1);
});

test('completion revision refreshes assessment, practice and open review queue without duplicating saved evidence',async()=>{
 const completed={...savedReview,question:'¿Cómo aplicar Redis?'};
 const award={habitId:'learn',day:completed.day,frequency:'daily',xp:15,base:10,bonus:5,evaluation:{status:'graded',version:1,rubric:{relevance:1,clarity:1,application:1}}};
 loadHabitChallengeHistory.mockResolvedValueOnce([]).mockResolvedValueOnce([completed]);
 loadHabitReviewEvidence.mockResolvedValueOnce([]).mockResolvedValueOnce([completed]);
 loadHabitEvolution.mockResolvedValueOnce({awards:[]}).mockResolvedValueOnce({awards:[award]});
 const {rerender}=render(<HabitLearningAnalytics uid="qa" habits={habits} revision={0}/>);
 await open();select('learn');
 fireEvent.click(screen.getByRole('button',{name:'Próximos repasos'}));
 await screen.findByText(/Todavía no hay observaciones de aprendizaje guardadas/);
 expect(await screen.findByText(/No hay quizzes de conocimientos/)).toBeInTheDocument();
 expect(await screen.findByRole('region',{name:'Resumen de evaluaciones'})).toHaveTextContent('0 registros válidos');
 rerender(<HabitLearningAnalytics uid="qa" habits={habits} revision={1}/>);
 expect(await screen.findByText(completed.question)).toBeInTheDocument();
 expect(await screen.findByText('Redis')).toBeInTheDocument();
 const overview=await screen.findByRole('region',{name:'Resumen de evaluaciones'});
 await waitFor(()=>expect(overview).toHaveTextContent('1 registros válidos'));
 expect(within(overview).getByText('XP de participación').nextElementSibling).toHaveTextContent(/^10$/);
 expect(within(overview).getByText('XP adicionales sin clasificar').nextElementSibling).toHaveTextContent(/^5$/);
 expect(within(overview).getByText('Evaluaciones válidas').nextElementSibling).toHaveTextContent(/^1$/);
 expect(screen.getByRole('region',{name:'Para repasar'})).toHaveTextContent('Redis');
 expect(loadHabitChallengeHistory).toHaveBeenCalledTimes(2);
 expect(loadHabitReviewEvidence).toHaveBeenCalledTimes(2);
 expect(loadHabitEvolution).toHaveBeenCalledTimes(2);
});

test('answered automatic and reflection challenges are counted and readable even with no knowledge quizzes',async()=>{
 const other={...entry,id:'b',mode:'reflection',question:'¿Cómo fue tu día?'};
 loadHabitChallengeHistory.mockResolvedValue([{...entry,mode:'auto'},other,{...entry,id:'foreign',habitId:'read'},{...entry,id:'pending',answer:'',feedback:''}]);
 loadHabitEvolution.mockResolvedValue({awards:[{habitId:'learn',day:entry.day,frequency:'daily',xp:10,base:10,bonus:0,evaluation:{status:'ungraded',version:1}}]});
 const onPreferences=jest.fn();
 render(<HabitLearningAnalytics uid="qa" habits={habits} onPreferences={onPreferences}/>);
 await open();select('learn');
 const summary=await screen.findByRole('region',{name:'Desafíos respondidos'});
 expect(within(summary).getByText('2')).toBeInTheDocument();
 expect(within(summary).getByText('Automático').nextElementSibling).toHaveTextContent('1');
 expect(within(summary).getByText('Reflexión').nextElementSibling).toHaveTextContent('1');
 expect(within(summary).getByText(/Tus respuestas sí están guardadas/)).toBeInTheDocument();
 expect(screen.getByText(/Sin calificación no significa sin responder/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Otros desafíos respondidos (2)'}));
 expect(screen.getByText(other.question)).toBeInTheDocument();
 expect(screen.getByText(entry.question)).toBeInTheDocument();
 fireEvent.click(within(summary).getByRole('button',{name:'Configurar desafíos de este hábito'}));
 expect(onPreferences).toHaveBeenCalledWith('learn');
 expect(loadHabitChallengeHistory).toHaveBeenCalledTimes(1);
 expect(loadHabitReviewEvidence).not.toHaveBeenCalled();
});
