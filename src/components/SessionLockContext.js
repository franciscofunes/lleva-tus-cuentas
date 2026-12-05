import {createContext,useContext} from 'react';
export const SessionLockContext=createContext(null);
export const useSessionLock=()=>useContext(SessionLockContext);
