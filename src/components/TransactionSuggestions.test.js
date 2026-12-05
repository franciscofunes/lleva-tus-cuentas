import React from 'react';
import '@testing-library/jest-dom';
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import TransactionSuggestions,{useTransactionSuggestions,TransactionFieldSuggestions,normalizeSuggestionValue} from './TransactionSuggestions';
function Harness({values={},onApply,...props}){const suggestions=useTransactionSuggestions(props);return <><TransactionSuggestions suggestions={suggestions}/>{props.fields.map(field=><TransactionFieldSuggestions key={field} suggestions={suggestions} field={field} value={values[field]} onApply={onApply}/>)}</>;}
import {writeLitaPreference} from '../shared/hooks/useLitaPreference';
import {requestTransactionSuggestions} from '../services/litaTransactionSuggestionsService';
jest.mock('../services/litaTransactionSuggestionsService',()=>({requestTransactionSuggestions:jest.fn()}));
beforeEach(()=>{localStorage.clear();jest.clearAllMocks();});
test('consent precedes retrieval and only empty fields offer explicit application',async()=>{
 requestTransactionSuggestions.mockResolvedValue({source:'ai',suggestions:{name:[{value:'Mercado',count:2}],amount:[{value:'1500',count:1}]}});
 const apply=jest.fn();
 render(<Harness uid="a" category="Comida" currency="ARS" fields={['name','amount']} values={{amount:'400'}} onApply={apply}/>);
 expect(requestTransactionSuggestions).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Activar sugerencias automáticas'}));
 const button=await screen.findByRole('button',{name:/Mercado/});
 expect(screen.queryByRole('button',{name:'1500'})).not.toBeInTheDocument();
 expect(apply).not.toHaveBeenCalled();
 fireEvent.click(button);
 expect(apply).toHaveBeenCalledWith('name','Mercado');
 expect(requestTransactionSuggestions.mock.calls[0][0]).toMatchObject({category:'Comida',currency:'ARS',uid:'a'});
});
test('changing category aborts old request and cannot expose stale suggestions',async()=>{
 localStorage.setItem('ltc:lita:suggestions:a','yes');
 let resolveOld;
 requestTransactionSuggestions.mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve;})).mockResolvedValueOnce({source:'history',suggestions:{name:[{value:'Nuevo',count:1}]}});
 const props={uid:'a',currency:'ARS',fields:['name'],values:{},onApply:jest.fn()};
 const {rerender}=render(<Harness {...props} category="Vieja"/>);
 await waitFor(()=>expect(requestTransactionSuggestions).toHaveBeenCalledTimes(1));
 rerender(<Harness {...props} category="Nueva"/>);
 expect(requestTransactionSuggestions.mock.calls[0][0].signal.aborted).toBe(true);
 resolveOld({source:'ai',suggestions:{name:[{value:'Viejo',count:1}]}});
 expect(await screen.findByRole('button',{name:'Nuevo'})).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Viejo'})).not.toBeInTheDocument();
});

test('plain decimal suggestions preserve valid tiny quantities and reject invalid rates',()=>{
 expect(normalizeSuggestionValue('currencyQuantity','1e-7')).toBe('0.0000001');
 expect(normalizeSuggestionValue('currencyExchangeRate','1e-7')).toBe('');
 expect(normalizeSuggestionValue('currencyExchangeRate','1e27')).toBe('');
 expect(normalizeSuggestionValue('currencyExchangeRate','1.47861e3')).toBe('1478.61');
 expect(normalizeSuggestionValue('amount','1.234')).toBe('');
});
test('only valid field-specific numeric suggestions appear',async()=>{
 localStorage.setItem('ltc:lita:suggestions:a','yes');
 requestTransactionSuggestions.mockResolvedValue({source:'history',suggestions:{currencyQuantity:[{value:'1e-7',count:1}],currencyExchangeRate:[{value:'1e-7',count:2},{value:'1.47861e3',count:1}]}});
 const apply=jest.fn();
 render(<Harness uid="a" category="Venta divisas" currency="ARS" fields={['currencyQuantity','currencyExchangeRate']} values={{}} onApply={apply}/>);
 const q=await screen.findByRole('button',{name:'0.0000001'});
 expect(q.closest('[role=group]')).toHaveAttribute('aria-label','Sugerencias de Cantidad histórica de USD');
 const r=screen.getByRole('button',{name:'1478.61'});
 expect(r.closest('[role=group]')).toHaveAttribute('aria-label','Sugerencias de Cotización histórica');
 expect(screen.queryByRole('button',{name:/1e-7/})).not.toBeInTheDocument();
 fireEvent.click(q);expect(apply).toHaveBeenCalledWith('currencyQuantity','0.0000001');
});

test('central preference revocation cancels an in-flight suggestion request',async()=>{
 localStorage.setItem('ltc:lita:suggestions:a','yes');
 requestTransactionSuggestions.mockImplementation(()=>new Promise(()=>{}));
 render(<Harness uid="a" category="Comida" currency="ARS" fields={['name']} onApply={jest.fn()}/>);
 await waitFor(()=>expect(requestTransactionSuggestions).toHaveBeenCalledTimes(1));
 act(()=>{writeLitaPreference('a','suggestions',false);});
 expect(requestTransactionSuggestions.mock.calls[0][0].signal.aborted).toBe(true);
 expect(screen.getByRole('button',{name:'Activar sugerencias automáticas'})).toBeInTheDocument();
});
