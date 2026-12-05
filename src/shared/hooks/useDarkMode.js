import {useSyncExternalStore} from 'react';
function readTheme(){
 try{return window.localStorage.getItem('theme')==='dark'?'dark':'light';}catch{return 'light';}
}
let theme=readTheme();
const listeners=new Set();
function changeTheme(value,persist){
 if(value!=='dark'&&value!=='light')return;
 theme=value;
 document.documentElement.classList.toggle('dark',value==='dark');
 document.documentElement.classList.toggle('light',value==='light');
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.setAttribute('content',value==='dark'?'#111827':'#f8fafc');
 if(persist){try{window.localStorage.setItem('theme',value);}catch{}}
 listeners.forEach(listener=>listener());
}
export function initializeTheme(){changeTheme(readTheme(),false);}
function subscribe(listener){
 listeners.add(listener);
 const storage=e=>{if(e.key==='theme'||e.key===null)changeTheme(readTheme(),false);};
 window.addEventListener('storage',storage);
 return()=>{listeners.delete(listener);window.removeEventListener('storage',storage);};
}
// Preserve the existing inverse-theme return contract.
export default function useDarkMode(){
 const current=useSyncExternalStore(subscribe,()=>theme,()=> 'light');
 return [current==='dark'?'light':'dark',value=>changeTheme(value,true)];
}
