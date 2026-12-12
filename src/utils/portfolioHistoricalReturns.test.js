import {calculateXirr,buildPositionHistoricalReturns,compareHistoricalBenchmark} from './portfolioHistoricalReturns';
const position={id:'a',currency:'USD',category:'Cuenta remunerada',balance:1100};
const start='2025-01-01T12:00:00Z',end='2026-01-01T12:00:00Z';
const row=(date,balance,changeType,observedEarning,extra={})=>({positionId:'a',currency:'USD',capturedAt:new Date(date),balance,changeType,observedEarning,...extra});
test('a full year with no external flows produces the same 10% XIRR and TWR',()=>{
 const r=buildPositionHistoricalReturns(position,[row(start,1000),row(end,1100,'earning',100,{confirmedEarning:100})]);
 expect(r.xirr.valuePct).toBeCloseTo(10);
 expect(r.twr.valuePct).toBeCloseTo(10);
 expect(r.annualizedTwr.valuePct).toBeCloseTo(10);
 expect(r.periodGain).toBe(100);
 expect(r.durationDays).toBe(365);
 expect(compareHistoricalBenchmark(r,4)).toMatchObject({currency:'USD',durationDays:365});
 expect(compareHistoricalBenchmark(r,4).differencePercentagePoints).toBeCloseTo(6);
});
test('pure deposits and withdrawals do not become TWR gains',()=>{
 const p={...position,balance:1800};
 const rows=[row(start,1000),row('2025-04-01',1100,'earning',100,{confirmedEarning:100}),row('2025-07-01',2100,'deposit',1000,{cashFlow:1000}),row('2025-10-01',2300,'earning',200,{confirmedEarning:200}),row(end,1800,'withdrawal',-500,{cashFlow:-500})];
 const r=buildPositionHistoricalReturns(p,rows);
 expect(r.twr.valuePct).toBeCloseTo((1.1*2300/2100-1)*100);
 expect(r.periodGain).toBe(300);
 expect(r.capitalFlowCount).toBe(2);
 expect(r.xirr.status).toBe('available');
});
test('mixed flow permits dated XIRR when unique, but TWR is withheld',()=>{
 const p={...position,balance:1510};
 const r=buildPositionHistoricalReturns(p,[row(start,1000),row('2025-07-01',1510,'mixed',510,{cashFlow:500,confirmedEarning:10}),row(end,1510,'earning',0,{confirmedEarning:0})]);
 expect(r.xirr.status).toBe('available');
 expect(r.twr).toMatchObject({valuePct:null,reason:'mixed_flow_timing_unknown'});
 expect(r.mixedFlowCount).toBe(1);
 expect(compareHistoricalBenchmark(r,4)).toBeNull();
});
test('inconsistent or insufficient history never yields a rate',()=>{
 const inconsistent=buildPositionHistoricalReturns(position,[row(start,1000),row(end,1100,'unclassified',100)]);
 expect(inconsistent.xirr.valuePct).toBeNull();
 expect(inconsistent.twr.valuePct).toBeNull();
 expect(buildPositionHistoricalReturns(position,[row(start,1000)]).periodGain).toBeNull();
});
test('XIRR rejects potentially multiple roots and same-day-only cashflows',()=>{
 expect(calculateXirr([{date:start,amount:-100},{date:'2026-01-01',amount:230},{date:'2027-01-01',amount:-132}])).toMatchObject({reason:'ambiguous_cashflows',valuePct:null});
 expect(calculateXirr([{date:start,amount:-100},{date:'2025-01-01T23:00:00Z',amount:110}]).valuePct).toBeNull();
 expect(calculateXirr([{date:start,amount:-100},{date:end,amount:90}]).valuePct).toBeCloseTo(-10);
});
test('fund valuation losses with fixed units produce a negative return',()=>{
 const p={...position,category:'FCI',trackingMode:'NAV',balance:900};
 const r=buildPositionHistoricalReturns(p,[row(start,1000,undefined,undefined,{shares:100,nav:10}),row(end,900,'valuation',-100,{shares:100,nav:9})]);
 expect(r.twr.valuePct).toBeCloseTo(-10);
 expect(r.xirr.valuePct).toBeCloseTo(-10);
});
test('zero opening periods and short annualization are explicit',()=>{
 const p={...position,balance:110};
 const r=buildPositionHistoricalReturns(p,[row(start,0),row('2025-01-02',100,'deposit',100),row('2025-01-31',110,'earning',10,{confirmedEarning:10})]);
 expect(r.shortPeriod).toBe(true);
 expect(r.twr.reason).toBe('zero_opening_subperiod');
 expect(r.xirr.status).toBe('available');
 expect(r.durationDays).toBe(30);
});
