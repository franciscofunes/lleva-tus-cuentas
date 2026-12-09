import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitChallenge from './HabitChallenge';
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
test('history loads only on demand and no model call is required',async()=>{
 loadHabitChallengeHistory.mockResolvedValue([{...question,id:'a',day}]);view();
 expect(loadHabitChallengeHistory).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Más opciones'}));
 fireEvent.click(screen.getByRole('button',{name:'Historial'}));
 await screen.findByText(day+' · Pendiente');
 expect(requestHabitChallenge).not.toHaveBeenCalled();
});
test('model failure does not remove habit completion',async()=>{
 requestHabitChallenge.mockRejectedValueOnce(new Error('Lita no disponible'));
 view();fireEvent.click(screen.getByRole('checkbox'));await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Lita no disponible'));
 expect(screen.getByText('Hábito completado')).toBeInTheDocument();
});

test('weekly preference is saved to the account',async()=>{
 view();
 fireEvent.click(screen.getByRole('button',{name:'Más opciones'}));
 fireEvent.click(screen.getByRole('button',{name:'Configurar desafío'}));
 await waitFor(()=>expect(screen.getByLabelText('Frecuencia')).toBeEnabled());
 fireEvent.change(screen.getByLabelText('Frecuencia'),{target:{value:'weekly'}});
 await waitFor(()=>expect(screen.getByLabelText('Frecuencia')).toHaveValue('weekly'));
 expect(screen.getByText(/reflexión semanal/)).toBeInTheDocument();
 expect(saveHabitChallengePreference).toHaveBeenCalledWith('qa','learn',{mode:'auto',frequency:'weekly'});
});

test('preference read failure leaves the completed habit and requires consent before model calls',async()=>{
 loadHabitChallengePreference.mockRejectedValueOnce(new Error('offline'));
 view();
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron sincronizar las preferencias.');
 expect(screen.getByText('Hábito completado')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeDisabled();
 expect(requestHabitChallenge).not.toHaveBeenCalled();
});
test('preference write failure keeps the previous selection',async()=>{
 saveHabitChallengePreference.mockRejectedValueOnce(new Error('offline'));
 view();fireEvent.click(screen.getByRole('button',{name:'Más opciones'}));
 fireEvent.click(screen.getByRole('button',{name:'Configurar desafío'}));
 await waitFor(()=>expect(screen.getByLabelText('Frecuencia')).toBeEnabled());
 fireEvent.change(screen.getByLabelText('Frecuencia'),{target:{value:'weekly'}});
 expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó la preferencia');
 expect(screen.getByLabelText('Frecuencia')).toHaveValue('daily');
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
