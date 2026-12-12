// A mixed snapshot records one signed net capital flow and positive credited
// interest. Neither component may be inferred from an unexplained balance delta.
const amount = value => {
  if (value == null || (typeof value !== 'number' && typeof value !== 'string') || !String(value).trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
export function mixedMovement(deltaValue, flowValue, interestValue) {
  const delta = amount(deltaValue), cashFlow = amount(flowValue), confirmedEarning = amount(interestValue);
  if (delta === null || cashFlow === null || confirmedEarning === null || cashFlow === 0 || confirmedEarning <= 0
      || Math.abs(delta - cashFlow - confirmedEarning) > 0.005000001) return null;
  return {cashFlow,confirmedEarning};
}
export const readMixedMovement = row => row?.changeType === 'mixed'
  ? mixedMovement(row.observedEarning,row.cashFlow,row.confirmedEarning) : null;
export const hasRecordedInterest = row => row?.changeType === 'earning' || Boolean(readMixedMovement(row));
export const recordedInterest = row => row?.changeType === 'mixed'
  ? readMixedMovement(row)?.confirmedEarning ?? 0
  : row?.changeType === 'earning' ? Number(row.confirmedEarning ?? row.observedEarning ?? 0) : 0;
export const hasCapitalMovement = row => ['deposit','withdrawal'].includes(row?.changeType) || Boolean(readMixedMovement(row));
