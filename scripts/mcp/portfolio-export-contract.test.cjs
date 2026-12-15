'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {prepareContext,callTool}=require('./portfolio-context.cjs');
const names=['portfolioAiContext','portfolioPublishedReturns','portfolioAnalytics','portfolioMovement','portfolioReconciliation','portfolioHistoricalReturns'];
test('real LTC exporter interoperates with local MCP under every scope combination',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ltc-export-contract-'));
 try{
  for(const n of names){
   const s=fs.readFileSync(path.join(__dirname,'../../src/utils',n+'.js'),'utf8');
   fs.writeFileSync(path.join(dir,n+'.mjs'),s.replace(/(from\s+['"]\.\/)(portfolio[A-Za-z]+)(['"])/g,'$1$2.mjs$3'));
  }
  const {buildPortfolioAiContext,serializePortfolioAiContext}=await import(pathToFileURL(path.join(dir,'portfolioAiContext.mjs')).href);
  const now=new Date('2026-12-13T00:00:00Z');
  const p={id:'PRIVATE-ID',name:'PRIVATE-NAME',institution:'PRIVATE-BANK',currency:'USD',category:'Cuenta remunerada',trackingMode:'DAILY_RATE',balance:1100,annualRate:4,rateType:'TNA',liquidity:'Inmediata',interestCalculationBasis:'365',maxInterestBearingBalance:'Sin tope',notes:'PRIVATE-NOTE',infoUrl:'https://example.com/private'};
  const rows=[{id:'PRIVATE-ROW-1',positionId:p.id,currency:'USD',capturedAt:'2025-12-13T00:00:00Z',balance:1000,changeType:'deposit',cashFlow:1000,observedEarning:1000},{id:'PRIVATE-ROW-2',positionId:p.id,currency:'USD',capturedAt:now.toISOString(),balance:1100,changeType:'earning',confirmedEarning:100,observedEarning:100}];
  for(const exportAmounts of [false,true])for(const exportNames of [false,true])for(const exportHistory of ['none','all']){
   const raw=JSON.parse(serializePortfolioAiContext(buildPortfolioAiContext([p],rows,{includeAmounts:exportAmounts,includeNames:exportNames,includeSources:exportNames,history:exportHistory},now)));
   for(const amounts of [false,true])for(const names of [false,true])for(const history of [false,true]){
    const c=prepareContext(raw,{amounts,names,history}),a=amounts&&exportAmounts,n=names&&exportNames,h=history&&exportHistory==='all';
    const detail=callTool(c,'portfolio_position',{assetId:'asset-001'}).data;
    const analytics=callTool(c,'portfolio_analytics',{currency:'USD'}).data;
    assert.equal(detail.balance,a?1100:null);assert.equal(detail.name,n?p.name:undefined);
    assert.equal(detail.annualRatePct,4);assert.equal(detail.reconciliation.periodGain,a?100:null);
    assert.equal(detail.historicalReturns.xirr.valuePct,a?raw.positions[0].historicalReturns.xirr.valuePct:null);
    assert.equal(analytics.annualGrossInterest,a?44:null);
    assert.equal(analytics.positions.items[0].rateMethod,'simple_no_reinvestment');
    if(h)assert.equal(callTool(c,'portfolio_history',{assetId:'asset-001'}).data.items[1].balance,a?1100:null);
    else assert.throws(()=>callTool(c,'portfolio_history',{assetId:'asset-001'}),/not granted/);
    assert.doesNotMatch(JSON.stringify(c),/PRIVATE-ID|PRIVATE-ROW|PRIVATE-NOTE|https:\/\//);
   }
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
