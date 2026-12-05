import {FaCalendarAlt,FaExchangeAlt,FaChartPie,FaUniversity} from 'react-icons/fa';
export const AUTHENTICATED_HOME='/organizacion';
export const moduleDestinations=[
 {id:'organization',href:AUTHENTICATED_HOME,label:'Organización',mobileLabel:'Inicio',Icon:FaCalendarAlt},
 {id:'transactions',href:'/transacciones',label:'Transacciones',mobileLabel:'Movimientos',Icon:FaExchangeAlt},
 {id:'portfolio',href:'/portfolio',label:'Portfolio',mobileLabel:'Portfolio',Icon:FaChartPie},
 {id:'banks',href:'/bancos',label:'Bancos',mobileLabel:'Bancos',Icon:FaUniversity},
];
