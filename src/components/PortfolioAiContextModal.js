import React,{useMemo,useState,useEffect,useRef} from 'react';
import GenericModal from './GenericModal';
import {AI_TARGETS,AI_PURPOSES,DEFAULT_AI_CONTEXT_OPTIONS,buildPortfolioAiContext,buildPortfolioAiMarkdown,serializePortfolioAiContext} from '../utils/portfolioAiContext';
import {shareExportFile} from '../utils/shareExportFile';

const purposeLabels={overview:'Análisis integral',alternatives:'Alternativas de inversión',rates:'Comparar tasas',risk:'Riesgos y concentración',liquidity:'Liquidez y vencimientos',projections:'Proyecciones'};
const field='mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white';
const button='min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600';
const toggle='flex min-h-[44px] items-center gap-3 text-sm';
const sizeLabel=n=>n<1024?n+' B':(n/1024).toFixed(1)+' KB';

export default function PortfolioAiContextModal({positions,snapshots,privacyHidden,onClose}) {
  const [options,setOptions]=useState({...DEFAULT_AI_CONTEXT_OPTIONS});
  const [now]=useState(()=>new Date());
  const [format,setFormat]=useState('markdown');
  const [approved,setApproved]=useState(null);
  const [preview,setPreview]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [sharing,setSharing]=useState(false);
  const urls=useRef(new Set());
  useEffect(()=>{const active=urls.current;return ()=>{active.forEach(url=>URL.revokeObjectURL(url));active.clear();};},[]);
  const change=(key,value)=>{setOptions(current=>({...current,[key]:value,...(key==='includeNames'&&!value?{includeSources:false}:{})}));setApproved(null);setPreview(false);setFeedback('');};
  const context=useMemo(()=>buildPortfolioAiContext(positions,snapshots,{...options,includeAmounts:!privacyHidden&&options.includeAmounts},now),[positions,snapshots,options,privacyHidden,now]);
  const json=useMemo(()=>serializePortfolioAiContext(context),[context]);
  const markdown=useMemo(()=>buildPortfolioAiMarkdown(context),[context]);
  const payload=format==='json'?json:markdown;
  const consent=approved===json;
  const file=(kind)=>({blob:new Blob([kind==='json'?json:markdown],{type:kind==='json'?'application/json':'text/markdown;charset=utf-8'}),filename:'ltc-portfolio-ai-v2-'+now.toISOString().slice(0,10)+(kind==='json'?'.json':'.md')});
  const download=kind=>{
    if(!consent)return;
    let url;
    try {
      const {blob,filename}=file(kind);
      url=URL.createObjectURL(blob);urls.current.add(url);
      const a=document.createElement('a');a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);
      try{a.click();setFeedback('Descarga solicitada. Revisá los archivos de tu dispositivo.');}finally{a.remove();setTimeout(()=>{URL.revokeObjectURL(url);urls.current.delete(url);},60000);}
    } catch {if(url){URL.revokeObjectURL(url);urls.current.delete(url);}setFeedback('No se pudo preparar la descarga.');}
  };
  const copy=async()=>{
    if(!consent)return;
    try{await navigator.clipboard.writeText(markdown);setFeedback('Markdown copiado. Pegalo en el chat de la IA elegida.');}
    catch{setFeedback('No se pudo copiar. Descargá el Markdown o seleccioná el texto de la vista previa.');}
  };
  const share=async()=>{
    if(!consent||sharing)return;
    setSharing(true);
    try{
      const r=await shareExportFile({...file(format),title:'LTC · Contexto para IA'});
      setFeedback(r.status==='passed-to-app'?'Archivo entregado a la app elegida.':r.status==='cancelled'?'Compartir cancelado.':'No se pudo compartir desde este navegador. Usá Descargar.');
    }catch{setFeedback('No se pudo compartir. Usá Descargar.');}
    finally{setSharing(false);}
  };
  return <GenericModal show component={<div className='min-w-0 space-y-4 pb-2'>
    <header className='pr-10'><p className='text-xs font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300'>Portfolio · AI Context v2</p><h2 className='mt-1 text-xl font-bold'>Exportar para otras IA</h2><p className='mt-1 text-sm text-slate-600 dark:text-slate-300'>Prepará un contexto financiero que podés copiar o descargar. LTC no envía datos automáticamente.</p></header>
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
      <label className='text-sm font-semibold'>Asistente<select className={field} value={options.target} onChange={e=>change('target',e.target.value)}>{AI_TARGETS.map(t=><option key={t}>{t}</option>)}</select></label>
      <label className='text-sm font-semibold'>Objetivo<select className={field} value={options.purpose} onChange={e=>change('purpose',e.target.value)}>{Object.keys(AI_PURPOSES).map(k=><option key={k} value={k}>{purposeLabels[k]}</option>)}</select></label>
    </div>
    <fieldset className='space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-700'><legend className='px-1 text-sm font-bold'>Datos a compartir</legend>
      <label className={toggle}><input type='checkbox' checked={!privacyHidden&&options.includeAmounts} disabled={privacyHidden} onChange={e=>change('includeAmounts',e.target.checked)}/> Incluir saldos e importes reales</label>
      {privacyHidden&&<p className='text-xs text-slate-600 dark:text-slate-300'>El modo de privacidad está activo. Cerrá este modal y mostrá los valores en Portfolio para exportar importes reales.</p>}
      <label className={toggle}><input type='checkbox' checked={options.includeNames} onChange={e=>change('includeNames',e.target.checked)}/> Incluir nombres de productos e instituciones</label>
      <label className={toggle}><input type='checkbox' checked={options.includeSources&&options.includeNames} disabled={!options.includeNames} onChange={e=>change('includeSources',e.target.checked)}/> Incluir fuentes y enlaces guardados</label>
      {options.includeSources&&options.includeNames&&<p className='text-xs text-slate-600 dark:text-slate-300'>Se quitan parámetros y fragmentos de URL; revisá que las rutas no contengan datos privados.</p>}
      <label className={toggle}><input type='checkbox' checked={options.includeAnalytics} onChange={e=>change('includeAnalytics',e.target.checked)}/> Indicadores y escenarios calculados por LTC</label>
      <label className={toggle}><input type='checkbox' checked={options.includeFundData} onChange={e=>change('includeFundData',e.target.checked)}/> Datos publicados de fondos y NAV</label>
      <label className={toggle}><input type='checkbox' checked={options.includeReconciliation} onChange={e=>change('includeReconciliation',e.target.checked)}/> Conciliación y alertas de calidad</label>
      <label className='block text-sm font-semibold'>Historial<select className={field} value={options.history} onChange={e=>change('history',e.target.value)}><option value='none'>Sin historial detallado</option><option value='90d'>Últimos 90 días</option><option value='all'>Todo el historial de posiciones actuales</option></select></label>
      <label className={toggle}><input type='checkbox' checked={options.includeReconciliation&&options.includeHistoricalReturns} disabled={!options.includeReconciliation} onChange={e=>change('includeHistoricalReturns',e.target.checked)}/> Rentabilidad histórica XIRR y TWR</label>
      {options.includeReconciliation&&<p className='text-xs text-slate-600 dark:text-slate-300'>La conciliación usa todo el historial almacenado de cada posición, aunque no se exporten sus registros individuales.</p>}
      <label className={toggle}><input type='checkbox' checked={options.allowWeb} onChange={e=>change('allowWeb',e.target.checked)}/> Solicitar investigación web a la IA</label>
      <p className='text-xs text-slate-600 dark:text-slate-300'>Es una instrucción para la IA receptora, no una búsqueda realizada por LTC.</p>
    </fieldset>
    <div className='rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60'>
      <p className='text-sm font-bold'>Contenido del archivo</p><p className='mt-1 text-xs text-slate-600 dark:text-slate-300'>{context.coverage.positionCount} posiciones · {context.coverage.exportedObservations} verificaciones exportadas · {sizeLabel(new Blob([payload]).size)}</p>
      <p className='mt-2 text-xs text-slate-600 dark:text-slate-300'>No incluye CBU, números de cuenta, identificadores internos ni notas. Ocultar nombres e importes reduce exposición, pero tasas, fechas y NAV podrían identificar una inversión. Revisá la vista previa antes de compartir.</p>
      <label className='mt-3 block text-sm font-semibold'>Formato de vista previa y compartir<select className={field} value={format} onChange={e=>{setFormat(e.target.value);setFeedback('');}}><option value='markdown'>Markdown (.md)</option><option value='json'>JSON (.json)</option></select></label>
      <button type='button' className={button+' mt-2 w-full'} aria-expanded={preview} onClick={()=>setPreview(v=>!v)}>{preview?'Ocultar vista previa':'Ver contenido exacto'}</button>
      {preview&&<textarea aria-label='Contenido de exportación' className={field+' mt-2 h-48 resize-y font-mono text-xs'} value={payload} readOnly spellCheck={false}/>}
    </div>
    <label className={toggle}><input type='checkbox' checked={consent} onChange={e=>setApproved(e.target.checked?json:null)}/> Confirmo que quiero compartir los datos seleccionados con otra aplicación.</label>
    <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
      <button type='button' className={button+' border-violet-600 bg-violet-600 text-white sm:col-span-2'} disabled={!consent} onClick={copy}>Copiar Markdown para IA</button>
      <button type='button' className={button} disabled={!consent} onClick={()=>download('markdown')}>Descargar Markdown</button>
      <button type='button' className={button} disabled={!consent} onClick={()=>download('json')}>Descargar JSON</button>
      <button type='button' className={button+' sm:col-span-2'} disabled={!consent||sharing} onClick={share}>{sharing?'Compartiendo…':'Compartir archivo'}</button>
    </div>
    <p className='text-xs text-slate-600 dark:text-slate-300'>¿Usás Codex o Claude Code en tu computadora? Descargá JSON y consultá la <a href='https://github.com/franciscofunes/lleva-tus-cuentas/blob/main/docs/portfolio-mcp.md' target='_blank' rel='noopener noreferrer' className='font-semibold text-violet-700 underline dark:text-violet-300'>guía de conexión local de solo lectura</a>. La guía incluye un comando de configuración que valida el archivo y prueba el servidor. No es una conexión en vivo; los permisos se vuelven a confirmar al configurarlo.</p>
    {feedback&&<p role='status' className='text-sm text-slate-600 dark:text-slate-300'>{feedback}</p>}
  </div>} dialogLabel='Exportar para otras IA' closeModal={onClose}/>;
}
