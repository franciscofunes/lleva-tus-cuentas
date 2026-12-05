import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PushSettings from './PushSettings';
import {pushSupport,getLocalPushDevice,enablePush,requestPush,disablePush} from '../services/pushService';
jest.mock('react-redux',()=>({useSelector:selector=>selector({auth:{user:{uid:'a'}}})}));
jest.mock('../services/pushService',()=>({pushSupport:jest.fn(),getLocalPushDevice:jest.fn(),enablePush:jest.fn(),requestPush:jest.fn(),disablePush:jest.fn()}));
beforeEach(()=>{jest.clearAllMocks();pushSupport.mockResolvedValue('ready');getLocalPushDevice.mockReturnValue(null);});
test('permission and registration only follow explicit action, test is not a delivery claim',async()=>{
 enablePush.mockResolvedValue({deviceId:'a'.repeat(64)});
 requestPush.mockResolvedValue({accepted:true});
 disablePush.mockResolvedValue(undefined);
 render(<MemoryRouter><PushSettings/></MemoryRouter>);
 const enable=screen.getByRole('button',{name:'Activar notificaciones'});
 await waitFor(()=>expect(enable).toBeEnabled());expect(enablePush).not.toHaveBeenCalled();
 fireEvent.click(enable);await screen.findByRole('button',{name:'Enviar prueba'});
 expect(enablePush).toHaveBeenCalledWith('a',{tasks:true,habits:true,finance:true,quote:false});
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
