import React, { useEffect, useState } from 'react';
import { requestTransactionSuggestions } from '../services/litaTransactionSuggestionsService';

const labels = {name:'Nombre',amount:'Importe histórico',currencyQuantity:'Cantidad histórica de USD',currencyExchangeRate:'Cotización histórica',counterparty:'Comercio o contraparte',paymentMethod:'Medio de pago'};
const paymentLabels = {transferencia:'Transferencia',debito:'Débito',credito:'Crédito',efectivo:'Efectivo',otro:'Otro'};
const consentKey = uid => 'ltc:lita:suggestions:' + uid;
const readConsent = uid => { try { return localStorage.getItem(consentKey(uid)) === 'yes'; } catch { return false; } };
export default function TransactionSuggestions({ uid, category, currency, fields, values, onApply }) {
  const [consent, setConsent] = useState(() => readConsent(uid));
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const fieldsKey = fields.join(',');
  const requestKey = JSON.stringify([uid,category,currency,fieldsKey,revision]);
  useEffect(() => {
    if (!consent || !category || !uid || !fieldsKey) return;
    const controller = new AbortController();
    const deadline = setTimeout(() => {
      controller.abort();
      setResult({ key: requestKey, error: true });
    }, 17000);
    const timer = setTimeout(async () => {
      try {
        const data = await requestTransactionSuggestions({uid,category,currency,fields:fieldsKey.split(','),signal:controller.signal});
        if (!controller.signal.aborted) setResult({key:requestKey,data});
      } catch {
        if (!controller.signal.aborted) setResult({key:requestKey,error:true});
      } finally { clearTimeout(deadline); }
    }, 250);
    return () => { clearTimeout(timer); clearTimeout(deadline); controller.abort(); };
  }, [consent,category,currency,uid,fieldsKey,requestKey]);
  const changeConsent = value => {
    try { localStorage.setItem(consentKey(uid),value?'yes':'no'); } catch { /* session only */ }
    setResult(null);
    setConsent(value);
  };
  if (!category || !uid) return null;
  const current = result?.key === requestKey ? result : null;
  const options = current?.data?.suggestions || {};
  return <section aria-label="Sugerencias de Lita" className="my-2 space-y-2 rounded-xl border border-purple-300/60 bg-purple-50/40 p-3 dark:border-purple-500/40 dark:bg-purple-500/5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-slate-800 dark:text-white">✦ Lita · completar más rápido</h2>
      <button type="button" onClick={()=>changeConsent(!consent)} className="rounded-lg px-2 py-1 text-xs font-bold text-purple-700 dark:text-purple-300">{consent?'Desactivar IA':'Activar sugerencias automáticas'}</button>
    </div>
    {!consent ? <p className="text-xs text-slate-600 dark:text-slate-300">Al activar, Lita consulta tu historial de esta categoría y envía valores resumidos a su proveedor de IA para ordenarlos. Vos elegís qué aplicar.</p> :
      !current ? <p role="status" className="text-xs text-slate-600 dark:text-slate-300">Buscando sugerencias en tu historial…</p> :
      current.error ? <div className="text-xs text-slate-600 dark:text-slate-300">No se pudieron cargar sugerencias. <button type="button" className="underline" onClick={()=>setRevision(r=>r+1)}>Reintentar</button></div> :
      <><p className="text-xs text-slate-600 dark:text-slate-300">{Object.keys(options).length ? (current.data.source==='ai'?'Ordenadas por Lita.':'Basadas en tu historial.')+' Los importes y cotizaciones son anteriores; verificá el valor actual.':'Todavía no hay datos de esta categoría.'}</p>
      {fields.filter(field=>Array.isArray(options[field]) && options[field].length && !String(values[field]??'').trim()).map(field=>
        <div key={field} className="space-y-1">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{labels[field]}</p>
          <div className="flex flex-wrap gap-2">{options[field].slice(0,3).filter(item=>typeof item?.value==='string').map(item=>
            <button key={item.value} type="button" onClick={()=>onApply(field,item.value)} className="max-w-full break-words rounded-lg border border-purple-300 px-2.5 py-2 text-left text-xs text-purple-800 hover:bg-purple-100 dark:border-purple-600 dark:text-purple-200 dark:hover:bg-purple-900/50">{field==='paymentMethod'?paymentLabels[item.value]||item.value:item.value}{item.count>1?' · '+item.count+' veces':''}</button>)}</div>
        </div>)}
      </>}
  </section>;
}
