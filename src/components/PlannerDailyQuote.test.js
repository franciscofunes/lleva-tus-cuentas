import React from 'react';
import '@testing-library/jest-dom';
import {act,render,screen,waitFor,fireEvent} from '@testing-library/react';
import PlannerDailyQuote from './PlannerDailyQuote';
import {writeLitaPreference} from '../shared/hooks/useLitaPreference';
import {requestDailyQuote} from '../services/litaDailyQuoteService';
import {watchQuoteFavorites,setQuoteFavorite} from '../services/quoteFavoritesService';
import {quoteCatalog} from '../utils/quoteCatalog';
jest.mock('../services/litaDailyQuoteService',()=>({requestDailyQuote:jest.fn()}));
jest.mock('../services/quoteFavoritesService',()=>({watchQuoteFavorites:jest.fn(),setQuoteFavorite:jest.fn()}));
beforeEach(()=>{
 localStorage.clear();jest.resetAllMocks();
 requestDailyQuote.mockImplementation(()=>new Promise(()=>{}));
 watchQuoteFavorites.mockImplementation((uid,next)=>{next([]);return ()=>{};});
 setQuoteFavorite.mockImplementation(async(uid,id,liked)=>liked?[id]:[]);
});
test('quote personalization defaults on without showing any settings in the card',async()=>{
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 expect(screen.getByText('Frase del día')).toBeInTheDocument();
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
 await waitFor(()=>expect(requestDailyQuote).toHaveBeenCalledTimes(1));
});

test('central quote preference activates and cancels the existing request',async()=>{
 localStorage.setItem('ltc:quote-personalize:qa','no');
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 expect(requestDailyQuote).not.toHaveBeenCalled();
 act(()=>{writeLitaPreference('qa','quote',true);});
 await waitFor(()=>expect(requestDailyQuote).toHaveBeenCalledTimes(1));
 act(()=>{writeLitaPreference('qa','quote',false);});
 expect(requestDailyQuote.mock.calls[0][0].signal.aborted).toBe(true);
 expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

test('local inspiration remains visible while agenda is loading without calling Lita',()=>{
 localStorage.setItem('ltc:quote-personalize:qa','yes');requestDailyQuote.mockClear();
 render(<PlannerDailyQuote uid="qa" className="surface" canRequest={false}/>);
 expect(screen.getByRole('heading',{name:'Frase del día'})).toBeInTheDocument();
 expect(screen.getByRole('link',{name:/Buscar en Google/})).toBeInTheDocument();
 expect(screen.queryByText(/Inspiración de LTC|Por ahora, una frase de LTC|Preparando tu frase|Selección de Lita/)).not.toBeInTheDocument();
 expect(requestDailyQuote).not.toHaveBeenCalled();
});

test('author, reference, Google search and toggleable account favorite stay on the same daily quote',async()=>{
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 const link=screen.getByRole('link',{name:/Buscar en Google/});
 const entry=quoteCatalog.find(q=>link.getAttribute('aria-label').includes(q.text));
 expect(entry).toBeDefined();
 expect(screen.getByText(new RegExp(entry.author))).toBeInTheDocument();
 expect(link).toHaveAttribute('target','_blank');
 expect(link).toHaveAttribute('rel','noopener noreferrer');
 expect(new URL(link.href).searchParams.get('q')).toContain(entry.text+' '+entry.author);
 const heart=screen.getByRole('button',{name:'Me gusta esta frase'});
 expect(heart).toHaveAttribute('aria-pressed','false');
 fireEvent.click(heart);
 await waitFor(()=>expect(heart).toHaveAttribute('aria-pressed','true'));
 expect(setQuoteFavorite).toHaveBeenCalledWith('qa',entry.id,true);
 expect(screen.getByRole('link',{name:/Buscar en Google/})).toHaveAttribute('href',link.getAttribute('href'));
 fireEvent.click(heart);
 await waitFor(()=>expect(heart).toHaveAttribute('aria-pressed','false'));
 expect(setQuoteFavorite).toHaveBeenLastCalledWith('qa',entry.id,false);
});
test('failed favorite write is not presented as saved',async()=>{
 setQuoteFavorite.mockRejectedValueOnce(Error('permission'));
 render(<PlannerDailyQuote uid="qa" className="surface"/>);
 const heart=screen.getByRole('button',{name:'Me gusta esta frase'});
 fireEvent.click(heart);
 expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar');
 expect(heart).toHaveAttribute('aria-pressed','false');
});
