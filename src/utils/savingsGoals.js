import { summarizeBimonetaryFlows } from './bimonetarySummary';
import { getTransactionCurrency } from './customCategories';
import { localDay } from './personalPlanner';

export const monthlyGoal = goal => goal?.goalMode === 'monthlyFlow';
export const goalMonth = (today = localDay()) => ({month:today.slice(0,7), from:today.slice(0,7)+'-01', to:today});
export function buildMonthlyGoalFlow(rows, categories, today = localDay()) {
  const period = goalMonth(today);
  const docs = rows.filter(row => row.selectedDate >= period.from && row.selectedDate <= period.to);
  const known = new Set(categories.filter(c => typeof c.isExpense === 'boolean').map(c => c.name));
  const fx = row => /(?:ingreso|compra|venta) divisas/i.test(String(row.category || ''));
  const unclassified = docs.some(row => !fx(row) && !known.has(row.category));
  const flows = summarizeBimonetaryFlows(docs,categories);
  const incomplete = unclassified || flows.unexplainedArsCount > 0 || flows.missingUsdCount > 0;
  const hasArs = docs.some(row => getTransactionCurrency(row) === 'ARS' && !/ingreso divisas/i.test(String(row.category || '')));
  const hasUsd = docs.some(row => fx(row) || getTransactionCurrency(row) === 'USD');
  return {...period, status:incomplete?'incomplete':'ready', byCurrency:{
    ARS:hasArs&&!incomplete?Math.round(flows.knownArsNet*100):null,
    USD:hasUsd&&!incomplete?Math.round(flows.knownUsdMovement*100):null,
  }};
}
export function savingsGoalProgress(goal, flow, today = localDay()) {
  const automatic = monthlyGoal(goal);
  const expired = automatic && goal.date < today;
  const value = automatic ? (expired || flow?.status !== 'ready' || flow.month !== today.slice(0,7) ? null : flow.byCurrency?.[goal.currency] ?? null) : goal.savedCents;
  const currentCents = Number.isSafeInteger(value) ? value : null;
  const targetCents = goal.targetCents;
  const percent = currentCents === null || !(targetCents > 0) ? null : Math.max(0,Math.round(currentCents/targetCents*100));
  return {automatic,expired,currentCents,targetCents,percent,remainingCents:currentCents===null?null:Math.max(0,targetCents-currentCents)};
}
export const goalMoney = (cents,currency) => new Intl.NumberFormat('es-AR',{style:'currency',currency}).format(cents/100);
