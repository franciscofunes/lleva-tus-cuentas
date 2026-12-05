import {FaCalendarAlt,FaExchangeAlt,FaChartPie,FaUniversity} from 'react-icons/fa';
export const AUTHENTICATED_HOME='/organizacion';
export const moduleDestinations=[
 {id:'organization',href:AUTHENTICATED_HOME,label:'Organización',Icon:FaCalendarAlt},
 {id:'transactions',href:'/transacciones',label:'Transacciones',Icon:FaExchangeAlt},
 {id:'portfolio',href:'/portfolio',label:'Portfolio',Icon:FaChartPie},
 {id:'banks',href:'/bancos',label:'Bancos',Icon:FaUniversity},
];
