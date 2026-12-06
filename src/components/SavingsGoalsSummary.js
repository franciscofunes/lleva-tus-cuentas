import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {querySavingsGoals} from '../services/savingsGoalsService';
import {goalMoney} from '../utils/savingsGoals';

export default function SavingsGoalsSummary({userId,hideValues,refreshKey}){
 const [snapshot,setSnapshot]=useState(null);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
   setSnapshot(null);
   if(!userId||hideValues)return;
   let active=true;
   querySavingsGoals(userId).then(result=>{if(active)setSnapshot({uid:userId,result});},()=>{if(active)setSnapshot({uid:userId,error:true});});
   return()=>{active=false;};
 },[userId,hideValues,refreshKey,refresh]);
 const result=snapshot?.uid===userId&&!hideValues?snapshot.result:null;
 const goals=result?.goals?.filter(goal=>goal.automatic&&!goal.expired)||[];
 return <section className="mt-3 min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-600 dark:bg-slate-900/60" aria-label="Metas de ahorro mensuales">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Metas de ahorro</h3><Link className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-violet-700 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300" to="/organizacion?tab=goals">Ver metas</Link></div>
   {hideValues?<p className="text-xs text-slate-600 dark:text-slate-300">Importes ocultos.</p>:snapshot?.uid===userId&&snapshot.error?<div className="text-xs text-slate-600 dark:text-slate-300">No se pudieron consultar las metas. <button type="button" className="min-h-11 font-semibold text-violet-700 dark:text-violet-300" onClick={()=>setRefresh(n=>n+1)}>Reintentar</button></div>:!result?<p role="status" className="text-xs text-slate-600 dark:text-slate-300">Consultando metas…</p>:!goals.length?<p className="text-xs text-slate-600 dark:text-slate-300">Configurá una meta mensual vinculada a tus movimientos.</p>:<><p className="text-xs text-slate-600 dark:text-slate-300">Mes actual · hasta {result.asOf.split('-').reverse().join('/')} · independiente de los filtros.</p>{goals.slice(0,3).map((g,i)=><div key={i} className="mt-3 min-w-0 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700"><p className="break-words text-sm font-semibold">{g.title}</p><p className="break-words text-sm tabular-nums">{g.currentCents===null?'Sin datos':goalMoney(g.currentCents,g.currency)} de {goalMoney(g.targetCents,g.currency)}</p>{g.percent!==null&&<><div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={g.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,g.percent)}><div className="h-full rounded-full bg-violet-600 dark:bg-violet-400" style={{width:Math.min(100,g.percent)+'%'}}/></div><p className="text-xs">{g.percent}% · {g.remainingCents===0?'Meta alcanzada':'Faltan '+goalMoney(g.remainingCents,g.currency)}</p></>}</div>)}{goals.length>3&&<p className="mt-2 text-xs">Y {goals.length-3} metas más.</p>}</>}
 </section>;
}
