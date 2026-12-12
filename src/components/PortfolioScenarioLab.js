import React,{useMemo,useState} from 'react';
import {SCENARIO_HORIZONS,simulatePortfolioScenario,canScenarioTransferFrom,canScenarioTransferTo,canScenarioChangeRate} from '../utils/portfolioScenario';

const defaults={mode:'new',sourceId:'',destinationId:'',amount:'',rate:'',rateType:'TNA',dayBasis:365,category:'Cuenta remunerada',name:'',institution:'',liquidity:'Inmediata',cap:'',termDays:'181',days:365,oneTimeFee:'0',monthlyFee:'0'};
const field='portfolio-input mt-1 min-h-[44px] w-full';
const muted='text-xs leading-relaxed text-slate-600 dark:text-slate-300';
const panel='min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70';
const fmt=(v,c)=>v==null||!Number.isFinite(v)?'No disponible':c+' '+new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
const pct=v=>v==null||!Number.isFinite(v)?'No disponible':new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(v)+'%';
const pp=v=>v==null||!Number.isFinite(v)?'No disponible':(v>0?'+':'')+new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(v)+' pp';
const label=p=>[p.institution,p.name].filter(Boolean).join(' · ')||'Posición';
const warningLabels={unknown_cap_assumed_uncapped:'Tope remunerado desconocido: se supone sin tope.',assumed_365_day_basis:'Se supone base de 365 días.',stops_at_maturity_no_renewal:'El interés se detiene al vencimiento, sin renovar.',cap_limits_eligible_balance:'El tope limita el capital remunerado.',effective_rate_on_initial_eligible_notional:'Tasa efectiva sobre el capital elegible inicial.'};

function ScenarioContent({positions}){
  const [selected,setSelected]=useState('');
  const [form,setForm]=useState({...defaults});
  const [now]=useState(()=>new Date());
  const [attempted,setAttempted]=useState(false);
  const currencies=[...new Set(positions.map(p=>p.currency).filter(v=>typeof v==='string'&&/^[A-Z]{3,5}$/.test(v)))];
  const currency=currencies.includes(selected)?selected:currencies[0]||'';
  const assets=positions.filter(p=>p.currency===currency);
  const sources=assets.filter(p=>form.mode==='rate'?canScenarioChangeRate(p):canScenarioTransferFrom(p,now));
  const destinations=assets.filter(p=>p.id!==form.sourceId&&canScenarioTransferTo(p));
  const result=useMemo(()=>simulatePortfolioScenario(positions,{...form,currency},now),[positions,form,currency,now]);
  const change=(key,value)=>{setForm(old=>({...old,[key]:value,...(key==='mode'?{sourceId:'',destinationId:''}:key==='sourceId'?{destinationId:''}:{})}));setAttempted(false);};
  const input=(key,type='text',props={})=><input className={field} type={type} value={form[key]} onChange={e=>change(key,e.target.value)} {...props}/>;
  const numberInput=(key,props={})=>input(key,'number',{min:0,step:'0.01',...props});
  const reset=()=>{setForm({...defaults});setAttempted(false);};
  const format=v=>fmt(v,currency);
  if(!currencies.length)return <p className={muted}>Agregá una posición con moneda válida para comenzar.</p>;
  return <div data-testid='portfolio-scenario-lab' className='min-w-0 space-y-4'>
    <div className='flex flex-wrap items-start justify-between gap-3'><div><h3 className='font-bold'>Simulador de inversiones</h3><p className={muted}>Probá un cambio sin tocar tu portfolio real. La simulación se reinicia al cerrar esta sección.</p></div><button type='button' className='min-h-[44px] rounded-lg border border-slate-300 px-3 text-sm font-semibold dark:border-slate-600' onClick={reset}>Reiniciar</button></div>
    <form className={panel+' space-y-4'} onSubmit={e=>{e.preventDefault();setAttempted(true);}}>
      <div className='grid min-w-0 gap-3 sm:grid-cols-2'>
        <label className='text-sm font-semibold'>Moneda<select className={field} value={currency} onChange={e=>{setSelected(e.target.value);reset();}}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
        <label className='text-sm font-semibold'>Horizonte<select className={field} value={form.days} onChange={e=>change('days',Number(e.target.value))}>{SCENARIO_HORIZONS.map(d=><option key={d} value={d}>{d} días</option>)}</select></label>
        <label className='text-sm font-semibold sm:col-span-2'>Operación hipotética<select className={field} value={form.mode} onChange={e=>change('mode',e.target.value)}><option value='new'>Redistribuir hacia una nueva inversión</option><option value='transfer'>Transferir entre cuentas existentes</option><option value='rate'>Modificar la tasa de una cuenta</option></select></label>
        <label className='text-sm font-semibold sm:col-span-2'>{form.mode==='rate'?'Cuenta a modificar':'Origen del capital'}<select className={field} value={form.sourceId} onChange={e=>change('sourceId',e.target.value)}><option value=''>Elegí una posición</option>{sources.map(p=><option key={p.id} value={p.id}>{label(p)} · {format(Number(p.balance))}</option>)}</select></label>
        {!sources.length&&<p className={muted+' sm:col-span-2'}>No hay posiciones elegibles para esta operación. No se simulan rescates de fondos ni retiros anticipados de plazos fijos.</p>}
        {form.mode!=='rate'&&<label className='text-sm font-semibold'>Importe a debitar ({currency}){numberInput('amount',{min:0.01})}</label>}
        {form.mode==='transfer'&&<label className='text-sm font-semibold'>Cuenta de destino<select className={field} value={form.destinationId} onChange={e=>change('destinationId',e.target.value)}><option value=''>Elegí otra cuenta</option>{destinations.map(p=><option key={p.id} value={p.id}>{label(p)}</option>)}</select></label>}
        {form.mode==='new'&&<>
          <label className='text-sm font-semibold'>Tipo de inversión<select className={field} value={form.category} onChange={e=>change('category',e.target.value)}><option>Cuenta remunerada</option><option>Plazo fijo</option></select></label>
          <label className='text-sm font-semibold'>Institución{input('institution','text',{maxLength:100,placeholder:'Ej. Institución B'})}</label>
          <label className='text-sm font-semibold'>Nombre del producto{input('name','text',{maxLength:100,placeholder:'Ej. Nueva cuenta'})}</label>
          {form.category==='Plazo fijo'?<label className='text-sm font-semibold'>Plazo (días){numberInput('termDays',{min:1,max:3650,step:1})}</label>:<>
            <label className='text-sm font-semibold'>Liquidez<select className={field} value={form.liquidity} onChange={e=>change('liquidity',e.target.value)}>{['Inmediata','24 hs','48 hs','72 hs','Restringida'].map(v=><option key={v}>{v}</option>)}</select></label>
            <label className='text-sm font-semibold'>Tope remunerado ({currency}){numberInput('cap',{placeholder:'Vacío = sin tope'})}</label>
          </>}
        </>}
        {form.mode!=='transfer'&&<>
          <label className='text-sm font-semibold'>Tasa anual hipotética (%) {numberInput('rate',{step:'any',max:10000})}</label>
          <label className='text-sm font-semibold'>Tipo de tasa<select className={field} value={form.rateType} onChange={e=>change('rateType',e.target.value)}>{['TNA','TEA','APY'].map(v=><option key={v}>{v}</option>)}</select></label>
          {form.rateType==='TNA'&&<label className='text-sm font-semibold'>Base de cálculo<select className={field} value={form.dayBasis} onChange={e=>change('dayBasis',Number(e.target.value))}><option value={365}>365 días</option><option value={360}>360 días</option></select></label>}
        </>}
      </div>
      <fieldset className='grid min-w-0 gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2'><legend className='px-1 text-sm font-bold'>Costos adicionales del escenario</legend>
        <label className='text-sm font-semibold'>Costo inicial ({currency}){numberInput('oneTimeFee')}</label>
        <label className='text-sm font-semibold'>Costo mensual ({currency}){numberInput('monthlyFee')}</label>
        <p className={muted+' sm:col-span-2'}>El costo inicial se descuenta del importe transferido (o de la cuenta cuya tasa cambia). El mensual se prorratea al horizonte y se resta al final. No se infieren impuestos ni comisiones existentes.</p>
      </fieldset>
      <button type='submit' className='min-h-[44px] w-full rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500'>Comparar escenario</button>
      {attempted&&!result.ok&&<p role='alert' className='text-sm text-amber-800 dark:text-amber-200'>{result.error}</p>}
    </form>
    {attempted&&result.ok&&<section aria-label='Comparación de escenarios' className={panel+' space-y-3'}>
      <h3 className='font-bold'>Actual vs. hipotético · {result.days} días</h3>
      {!result.comparisonComplete&&<p className='rounded-lg border border-amber-300 p-3 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-200'>Proyección parcial: hay activos sin modelo o saldo válido. Se muestran intereses del subconjunto cubierto; no se calcula una diferencia total y el saldo final de un escenario incompleto no está disponible.</p>}
      <div className='grid grid-cols-3 gap-2 text-xs font-bold'><span>Indicador</span><span className='text-right'>Actual</span><span className='text-right'>Hipotético</span></div>
      {[
        ['Saldo conocido inicial',format(result.before.balance),format(result.after.balance)],
        ['Interés bruto del horizonte',format(result.before.grossInterest),format(result.after.grossInterest)],
        ['Cobertura de saldo conocido',pct(result.before.coveragePct),pct(result.after.coveragePct)],
        ['Saldo final estimado',format(result.before.projectedBalance),format(result.after.netProjectedBalance)],
        ['Liquidez inmediata inicial',pct(result.before.immediateLiquidityPct),pct(result.after.immediateLiquidityPct)],
        ['Mayor concentración inicial',pct(result.before.concentrationPct),pct(result.after.concentrationPct)],
      ].map(([title,a,b])=><div key={title} className='grid grid-cols-3 gap-2 border-t border-slate-200 pt-2 text-xs dark:border-slate-700 sm:text-sm'><span className='break-words'>{title}</span><strong className='break-words text-right tabular-nums'>{a}</strong><strong className='break-words text-right tabular-nums'>{b}</strong></div>)}
      <div className='grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800 sm:grid-cols-2'><div><p className={muted}>Diferencia de saldo final</p><p className='break-words text-lg font-bold'>{format(result.delta.netEndingBalance)}</p></div><div><p className={muted}>Costos ingresados · total</p><p className='break-words text-lg font-bold'>{format(result.costs.totalCost)}</p></div><div><p className={muted}>Cambio de liquidez inicial</p><strong>{pp(result.delta.liquidityPercentagePoints)}</strong></div><div><p className={muted}>Cambio de concentración inicial</p><strong>{pp(result.delta.concentrationPercentagePoints)}</strong></div></div>
      <h4 className='text-sm font-bold'>Posiciones modificadas en la simulación</h4>
      <ul className='space-y-2 text-sm'>{result.changes.map(p=><li key={p.id} className='break-words'><strong>{p.name||'Posición'}</strong> · {format(p.previousBalance)} → {format(p.balance)} · {p.rate??'N/D'}% {p.rateType||''}</li>)}</ul>
      <p className={muted}>Escenario ilustrativo, con tasas constantes y sin flujos futuros. TNA simple; TEA/APY efectiva. Costos mensuales descontados al final, sin modelar su efecto sobre el devengamiento ni su financiación. No representa un retorno garantizado.</p>
      {[...new Set([...result.before.warnings,...result.after.warnings])].map(w=><p key={w} className={muted}>{warningLabels[w]||'Supuesto adicional del motor.'}</p>)}
      <p className='text-xs font-semibold text-violet-700 dark:text-violet-300'>Simulación local · ninguna posición o transacción fue modificada.</p>
    </section>}
  </div>;
}
export default function PortfolioScenarioLab({positions=[],hideValues=false}){
  if(hideValues)return <p className={muted}>Simulador oculto por privacidad. Mostrá los importes para usarlo.</p>;
  return <ScenarioContent positions={positions}/>;
}
