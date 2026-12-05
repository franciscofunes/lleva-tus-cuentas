import {useEffect} from 'react';
import {attachForegroundPush} from '../services/pushService';
export default function PushForegroundBridge(){
 useEffect(()=>{
  let active=true,stop=()=>{};
  attachForegroundPush().then(cleanup=>{if(active)stop=cleanup;else cleanup();}).catch(()=>{});
  return()=>{active=false;stop();};
 },[]);
 return null;
}
