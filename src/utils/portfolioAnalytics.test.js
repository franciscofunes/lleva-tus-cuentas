import { normalizePortfolioRate,projectPortfolioPosition,classifyPortfolioLiquidity,buildPortfolioAnalytics } from './portfolioAnalytics';
const now=new Date('2026-12-11T12:00:00Z');
const account={id:'a',institution:'Example',category:'Cuenta remunerada',currency:'USD',balance:10000,annualRate:6,rateType:'TNA',trackingMode:'DAILY_RATE',liquidity:'Inmediata',maxInterestBearingBalance:'Sin tope',fees:0};
test('TNA simple and effective annual rates have distinct monthly interest',()=>{
 expect(projectPortfolioPosition(account,365,now).grossInterest).toBeCloseTo(600);
 expect(projectPortfolioPosition(account,365/12,now).grossInterest).toBeCloseTo(50);
 expect(projectPortfolioPosition({...account,rateType:'TEA'},365/12,now).grossInterest).toBeCloseTo(10000*(Math.pow(1.06,1/12)-1));
 expect(projectPortfolioPosition({...account,rateType:'APY'},365,now).grossInterest).toBeCloseTo(600);
});
test('explicit day basis differs from assumed basis and ambiguous basis blocks projections',()=>{
 expect(normalizePortfolioRate(account)).toMatchObject({method:'simple_no_reinvestment',dayBasis:365,assumedDayBasis:true});
 expect(projectPortfolioPosition({...account,interestCalculationBasis:'Base 360 días'},30,now).grossInterest).toBeCloseTo(50);
 expect(projectPortfolioPosition({...account,interestCalculationBasis:'360 / 365'},365,now).grossInterest).toBeNull();
});
test('caps limit eligible balance and unknown cap is explicitly flagged',()=>{
 const capped=projectPortfolioPosition({...account,maxInterestBearingBalance:2000},365,now);
 expect(capped).toMatchObject({eligibleBalance:2000,grossInterest:120});
 expect(capped.warnings).toContain('cap_limits_eligible_balance');
 expect(projectPortfolioPosition({...account,maxInterestBearingBalance:''},365,now).warnings).toContain('unknown_cap_assumed_uncapped');
});
test('fixed deposit stops at maturity and uses principal instead of a changed valuation',()=>{
 const p={...account,category:'Plazo fijo',trackingMode:'MATURITY',principal:9000,maturityDate:'2027-01-10'};
 const r=projectPortfolioPosition(p,365,now);
 expect(r.daysApplied).toBe(30);
 expect(r.grossInterest).toBeCloseTo(9000*0.06*30/365);
 expect(r.warnings).toContain('stops_at_maturity_no_renewal');
 expect(projectPortfolioPosition({...p,maturityDate:'2026-12-10'},365,now).grossInterest).toBeNull();
 expect(projectPortfolioPosition({...p,principal:''},365,now).grossInterest).toBeNull();
 expect(classifyPortfolioLiquidity(p,now)).toEqual({bucket:'at_maturity',daysToMaturity:30});
});
test('TIR, variable, historical, NAV and missing rates never become zero or contractual interest',()=>{
 for(const p of [{...account,rateType:'TIR'},{...account,rateType:'VARIABLE'},{...account,rateType:'HISTORICAL'},{...account,category:'FCI'},{...account,trackingMode:'NAV'},{...account,annualRate:''},{...account,rateType:''},{...account,balance:''}])expect(projectPortfolioPosition(p,365,now).grossInterest).toBeNull();
 expect(projectPortfolioPosition({...account,category:'Cash',annualRate:0},365,now).grossInterest).toBe(0);
});
test('currency grouping and coverage do not silently assume a rate or balance',()=>{
 const result=buildPortfolioAnalytics([account,{...account,id:'b',institution:' example ',balance:5000,category:'FCI'},{...account,id:'c',institution:'Other',currency:'ARS',balance:100000},{...account,id:'d',institution:'Other',balance:''},{...account,id:'e',currency:'',balance:100}],[],now);
 const usd=result.currencies.find(x=>x.currency==='USD');
 expect(usd).toMatchObject({balance:15000,positionCount:3,knownBalanceCount:2,projectedPositionCount:1,annualGrossInterest:600,largestInstitutionSharePct:null,hhi:null});
 expect(usd.projectedBalanceCoveragePct).toBeCloseTo(10000/15000*100);
 expect(usd.concentration).toHaveLength(1);
 expect(usd.coveredBalanceAnnualYieldPct).toBeCloseTo(6);
 expect(result.currencies.find(x=>x.currency==='ARS').balance).toBe(100000);
 expect(result.unallocatedCurrencyCount).toBe(1);
});
test('concentration HHI, unknown liquidity, freshness and fee provenance',()=>{
 const result=buildPortfolioAnalytics([{...account,fees:10,rateVerifiedAt:'2026-10-01',lastVerifiedAt:'2026-12-10'},{...account,id:'b',institution:'Other',balance:10000,liquidity:'variable'}],[],now);
 expect(result.currencies[0]).toMatchObject({largestInstitutionSharePct:50,hhi:5000,immediateLiquidityPct:50,liquidityBalances:{immediate:10000,unknown:10000}});
 expect(result.positions[0].issues).toEqual(expect.arrayContaining(['fee_period_unknown','rate_verification_stale','insufficient_history']));
 expect(result.positions[1].issues).toContain('unknown_liquidity');
});
test('period gains remain historical and independent of scenario interest',()=>{
 const p={...account,balance:9500.45};
 const rows=[{id:'1',positionId:'a',currency:'USD',capturedAt:new Date('2026-11-01T12:00:00Z'),balance:10000},{id:'2',positionId:'a',currency:'USD',capturedAt:new Date('2026-11-02T12:00:00Z'),balance:9500.45,observedEarning:-499.55,changeType:'mixed',cashFlow:-500,confirmedEarning:0.45}];
 const x=buildPortfolioAnalytics([p],rows,now).positions[0];
 expect(x.periodGain).toBeCloseTo(0.45);
 expect(x.annual.grossInterest).toBeCloseTo(9500.45*0.06);
});
