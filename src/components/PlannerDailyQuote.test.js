import React from 'react';
import '@testing-library/jest-dom';
import {act,render,screen,waitFor} from '@testing-library/react';
import PlannerDailyQuote from './PlannerDailyQuote';
import {writeLitaPreference} from '../shared/hooks/useLitaPreference';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
jest.mock('../services/litaDailyQuoteService',()=>({requestDailyQuote:jest.fn()}));
beforeEach(()=>localStorage.clear());
test('real quote card renders fallback without calling AI before consent',()=>{
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 expect(screen.getByText('Frase del día')).toBeInTheDocument();
 expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).not.toBeChecked();
 expect(requestDailyQuote).not.toHaveBeenCalled();
});

test('central quote preference activates and cancels the existing request',async()=>{
 requestDailyQuote.mockImplementation(()=>new Promise(()=>{}));
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 act(()=>{writeLitaPreference('qa','quote',true);});
 await waitFor(()=>expect(requestDailyQuote).toHaveBeenCalledTimes(1));
 act(()=>{writeLitaPreference('qa','quote',false);});
 expect(requestDailyQuote.mock.calls[0][0].signal.aborted).toBe(true);
 expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).not.toBeChecked();
});

test('local inspiration remains visible while agenda is loading without calling Lita',()=>{
 localStorage.setItem('ltc:quote-personalize:qa','yes');requestDailyQuote.mockClear();
 render(<PlannerDailyQuote uid="qa" className="surface" canRequest={false}/>);
 expect(screen.getByRole('heading',{name:'Frase del día'})).toBeInTheDocument();
 expect(screen.getByText('Inspiración de LTC')).toBeInTheDocument();
 expect(requestDailyQuote).not.toHaveBeenCalled();
});
