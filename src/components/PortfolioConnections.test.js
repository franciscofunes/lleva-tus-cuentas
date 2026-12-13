import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import PortfolioConnections from './PortfolioConnections';
import {portfolioConnectionRequest} from '../services/portfolioConnectionsService';
jest.mock('../services/portfolioConnectionsService',()=>({portfolioConnectionRequest:jest.fn()}));
const row={clientId:'registered-client',active:false,scopes:[],expiresAt:null};
beforeEach(()=>{jest.clearAllMocks();portfolioConnectionRequest.mockResolvedValue({available:true,remoteEnabled:false,connections:[row]});});
test('requires explicit confirmation and leaves optional financial permissions unchecked',async()=>{
 render(<PortfolioConnections/>);
 fireEvent.click(await screen.findByRole('button',{name:'Autorizar cliente'}));
 expect(screen.getByLabelText('Saldos e importes reales')).not.toBeChecked();
 expect(screen.getByLabelText('Nombres de instituciones')).not.toBeChecked();
 const confirm=screen.getByRole('button',{name:'Confirmar autorización'});
 expect(confirm).toBeDisabled();
 fireEvent.click(screen.getByLabelText('Saldos e importes reales'));
 fireEvent.click(screen.getByLabelText('Confirmo que autorizo este cliente con estos permisos.'));
 expect(confirm).toBeEnabled();
 portfolioConnectionRequest.mockResolvedValue({available:true,connection:{...row,active:true,scopes:['portfolio:read','portfolio:amounts'],expiresAt:2000000000}});
 fireEvent.click(confirm);
 await waitFor(()=>expect(portfolioConnectionRequest).toHaveBeenCalledWith({action:'authorize',clientId:row.clientId,scopes:['portfolio:read','portfolio:amounts'],confirmed:true},expect.anything()));
 expect(await screen.findByRole('button',{name:'Revocar'})).toBeInTheDocument();
});
test('privacy permits revocation but prevents granting more access',async()=>{
 portfolioConnectionRequest.mockResolvedValueOnce({available:true,connections:[{...row,active:true,scopes:['portfolio:read'],expiresAt:2000000000}]});
 render(<PortfolioConnections hideValues/>);
 expect(await screen.findByRole('button',{name:'Cambiar permisos'})).toBeDisabled();
 portfolioConnectionRequest.mockResolvedValueOnce({available:true,connection:row});
 fireEvent.click(screen.getByRole('button',{name:'Revocar'}));
 await waitFor(()=>expect(portfolioConnectionRequest).toHaveBeenCalledWith({action:'revoke',clientId:row.clientId},expect.anything()));
 expect(await screen.findByRole('button',{name:'Autorizar cliente'})).toBeDisabled();
});
test('disabled backend is not presented as a connected assistant',async()=>{
 portfolioConnectionRequest.mockResolvedValueOnce({available:false});
 render(<PortfolioConnections/>);
 expect(await screen.findByText(/todavía no están habilitadas/)).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Autorizar cliente'})).not.toBeInTheDocument();
});

test('history requires amounts and a fresh explicit confirmation',async()=>{
 render(<PortfolioConnections/>);
 fireEvent.click(await screen.findByRole('button',{name:'Autorizar cliente'}));
 const history=screen.getByLabelText('Historial de movimientos y conciliación'),amounts=screen.getByLabelText('Saldos e importes reales');
 expect(history).not.toBeChecked();expect(history).toBeDisabled();
 fireEvent.click(amounts);expect(history).toBeEnabled();fireEvent.click(history);
 fireEvent.click(screen.getByLabelText('Confirmo que autorizo este cliente con estos permisos.'));
 fireEvent.click(amounts);expect(history).not.toBeChecked();expect(history).toBeDisabled();
 expect(screen.getByRole('button',{name:'Confirmar autorización'})).toBeDisabled();
 fireEvent.click(amounts);fireEvent.click(history);
 fireEvent.click(screen.getByLabelText('Confirmo que autorizo este cliente con estos permisos.'));
 portfolioConnectionRequest.mockResolvedValue({available:true,connection:{...row,active:true,scopes:['portfolio:read','portfolio:amounts','portfolio:history'],expiresAt:2000000000}});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar autorización'}));
 await waitFor(()=>expect(portfolioConnectionRequest).toHaveBeenCalledWith({action:'authorize',clientId:row.clientId,scopes:['portfolio:read','portfolio:amounts','portfolio:history'],confirmed:true},expect.anything()));
});
