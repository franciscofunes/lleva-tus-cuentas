import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitChallenge,{HabitChallengeHistory} from './HabitChallenge';
import {requestHabitChallenge,loadHabitChallengeHistory,loadHabitChallengePreference,saveHabitChallengePreference} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({requestHabitChallenge:jest.fn(),loadHabitChallengeHistory:jest.fn(),loadHabitChallengePreference:jest.fn(async()=>({mode:'auto',frequency:'daily'})),saveHabitChallengePreference:jest.fn(async(uid,id,pref)=>pref)}));
const habit={id:'learn',title:'Aprender algo nuevo'},day='2026-12-06';
const question={question:'¿Qué aprendiste?',answer:'',feedback:'',mode:'auto',frequency:'daily'};
beforeEach(()=>{
 localStorage.clear();requestHabitChallenge.mockReset();loadHabitChallengeHistory.mockReset();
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
 expect(screen.getByText('¡Felicitaciones!')).toBeInTheDocument();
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
 expect(screen.queryByText('¡Felicitaciones!')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver mis puntos'}));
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
