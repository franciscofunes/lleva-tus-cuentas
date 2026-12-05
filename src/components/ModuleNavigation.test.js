import React from 'react';
import '@testing-library/jest-dom';
import {render,screen,fireEvent,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import ModuleNavigation from './ModuleNavigation';

test('mobile dock has four destinations, active route and clear accessible labels',()=>{
 render(<MemoryRouter initialEntries={['/organizacion']}><ModuleNavigation mobile/></MemoryRouter>);
 const nav=screen.getByRole('navigation',{name:'Módulos de LTC'});
 expect(within(nav).getAllByRole('link')).toHaveLength(4);
 expect(within(nav).getByRole('link',{name:'Inicio · Organización'})).toHaveAttribute('aria-current','page');
 const movements=within(nav).getByRole('link',{name:'Movimientos · Transacciones'});
 expect(movements).toHaveAttribute('href','/transacciones');
 fireEvent.click(movements);
 expect(movements).toHaveAttribute('aria-current','page');
 expect(within(nav).getByRole('link',{name:'Inicio · Organización'})).not.toHaveAttribute('aria-current');
});
test('nested portfolio stays active and preferences do not falsely select a module',()=>{
 const {unmount}=render(<MemoryRouter initialEntries={['/portfolio/abc']}><ModuleNavigation mobile/></MemoryRouter>);
 expect(screen.getByRole('link',{name:'Portfolio'})).toHaveAttribute('aria-current','page');
 unmount();
 render(<MemoryRouter initialEntries={['/preferencias']}><ModuleNavigation mobile/></MemoryRouter>);
 expect(screen.getAllByRole('link').every(link=>!link.hasAttribute('aria-current'))).toBe(true);
});
test('desktop preserves complete module names',()=>{
 render(<MemoryRouter><ModuleNavigation/></MemoryRouter>);
 expect(screen.getByRole('link',{name:'Organización'})).toHaveAttribute('href','/organizacion');
 expect(screen.getByRole('link',{name:'Transacciones'})).toHaveAttribute('href','/transacciones');
});
