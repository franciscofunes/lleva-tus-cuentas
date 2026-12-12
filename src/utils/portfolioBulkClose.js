import { hasRecordedInterest, recordedInterest } from './portfolioMovement';
import { isCompletedPortfolioMonth } from '../services/portfolioService';

const eligiblePosition = p => p.category !== 'FCI' && p.trackingMode !== 'NAV';
const monthOf = row => {
  if (!row.capturedAt) return '';
  const date = row.capturedAt?.toDate ? row.capturedAt.toDate() : new Date(row.capturedAt);
  return Number.isFinite(date.getTime()) ? `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}` : '';
};
const earningAmount = recordedInterest;

// The same local calendar month and earning-only sum as PortfolioDetail.
// Never derive realized earnings from balances, rates or published NAV returns.
export function buildBulkCloseRows({positions=[], snapshots=[], reconciliations=[]}, today=new Date()) {
  const eligible = new Map(positions.filter(eligiblePosition).map(p=>[p.id,p]));
  const saved = new Map(reconciliations.map(r=>[`${r.positionId}_${r.month}`,r]));
  const groups = new Map();
  for (const row of snapshots) {
    const position=eligible.get(row.positionId),month=monthOf(row);
    if (!position || !isCompletedPortfolioMonth(month,today) || !hasRecordedInterest(row)) continue;
    const id=`${position.id}_${month}`;
    if (!groups.has(id)) groups.set(id,{id,position,month,rows:[]});
    groups.get(id).rows.push(row);
  }
  const result=[];
  for (const group of groups.values()) {
    if (saved.has(group.id)) continue;
    const amount=group.rows.reduce((sum,row)=>sum+earningAmount(row),0);
    if (!Number.isFinite(amount) || group.rows.some(row=>!row.id || !Number.isFinite(earningAmount(row)))) continue;
    result.push({...group,currency:group.position.currency,amount,status:'close',
      signature:JSON.stringify(group.rows.map(row=>[row.id,earningAmount(row)]).sort((a,b)=>a[0].localeCompare(b[0])))});
  }
  for (const [id,r] of saved) {
    const position=eligible.get(r.positionId);
    if (!position || !isCompletedPortfolioMonth(r.month,today) || r.transactionId || !Number.isFinite(Number(r.amount)) || Number(r.amount)<=0) continue;
    if (r.id!==id || r.currency!==position.currency) continue;
    result.push({id,position,month:r.month,currency:r.currency,amount:Number(r.amount),status:'register',reconciliation:r,signature:''});
  }
  return result.sort((a,b)=>b.month.localeCompare(a.month)||String(a.position.name).localeCompare(String(b.position.name))||a.id.localeCompare(b.id));
}
export const sameBulkCloseRow = (a,b) => Boolean(a&&b&&a.id===b.id&&a.status===b.status&&a.currency===b.currency&&a.amount===b.amount&&a.signature===b.signature);
export const bulkCurrencyTotals = rows => rows.reduce((totals,row)=>({...totals,[row.currency]:(totals[row.currency]||0)+row.amount}),{});
