import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,within} from '@testing-library/react';
import PortfolioScenarioLab from './PortfolioScenarioLab';
const a={id:'a',name:'Account A',institution:'Bank A',category:'Cuenta remunerada',currency:'USD',balance:10000,annualRate:2,rateType:'TNA',trackingMode:'DAILY_RATE',liquidity:'Inmediata',maxInterestBearingBalance:'Sin tope'};
const b={...a,id:'b',name:'Account B',institution:'Bank B',balance:5000,annualRate:6};
test('compares a transfer and clears hypothetical inputs when privacy is enabled',()=>{
 const {rerender}=render(<PortfolioScenarioLab positions={[a,b]}/>);
 fireEvent.change(screen.getByLabelText('Operación hipotética'),{target:{value:'transfer'}});
 fireEvent.change(screen.getByLabelText('Origen del capital'),{target:{value:'a'}});
 fireEvent.change(screen.getByLabelText('Cuenta de destino'),{target:{value:'b'}});
 fireEvent.change(screen.getByLabelText(/Importe a debitar/),{target:{value:'2000'}});
 fireEvent.click(screen.getByRole('button',{name:'Comparar escenario'}));
 const result=screen.getByRole('region',{name:'Comparación de escenarios'});
 expect(within(result).getByText(/ninguna posición o transacción fue modificada/)).toBeInTheDocument();
 expect(within(result).getByText('Diferencia de saldo final')).toBeInTheDocument();
 rerender(<PortfolioScenarioLab positions={[a,b]} hideValues/>);
 expect(screen.queryByTestId('portfolio-scenario-lab')).not.toBeInTheDocument();
 rerender(<PortfolioScenarioLab positions={[a,b]}/>);
 expect(screen.queryByRole('region',{name:'Comparación de escenarios'})).not.toBeInTheDocument();
 expect(screen.getByLabelText('Operación hipotética')).toHaveValue('new');
});
test('missing origin produces a validation error rather than a result',()=>{
 render(<PortfolioScenarioLab positions={[a,b]}/>);
 fireEvent.click(screen.getByRole('button',{name:'Comparar escenario'}));
 expect(screen.getByRole('alert')).toBeInTheDocument();
 expect(screen.queryByRole('region',{name:'Comparación de escenarios'})).not.toBeInTheDocument();
});
