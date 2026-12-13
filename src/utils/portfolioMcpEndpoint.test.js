import {portfolioMcpEndpoint} from './portfolioMcpEndpoint';
const fixture={REACT_APP_PROJECT_ID:'ltc-staging-fixture',REACT_APP_MCP_STAGING_FIREBASE_PROJECT:'ltc-staging-fixture',REACT_APP_MCP_STAGING_LTC_ORIGIN:'https://ltc-staging.example',REACT_APP_MCP_STAGING_LITA_ORIGIN:'https://lita-staging.example'};
test('production project uses only the fixed production Lita endpoint',()=>{
 expect(portfolioMcpEndpoint({REACT_APP_PROJECT_ID:'lleva-tus-cuentas'},'https://llevatuscuentas.vercel.app')).toBe('https://holalita.vercel.app');
 expect(()=>portfolioMcpEndpoint({...fixture,REACT_APP_PROJECT_ID:'lleva-tus-cuentas'},'https://ltc-staging.example')).toThrow();
});
test('staging routing requires matching fixture project and exact browser origin',()=>{
 expect(portfolioMcpEndpoint(fixture,'https://ltc-staging.example')).toBe('https://lita-staging.example');
 expect(()=>portfolioMcpEndpoint(fixture,'https://other.example')).toThrow();
 for(const patch of [{REACT_APP_PROJECT_ID:'different-project'},{REACT_APP_MCP_STAGING_LITA_ORIGIN:'https://holalita.vercel.app'},{REACT_APP_MCP_STAGING_LITA_ORIGIN:'https://lita-staging.example/path'},{REACT_APP_MCP_STAGING_LITA_ORIGIN:'http://lita-staging.example'},{REACT_APP_MCP_STAGING_LITA_ORIGIN:undefined},{REACT_APP_MCP_STAGING_LTC_ORIGIN:'https://llevatuscuentas.vercel.app'}])expect(()=>portfolioMcpEndpoint({...fixture,...patch},'https://ltc-staging.example')).toThrow();
});
