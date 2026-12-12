import React, {useState} from 'react';
import {Link} from 'react-router-dom';

const liquidityLabels={
  immediate:'Inmediata',one_to_three_days:'Hasta 3 días (según registro)',
  at_maturity:'Al vencimiento',restricted:'Restringida',unknown:'No determinada',
};
const liquidityColors={immediate:'bg-emerald-500',one_to_three_days:'bg-sky-500',at_maturity:'bg-violet-500',restricted:'bg-slate-500',unknown:'bg-amber-500'};
const issueLabels={
  missing_or_invalid_balance:'Saldo faltante o inválido',missing_or_invalid_currency:'Moneda faltante o inválida',
  missing_institution:'Institución no informada',missing_or_invalid_rate:'Tasa faltante o inválida',
  ambiguous_day_basis:'Base de cálculo ambigua',unsupported_asset:'Activo sin modelo de proyección',
  non_comparable_rate_type:'Tipo de tasa no comparable',fund_return_not_contractual_rate:'Fondo: retorno publicado, no interés contractual',
  missing_maturity_or_principal:'Falta vencimiento o capital inicial',maturity_passed:'Vencimiento pasado: verificá el saldo',
  principal_exceeds_balance:'Capital inicial mayor al saldo',projection_overflow:'Proyección fuera del rango válido',
  invalid_horizon:'Horizonte inválido',unknown_cap_assumed_uncapped:'Tope desconocido: escenario sin tope',
  cap_limits_eligible_balance:'El tope limita el capital remunerado',effective_rate_on_initial_eligible_notional:'Tasa efectiva sobre capital elegible inicial',
  assumed_365_day_basis:'Se supone base de 365 días',stops_at_maturity_no_renewal:'Escenario sin renovación al vencimiento',
  unknown_liquidity:'Liquidez no determinada',rate_verification_unknown:'Fecha de verificación de tasa desconocida',
  rate_verification_stale:'Tasa pendiente de actualización',balance_verification_unknown:'Fecha de verificación de saldo desconocida',
  balance_verification_stale:'Saldo pendiente de actualización',needs_review:'Conciliación con discrepancias',
  insufficient_history:'Historial insuficiente para conciliar',fees_unknown:'Comisiones no informadas',
  fee_period_unknown:'Comisiones sin periodicidad informada',
};
const scenarioNotes=new Set(['unsupported_asset','non_comparable_rate_type','fund_return_not_contractual_rate','cap_limits_eligible_balance','effective_rate_on_initial_eligible_notional','stops_at_maturity_no_renewal','assumed_365_day_basis']);
const isReview=code=>!scenarioNotes.has(code);
const panel='min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70';
const muted='text-xs leading-relaxed text-slate-600 dark:text-slate-300';
const labelStyle='text-sm font-semibold text-slate-900 dark:text-slate-100';
const percent=value=>value==null||!Number.isFinite(value)?'No disponible':new Intl.NumberFormat('es-AR',{maximumFractionDigits:1}).format(value)+'%';
const money=(value,currency)=>value==null||!Number.isFinite(value)?'No disponible':
  currency.length===3?new Intl.NumberFormat('es-AR',{style:'currency',currency,maximumFractionDigits:2}).format(value):currency+' '+new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(value);
const dateLabel=value=>new Intl.DateTimeFormat('es-AR',{timeZone:'UTC'}).format(new Date(value));
function Metric({label,value,detail}){
  return <div className='min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70'>
    <dt className={muted}>{label}</dt><dd className='mt-1 break-words text-xl font-bold tabular-nums sm:text-2xl'>{value}</dd>
    {detail&&<p className={'mt-1 '+muted}>{detail}</p>}
  </div>;
}
function Bar({value,color='bg-violet-500'}){
  return <div aria-hidden='true' className='h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700'><div className={'h-full rounded-full '+color} style={{width:Math.max(0,Math.min(100,value||0))+'%'}}/></div>;
}
function PositionLink({position}){
  const name=position?.name||'Posición';
  return position?.id ? <Link to={'/portfolio/'+encodeURIComponent(position.id)} className='inline-flex min-h-[44px] items-center break-all font-semibold text-violet-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300'>{name}</Link> : <span className='break-words font-semibold'>{name}</span>;
}
export default function PortfolioAnalyticsDashboard({analytics,positions=[],hideValues=false}){
  const [selected,setSelected]=useState('');
  const [filter,setFilter]=useState('review');
  const currencies=analytics?.currencies||[];
  const currency=currencies.some(c=>c.currency===selected)?selected:currencies[0]?.currency;
  const current=currencies.find(c=>c.currency===currency);
  if(hideValues)return <p className={muted}>Análisis oculto por privacidad. Mostrá los importes en Portfolio para consultar saldos, porcentajes, gráficos y alertas por posición.</p>;
  if(!analytics?.positions?.length)return <p className={muted}>Agregá posiciones para construir el análisis financiero.</p>;
  const selectedPositions=analytics.positions.filter(p=>p.currency===currency&&p.currency!=null);
  const withoutCurrency=analytics.positions.filter(p=>!p.currency);
  const reviews=selectedPositions.filter(p=>p.issues.some(isReview));
  const filtered=selectedPositions.filter(p=>filter==='review'?p.issues.some(isReview):filter==='assumptions'?p.issues.some(code=>!isReview(code)):p.issues.length>0);
  const format=value=>money(value,currency);
  const partial=current&&current.knownBalanceCount<current.positionCount;
  const liquidityShare=value=>current?.balance>0?value/current.balance*100:null;
  return <div data-testid='portfolio-analytics-dashboard' className='min-w-0 space-y-4'>
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <div><p className={labelStyle}>Moneda del análisis</p><p className={muted}>Datos registrados · {dateLabel(analytics.asOf)}</p></div>
      <div role='group' aria-label='Moneda del análisis' className='flex flex-wrap gap-2'>
        {currencies.map(c=><button key={c.currency} type='button' aria-pressed={currency===c.currency} onClick={()=>setSelected(c.currency)} className={'min-h-[44px] rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 '+(currency===c.currency?'border-violet-600 bg-violet-600 text-white':'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100')}>{c.currency}</button>)}
      </div>
    </div>
    {withoutCurrency.length>0&&<div className={panel}><h3 className={labelStyle}>Posiciones sin moneda válida ({withoutCurrency.length})</h3><p className={muted}>No se incluyen en totales ni estimaciones.</p>{withoutCurrency.map(p=><div key={p.index}><PositionLink position={positions[p.index]}/></div>)}</div>}
    {!current?<p className={muted}>No hay una moneda válida para analizar.</p>:<>
      {partial&&<p className='rounded-lg border border-amber-300 p-3 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-200'>Cobertura incompleta: {current.knownBalanceCount} de {current.positionCount} posiciones tienen saldo válido. Los porcentajes usan únicamente los saldos conocidos.</p>}
      <dl className='grid grid-cols-2 gap-3 xl:grid-cols-4'>
        <Metric label='Saldo conocido' value={format(current.balance)} detail={current.knownBalanceCount+' de '+current.positionCount+' posiciones'}/>
        <Metric label='Interés bruto estimado · mes' value={format(current.monthlyGrossInterest)} detail={'Cobertura: '+percent(current.projectedBalanceCoveragePct)}/>
        <Metric label='Liquidez inmediata' value={percent(current.immediateLiquidityPct)} detail={current.balance===null?'Sin saldo válido':format(current.liquidityBalances.immediate)}/>
        <Metric label='Mayor concentración institucional' value={percent(current.largestInstitutionSharePct)} detail={current.largestInstitutionSharePct===null?'Datos insuficientes':'Sobre el saldo registrado'}/>
      </dl>
      <div className={panel}>
        <h3 className={labelStyle}>Cobertura de proyecciones</h3>
        <div className='mt-3 flex flex-wrap items-center justify-between gap-2 text-sm'><span>{current.projectedPositionCount} de {current.positionCount} posiciones proyectables</span><strong>{percent(current.projectedBalanceCoveragePct)}</strong></div>
        <div className='mt-2'><Bar value={current.projectedBalanceCoveragePct}/></div>
        <dl className='mt-3 grid grid-cols-2 gap-3 text-sm'><div><dt className={muted}>Interés bruto · 365 días</dt><dd className='break-words font-bold'>{format(current.annualGrossInterest)}</dd></div><div><dt className={muted}>Retorno sobre saldo cubierto</dt><dd className='font-bold'>{percent(current.coveredBalanceAnnualYieldPct)}</dd></div></dl>
        <p className={'mt-3 '+muted}>TNA simple; TEA/APY efectiva. Sin impuestos, comisiones, movimientos futuros ni renovación de plazos fijos. No equivale a rentabilidad realizada.</p>
      </div>
      <div className='grid min-w-0 gap-4 lg:grid-cols-2'>
        <section className={panel} aria-label='Concentración por institución'>
          <h3 className={labelStyle}>Concentración por institución</h3>
          <p className={'mt-1 '+muted}>Según los nombres registrados; no identifica grupos económicos ni garantiza diversificación legal.</p>
          <div className='mt-3 space-y-3'>
            {current.concentration.map((g,i)=><div key={i} className='min-w-0 space-y-1'><div className='flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm'><span className='min-w-0 break-all font-medium'>{g.institution}</span><strong className='tabular-nums'>{percent(g.sharePct)}</strong></div><Bar value={g.sharePct}/><p className={muted}>{format(g.balance)}</p></div>)}
            {current.unknownInstitutionBalance>0&&<div className='space-y-1'><div className='flex justify-between gap-2 text-sm'><span>Institución no informada</span><strong>{percent(liquidityShare(current.unknownInstitutionBalance))}</strong></div><Bar value={liquidityShare(current.unknownInstitutionBalance)} color='bg-amber-500'/><p className={muted}>{format(current.unknownInstitutionBalance)}</p></div>}
            {!current.concentration.length&&current.unknownInstitutionBalance===0&&<p className={muted}>Sin datos de concentración.</p>}
          </div>
          <p className={'mt-4 border-t border-slate-200 pt-3 dark:border-slate-700 '+muted}>HHI: {current.hhi===null?'No disponible':Math.round(current.hhi).toLocaleString('es-AR')} / 10.000 · un valor mayor indica más concentración, no una calificación de riesgo.</p>
        </section>
        <section className={panel} aria-label='Disponibilidad del capital'>
          <h3 className={labelStyle}>Disponibilidad del capital</h3>
          <p className={'mt-1 '+muted}>Liquidez declarada en LTC, no confirmada por la entidad.</p>
          {current.balance>0&&<div aria-hidden='true' className='mt-4 flex h-4 overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-700'>{Object.entries(liquidityLabels).map(([key])=><div key={key} className={liquidityColors[key]} style={{width:liquidityShare(current.liquidityBalances[key])+'%'}}/>)}</div>}
          <dl className='mt-4 space-y-3'>{Object.entries(liquidityLabels).map(([key,label])=><div key={key} className='flex flex-wrap items-start justify-between gap-2 text-sm'><dt className='flex items-center gap-2'><span aria-hidden='true' className={'h-2.5 w-2.5 shrink-0 rounded-sm '+liquidityColors[key]}/>{label}</dt><dd className='text-right'><strong className='block'>{percent(liquidityShare(current.liquidityBalances[key]))}</strong><span className={muted}>{current.balance===null?'No disponible':format(current.liquidityBalances[key])}</span></dd></div>)}</dl>
        </section>
      </div>
      <section className={panel} aria-label='Vencimientos registrados'>
        <h3 className={labelStyle}>Vencimientos registrados</h3><p className={'mt-1 '+muted}>Saldo de la posición, no importe confirmado de rescate. No presupone renovación.</p>
        {current.maturitySchedule.length?<ul className='mt-2 divide-y divide-slate-200 dark:divide-slate-700'>{current.maturitySchedule.map(m=><li key={m.index} className='flex flex-wrap items-center justify-between gap-2 py-2 text-sm'><div className='min-w-0'><PositionLink position={positions[m.index]}/><p className={m.daysToMaturity<0?'text-xs font-semibold text-amber-800 dark:text-amber-200':muted}>{m.daysToMaturity<0?'Venció hace '+Math.abs(m.daysToMaturity)+' días':m.daysToMaturity===0?'Vence hoy':'En '+m.daysToMaturity+' días'}</p></div><strong className='break-all tabular-nums'>{format(m.balance)}</strong></li>)}</ul>:<p className={'mt-3 '+muted}>Sin vencimientos con saldo y fecha válidos.</p>}
      </section>
      <section className={panel} aria-label='Calidad de datos'>
        <h3 className={labelStyle}>Calidad de datos y supuestos</h3>
        <p className={'mt-1 '+muted}>{reviews.length} de {selectedPositions.length} posiciones con datos para revisar. Antigüedad de referencia: {analytics.staleAfterDays} días. Los supuestos metodológicos no son errores.</p>
        <label className='mt-3 block text-sm font-semibold'>Mostrar observaciones<select className='portfolio-input mt-1 min-h-[44px] w-full sm:max-w-xs' value={filter} onChange={e=>setFilter(e.target.value)}><option value='review'>Datos para revisar</option><option value='assumptions'>Supuestos y límites del modelo</option><option value='all'>Todas las observaciones</option></select></label>
        {filtered.length?<ul className='mt-2 divide-y divide-slate-200 dark:divide-slate-700'>{filtered.map(p=><li key={p.index} className='py-2 text-sm'><PositionLink position={positions[p.index]}/><ul className='list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300'>{p.issues.filter(code=>filter==='all'||(filter==='review'?isReview(code):!isReview(code))).map(code=><li key={code}>{issueLabels[code]||'Observación adicional del motor'}</li>)}</ul></li>)}</ul>:<p className={'mt-3 '+muted}>Sin observaciones para este filtro.</p>}
      </section>
    </>}
  </div>;
}
