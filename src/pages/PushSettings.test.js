import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor,act} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PushSettings from './PushSettings';
import {pushSupport,getLocalPushDevice,enablePush,requestPush,disablePush} from '../services/pushService';
jest.mock('react-redux',()=>({useSelector:selector=>selector({auth:{user:{uid:'a'}}})}));
jest.mock('../services/pushService',()=>({pushSupport:jest.fn(),getLocalPushDevice:jest.fn(),enablePush:jest.fn(),requestPush:jest.fn(),disablePush:jest.fn()}));
beforeEach(()=>{localStorage.clear();jest.clearAllMocks();pushSupport.mockResolvedValue('ready');getLocalPushDevice.mockReturnValue(null);});
test('permission and registration only follow explicit action, test is not a delivery claim',async()=>{
 enablePush.mockResolvedValue({deviceId:'a'.repeat(64)});
 requestPush.mockResolvedValue({accepted:true});
 disablePush.mockResolvedValue(undefined);
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 const enable=screen.getByRole('button',{name:'Activar notificaciones'});
 await waitFor(()=>expect(enable).toBeEnabled());expect(enablePush).not.toHaveBeenCalled();
 fireEvent.click(enable);await screen.findByRole('button',{name:'Enviar prueba'});
 expect(enablePush).toHaveBeenCalledWith('a',{tasks:true,habits:true,finance:true,quote:false,quotePersonalize:false});
 fireEvent.click(screen.getByRole('button',{name:'Enviar prueba'}));
 await screen.findByText(/Firebase aceptó la prueba/);
 fireEvent.click(screen.getByRole('button',{name:'Desactivar dispositivo'}));
 await screen.findByText('Notificaciones desactivadas.');
});
test('missing VAPID config does not permit activation',async()=>{
 pushSupport.mockResolvedValue('unconfigured');
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 await screen.findByText(/Falta configurar la clave web/);
 expect(screen.getByRole('button',{name:'Activar notificaciones'})).toBeDisabled();
});

test('background quote AI is separate opt-in and clearing quote removes consent',async()=>{
 enablePush.mockResolvedValue({deviceId:'a'.repeat(64)});
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 const quote=screen.getByRole('checkbox',{name:'Frase del día'});
 expect(screen.queryByRole('checkbox',{name:'Personalizar con Lita'})).not.toBeInTheDocument();
 fireEvent.click(quote);const ai=screen.getByRole('checkbox',{name:'Personalizar con Lita'});expect(ai).not.toBeChecked();
 fireEvent.click(ai);fireEvent.click(quote);fireEvent.click(quote);
 expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).not.toBeChecked();
 fireEvent.click(screen.getByRole('checkbox',{name:'Personalizar con Lita'}));
 const enable=screen.getByRole('button',{name:'Activar notificaciones'});await waitFor(()=>expect(enable).toBeEnabled());fireEvent.click(enable);
 await waitFor(()=>expect(enablePush).toHaveBeenCalledWith('a',expect.objectContaining({quote:true,quotePersonalize:true})));
});

test('unconfigured push still saves quote preferences locally across remount without requesting permission',async()=>{
 pushSupport.mockResolvedValue('unconfigured');
 const first=render(<MemoryRouter><PushSettings/></MemoryRouter>);
 await screen.findByText(/Falta configurar la clave web/);
 fireEvent.click(screen.getByRole('checkbox',{name:'Frase del día'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'Personalizar con Lita'}));
 expect(screen.getByText('Tenés cambios sin guardar.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Guardar preferencias'}));
 await screen.findByText(/Preferencias guardadas en este navegador/);
 expect(enablePush).not.toHaveBeenCalled();expect(requestPush).not.toHaveBeenCalled();
 first.unmount();render(<MemoryRouter><PushSettings/></MemoryRouter>);
 expect(screen.getByRole('checkbox',{name:'Frase del día'})).toBeChecked();
 expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).toBeChecked();
});
test('registered device can save server preferences without VAPID or re-registering',async()=>{
 const deviceId='a'.repeat(64);
 pushSupport.mockResolvedValue('unconfigured');getLocalPushDevice.mockReturnValue(deviceId);
 requestPush.mockImplementation(async(uid,body)=>body.action==='status'?{preferences:{tasks:true,habits:true,finance:true,quote:true,quotePersonalize:true}}:{preferences:body.preferences});
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).toBeChecked());
 fireEvent.click(screen.getByRole('checkbox',{name:'Frase del día'}));
 fireEvent.click(screen.getByRole('button',{name:'Guardar preferencias'}));
 await screen.findByText('Preferencias guardadas en el dispositivo registrado.');
 expect(requestPush).toHaveBeenCalledWith('a',{action:'preferences',deviceId,preferences:{tasks:true,habits:true,finance:true,quote:false,quotePersonalize:false}});
 expect(enablePush).not.toHaveBeenCalled();
});

test('test feedback appears next to the action and separates acceptance from browser receipt',async()=>{
 getLocalPushDevice.mockReturnValue('a'.repeat(64));
 requestPush.mockImplementation(async(uid,body)=>body.action==='status'?{preferences:{tasks:true,habits:true,finance:true,quote:false}}:{accepted:true});
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 const button=screen.getByRole('button',{name:'Enviar prueba'});
 await waitFor(()=>expect(button).toBeEnabled());fireEvent.click(button);
 await screen.findByText('Firebase aceptó la prueba.');
 expect(screen.getByText(/Recepción aún no confirmada/)).toBeInTheDocument();
 act(()=>window.dispatchEvent(new CustomEvent('ltc:push:test-received',{detail:{displayed:false}})));
 expect(screen.getByText(/El navegador recibió la prueba, pero/)).toBeInTheDocument();
});
test('failed push test exposes the specific server error without claiming delivery',async()=>{
 getLocalPushDevice.mockReturnValue('a'.repeat(64));
 requestPush.mockImplementation(async(uid,body)=>{if(body.action==='status')return {preferences:{tasks:true,habits:true,finance:true,quote:false}};throw Error('Falta permiso FCM');});
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 const button=screen.getByRole('button',{name:'Enviar prueba'});
 await waitFor(()=>expect(button).toBeEnabled());fireEvent.click(button);
 expect(await screen.findByRole('alert')).toHaveTextContent('Falta permiso FCM');
 expect(screen.queryByText('Firebase aceptó la prueba.')).not.toBeInTheDocument();
});
