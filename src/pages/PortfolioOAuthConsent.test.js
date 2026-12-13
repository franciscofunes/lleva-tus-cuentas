import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PortfolioOAuthConsent from './PortfolioOAuthConsent';
import {portfolioOAuthRequest} from '../services/portfolioOAuthService';
jest.mock('react-redux',()=>({useSelector:fn=>fn({auth:{user:{uid:'owner'}}})}));
jest.mock('../services/portfolioOAuthService',()=>({portfolioOAuthRequest:jest.fn()}));
const challenge='a'.repeat(32);
beforeEach(()=>{jest.clearAllMocks();portfolioOAuthRequest.mockResolvedValue({phase:'consent',clientId:'registered',scopes:['portfolio:read','portfolio:amounts']});});
test('shows inspected scopes and never accepts without explicit confirmation',async()=>{
 render(<MemoryRouter initialEntries={['/integraciones/autorizar#consent_challenge='+challenge]}><PortfolioOAuthConsent/></MemoryRouter>);
 expect(await screen.findByText('Saldos e importes reales')).toBeInTheDocument();
 const button=screen.getByRole('button',{name:'Autorizar acceso'});
 expect(button).toBeDisabled();
 expect(portfolioOAuthRequest).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByRole('checkbox'));
 expect(button).toBeEnabled();
 portfolioOAuthRequest.mockRejectedValueOnce(new Error('No se pudo validar.'));
 fireEvent.click(button);
 await waitFor(()=>expect(portfolioOAuthRequest).toHaveBeenLastCalledWith({phase:'consent',challenge,action:'accept',confirmed:true},expect.anything()));
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo validar.');
 expect(button).toBeDisabled();
});
test('ambiguous challenge never calls backend',()=>{
 render(<MemoryRouter initialEntries={['/integraciones/autorizar?login_challenge='+challenge+'#consent_challenge='+challenge]}><PortfolioOAuthConsent/></MemoryRouter>);
 expect(screen.getByRole('alert')).toBeInTheDocument();
 expect(portfolioOAuthRequest).not.toHaveBeenCalled();
});
