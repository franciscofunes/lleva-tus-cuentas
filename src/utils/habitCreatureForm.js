import {evolutionProgress} from './habitEvolution';

// Cosmetic progression follows the authoritative existing level thresholds.
// It never awards XP, changes levels or stores a second progress counter.
const forms=[
 {from:0,name:'Semilla',color:0x9e80e9},
 {from:1,name:'Brote',color:0x9d8aeb},
 {from:3,name:'Explorador',color:0x9277dd},
 {from:5,name:'Guardián',color:0x7c74d8},
 {from:7,name:'Luminoso',color:0x7a83e5}
];
export function habitCreatureForm(data){
 const p=evolutionProgress(data);
 const stage=forms.reduce((i,f,j)=>p.index>=f.from?j:i,0);
 return {...forms[stage],stage,scale:0.79+(p.index+p.percent/100)*0.02};
}
