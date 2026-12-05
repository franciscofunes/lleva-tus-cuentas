import React from 'react';
import '@testing-library/jest-dom';
import {render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import ForgotPassword from './ForgotPassword';
let mockAuth={user:null,isFetching:false};
jest.mock('react-redux',()=>({useDispatch:()=>jest.fn(),useSelector:fn=>fn({auth:mockAuth})}));
jest.mock('../actionCreators/authActions',()=>({resetPassword:jest.fn()}));
test.each([
 ['guest',{user:null,isFetching:false},true],
 ['signed-in',{user:{uid:'qa'},isFetching:false},false],
 ['loading',{user:null,isFetching:true},false],
])('password recovery footer is guest-only (%s)',(name,auth,visible)=>{
 mockAuth=auth;
 render(<MemoryRouter><ForgotPassword/></MemoryRouter>);
 expect(screen.getByRole('heading',{name:'Recuperá tu contraseña'})).toBeInTheDocument();
 if(visible)expect(screen.getByRole('contentinfo')).toBeInTheDocument();
 else expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
});
