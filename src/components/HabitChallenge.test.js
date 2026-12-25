import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitChallenge,{HabitChallengeHistory} from './HabitChallenge';
import {requestHabitChallenge,loadHabitChallengeHistory,loadHabitChallengePreference,saveHabitChallengePreference} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({requestHabitChallenge:jest.fn(),loadHabitChallengeHistory:jest.fn(),loadHabitChallengePreference:jest.fn(async()=>({mode:'auto',frequency:'daily'})),saveHabitChallengePreference:jest.fn(async(uid,id,pref)=>pref)}));
const habit={id:'learn',title:'Aprender algo nuevo'},day='2026-12-06';
const question={question:'¿Qué aprendiste?',answer:'',feedback:'',mode:'auto',frequency:'daily'};
beforeEach(()=>{
 localStorage.clear();sessionStorage.clear();requestHabitChallenge.mockReset();loadHabitChallengeHistory.mockReset();
 // CRA resets mocks before each test, including implementations in jest.mock factories.
 loadHabitChallengePreference.mockResolvedValue({mode:'auto',frequency:'daily'});
 saveHabitChallengePreference.mockImplementation(async(uid,id,pref)=>pref);
});
const view=()=>render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={jest.fn()} field="" primary="" secondary=""/>);
test('explicit consent, generation and model feedback, without automatic calls',async()=>{
 requestHabitChallenge.mockResolvedValueOnce(question).mockResolvedValueOnce({...question,answer:'Aprendí Redis',feedback:'Buen ejemplo. Probá explicarlo.',award:{xp:15,base:10,bonus:5},newlyAwarded:true});
 view();expect(requestHabitChallenge).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(question.question);
 fireEvent.change(screen.getByLabelText('Tu respuesta'),{target:{value:'Aprendí Redis'}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 await screen.findByText('Buen ejemplo. Probá explicarlo.');
 expect(screen.getByText('+15 XP')).toBeInTheDocument();
 expect(screen.getByText('Recompensa obtenida')).toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole('heading',{name:'Devolución de Lita'})).toHaveFocus());
 expect(screen.queryByLabelText('Tu respuesta')).not.toBeInTheDocument();
 expect(screen.queryByText(question.question)).not.toBeInTheDocument();
 const disclosure=screen.getByRole('button',{name:'Pregunta y respuesta'});
 expect(disclosure).toHaveAttribute('aria-expanded','false');
 fireEvent.click(disclosure);
 expect(screen.getByText(question.question)).toBeInTheDocument();
 expect(screen.getByText('Aprendí Redis')).toBeInTheDocument();
 fireEvent.click(disclosure);
 expect(screen.queryByText('Aprendí Redis')).not.toBeInTheDocument();
 expect(screen.getByText('10 XP de participación · 5 XP de aprendizaje')).toBeInTheDocument();
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'evaluate',answer:'Aprendí Redis',useHistory:true,gamify:true}),expect.anything());
});
test('history is a separate read-only dialog and does not require AI consent',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([{...question,id:'a',day}]);
 const {unmount}=view();
 expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
 expect(screen.queryByText('Más opciones')).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Tipo')).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Frecuencia')).not.toBeInTheDocument();
 unmount();
 render(<HabitChallengeHistory uid="qa" habit={habit} onClose={jest.fn()} secondary=""/>);
 await screen.findByText(day+' · Pendiente');
 expect(requestHabitChallenge).not.toHaveBeenCalled();
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});
test('model failure does not remove habit completion',async()=>{
 requestHabitChallenge.mockRejectedValueOnce(new Error('Lita no disponible'));
 view();fireEvent.click(screen.getByRole('checkbox'));await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Lita no disponible'));
 expect(screen.getByText('Hábito completado')).toBeInTheDocument();
});

test('weekly preference is read from the account, not edited in the challenge',async()=>{
 loadHabitChallengePreference.mockResolvedValue({mode:'auto',frequency:'weekly'});
 view();expect(await screen.findByText(/Semanal · Automático/)).toBeInTheDocument();
 expect(screen.queryByLabelText('Frecuencia')).not.toBeInTheDocument();
 expect(saveHabitChallengePreference).not.toHaveBeenCalled();
});
test('preference read failure leaves the completed habit and requires consent before model calls',async()=>{
 loadHabitChallengePreference.mockRejectedValueOnce(new Error('offline'));
 view();
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron sincronizar las preferencias.');
 expect(screen.getByText('Hábito completado')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeDisabled();
 expect(requestHabitChallenge).not.toHaveBeenCalled();
});
test('disabled challenges explain the setting and offer a preferences shortcut',async()=>{
 loadHabitChallengePreference.mockResolvedValue({mode:'off',frequency:'daily'});
 const onPreferences=jest.fn();
 render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={jest.fn()} onPreferences={onPreferences} field="" primary="" secondary=""/>);
 fireEvent.click(await screen.findByRole('button',{name:'Ir a preferencias'}));
 expect(onPreferences).toHaveBeenCalledTimes(1);
 expect(screen.queryByRole('button',{name:'Abrir desafío'})).not.toBeInTheDocument();
 expect(requestHabitChallenge).not.toHaveBeenCalled();
});
test('reopened feedback with a confirmed award is not celebrated as newly earned',async()=>{
 requestHabitChallenge.mockResolvedValueOnce({...question,answer:'Respuesta',feedback:'Guardado',award:{xp:10,base:10,bonus:0},newlyAwarded:false});
 const onViewProgress=jest.fn();
 render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={jest.fn()} onViewProgress={onViewProgress} field="" primary="" secondary=""/>);
 fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText('Recompensa acreditada');
 expect(screen.queryByText('Recompensa obtenida')).not.toBeInTheDocument();
 expect(screen.getByText('10 XP')).toBeInTheDocument();
 expect(screen.queryByText('+10 XP')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver progreso'}));
 expect(onViewProgress).toHaveBeenCalledTimes(1);
});
test('missing award never invents points',async()=>{
 requestHabitChallenge.mockResolvedValueOnce({...question,answer:'Respuesta',feedback:'Guardado'});
 view();fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(/No pudimos confirmar los XP/);
 expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument();
});

const connectionView=()=>render(<HabitChallenge uid="qa" habit={habit} habits={[{...habit,type:'habit'},{id:'math',title:'Matemática',type:'habit'},{id:'task',title:'Tarea',type:'task'}]} day={day} completed onClose={jest.fn()} field="" primary="" secondary=""/>);
test('cross-habit quiz selection is opt-in and sent only when generating',async()=>{
 loadHabitChallengePreference.mockResolvedValue({mode:'quiz',frequency:'daily'});
 requestHabitChallenge.mockResolvedValueOnce({...question,mode:'quiz'}).mockResolvedValueOnce({...question,mode:'quiz',answer:'Respuesta',feedback:'Guardado'});
 connectionView();
 fireEvent.click(await screen.findByText('Conectar otro hábito (opcional)'));
 const selector=await screen.findByLabelText('Conectar con otro hábito (opcional)');
 expect(selector).toHaveValue('');
 expect(selector).toBeDisabled();
 expect(screen.queryByRole('option',{name:'Tarea'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.change(selector,{target:{value:'math'}});
 fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(question.question);
 expect(requestHabitChallenge.mock.calls[0][1]).toMatchObject({action:'open',connectionHabitId:'math'});
 fireEvent.change(screen.getByLabelText('Tu respuesta'),{target:{value:'Respuesta'}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 await screen.findByText('Guardado');
 expect(requestHabitChallenge.mock.calls[1][1]).not.toHaveProperty('connectionHabitId');
});
test('withdrawing consent resets cross-habit choice and default request is unchanged',async()=>{
 loadHabitChallengePreference.mockResolvedValue({mode:'quiz',frequency:'daily'});
 requestHabitChallenge.mockResolvedValue({...question,mode:'quiz'});
 connectionView();
 fireEvent.click(await screen.findByText('Conectar otro hábito (opcional)'));
 const selector=await screen.findByLabelText('Conectar con otro hábito (opcional)');
 const consent=screen.getByRole('checkbox');
 fireEvent.click(consent);fireEvent.change(selector,{target:{value:'math'}});
 fireEvent.click(consent);expect(selector).toHaveValue('');expect(selector).toBeDisabled();
 fireEvent.click(consent);fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(question.question);
 expect(requestHabitChallenge.mock.calls[0][1]).not.toHaveProperty('connectionHabitId');
});

test('feedback failure keeps the typed answer and exposes a retry without an automatic call',async()=>{
 requestHabitChallenge.mockResolvedValueOnce(question).mockRejectedValueOnce(new Error('Lita no disponible')).mockResolvedValueOnce({...question,answer:'Mi respuesta',feedback:'Revisá este ejemplo.',award:null});
 view();fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 const input=await screen.findByLabelText('Tu respuesta');
 fireEvent.change(input,{target:{value:'Mi respuesta'}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 await screen.findByRole('alert');
 expect(input).toHaveValue('Mi respuesta');
 expect(requestHabitChallenge).toHaveBeenCalledTimes(2);
 fireEvent.click(screen.getByRole('button',{name:'Reintentar devolución'}));
 await screen.findByText('Revisá este ejemplo.');
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'evaluate',answer:'Mi respuesta'}),expect.anything());
 expect(screen.getByText(/Sin recompensa adicional/)).toBeInTheDocument();
 expect(screen.queryByText(/\+\d+ XP/)).not.toBeInTheDocument();
});
test('completed feedback uses a single finish action and preserves the entire response as plain text',async()=>{
 const onClose=jest.fn(),onViewProgress=jest.fn();
 const feedback='Primero, distinguí los conceptos.\nDespués, probá con otro ejemplo.';
 requestHabitChallenge.mockResolvedValueOnce({...question,answer:'Respuesta',feedback,award:null});
 render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={onClose} onViewProgress={onViewProgress} field="" primary="primary-test" secondary="secondary-test"/>);
 fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(/Primero, distinguí/);
 const result=screen.getByRole('region',{name:'Resultado del desafío'});
 expect(result.textContent).toContain(feedback);
 expect(screen.getByRole('button',{name:'Listo'})).toHaveClass('primary-test');
 expect(screen.getByRole('button',{name:'Ver progreso'})).not.toHaveClass('primary-test');
 expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Listo'}));
 expect(onClose).toHaveBeenCalledTimes(1);
 expect(requestHabitChallenge).toHaveBeenCalledTimes(1);
});

test('draft survives modal reopen and clears after confirmed feedback',async()=>{
 requestHabitChallenge.mockResolvedValueOnce(question).mockResolvedValueOnce(question).mockResolvedValueOnce({...question,answer:'Mi borrador',feedback:'Guardado',award:null});
 const open=async()=>{fireEvent.click(screen.getByRole('checkbox'));await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));return screen.findByLabelText('Tu respuesta');};
 const first=view();fireEvent.change(await open(),{target:{value:'Mi borrador'}});first.unmount();
 view();expect(await open()).toHaveValue('Mi borrador');expect(requestHabitChallenge).toHaveBeenCalledTimes(2);
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));await screen.findByText('Guardado');expect(sessionStorage.length).toBe(0);
});

test('lost evaluation response preserves draft; explicit retry and reopen render the saved award without celebrating twice',async()=>{
 const draft='Redis guarda claves en memoria';
 const savedQuestion={...question,mode:'quiz',period:day,learningObjective:'explore'};
 const savedResult={...savedQuestion,answer:draft,feedback:'Explicá cuándo invalidar la caché.',award:{xp:18,base:10,bonus:8},evaluation:{status:'graded',version:1,rubric:{relevance:2,clarity:1,application:2},evidence:{relevance:'Redis guarda claves',application:'cita inventada'}},newlyAwarded:false};
 let rejectEvaluation;
 requestHabitChallenge.mockResolvedValueOnce(savedQuestion)
  .mockImplementationOnce(()=>new Promise((resolve,reject)=>{rejectEvaluation=reject;}))
  .mockResolvedValueOnce(savedResult).mockResolvedValueOnce(savedResult);
 loadHabitChallengePreference.mockResolvedValue({mode:'quiz',frequency:'daily'});
 const onReward=jest.fn();
 const mount=()=>render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={jest.fn()} onReward={onReward} field="" primary="" secondary=""/>);
 const open=async()=>{
  fireEvent.click(screen.getByRole('checkbox'));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 };
 const first=mount();await open();
 const input=await screen.findByLabelText('Tu respuesta');
 expect(screen.getByRole('region',{name:'Objetivo sugerido'})).toHaveTextContent('Explorar una idea nueva o relacionada.');
 fireEvent.change(input,{target:{value:draft}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 const pending=screen.getByRole('button',{name:'Preparando devolución…'});
 expect(pending).toBeDisabled();expect(input).toBeDisabled();
 fireEvent.click(pending);
 expect(requestHabitChallenge).toHaveBeenCalledTimes(2);
 expect(onReward).not.toHaveBeenCalled();
 rejectEvaluation(new Error('Conexión interrumpida'));
 await screen.findByRole('alert');
 expect(input).toHaveValue(draft);
 expect(sessionStorage.length).toBe(1);
 expect(requestHabitChallenge).toHaveBeenCalledTimes(2);
 fireEvent.click(screen.getByRole('button',{name:'Reintentar devolución'}));
 await screen.findByText(savedResult.feedback);
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'evaluate',answer:draft,mode:'quiz',frequency:'daily'}),expect.anything());
 expect(onReward).toHaveBeenCalledTimes(1);
 expect(sessionStorage.length).toBe(0);
 const assertSavedResult=()=>{
  expect(screen.getByText('Recompensa acreditada')).toBeInTheDocument();
  expect(screen.getByText('18 XP')).toBeInTheDocument();
  expect(screen.queryByText('+18 XP')).not.toBeInTheDocument();
  expect(screen.queryByText('Recompensa obtenida')).not.toBeInTheDocument();
  expect(screen.getByRole('region',{name:'Evaluación de conocimientos'})).toHaveTextContent('Claridad conceptual');
  expect(screen.getByText('“Redis guarda claves”')).toBeInTheDocument();
  expect(screen.queryByText(/cita inventada/)).not.toBeInTheDocument();
  expect(screen.getByRole('region',{name:'Objetivo sugerido'})).toHaveTextContent('Explorar una idea nueva o relacionada.');
  expect(screen.queryByLabelText('Tu respuesta')).not.toBeInTheDocument();
 };
 assertSavedResult();
 first.unmount();mount();await open();
 await screen.findByText(savedResult.feedback);
 assertSavedResult();
 expect(onReward).toHaveBeenCalledTimes(1);
 expect(requestHabitChallenge).toHaveBeenCalledTimes(4);
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'open'}),expect.anything());
 expect(sessionStorage.length).toBe(0);
});

test('fallback reflection and invalid assessment show only confirmed participation',async()=>{
 const fallback={...question,mode:'reflection',learningObjective:'explore'};
 requestHabitChallenge.mockResolvedValueOnce(fallback).mockResolvedValueOnce({...fallback,answer:'Mi respuesta',feedback:'Registramos tu participación.',award:{xp:10,base:10,bonus:0},newlyAwarded:true,evaluation:{status:'ungraded',version:1}});
 loadHabitChallengePreference.mockResolvedValue({mode:'quiz',frequency:'daily'});
 view();fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 const input=await screen.findByLabelText('Tu respuesta');
 expect(screen.queryByRole('region',{name:'Objetivo sugerido'})).not.toBeInTheDocument();
 fireEvent.change(input,{target:{value:'Mi respuesta'}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 await screen.findByText('Registramos tu participación.');
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'evaluate',mode:'reflection'}),expect.anything());
 expect(screen.getByText('+10 XP')).toBeInTheDocument();
 expect(screen.getByText('10 XP de participación')).toBeInTheDocument();
 expect(screen.getByText('Participación registrada, sin calificación de conocimientos.')).toBeInTheDocument();
 expect(screen.queryByText(/XP de aprendizaje/)).not.toBeInTheDocument();
 expect(screen.queryByRole('region',{name:'Objetivo sugerido'})).not.toBeInTheDocument();
});
