import { firestore } from '../shared/config/firebase/firebase.config';
import {
  isCompletedPortfolioMonth,
  reopenPortfolioReconciliation,
  registerReconciliationTransaction,
  savePortfolioReconciliation, verifyPortfolioPosition, updatePortfolioSnapshot, deletePortfolioSnapshot,
} from './portfolioService';

jest.mock('../shared/config/firebase/firebase.config', () => ({
  firestore: { collection: jest.fn(), runTransaction: jest.fn() },
}));

const pathFor = (kind, id) => `users/user-1/${kind}/${id}`;
const reconciliationId = 'position-1_2026-11';
const reconciliation = {
  id: reconciliationId, positionId: 'position-1', month: '2026-11',
};
const reconciliationData = {
  positionId: 'position-1', month: '2026-11', currency: 'USD', amount: 6.12,
  status: 'registered', transactionId: 'return-1',
};
const automaticIncome = {
  importSource: 'portfolio-reconciliation',
  portfolioReconciliationId: reconciliationId,
  portfolioPositionId: 'position-1',
  portfolioPeriod: '2026-11',
  category: 'Ingreso divisas', currencyQuantity: 6.12,
};
let docs;

const collection = (path) => ({
  doc: (id = 'generated-transaction') => {
    const ref = { id, path: `${path}/${id}` };
    ref.collection = (child) => collection(`${ref.path}/${child}`);
    return ref;
  },
});

beforeEach(() => {
  docs = new Map();
  firestore.collection.mockReset();
  firestore.runTransaction.mockReset();
  firestore.collection.mockImplementation((name) => collection(name));
  firestore.runTransaction.mockImplementation(async (callback) => {
    const pending = [];
    const transaction = {
      get: jest.fn(async (ref) => ({
        exists: docs.has(ref.path),
        data: () => docs.get(ref.path),
      })),
      set: jest.fn((ref, value, options) => pending.push(() => {
        docs.set(ref.path, options?.merge ? { ...docs.get(ref.path), ...value } : value);
      })),
      update: jest.fn((ref, value) => pending.push(() => docs.set(ref.path, { ...docs.get(ref.path), ...value }))),
      delete: jest.fn((ref) => pending.push(() => docs.delete(ref.path))),
    };
    const result = await callback(transaction);
    pending.forEach((write) => write());
    return result;
  });
});

test('reopens registered November in one atomic transaction without removing checks or October', async () => {
  docs.set(pathFor('portfolioReconciliations', reconciliationId), { ...reconciliationData });
  docs.set(pathFor('expenses', 'return-1'), { ...automaticIncome });
  docs.set(pathFor('portfolioSnapshots', 'earning-1'), { changeType: 'earning', observedEarning: 6.12 });
  docs.set(pathFor('portfolioReconciliations', 'position-1_2026-10'), { month: '2026-10', transactionId: 'october-1' });
  docs.set(pathFor('expenses', 'october-1'), { category: 'Ingreso divisas', portfolioPeriod: '2026-10' });
  docs.set(pathFor('expenses', 'manual-1'), { category: 'Ingreso divisas', currencyQuantity: 100 });

  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).resolves.toEqual({
    alreadyReopened: false, removedTransaction: true,
  });
  expect(docs.has(pathFor('portfolioReconciliations', reconciliationId))).toBe(false);
  expect(docs.has(pathFor('expenses', 'return-1'))).toBe(false);
  expect(docs.has(pathFor('portfolioSnapshots', 'earning-1'))).toBe(true);
  expect(docs.has(pathFor('portfolioReconciliations', 'position-1_2026-10'))).toBe(true);
  expect(docs.has(pathFor('expenses', 'october-1'))).toBe(true);
  expect(docs.has(pathFor('expenses', 'manual-1'))).toBe(true);
});

test('reopening a pending close only deletes the close and can be retried safely', async () => {
  docs.set(pathFor('portfolioReconciliations', reconciliationId), { ...reconciliationData, transactionId: null });
  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).resolves.toEqual({
    alreadyReopened: false, removedTransaction: false,
  });
  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).resolves.toEqual({
    alreadyReopened: true, removedTransaction: false,
  });
});

test('missing linked transaction does not block reopening a stale registered month', async () => {
  docs.set(pathFor('portfolioReconciliations', reconciliationId), { ...reconciliationData });
  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).resolves.toEqual({
    alreadyReopened: false, removedTransaction: false,
  });
  expect(docs.has(pathFor('portfolioReconciliations', reconciliationId))).toBe(false);
});

test.each([
  { portfolioReconciliationId: 'different-month' },
  { importSource: 'manual' },
  { portfolioPeriod: '2026-10' },
  { currencyQuantity: 99.99 },
  { category: 'Gasto' },
])('rejects modified or unrelated transaction %p, leaving both documents untouched', async (change) => {
  docs.set(pathFor('portfolioReconciliations', reconciliationId), { ...reconciliationData });
  docs.set(pathFor('expenses', 'return-1'), { ...automaticIncome, ...change });
  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).rejects.toThrow(/modificado/);
  expect(docs.has(pathFor('portfolioReconciliations', reconciliationId))).toBe(true);
  expect(docs.has(pathFor('expenses', 'return-1'))).toBe(true);
});

test('rejects stale reconciliation identity rather than touching a different period', async () => {
  docs.set(pathFor('portfolioReconciliations', reconciliationId), { ...reconciliationData, month: '2026-10' });
  await expect(reopenPortfolioReconciliation('user-1', reconciliation)).rejects.toThrow(/cambió/);
  expect(docs.has(pathFor('portfolioReconciliations', reconciliationId))).toBe(true);
});

test('month validation blocks current/future/invalid periods and allows completed months', () => {
  const today = new Date('2026-11-11T12:00:00');
  expect(isCompletedPortfolioMonth('2026-11', today)).toBe(false);
  expect(isCompletedPortfolioMonth('2026-12', today)).toBe(false);
  expect(isCompletedPortfolioMonth('2026-10', today)).toBe(true);
  expect(isCompletedPortfolioMonth('2025-12', today)).toBe(true);
  expect(isCompletedPortfolioMonth('2026-00', today)).toBe(false);
});

test('existing registered close cannot be overwritten by a new close', async () => {
  const id = 'position-1_2026-10';
  const before = { ...reconciliationData, month: '2026-10' };
  docs.set(pathFor('portfolioReconciliations', id), before);
  await expect(savePortfolioReconciliation('user-1', { id: 'position-1', name: 'Example', currency: 'USD' }, '2026-10', [])).rejects.toThrow(/ya está registrado/);
  expect(docs.get(pathFor('portfolioReconciliations', id))).toEqual(before);
});

test('already-registered transaction remains idempotent without another income', async () => {
  const id = 'position-1_2026-10';
  docs.set(pathFor('portfolioReconciliations', id), { ...reconciliationData, month: '2026-10' });
  await expect(registerReconciliationTransaction('user-1', { id })).resolves.toEqual({
    transactionId: 'return-1', alreadyRegistered: true,
  });
  expect(firestore.runTransaction).toHaveBeenCalledTimes(1);
  expect(docs.size).toBe(1);
});

test('bulk create-only does not overwrite an existing pending close',async()=>{
 const id='position-1_2026-10',before={...reconciliationData,month:'2026-10',transactionId:null};
 docs.set(pathFor('portfolioReconciliations',id),before);
 await expect(savePortfolioReconciliation('user-1',{id:'position-1',name:'Example',currency:'USD'},'2026-10',[],{createOnly:true})).rejects.toThrow(/ya existe/);
 expect(docs.get(pathFor('portfolioReconciliations',id))).toEqual(before);
});
test('bulk registration refuses amount changed since review',async()=>{
 const id='position-1_2026-10';
 docs.set(pathFor('portfolioReconciliations',id),{...reconciliationData,month:'2026-10',transactionId:null,amount:12});
 await expect(registerReconciliationTransaction('user-1',{id,...reconciliationData,month:'2026-10'},{requireReviewedAmount:true})).rejects.toThrow(/cambió/);
 expect(docs.size).toBe(1);
});

const positionData = {institution:'Example',name:'Account',category:'Cuenta remunerada',currency:'USD',balance:1000,realizedEarnings:15,trackingMode:'DAILY_RATE',annualRate:3};
const historicalRow = {positionId:'position-1',currency:'USD',capturedAt:new Date('2026-11-15T12:00:00Z'),balance:900,observedEarning:-100,changeType:'earning',confirmedEarning:-100,cashFlow:0,note:'Legacy'};
const pRef=pathFor('portfolioPositions','position-1');
const sRef=pathFor('portfolioSnapshots','old-snapshot');
test('verification writes snapshot and position atomically without turning withdrawals into losses',async()=>{
 docs.set(pRef,{...positionData});
 await verifyPortfolioPosition('user-1',{id:'position-1',...positionData},900,{changeType:'withdrawal'});
 expect(docs.get(pRef)).toMatchObject({balance:900,realizedEarnings:15,lastEarning:0});
 expect(docs.get(pathFor('portfolioSnapshots','generated-transaction'))).toMatchObject({balance:900,observedEarning:-100,cashFlow:-100,confirmedEarning:0});
 expect(firestore.runTransaction).toHaveBeenCalledTimes(1);
});
test('stale verification or invalid sign leaves both documents untouched',async()=>{
 docs.set(pRef,{...positionData});
 await expect(verifyPortfolioPosition('user-1',{id:'position-1',...positionData,balance:999},900,{changeType:'withdrawal'})).rejects.toThrow(/cambió/);
 await expect(verifyPortfolioPosition('user-1',{id:'position-1',...positionData},900,{changeType:'earning'})).rejects.toThrow(/clasificación/);
 expect(docs.size).toBe(1);
 expect(docs.get(pRef)).toEqual(positionData);
});
test('reviewed correction uses stored delta, preserves balance, optionally replaces accumulated total with reason',async()=>{
 docs.set(pRef,{...positionData});docs.set(sRef,{...historicalRow});
 await updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:historicalRow,changeType:'withdrawal',observedEarning:999,note:'Bank statement',correctAccumulated:true,reviewedAccumulated:15,correctedAccumulated:'115',correctionReason:'Statement confirms 115'});
 expect(docs.get(pRef)).toMatchObject({balance:1000,realizedEarnings:115});
 expect(docs.get(sRef)).toMatchObject({balance:900,observedEarning:-100,changeType:'withdrawal',cashFlow:-100,confirmedEarning:0});
 expect(docs.get(sRef).note).toContain('15 → 115 USD');
});
test('note-only edit does not rewrite historical financial fields; reclassification preserves total unless opted in',async()=>{
 docs.set(pRef,{...positionData});docs.set(sRef,{...historicalRow});
 await updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:historicalRow,changeType:'earning',note:'Reviewed'});
 expect(docs.get(sRef)).toMatchObject({confirmedEarning:-100,cashFlow:0,note:'Reviewed'});
 await updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:docs.get(sRef),changeType:'withdrawal',note:'Reviewed'});
 expect(docs.get(pRef)).toEqual(positionData);
 expect(docs.get(sRef)).toMatchObject({confirmedEarning:0,cashFlow:-100});
});
test('saved monthly close blocks financial edits and deletion; stale total blocks correction',async()=>{
 docs.set(pRef,{...positionData});docs.set(sRef,{...historicalRow});
 docs.set(pathFor('portfolioReconciliations',reconciliationId),{...reconciliationData});
 await expect(updatePortfolioSnapshot('user-1','old-snapshot',{changeType:'withdrawal',note:'Review'})).rejects.toThrow(/reabrí/);
 await expect(deletePortfolioSnapshot('user-1','old-snapshot')).rejects.toThrow(/reabrí/);
 docs.delete(pathFor('portfolioReconciliations',reconciliationId));
 await expect(updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:historicalRow,changeType:'withdrawal',correctAccumulated:true,reviewedAccumulated:12,correctedAccumulated:115,correctionReason:'Statement'})).rejects.toThrow(/acumulado cambió/);
 expect(docs.get(sRef)).toEqual(historicalRow);
 expect(docs.get(pRef)).toEqual(positionData);
});

test('mixed withdrawal credits only interest and persists signed capital atomically',async()=>{
 docs.set(pRef,{...positionData});
 await verifyPortfolioPosition('user-1',{id:'position-1',...positionData},500.45,{changeType:'mixed',mixedCashFlow:'-500',mixedInterest:'0.45'});
 expect(docs.get(pRef).balance).toBeCloseTo(500.45);
 expect(docs.get(pRef).realizedEarnings).toBeCloseTo(15.45);
 expect(docs.get(pRef).lastEarning).toBeCloseTo(0.45);
 expect(docs.get(pathFor('portfolioSnapshots','generated-transaction'))).toMatchObject({changeType:'mixed',cashFlow:-500,confirmedEarning:0.45});
});
test('invalid mixed verification does not write any document',async()=>{
 docs.set(pRef,{...positionData});
 await expect(verifyPortfolioPosition('user-1',{id:'position-1',...positionData},500.45,{changeType:'mixed',mixedCashFlow:'-500',mixedInterest:'3'})).rejects.toThrow(/sumen/);
 expect(docs.size).toBe(1);
 expect(docs.get(pRef)).toEqual(positionData);
});
test('reviewed mixed edits use persisted delta and preserve lifetime total unless explicitly corrected',async()=>{
 docs.set(pRef,{...positionData});docs.set(sRef,{...historicalRow});
 await updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:historicalRow,changeType:'mixed',mixedCashFlow:'-100.45',mixedInterest:'0.45',note:'Verified'});
 const row=docs.get(sRef);
 expect(row).toMatchObject({observedEarning:-100,changeType:'mixed',cashFlow:-100.45,confirmedEarning:0.45});
 expect(docs.get(pRef)).toEqual(positionData);
 await updatePortfolioSnapshot('user-1','old-snapshot',{reviewedSnapshot:row,changeType:'mixed',mixedCashFlow:'-101',mixedInterest:'1',note:'New evidence'});
 expect(docs.get(sRef)).toMatchObject({cashFlow:-101,confirmedEarning:1});
});
test('monthly close includes mixed interest only, not net withdrawal',async()=>{
 const position={id:'position-1',...positionData};
 const rows=[{id:'m',changeType:'mixed',observedEarning:-499.55,cashFlow:-500,confirmedEarning:0.45},{id:'e',changeType:'earning',confirmedEarning:2},{id:'w',changeType:'withdrawal',observedEarning:-99},{id:'bad',changeType:'mixed',observedEarning:-50,cashFlow:-50,confirmedEarning:15}];
 await savePortfolioReconciliation('user-1',position,'2020-11',rows);
 expect(docs.get(pathFor('portfolioReconciliations','position-1_2020-11'))).toMatchObject({amount:2.45,snapshotIds:['e','m'],verificationCount:2});
});
