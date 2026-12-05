import React from 'react';
import '@testing-library/jest-dom';
import {render,screen} from '@testing-library/react';
import PlannerDailyQuote from './PlannerDailyQuote';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
jest.mock('../services/litaDailyQuoteService',()=>({requestDailyQuote:jest.fn()}));
beforeEach(()=>localStorage.clear());
test('real quote card renders fallback without calling AI before consent',()=>{
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 expect(screen.getByText('Frase del día')).toBeInTheDocument();
 expect(screen.getByRole('checkbox',{name:'Personalizar con Lita'})).not.toBeChecked();
 expect(requestDailyQuote).not.toHaveBeenCalled();
});
