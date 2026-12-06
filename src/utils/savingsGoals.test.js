import { buildMonthlyGoalFlow, savingsGoalProgress } from './savingsGoals';
const today='2026-12-05';
const categories=[{name:'Sueldo',isExpense:false},{name:'Comida',isExpense:true}];
const row=(category,amount,transactionCurrency,selectedDate=today,extra={})=>({category,amount,transactionCurrency,selectedDate,...extra});
test('uses the same native currency movement as Transactions without converting or counting future days',()=>{
 const flow=buildMonthlyGoalFlow([row('Sueldo',5500,'USD'),row('Venta divisas',1500000,'ARS',today,{currencyQuantity:1000}),row('Comida',100,'USD'),row('Comida',500000,'ARS'),row('Sueldo',9000,'USD','2026-12-20')],categories,today);
 expect(flow.byCurrency).toEqual({USD:440000,ARS:100000000});
});
test('no records, incomplete data and negative flow cannot become false savings',()=>{
 expect(buildMonthlyGoalFlow([],categories,today).byCurrency.USD).toBeNull();
 expect(buildMonthlyGoalFlow([row('Unknown',20,'USD')],categories,today).status).toBe('incomplete');
 const goal={goalMode:'monthlyFlow',targetCents:400000,currency:'USD',date:'2028-01-01',savedCents:100};
 const flow=buildMonthlyGoalFlow([row('Comida',50,'USD')],categories,today);
 expect(savingsGoalProgress(goal,flow,today)).toMatchObject({currentCents:-5000,percent:0,remainingCents:405000});
 expect(savingsGoalProgress({...goal,date:'2026-11-30'},flow,today).currentCents).toBeNull();
 expect(savingsGoalProgress({...goal,goalMode:undefined},flow,today).currentCents).toBe(100);
});
