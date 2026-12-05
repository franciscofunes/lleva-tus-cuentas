import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import FinancialPageLayout from './FinancialPageLayout';
import AppFooter from './AppFooter';

const routes = [
  ['/organizacion', 'Inicio'], ['/transacciones', 'Movimientos'],
  ['/portfolio', 'Posiciones'], ['/portfolio/123', 'Detalle'],
  ['/bancos', 'Bancos'], ['/preferencias', 'Preferencias'],
  ['/notificaciones', 'Notificaciones'],
];
const publicRoutes = [['/', 'Landing'], ['/ingresar', 'Login'], ['/registrarse', 'Registro'], ['/recupero', 'Recuperar']];
function Nav() {
  const navigate = useNavigate();
  return <nav>{[...routes, ...publicRoutes].map(([path, label]) =>
    <button key={path} onClick={() => navigate(path)}>{label}</button>
  )}</nav>;
}
test('authenticated layout has no footer across module and settings navigation; guest layout retains it', () => {
  render(<MemoryRouter initialEntries={['/bancos']}>
    <Nav />
    <Routes>
      <Route element={<FinancialPageLayout />}>
        {routes.map(([path,label]) => <Route key={path} path={path} element={<main>Contenido {label}</main>} />)}
      </Route>
      {publicRoutes.map(([path,label]) => <Route key={path} path={path} element={<><main>Contenido {label}</main><AppFooter minimal /></>} />)}
    </Routes>
  </MemoryRouter>);
  for (const [,label] of routes) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(screen.getByRole('main')).toHaveTextContent('Contenido '+label);
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  }
  for (const [,label] of publicRoutes) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(screen.getAllByRole('contentinfo', { name:'Pie de página' })).toHaveLength(1);
  }
  fireEvent.click(screen.getByRole('button', {name:'Inicio'}));
  expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
});
