import React from 'react';
import { reconcilePortfolioPeriod } from '../utils/portfolioReconciliation';
const labels = {
  invalid_observation:'Fecha, moneda o saldo inválidos',
  ambiguous_order:'Verificaciones con la misma fecha y hora',
  balance_sequence_mismatch:'El cambio registrado no coincide con los saldos consecutivos',
  capital_classification_mismatch:'Aporte o retiro inconsistente',
  earning_classification_mismatch:'Interés sin confirmar o inconsistente',
  valuation_requires_evidence:'Valuación sin evidencia suficiente de cuotapartes y NAV',
  adjustment_requires_review:'Ajuste pendiente de revisión',
  unclassified_movement:'Movimiento sin clasificar',
  unexplained_balance_change:'Variación del saldo sin explicar',
  current_balance_not_reconciled:'El saldo actual difiere de la última verificación',
};
export default function PortfolioPeriodReconciliation({position,snapshots,hideValues=false}) {
  const r = reconcilePortfolioPeriod(position,snapshots);
  const money = value => hideValues ? '••••••' : value == null ? 'No disponible' : new Intl.NumberFormat('es-AR',{style:'currency',currency:position.currency}).format(value);
  const date = value => new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires'}).format(new Date(value));
  return <section aria-label='Conciliación del período' className='mt-4 min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70'>
    <div><h3 className='font-bold'>Conciliación del período</h3>
      <p className='text-xs text-slate-600 dark:text-slate-300'>Separa capital, intereses y valuación. No modifica registros ni implica una auditoría bancaria.</p></div>
    {r.status === 'insufficient_history' ? <p className='text-sm'>Se necesitan al menos dos verificaciones de esta posición.</p> : <>
      {r.periodStart && <p className='text-xs text-slate-600 dark:text-slate-300'>{date(r.periodStart)} – {date(r.periodEnd)} · Desde la primera observación disponible</p>}
      <dl className='grid grid-cols-2 gap-3 text-sm'>
        {[['Aportes clasificados',r.deposits],['Retiros clasificados',r.withdrawals],['Intereses clasificados',r.creditedEarnings],['Cambio NAV',r.valuationChange],['Ajustes',r.adjustments],['Variación sin explicar',r.unexplainedChange],['Ganancia del período (según registros)',r.periodGain],['Acumulado informado (otra cobertura)',r.reportedLifetimeEarnings]].map(([label,value])=><div key={label} className='min-w-0'><dt className='text-xs text-slate-600 dark:text-slate-300'>{label}</dt><dd className='break-words font-semibold tabular-nums'>{money(r.openingBalance===null && label!=='Acumulado informado (otra cobertura)' ? null : value)}</dd></div>)}
      </dl>
      {r.issues.length > 0 ? <div className='text-sm text-amber-800 dark:text-amber-300'><p className='font-semibold'>Revisión pendiente · no se calcula la ganancia del período.</p><p className='text-xs'>Los importes clasificados pueden ser parciales. Revisá el historial; el acumulado informado no se reemplaza.</p><ul className='mt-1 list-disc pl-5'>{[...new Set(r.issues.map(i=>i.code))].map(code=><li key={code}>{labels[code]}</li>)}</ul></div> : <p className='text-xs text-slate-600 dark:text-slate-300'>Período consistente según las clasificaciones cargadas. No es una tasa de rentabilidad ni una verificación externa.</p>}
    </>}
  </section>;
}
