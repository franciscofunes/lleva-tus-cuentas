import React from 'react';
import {NavLink} from 'react-router-dom';
import {moduleDestinations} from './moduleDestinations';

const desktopItem=({isActive})=>[
 'inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500',
 isActive?'bg-purple-600 text-white shadow-sm':'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
].join(' ');

export default function ModuleNavigation({mobile=false}){
 if(mobile)return <nav aria-label="Módulos de LTC" className="ltc-mobile-nav fixed inset-x-0 bottom-0 z-[65] border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 lg:hidden">
   <div className="mx-auto grid min-w-0 max-w-2xl grid-cols-4 gap-1">
    {moduleDestinations.map(({id,href,label,mobileLabel,Icon})=><NavLink key={id} to={href} aria-label={mobileLabel===label?label:mobileLabel+' · '+label} className={({isActive})=>'flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 text-[11px] font-semibold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 '+(isActive?'text-violet-700 dark:text-violet-300':'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
      {({isActive})=><><span className={'flex h-7 w-12 items-center justify-center rounded-full '+(isActive?'bg-violet-100 dark:bg-violet-900/60':'')}><Icon className="h-[18px] w-[18px]" aria-hidden="true"/></span><span className="max-w-full text-center">{mobileLabel}</span></>}
    </NavLink>)}
   </div>
 </nav>;
 return <nav aria-label="Módulos de LTC" className="hidden items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70 lg:flex">
   {moduleDestinations.map(({id,href,label,Icon})=><NavLink key={id} to={href} className={desktopItem}><Icon aria-hidden="true"/>{label}</NavLink>)}
 </nav>;
}
