import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import PortfolioCharts from './PortfolioCharts';

jest.mock('@tremor/react', () => ({
  AreaChart: ({ valueFormatter, index }) =>
    <div role='img' aria-label={`Gráfico ${index}`} data-value={valueFormatter(10500.53)} />,
}));

const positions = [
  { id:'usd-1', institution:'Banco', name:'Cuenta USD', currency:'USD',
    balance:10500.53, annualRate:1.8, rateType:'TNA', realizedEarnings:0, lastEarning:0.53 },
  { id:'ars-1', institution:'Banco', name:'Cuenta ARS', currency:'ARS',
    balance:200000, annualRate:20, rateType:'TNA', realizedEarnings:0 },
];
const snapshots = [
  { positionId:'usd-1', capturedAt:'2026-10-05T12:00:00Z', balance:10500 },
  { positionId:'usd-1', capturedAt:'2026-10-09T12:00:00Z', balance:10500.53 },
];

test('Portfolio nested charts use shared visual language with independent collapsibles', () => {
  const { container } = render(<PortfolioCharts positions={positions} snapshots={snapshots} />);
  const allocation = screen.getByRole('button', {name:/Distribución por posición/});
  const performance = screen.getByRole('button', {name:/Rendimiento por activo/});
  expect(allocation).toHaveAttribute('aria-expanded','true');
  expect(performance).toHaveAttribute('aria-expanded','true');
  expect(container.querySelector('#portfolio-chart-allocation')).toHaveClass('dark:bg-slate-900/60');
  expect(container.querySelector('#portfolio-chart-performance')).toHaveClass('dark:bg-slate-900/60');
  expect(screen.getByRole('heading', { level:3, name:'Distribución por posición' })).toBeInTheDocument();
  expect(screen.getByText('Cuenta USD')).toBeInTheDocument();
  fireEvent.click(allocation);
  expect(allocation).toHaveAttribute('aria-expanded','false');
  expect(screen.getByText('Saldo', {selector:'p'})).toBeInTheDocument();
  expect(screen.getByRole('combobox', {name:'Seleccionar activo para rendimiento'})).toBeInTheDocument();
  fireEvent.click(performance);
  expect(performance).toHaveAttribute('aria-expanded','false');
  expect(screen.queryByRole('combobox', {name:'Seleccionar activo para rendimiento'})).not.toBeInTheDocument();
});

test('currency switches preserve accurate currency denomination; privacy hides portfolio values', () => {
  const {rerender} = render(<PortfolioCharts positions={positions} snapshots={snapshots} />);
  const ars = screen.getByRole('button', {name:'ARS'});
  fireEvent.click(ars);
  expect(ars).toHaveAttribute('aria-pressed','true');
  expect(screen.getByText('Cuenta ARS')).toBeInTheDocument();
  expect(screen.queryByText('Cuenta USD')).not.toBeInTheDocument();
  rerender(<PortfolioCharts positions={positions} snapshots={snapshots} hideValues />);
  expect(screen.getAllByText('••••••').length).toBeGreaterThan(0);
  expect(screen.queryByText(/200\.000/)).not.toBeInTheDocument();
});

test('empty positions do not render a blank visual panel', () => {
  const {container}=render(<PortfolioCharts positions={[]} snapshots={[]} />);
  expect(container.firstChild).toBeNull();
});

test('allocation identifies each institution first, preserves the product and keeps duplicate product names separate', () => {
  const sameProduct = [
    { ...positions[0], id:'bank-a', institution:'Banco A', name:'Dólares remunerados', balance:1500 },
    { ...positions[0], id:'bank-b', institution:'Banco B', name:'Dólares remunerados', balance:2500 },
  ];
  const {rerender} = render(<PortfolioCharts positions={sameProduct} snapshots={[]} />);
  const list = screen.getByRole('list', {name:'Posiciones por saldo'});
  const [first, second] = within(list).getAllByRole('listitem');
  expect(first).toHaveClass('bg-white','dark:bg-slate-800');
  expect(within(first).getByText('Banco B')).toHaveClass('font-bold','dark:text-slate-50');
  expect(within(first).getByText('Dólares remunerados')).toHaveClass('text-xs','dark:text-slate-200');
  expect(within(first).getByText(/2\.500/)).toBeInTheDocument();
  expect(within(second).getByText('Banco A')).toBeInTheDocument();
  expect(within(second).getByText('Dólares remunerados')).toBeInTheDocument();
  expect(within(second).getByText(/1\.500/)).toBeInTheDocument();
  expect(screen.getByRole('option', {name:'Banco A · Dólares remunerados'})).toHaveValue('bank-a');
  expect(screen.getByRole('option', {name:'Banco B · Dólares remunerados'})).toHaveValue('bank-b');
  rerender(<PortfolioCharts positions={sameProduct} snapshots={[]} hideValues />);
  expect(within(list).queryByText(/2\.500|1\.500/)).not.toBeInTheDocument();
  expect(within(list).getAllByText('••••••')).toHaveLength(2);
  within(list).getAllByRole('listitem').forEach(row => {
    expect(row.querySelector('[aria-hidden="true"]')).toHaveStyle({width:'0%'});
  });
});

test('legacy or redundant position identity renders a single useful label', () => {
  const legacy = [
    { ...positions[0], id:'product-only', institution:'  ', name:'Producto heredado' },
    { ...positions[0], id:'institution-only', institution:' Plataforma ', name:'' },
    { ...positions[0], id:'same-label', institution:'Billetera', name:'Billetera ' },
    { ...positions[0], id:'missing', institution:null, name:null },
  ];
  render(<PortfolioCharts positions={legacy} snapshots={[]} />);
  const list = screen.getByRole('list', {name:'Posiciones por saldo'});
  ['Producto heredado','Plataforma','Billetera','Posición'].forEach(label => {
    expect(within(list).getByText(label)).toBeInTheDocument();
    expect(screen.getByRole('option',{name:label})).toBeInTheDocument();
  });
});
