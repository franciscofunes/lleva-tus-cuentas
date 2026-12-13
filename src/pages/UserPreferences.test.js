import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {SessionLockContext} from '../components/SessionLockContext';
import UserPreferences from './UserPreferences';
import DarkModeToggle from '../components/DarkModeToggle';
import {initializeTheme} from '../shared/hooks/useDarkMode';
import {watchPlannerItems} from '../services/personalPlannerService';
import {loadHabitChallengePreference,saveHabitChallengePreference} from '../services/habitChallengeService';
jest.mock('../services/personalPlannerService',()=>({watchPlannerItems:jest.fn()}));
jest.mock('../services/habitChallengeService',()=>({loadHabitChallengePreference:jest.fn(),saveHabitChallengePreference:jest.fn()}));
let mockUser={uid:'qa',providerData:[{providerId:'password'}]};
jest.mock('react-redux',()=>({useSelector:fn=>fn({auth:{user:mockUser}})}));
beforeEach(()=>{localStorage.clear();initializeTheme();mockUser={uid:'qa',providerData:[{providerId:'password'}]};});
afterEach(()=>{localStorage.clear();initializeTheme();});
test('settings preserve links and write existing security preference via context',()=>{
 const setAutoLock=jest.fn();render(<MemoryRouter><SessionLockContext.Provider value={{enabled:false,setAutoLock}}><UserPreferences/></SessionLockContext.Provider></MemoryRouter>);
 fireEvent.click(screen.getByRole('switch',{name:'Bloqueo automático'}));expect(setAutoLock).toHaveBeenCalledWith(true);
 expect(screen.getByRole('link',{name:'Cambiar contraseña'})).toHaveAttribute('href','/recupero');
 expect(screen.getByRole('link',{name:/^Notificaciones e instalación(?:\s|$)/})).toHaveAttribute('href','/notificaciones');
 expect(screen.getByRole('link',{name:'Plan y suscripción'})).toHaveAttribute('href','/subscripcion');
});
test('theme is synchronized with navbar and survives unmount',()=>{
 const {unmount}=render(<MemoryRouter><UserPreferences/><DarkModeToggle/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Oscuro'}));
 expect(document.documentElement).toHaveClass('dark');expect(localStorage.getItem('theme')).toBe('dark');expect(screen.getByRole('button',{name:'Usar tema claro'})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Usar tema claro'}));expect(screen.getByRole('button',{name:'Claro'})).toHaveAttribute('aria-pressed','true');
 fireEvent.click(screen.getByRole('button',{name:'Oscuro'}));unmount();initializeTheme();expect(document.documentElement).toHaveClass('dark');
});
test('Google-only account does not offer password recovery',()=>{mockUser={providerData:[{providerId:'google.com'}]};render(<MemoryRouter><UserPreferences/></MemoryRouter>);expect(screen.queryByRole('link',{name:'Cambiar contraseña'})).not.toBeInTheDocument();});

test('existing AI choices are loaded and changed without a new storage schema',()=>{
 localStorage.setItem('ltc:lita:suggestions:qa','yes');
 render(<MemoryRouter><UserPreferences/></MemoryRouter>);
 const suggestions=screen.getByRole('switch',{name:'Sugerencias de movimientos'}),quote=screen.getByRole('switch',{name:'Frase personalizada'});
 expect(suggestions).toBeChecked();expect(quote).toBeChecked();
 fireEvent.click(suggestions);fireEvent.click(quote);
 expect(localStorage.getItem('ltc:lita:suggestions:qa')).toBe('no');
 expect(localStorage.getItem('ltc:quote-personalize:qa')).toBe('no');
 expect(quote).not.toBeChecked();
 fireEvent.click(quote);
 expect(localStorage.getItem('ltc:quote-personalize:qa')).toBe('yes');
 expect(screen.getByRole('link',{name:/Frase por notificación/})).toHaveAttribute('href','/notificaciones#daily-quote');
});

test('OCR defaults are saved locally for subsequent scanner sessions',()=>{
 render(<MemoryRouter><UserPreferences/></MemoryRouter>);
 fireEvent.click(screen.getByText('Escaneo de tickets'));
 fireEvent.change(screen.getByLabelText('Modo predeterminado'),{target:{value:'advanced'}});
 fireEvent.change(screen.getByLabelText('Modelo avanzado'),{target:{value:'tiny'}});
 expect(localStorage.getItem('ltc:ocr:engine')).toBe('advanced');expect(localStorage.getItem('ltc:ocr:model')).toBe('tiny');
});

test('habit preferences are lazy, per-habit, and preserve account-synced selections',async()=>{
 const stop=jest.fn();
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'learn',title:'Aprender',type:'habit'},{id:'task',title:'Tarea',type:'task'}]);return stop;});
 loadHabitChallengePreference.mockResolvedValue({mode:'action',frequency:'daily'});
 saveHabitChallengePreference.mockImplementation(async(uid,id,pref)=>pref);
 const {unmount}=render(<MemoryRouter><UserPreferences/></MemoryRouter>);
 expect(watchPlannerItems).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:/Desafíos de hábitos/}));
 const select=await screen.findByLabelText('Hábito');
 expect(screen.queryByRole('option',{name:'Tarea'})).not.toBeInTheDocument();
 expect(loadHabitChallengePreference).not.toHaveBeenCalled();
 fireEvent.change(select,{target:{value:'learn'}});
 expect(await screen.findByLabelText('Tipo')).toHaveValue('action');
 fireEvent.change(screen.getByLabelText('Frecuencia'),{target:{value:'weekly'}});
 await waitFor(()=>expect(screen.getByLabelText('Frecuencia')).toHaveValue('weekly'));
 expect(saveHabitChallengePreference).toHaveBeenCalledWith('qa','learn',{mode:'action',frequency:'weekly'});
 saveHabitChallengePreference.mockRejectedValueOnce(new Error('offline'));
 fireEvent.change(screen.getByLabelText('Tipo'),{target:{value:'off'}});
 expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó la preferencia');
 expect(screen.getByLabelText('Tipo')).toHaveValue('action');
 fireEvent.change(screen.getByLabelText('Tipo'),{target:{value:'off'}});
 await waitFor(()=>expect(screen.getByLabelText('Tipo')).toHaveValue('off'));
 expect(screen.queryByLabelText('Frecuencia')).not.toBeInTheDocument();
 unmount();expect(stop).toHaveBeenCalled();
});

test('preferences deep link opens settings and selects the requested existing habit',async()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'learn',title:'Aprender',type:'habit'}]);return ()=>{};});
 loadHabitChallengePreference.mockResolvedValue({mode:'off',frequency:'weekly'});
 render(<MemoryRouter initialEntries={['/preferencias?habitChallenge=learn#habit-challenge-preferences']}><UserPreferences/></MemoryRouter>);
 expect(await screen.findByLabelText('Tipo')).toHaveValue('off');
 expect(screen.getByLabelText('Hábito')).toHaveValue('learn');
 expect(screen.queryByLabelText('Frecuencia')).not.toBeInTheDocument();
});
