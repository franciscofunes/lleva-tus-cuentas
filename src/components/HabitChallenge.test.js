import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import HabitChallenge from './HabitChallenge';
import {requestHabitChallenge,loadHabitChallengeHistory} from '../services/habitChallengeService';
jest.mock('../services/habitChallengeService',()=>({requestHabitChallenge:jest.fn(),loadHabitChallengeHistory:jest.fn(),loadHabitChallengePreference:jest.fn(async()=>({mode:'auto',frequency:'daily'})),saveHabitChallengePreference:jest.fn(async(uid,id,pref)=>pref)}));
const habit={id:'learn',title:'Aprender algo nuevo'},day='2026-12-06';
const question={question:'¿Qué aprendiste?',answer:'',feedback:'',mode:'auto',frequency:'daily'};
beforeEach(()=>{localStorage.clear();requestHabitChallenge.mockReset();loadHabitChallengeHistory.mockReset();});
const view=()=>render(<HabitChallenge uid="qa" habit={habit} day={day} completed onClose={jest.fn()} field="" primary="" secondary=""/>);
test('explicit consent, generation and model feedback, without automatic calls',async()=>{
 requestHabitChallenge.mockResolvedValueOnce(question).mockResolvedValueOnce({...question,answer:'Aprendí Redis',feedback:'Buen ejemplo. Probá explicarlo.'});
 view();expect(requestHabitChallenge).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('checkbox'));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Abrir desafío'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'Abrir desafío'}));
 await screen.findByText(question.question);
 fireEvent.change(screen.getByLabelText('Tu respuesta'),{target:{value:'Aprendí Redis'}});
 fireEvent.click(screen.getByRole('button',{name:'Recibir devolución'}));
 await screen.findByText('Buen ejemplo. Probá explicarlo.');
 expect(requestHabitChallenge).toHaveBeenLastCalledWith('qa',expect.objectContaining({action:'evaluate',answer:'Aprendí Redis',useHistory:true}),expect.anything());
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
});
