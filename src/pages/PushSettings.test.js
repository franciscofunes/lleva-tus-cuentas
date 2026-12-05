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
