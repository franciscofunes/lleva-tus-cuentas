import {simulatePortfolioScenario,canScenarioTransferFrom} from './portfolioScenario';
const now=new Date('2026-12-12T12:00:00Z');
const a={id:'a',name:'A',institution:'Bank A',category:'Cuenta remunerada',currency:'USD',balance:10000,annualRate:2,rateType:'TNA',trackingMode:'DAILY_RATE',liquidity:'Inmediata',maxInterestBearingBalance:'Sin tope'};
const b={...a,id:'b',name:'B',institution:'Bank B',balance:5000,annualRate:6};
const spec={currency:'USD',mode:'transfer',days:365,sourceId:'a',destinationId:'b',amount:'2000',oneTimeFee:'10',monthlyFee:'2'};
test('same-currency transfer conserves capital except explicit fee and does not mutate positions',()=>{
 const original=[Object.freeze({...a}),Object.freeze({...b})];
 const r=simulatePortfolioScenario(original,spec,now);
 expect(r.ok).toBe(true);
 expect(r.before.balance).toBe(15000);
 expect(r.after.balance).toBe(14990);
 expect(r.before.grossInterest).toBeCloseTo(500);
 expect(r.after.grossInterest).toBeCloseTo(579.4);
 expect(r.costs.totalCost).toBeCloseTo(34);
 expect(r.after.netProjectedBalance).toBeCloseTo(14990+579.4-24);
 expect(r.delta.netEndingBalance).toBeCloseTo(45.4);
 expect(r.changes.map(p=>p.balance)).toEqual([8000,6990]);
 expect(original.map(p=>p.balance)).toEqual([10000,5000]);
});
test('rejects cross-currency, overdraft, same-account and invalid fees',()=>{
 for(const patch of [{destinationId:'ars'},{amount:'10001'},{destinationId:'a'},{amount:'0'},{oneTimeFee:'2000'},{monthlyFee:'-1'},{amount:'1.001'}])
   expect(simulatePortfolioScenario([a,b,{...b,id:'ars',currency:'ARS'}],{...spec,...patch},now).ok).toBe(false);
});
test('does not assume a redemption or early fixed-deposit withdrawal',()=>{
 for(const p of [{...a,category:'FCI',trackingMode:'NAV'},{...a,category:'Plazo fijo',trackingMode:'MATURITY'},{...a,liquidity:'48 hs'}]){
   expect(canScenarioTransferFrom(p,now)).toBe(false);
   expect(simulatePortfolioScenario([p,b],spec,now).ok).toBe(false);
 }
});
test('new investment observes cap and explicit maturity without renewal',()=>{
 const common={...spec,mode:'new',name:'Hypothetical',institution:'Bank C',rate:'10',rateType:'TNA',dayBasis:365,oneTimeFee:'0',monthlyFee:'0'};
 const capped=simulatePortfolioScenario([a,b],{...common,category:'Cuenta remunerada',liquidity:'Inmediata',cap:'1000'},now);
 expect(capped.ok).toBe(true);
 expect(capped.after.grossInterest).toBeCloseTo(560);
 const fixed=simulatePortfolioScenario([a,b],{...common,category:'Plazo fijo',termDays:'90'},now);
 expect(fixed.ok).toBe(true);
 expect(fixed.after.grossInterest).toBeCloseTo(460+2000*0.1*90/365);
 expect(fixed.after.immediateLiquidityPct).toBeCloseTo(13000/15000*100);
 expect(fixed.after.warnings).toContain('stops_at_maturity_no_renewal');
});
test('rate change uses effective rate and charges initial fee once',()=>{
 const r=simulatePortfolioScenario([a,b],{...spec,mode:'rate',rate:'8',rateType:'TEA',oneTimeFee:'100',monthlyFee:'0'},now);
 expect(r.ok).toBe(true);
 expect(r.after.grossInterest).toBeCloseTo(9900*0.08+300);
 expect(r.after.netProjectedBalance).toBeCloseTo(14900+1092);
 expect(r.delta.netEndingBalance).toBeCloseTo(492);
});
test('partial projection never fabricates an aggregate return or ending balance',()=>{
 const r=simulatePortfolioScenario([a,b,{...a,id:'f',category:'FCI',trackingMode:'NAV',balance:1000}],spec,now);
 expect(r.ok).toBe(true);
 expect(r.comparisonComplete).toBe(false);
 expect(r.before.coveragePct).toBeCloseTo(15000/16000*100);
 expect(r.before.projectedBalance).toBeNull();
 expect(r.delta.netEndingBalance).toBeNull();
 expect(r.delta.grossInterest).toBeNull();
 expect(r.after.netGain).toBeNull();
});
test('excludes other currencies and preserves fractional stored balances',()=>{
 const r=simulatePortfolioScenario([{...a,balance:10000.1234},b,{...b,id:'ars',currency:'ARS',balance:2000000}],spec,now);
 expect(r.ok).toBe(true);
 expect(r.before.balance).toBeCloseTo(15000.1234,4);
 expect(r.after.balance).toBeCloseTo(14990.1234,4);
});
