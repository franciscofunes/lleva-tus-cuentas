const key=(uid,id)=>'ltc:habit-challenge:'+uid+':'+id;
export const DEFAULT_CHALLENGE_PREFERENCE={mode:'auto',frequency:'daily'};
export function readHabitChallengePreference(uid,id){
 try{const p=JSON.parse(localStorage.getItem(key(uid,id))||'null');if(p&&['off','auto','quiz','reflection','action'].includes(p.mode)&&['daily','weekly'].includes(p.frequency))return p;}catch{}
 return {...DEFAULT_CHALLENGE_PREFERENCE};
}
export function writeHabitChallengePreference(uid,id,p){
 try{localStorage.setItem(key(uid,id),JSON.stringify(p));}catch{}
}
