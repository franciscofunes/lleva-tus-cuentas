import React from 'react';
import {useSelector} from 'react-redux';
import {Navigate} from 'react-router-dom';
import Home from '../pages/Home';
import {AUTHENTICATED_HOME} from './moduleDestinations';
export default function HomeEntry(){
 const {user,isFetching}=useSelector(state=>state.auth);
 if(isFetching)return <main aria-label="Verificando sesión" className="min-h-[calc(100dvh-4.5rem)] bg-slate-50 px-4 py-6 dark:bg-gray-900"><div role="status" className="mx-auto max-w-7xl animate-pulse rounded-2xl bg-slate-200 p-8 dark:bg-slate-800"><span className="sr-only">Verificando sesión</span></div></main>;
 return user?<Navigate to={AUTHENTICATED_HOME} replace/>:<Home/>;
}
