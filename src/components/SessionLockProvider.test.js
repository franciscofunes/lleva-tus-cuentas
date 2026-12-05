import React from 'react';
import '@testing-library/jest-dom';
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {auth} from '../shared/config/firebase/firebase.config';
import SessionLockProvider,{useSessionLock} from './SessionLockProvider';
import {lockPreferenceKey} from '../utils/sessionLock';
const mockDispatch=jest.fn();
jest.mock('react-redux',()=>({useSelector:select=>select({auth:{user:{uid:'test'}}}),useDispatch:()=>mockDispatch}));
jest.mock('../shared/config/firebase/firebase.config',()=>({auth:{signOut:jest.fn()}}));
function Child(){const lock=useSessionLock();return <><p>Private financial data</p><button onClick={lock.lock}>Lock</button><label><input type="checkbox" checked={lock.enabled} onChange={e=>lock.setAutoLock(e.target.checked)}/>Auto lock</label></>;}
beforeEach(()=>{localStorage.clear();jest.clearAllMocks();});
test('manual lock removes private UI before Firebase sign-out resolves',async()=>{
 let reject;auth.signOut.mockImplementation(()=>new Promise((_,fail)=>{reject=fail;}));
 render(<MemoryRouter initialEntries={['/organizacion']}><SessionLockProvider><Child/></SessionLockProvider></MemoryRouter>);
 fireEvent.click(screen.getByText('Lock'));
 expect(auth.signOut).toHaveBeenCalledTimes(1);
 expect(screen.queryByText('Private financial data')).not.toBeInTheDocument();
 reject(Error('failed'));
 await screen.findByText('No se pudo cerrar la sesión');
 expect(screen.queryByText('Private financial data')).not.toBeInTheDocument();
 expect(mockDispatch).not.toHaveBeenCalled();
});
test('auto lock is opt-in and persisted per user',()=>{
 render(<MemoryRouter><SessionLockProvider><Child/></SessionLockProvider></MemoryRouter>);
 const toggle=screen.getByLabelText('Auto lock');expect(toggle).not.toBeChecked();
 fireEvent.click(toggle);expect(toggle).toBeChecked();expect(localStorage.getItem(lockPreferenceKey('test'))).toBe('yes');
 fireEvent.click(toggle);expect(toggle).not.toBeChecked();
});
