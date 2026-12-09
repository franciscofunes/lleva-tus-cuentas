import {buildBulkCloseRows,bulkCurrencyTotals,sameBulkCloseRow} from './portfolioBulkClose';
jest.mock('../services/portfolioService',()=>({isCompletedPortfolioMonth:(month,today)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(month)&&month<`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`}));
const today=new Date(2026,11,8),positions=[{id:'a',name:'USD',currency:'USD'},{id:'b',name:'ARS',currency:'ARS'},{id:'f',category:'FCI',currency:'USD'}];
const row=(id,positionId,month,changeType,confirmedEarning)=>({id,positionId,capturedAt:new Date(2026,month-1,10),changeType,confirmedEarning});
test('only completed verified earnings; never capital, current month or FCI; totals by currency',()=>{
 const snapshots=[row('1','a',11,'earning',5),row('2','a',11,'deposit',100),row('3','a',11,'earning',-2),row('4','b',10,'earning',20),row('5','a',12,'earning',7),row('6','f',11,'earning',100)];
 const rows=buildBulkCloseRows({positions,snapshots},today);
 expect(rows.map(r=>[r.id,r.amount])).toEqual([['a_2026-11',3],['b_2026-10',20]]);
 expect(bulkCurrencyTotals(rows)).toEqual({USD:3,ARS:20});
 const changed=buildBulkCloseRows({positions,snapshots:[...snapshots,row('7','a',11,'earning',1)]},today);
 expect(sameBulkCloseRow(rows[0],changed[0])).toBe(false);
});
test('saved closes are not overwritten, only positive unregistered closes are offered for registration',()=>{
 const snapshots=[row('1','a',11,'earning',5),row('2','b',10,'earning',20)];
 const reconciliations=[{id:'a_2026-11',positionId:'a',month:'2026-11',amount:5,currency:'USD',transactionId:null},{id:'b_2026-10',positionId:'b',month:'2026-10',amount:20,currency:'ARS',transactionId:'already'}];
 expect(buildBulkCloseRows({positions,snapshots,reconciliations},today).map(r=>[r.id,r.status])).toEqual([['a_2026-11','register']]);
});
