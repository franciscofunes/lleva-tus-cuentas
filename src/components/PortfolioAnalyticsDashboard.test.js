import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,within,fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PortfolioAnalyticsDashboard from './PortfolioAnalyticsDashboard';
import {buildPortfolioAnalytics} from '../utils/portfolioAnalytics';
const now=new Date('2026-12-11T12:00:00Z');
const account={id:'a',name:'USD test account',institution:'Bank A',category:'Cuenta remunerada',currency:'USD',balance:10000,annualRate:6,rateType:'TNA',trackingMode:'DAILY_RATE',liquidity:'Inmediata',maxInterestBearingBalance:'Sin tope',fees:0,rateVerifiedAt:'2026-10-01',lastVerifiedAt:'2026-12-10'};
const positions=[account,{...account,id:'b',name:'USD fixed deposit',institution:'Bank B',balance:5000,principal:5000,category:'Plazo fijo',trackingMode:'MATURITY',maturityDate:'2027-01-10'},
 {...account,id:'c',name:'ARS account',institution:'Bank C',currency:'ARS',balance:100000},
 {...account,id:'d',name:'Missing currency',currency:'',balance:100},
 {...account,id:'e',name:'Unknown balance',balance:''}];
const analytics=buildPortfolioAnalytics(positions,[],now);
const setup=(props={})=>render(<MemoryRouter><PortfolioAnalyticsDashboard analytics={analytics} positions={positions} {...props}/></MemoryRouter>);
test('selects native currency independently and shows coverage and recorded maturity',()=>{
 setup();
 expect(screen.getByRole('button',{name:'USD'})).toHaveAttribute('aria-pressed','true');
 expect(screen.getByText(/Cobertura incompleta: 2 de 3/)).toBeInTheDocument();
 const maturities=screen.getByRole('region',{name:'Vencimientos registrados'});
 expect(within(maturities).getByRole('link',{name:'Bank B · USD fixed deposit'})).toHaveAttribute('href','/portfolio/b');
 expect(within(maturities).getByText('En 30 días')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Bank A · Missing currency'})).toHaveAttribute('href','/portfolio/d');
 fireEvent.click(screen.getByRole('button',{name:'ARS'}));
 expect(screen.getByRole('button',{name:'ARS'})).toHaveAttribute('aria-pressed','true');
 expect(screen.queryByText(/Cobertura incompleta/)).not.toBeInTheDocument();
 expect(within(maturities).queryByRole('link',{name:'Bank B · USD fixed deposit'})).not.toBeInTheDocument();
 expect(within(screen.getByRole('region',{name:'Concentración por institución'})).getByText('Bank C')).toBeInTheDocument();
});
test('privacy unmounts all financial values, names, controls and bars',()=>{
 setup({hideValues:true});
 expect(screen.getByText(/Análisis oculto por privacidad/)).toBeInTheDocument();
 expect(screen.queryByTestId('portfolio-analytics-dashboard')).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'USD'})).not.toBeInTheDocument();
 expect(screen.queryByText('Bank A')).not.toBeInTheDocument();
});
test('separates actionable issues from model assumptions and links existing detail routes',()=>{
 setup();
 const quality=screen.getByRole('region',{name:'Calidad de datos'});
 expect(within(quality).getAllByText('Tasa pendiente de actualización').length).toBeGreaterThan(0);
 expect(within(quality).queryByText('Escenario sin renovación al vencimiento')).not.toBeInTheDocument();
 fireEvent.change(within(quality).getByLabelText('Mostrar observaciones'),{target:{value:'assumptions'}});
 expect(within(quality).getByText('Escenario sin renovación al vencimiento')).toBeInTheDocument();
 expect(within(quality).queryByText('Tasa pendiente de actualización')).not.toBeInTheDocument();
 expect(within(quality).getByRole('link',{name:'Bank B · USD fixed deposit'})).toHaveAttribute('href','/portfolio/b');
});
test('handles an empty portfolio or no valid currency without fabricating values',()=>{
 const {unmount}=setup({positions:[],analytics:buildPortfolioAnalytics([],[],now)});
 expect(screen.getByText(/Agregá posiciones/)).toBeInTheDocument();
 unmount();
 const p=[positions[3]];
 setup({positions:p,analytics:buildPortfolioAnalytics(p,[],now)});
 expect(screen.getByText(/No hay una moneda válida/)).toBeInTheDocument();
 expect(screen.queryByText('Saldo conocido')).not.toBeInTheDocument();
});
test('four-letter currencies are displayed without Intl currency errors',()=>{
 const p=[{...account,currency:'USDT'}];
 setup({positions:p,analytics:buildPortfolioAnalytics(p,[],now)});
 expect(screen.getByRole('button',{name:'USDT'})).toBeInTheDocument();
 expect(screen.getAllByText(/USDT\s/).length).toBeGreaterThan(0);
});
