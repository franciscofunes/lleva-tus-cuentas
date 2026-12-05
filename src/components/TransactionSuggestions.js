import React, { useEffect, useState } from 'react';
import { requestTransactionSuggestions } from '../services/litaTransactionSuggestionsService';

const labels = {name:'Nombre',amount:'Importe histórico',currencyQuantity:'Cantidad histórica de USD',currencyExchangeRate:'Cotización histórica',counterparty:'Comercio o contraparte',paymentMethod:'Medio de pago'};
const paymentLabels = {transferencia:'Transferencia',debito:'Débito',credito:'Crédito',efectivo:'Efectivo',otro:'Otro'};
const consentKey = uid => 'ltc:lita:suggestions:' + uid;
const readConsent = uid => { try { return localStorage.getItem(consentKey(uid)) === 'yes'; } catch { return false; } };
export function useTransactionSuggestions({ uid, category, currency, fields, enabled = true }) {
  const [preference, setPreference] = useState(() => ({uid,consent:readConsent(uid)}));
  const consent=preference.uid===uid?preference.consent:readConsent(uid);
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const fieldsKey = fields.join(',');
  const requestKey = JSON.stringify([uid,category,currency,fieldsKey,revision]);
  const available=Boolean(enabled&&category&&uid&&fieldsKey);
  useEffect(() => {
    if (!consent || !available) return;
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
  }, [available,consent,category,currency,uid,fieldsKey,requestKey]);
  const changeConsent = value => {
    try { localStorage.setItem(consentKey(uid),value?'yes':'no'); } catch { /* session only */ }
    setResult(null);
    setPreference({uid,consent:value});
  };
  const current = available&&consent&&result?.key === requestKey ? result : null;
  const options = current?.data?.suggestions || {};
  return {available,consent,changeConsent,current,options,retry:()=>setRevision(r=>r+1)};
}


export function normalizeSuggestionValue(field,raw){
 const precision=field==='amount'?2:field==='currencyQuantity'?8:field==='currencyExchangeRate'?10:null;
 if(precision===null)return typeof raw==='string'&&raw.trim()&&raw.length<=200?raw:'';
 if(typeof raw!=='number'&&typeof raw!=='string')return '';
 const input=String(raw).trim();
 if(input.length>64)return '';
 const match=/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/.exec(input);
 if(!match)return '';
 const exponent=Number(match[3]||0),integer=match[1],fraction=match[2]||'';
 if(Math.abs(exponent)>30)return '';
 const digits=integer+fraction,position=integer.length+exponent;
 const expanded=position<=0?'0.'+'0'.repeat(-position)+digits:position>=digits.length?digits+'0'.repeat(position-digits.length):digits.slice(0,position)+'.'+digits.slice(position);
 const [whole,decimal='']=expanded.split('.');
 const normalizedWhole=whole.replace(/^0+(?=\d)/,''),normalizedDecimal=decimal.replace(/0+$/,'');
 if(normalizedDecimal.length>precision)return '';
 const value=normalizedWhole+(normalizedDecimal?'.'+normalizedDecimal:''),number=Number(value);
 if(!Number.isFinite(number)||number<=0||number>=1e15||(field==='currencyExchangeRate'&&number<1))return '';
 return value;
}
export default function TransactionSuggestions({suggestions}){
 const {available,consent,changeConsent,current,options,retry}=suggestions;
 if(!available)return null;
 return <div aria-label="Sugerencias de Lita" className="min-w-0 space-y-1">
   <div className="flex flex-wrap items-center justify-between gap-2">
     <span className="text-xs font-semibold text-purple-700 dark:text-purple-300">✦ Sugerencias de Lita</span>
     <button type="button" onClick={()=>changeConsent(!consent)} className="rounded-md px-1 py-1 text-xs font-semibold text-purple-700 hover:underline dark:text-purple-300">{consent?'Desactivar IA':'Activar sugerencias automáticas'}</button>
   </div>
   {!consent?<p className="text-xs text-slate-500 dark:text-slate-400">Lita envía valores resumidos de tu historial de esta categoría a su proveedor de IA para ordenarlos.</p>:
    !current?<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Buscando sugerencias…</p>:
    current.error?<p className="text-xs text-slate-500 dark:text-slate-400">No se pudieron cargar. <button type="button" className="underline" onClick={retry}>Reintentar</button></p>:
    <p className="text-xs text-slate-500 dark:text-slate-400">{Object.keys(options).length?(current.data.source==='ai'?'Ordenadas por Lita · ':'Basadas en tu historial · ')+'Elegí una opción debajo de cada campo.':'Todavía no hay historial de esta categoría.'}</p>}
 </div>;
}
export function TransactionFieldSuggestions({suggestions,field,value,onApply}){
 if(!suggestions.available||!suggestions.consent||String(value??'').trim())return null;
 const candidates=suggestions.options[field];
 if(!Array.isArray(candidates))return null;
 const options=new Map();
 for(const item of candidates.slice(0,5)){
   const normalized=normalizeSuggestionValue(field,item?.value);
   if(!normalized)continue;
   if(field==='paymentMethod'&&!Object.prototype.hasOwnProperty.call(paymentLabels,normalized))continue;
   const count=Number.isSafeInteger(item.count)&&item.count>0?item.count:1;
   options.set(normalized,(options.get(normalized)||0)+count);
 }
 if(!options.size)return null;
 const numeric=['amount','currencyQuantity','currencyExchangeRate'].includes(field);
 return <div role="group" aria-label={'Sugerencias de '+labels[field]} className="min-w-0 space-y-1">
   <p className="text-xs font-medium text-slate-500 dark:text-slate-400">✦ {numeric?'Valores anteriores · verificá el actual':'Sugerencias'}</p>
   <div className="flex flex-wrap gap-1.5">
     {[...options].slice(0,3).map(([candidate,count])=><button key={candidate} type="button" onClick={()=>onApply(field,candidate)} title={count>1?count+' veces en tu historial':'En tu historial'} className="min-h-[36px] max-w-full break-words rounded-lg border border-purple-300/70 bg-purple-50/30 px-2 py-1 text-left text-xs font-medium tabular-nums text-purple-800 hover:bg-purple-100 focus-visible:outline focus-visible:outline-purple-500 dark:border-purple-600/70 dark:bg-purple-500/5 dark:text-purple-200 dark:hover:bg-purple-900/40">{field==='paymentMethod'?paymentLabels[candidate]:candidate}{count>1?' · '+count+' veces':''}</button>)}
   </div>
 </div>;
}
