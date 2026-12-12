import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PortfolioHistoricalReturns from './PortfolioHistoricalReturns';
const p={id:'a',name:'Account A',institution:'Bank A',currency:'USD',category:'Cuenta remunerada',balance:1100};
const snapshots=[{positionId:'a',currency:'USD',capturedAt:new Date('2025-01-01'),balance:1000},{positionId:'a',currency:'USD',capturedAt:new Date('2026-01-01'),balance:1100,changeType:'earning',observedEarning:100,confirmedEarning:100}];
test('shows reference comparison and removes financial content in privacy mode',()=>{
 const {rerender}=render(<MemoryRouter><PortfolioHistoricalReturns positions={[p]} snapshots={snapshots}/></MemoryRouter>);
 expect(screen.getByText('XIRR anualizada')).toBeInTheDocument();
 expect(screen.getByText('TWR acumulada')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText(/Tasa efectiva anual de referencia/),{target:{value:'4'}});
 expect(screen.getByText('Diferencia TWR vs. referencia')).toBeInTheDocument();
 expect(screen.getByText('+6 pp')).toBeInTheDocument();
 rerender(<MemoryRouter><PortfolioHistoricalReturns positions={[p]} snapshots={snapshots} hideValues/></MemoryRouter>);
 expect(screen.getByText('Rentabilidad oculta por privacidad.')).toBeInTheDocument();
 expect(screen.queryByText('XIRR anualizada')).not.toBeInTheDocument();
});
