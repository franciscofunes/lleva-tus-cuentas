import {mixedMovement,readMixedMovement,recordedInterest,hasRecordedInterest,hasCapitalMovement} from './portfolioMovement';
import {reconcilePortfolioPeriod} from './portfolioReconciliation';
import {summarizeAccountActivity,groupAccountEarnings} from './portfolioAccountActivity';
import {auditPortfolioEarnings} from './portfolioEarningsAudit';
const position={id:'a',currency:'USD',balance:500.45,realizedEarnings:0.45};
const open={id:'start',positionId:'a',currency:'USD',capturedAt:new Date('2026-10-01T12:00:00Z'),balance:1000};
const mixed={id:'m',positionId:'a',currency:'USD',capturedAt:new Date('2026-10-02T12:00:00Z'),balance:500.45,changeType:'mixed',observedEarning:-499.55,cashFlow:-500,confirmedEarning:0.45};
test('explicit capital and interest must reconcile; never infer a missing component',()=>{
 expect(mixedMovement(-499.55,'-500','0.45')).toEqual({cashFlow:-500,confirmedEarning:0.45});
 expect(mixedMovement(100.25,100,0.25)).toEqual({cashFlow:100,confirmedEarning:0.25});
 expect(mixedMovement(0,-0.45,0.45)).not.toBeNull();
 for(const [d,c,i] of [[-499.55,-500,1],[5,0,5],[5,5,0],[5,6,-1],[5,'',5],[5,4,null],[5,true,4],[5,4,Infinity]]) expect(mixedMovement(d,c,i)).toBeNull();
});
test('all analysis consumers separate withdrawals from interest',()=>{
 expect(reconcilePortfolioPeriod(position,[open,mixed])).toMatchObject({status:'reconciled_recorded_period',periodGain:0.45,withdrawals:500,creditedEarnings:0.45});
 expect(summarizeAccountActivity(position,[mixed])).toMatchObject({withdrawals:500,userTaggedEarnings:0.45,earningCount:1,capitalCount:1});
 expect(auditPortfolioEarnings(position,[mixed])).toMatchObject({recordedWithdrawals:-500,userTaggedEarnings:0.45,needsReview:false});
 expect(groupAccountEarnings([mixed])[0].earning).toBeCloseTo(0.45);
 expect(hasRecordedInterest(mixed)).toBe(true);
 expect(hasCapitalMovement(mixed)).toBe(true);
});
test('malformed mixed row does not fall back to net change as interest',()=>{
 const bad={...mixed,confirmedEarning:undefined};
 expect(readMixedMovement(bad)).toBeNull();
 expect(recordedInterest(bad)).toBe(0);
 expect(hasRecordedInterest(bad)).toBe(false);
 expect(reconcilePortfolioPeriod(position,[open,bad]).periodGain).toBeNull();
 expect(auditPortfolioEarnings(position,[bad]).needsReview).toBe(true);
 expect(summarizeAccountActivity(position,[bad]).unclassifiedCount).toBe(1);
});
