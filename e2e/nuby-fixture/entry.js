import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import HabitCreature from '../../src/components/HabitCreature';
import {changeOwner} from './auth';

const initialProgress=Object.freeze({xp:343,completed:34,weekly:0});
const params=new URLSearchParams(location.search);
document.documentElement.classList.toggle('dark',params.get('theme')==='dark');
if(params.get('webgl')==='off')Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined,configurable:true});
function Fixture(){
 const [progress,setProgress]=useState(initialProgress);
 const [owner,setOwner]=useState('synthetic-owner-a');
 const [mounted,setMounted]=useState(true);
 const [clicks,setClicks]=useState(0);
 const [habitSnapshot,setHabitSnapshot]=useState({day:'2027-01-02',state:'partial'});
 // Synthetic control hooks never call real account or progress services.
 window.nubyFixture={
  switchOwner:()=>{changeOwner('synthetic-owner-b');setOwner('synthetic-owner-b');},
  setHabitState:state=>setHabitSnapshot(state?{day:'2027-01-02',state}:null),
  setProgress:xp=>setProgress({...initialProgress,xp}),
  unmount:()=>setMounted(false)
 };
 return <main id="personal-planner" className="mx-auto min-h-screen max-w-xl space-y-4 p-4 text-slate-900 dark:text-slate-50">
  <h1 className="text-lg font-bold">Nuby browser fixture</h1>
  <section className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
   {mounted&&<HabitCreature key={owner} uid={owner} progress={progress} habitSnapshot={habitSnapshot}/>}
   <div data-nuby-target="progress"><p data-testid="fixture-xp">{progress.xp} XP</p><p data-testid="fixture-completed">{progress.completed} desafíos</p></div>
  </section>
  <button type="button" data-nuby-target="habit" data-nuby-done="false" className="min-h-[44px] w-full rounded-lg bg-slate-100 p-2 dark:bg-slate-800" onClick={()=>setClicks(n=>n+1)}>Hábito sintético</button>
  {params.get('roam')==='on'&&<button type="button" data-nuby-target="habit" data-nuby-done="true" className="absolute left-1/2 top-[58%] min-h-11 w-28 rounded-lg bg-slate-100 dark:bg-slate-800" onClick={()=>setClicks(n=>n+1)}>Desafío sintético</button>}
  <p data-testid="fixture-clicks">{clicks}</p>
  <div className="h-20" aria-hidden="true"/>
  <nav aria-label="Navegación sintética" className="ltc-mobile-nav fixed inset-x-0 bottom-0 flex h-[65px] items-center justify-center bg-slate-100 dark:bg-slate-800">Inicio</nav>
 </main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
