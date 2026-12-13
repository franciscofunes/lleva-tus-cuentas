const PROD_PROJECT='lleva-tus-cuentas';
const PROD_LITA='https://holalita.vercel.app';
const PROD_ORIGINS=['https://llevatuscuentas.vercel.app','https://lleva-tus-cuentas.netlify.app',PROD_LITA];
const error=()=>new Error('Integraciones IA: entorno de pruebas no configurado.');
function httpsOrigin(value){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.origin!==value||u.username||u.password||PROD_ORIGINS.includes(value))throw error();return u.origin;}catch{throw error();}
}
export function portfolioMcpEndpoint(env,origin){
 const project=env.REACT_APP_PROJECT_ID;
 // Never redirect a production Firebase session to a configured preview.
 if(project===PROD_PROJECT){
  if(env.REACT_APP_MCP_STAGING_LITA_ORIGIN||env.REACT_APP_MCP_STAGING_LTC_ORIGIN||env.REACT_APP_MCP_STAGING_FIREBASE_PROJECT)throw error();
  return PROD_LITA;
 }
 const fixture=env.REACT_APP_MCP_STAGING_FIREBASE_PROJECT;
 if(!fixture||!fixture.includes('staging')||!(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/).test(fixture)||fixture!==project)throw error();
 const ltc=httpsOrigin(env.REACT_APP_MCP_STAGING_LTC_ORIGIN),lita=httpsOrigin(env.REACT_APP_MCP_STAGING_LITA_ORIGIN);
 if(origin!==ltc||ltc===lita)throw error();
 return lita;
}
export function currentPortfolioMcpEndpoint(){
 return portfolioMcpEndpoint({
  REACT_APP_PROJECT_ID:process.env.REACT_APP_PROJECT_ID,
  REACT_APP_MCP_STAGING_FIREBASE_PROJECT:process.env.REACT_APP_MCP_STAGING_FIREBASE_PROJECT,
  REACT_APP_MCP_STAGING_LTC_ORIGIN:process.env.REACT_APP_MCP_STAGING_LTC_ORIGIN,
  REACT_APP_MCP_STAGING_LITA_ORIGIN:process.env.REACT_APP_MCP_STAGING_LITA_ORIGIN,
 },window.location.origin);
}
