import React,{useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {buildPositionHistoricalReturns,compareHistoricalBenchmark} from '../utils/portfolioHistoricalReturns';

const reasons={
 reconciliation_required:'Primero conciliá el historial: se necesitan al menos dos verificaciones consistentes.',
 invalid_cashflow:'Hay flujos o fechas inválidos.',
 cashflow_signs_or_duration:'Se necesitan flujos de ambos signos y fechas distintas.',
 ambiguous_cashflows:'Los flujos cambian de signo más de una vez; no se presume una raíz XIRR única.',
 root_out_of_range:'No se encontró una solución representable.',
 mixed_flow_timing_unknown:'Capital e interés mezclados sin valuación al momento del flujo.',
 zero_opening_subperiod:'Hay un subperíodo sin capital inicial positivo.',
 invalid_subperiod:'Hay una valuación o un retorno de subperíodo inválido.',
};
const panel='min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70';
const muted='text-xs leading-relaxed text-slate-600 dark:text-slate-300';
const pct=n=>n==null||!Number.isFinite(n)?'No disponible':new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(n)+'%';
const fmtDate=v=>v?new Intl.DateTimeFormat('es-AR',{timeZone:'UTC'}).format(new Date(v)):'Sin fecha';
const money=(v,c)=>v==null?'No disponible':(c||'')+' '+new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
function Metric({label,metric}){
 return <div className='min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-800'><dt className={muted}>{label}</dt><dd className='break-words text-lg font-bold tabular-nums'>{pct(metric.valuePct)}</dd>{metric.reason&&<p className={muted}>{reasons[metric.reason]||'Datos insuficientes.'}</p>}</div>;
}
function ReturnCard({position,result}){
 const [benchmark,setBenchmark]=useState('');
 const comparison=compareHistoricalBenchmark(result,benchmark);
 return <div className={panel+' space-y-3'}>
  <div><h3 className='break-words font-bold'>Rentabilidad del período observado</h3><p className={muted}>{position.currency||'Moneda desconocida'} · {fmtDate(result.periodStart)} – {fmtDate(result.periodEnd)}{result.durationDays!==null?' · '+result.durationDays+' días':''} · {result.observationCount} verificaciones</p></div>
  <dl className='grid grid-cols-2 gap-2'><Metric label='XIRR anualizada' metric={result.xirr}/><Metric label='TWR acumulada' metric={result.twr}/><Metric label='TWR anualizada' metric={result.annualizedTwr}/><div className='min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-800'><dt className={muted}>Ganancia conciliada</dt><dd className='break-words text-lg font-bold'>{money(result.periodGain,result.currency)}</dd></div></dl>
  {result.shortPeriod&&result.reconciliationStatus==='reconciled_recorded_period'&&<p className='text-xs text-amber-800 dark:text-amber-200'>Período menor a 90 días: anualizar amplifica cambios pequeños. No es una tasa pronosticada.</p>}
  <p className={muted}>XIRR toma las fechas de verificación como fechas de flujo (UTC, ACT/365). TWR enlaza subperíodos sin mezclar capital y ganancias, suponiendo que los flujos puros se registraron sin otro cambio de valor. No equivale a una auditoría ni al rendimiento de toda la vida de la inversión.</p>
  <div className='border-t border-slate-200 pt-3 dark:border-slate-700'>
   <h4 className='text-sm font-bold'>Comparar con una referencia</h4>
   <label className='mt-2 block text-sm font-semibold'>Tasa efectiva anual de referencia (%) · {result.currency||'moneda de la posición'}<input className='portfolio-input mt-1 min-h-[44px] w-full sm:max-w-xs' type='number' min={-100} step='any' value={benchmark} onChange={e=>setBenchmark(e.target.value)} placeholder='Ej. 4'/></label>
   <p className={'mt-2 '+muted}>Referencia hipotética ingresada por vos. Se convierte al mismo período y se compara con TWR acumulada. No son cotizaciones de mercado.</p>
   {comparison?<dl className='mt-3 grid grid-cols-2 gap-2 text-sm'><div><dt className={muted}>Referencia del período</dt><dd className='font-bold'>{pct(comparison.periodReturnPct)}</dd></div><div><dt className={muted}>Diferencia TWR vs. referencia</dt><dd className='font-bold'>{new Intl.NumberFormat('es-AR',{maximumFractionDigits:2,signDisplay:'exceptZero'}).format(comparison.differencePercentagePoints)} pp</dd></div></dl>:benchmark!==''&&<p className={'mt-2 '+muted}>No hay TWR comparable o la tasa de referencia no es válida.</p>}
  </div>
 </div>;
}
export function PositionHistoricalReturns({position,snapshots=[],hideValues=false}){
 const result=useMemo(()=>buildPositionHistoricalReturns(position,snapshots),[position,snapshots]);
 if(hideValues)return <p className={muted}>Rentabilidad oculta por privacidad.</p>;
 return <ReturnCard key={position.id} position={position} result={result}/>;
}
export default function PortfolioHistoricalReturns({positions=[],snapshots=[],hideValues=false}){
 const [selected,setSelected]=useState('');
 const position=positions.find(p=>p.id===selected)||positions[0];
 if(hideValues)return <p className={muted}>Rentabilidad oculta por privacidad.</p>;
 if(!position)return <p className={muted}>Agregá posiciones y verificaciones para medir rentabilidad.</p>;
 return <div data-testid='portfolio-historical-returns' className='min-w-0 space-y-3'>
  <label className='block text-sm font-semibold'>Posición para analizar<select className='portfolio-input mt-1 min-h-[44px] w-full' value={position.id} onChange={e=>setSelected(e.target.value)}>{positions.map(p=><option key={p.id} value={p.id}>{p.currency} · {p.institution} · {p.name}</option>)}</select></label>
  <PositionHistoricalReturns key={position.id} position={position} snapshots={snapshots}/>
  <Link className='inline-flex min-h-[44px] items-center text-sm font-semibold text-violet-700 underline-offset-2 hover:underline dark:text-violet-300' to={'/portfolio/'+encodeURIComponent(position.id)}>Abrir historial de la posición</Link>
  <p className={muted}>Resultados por posición: no se agregan XIRR/TWR de diferentes activos, períodos o monedas. Falta identificar transferencias internas y disponer de valuaciones sincronizadas para calcular rendimiento consolidado.</p>
 </div>;
}
