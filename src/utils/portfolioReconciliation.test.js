import { reconcilePortfolioPeriod } from './portfolioReconciliation';
const position = { id:'p', currency:'USD', balance:1130, realizedEarnings:-300 };
const row = (day,balance,changeType,observedEarning,extra={}) => ({
  id:String(day),positionId:'p',currency:'USD',capturedAt:new Date(Date.UTC(2026,10,day)),balance,
  changeType,observedEarning,...extra,
});
const initial = row(1,1000,'earning',99,{confirmedEarning:99});
const records = [
  initial,row(2,1500,'deposit',500,{cashFlow:500}),
  row(3,1100,'withdrawal',-400,{cashFlow:-400}),
  row(4,1130,'earning',30,{confirmedEarning:30,cashFlow:0}),
];
test('separates capital and earnings, excludes first observation, preserves lifetime field',()=>{
  const result = reconcilePortfolioPeriod(position,[...records].reverse());
  expect(result).toMatchObject({status:'reconciled_recorded_period',deposits:500,withdrawals:400,creditedEarnings:30,periodGain:30,unexplainedChange:0,reportedLifetimeEarnings:-300});
  expect(position.realizedEarnings).toBe(-300);
});
test('does not label an unexplained decrease as a loss',()=>{
  const r=reconcilePortfolioPeriod({...position,balance:900},[initial,row(2,900,'unclassified',-100)]);
  expect(r).toMatchObject({status:'needs_review',periodGain:null,unexplainedChange:-100});
});
test('blocks edited histories, wrong signs, stale position and ambiguous timestamps',()=>{
  const cases=[
    [initial,row(2,1130,'earning',20,{confirmedEarning:20})],
    [initial,row(2,1130,'withdrawal',130)],
    [initial,row(2,1100,'earning',100,{confirmedEarning:100})],
    [initial,row(1,1130,'earning',130,{confirmedEarning:130})],
    [initial,row(2,1130,'earning',130,{confirmedEarning:130,currency:'ARS'})],
    [initial,row(2,1130,'adjustment',130)],
    [initial,row(2,1130,'deposit',130,{cashFlow:0})],
  ];
  cases.forEach(rows=>expect(reconcilePortfolioPeriod(position,rows).periodGain).toBeNull());
});
test('only recognizes NAV valuation when units are unchanged and balance matches NAV',()=>{
  const p={...position,category:'FCI',balance:1100};
  const a=row(1,1000,'valuation',0,{shares:100,nav:10});
  const b=row(2,1100,'valuation',100,{shares:100,nav:11});
  expect(reconcilePortfolioPeriod(p,[a,b])).toMatchObject({periodGain:100,valuationChange:100,creditedEarnings:0});
  expect(reconcilePortfolioPeriod(p,[a,{...b,shares:110,nav:10}]).periodGain).toBeNull();
});
test('missing values are not zero and unrelated rows are ignored',()=>{
  expect(reconcilePortfolioPeriod(position,[initial,{...records[1],positionId:'other'}]).status).toBe('insufficient_history');
  expect(reconcilePortfolioPeriod(position,[initial,row(2,1130,'earning',130)]).periodGain).toBeNull();
});
