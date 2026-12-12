import {buildPortfolioAiContext,buildPortfolioAiMarkdown,serializePortfolioAiContext,AI_CONTEXT_VERSION} from './portfolioAiContext';

const now=new Date('2026-12-11T12:00:00Z');
const p={id:'private-doc-123',institution:'Example Bank',name:'Example fund',category:'FCI',currency:'USD',trackingMode:'NAV',balance:1000,principal:900,annualRate:0,fees:'',realizedEarnings:100,shares:100,nav:10,navDate:'2026-12-10',sourceUrl:'https://example.com/fund?token=SECRET#private',infoUrl:'https://user:password@example.com/secret',cbu:'private-cbu',accountNumber:'private-account',depositContractNumber:'private-contract',notes:'private-note',accountHolder:'private-holder',monthlyReturns:{jan:0,feb:'',mar:1.25,privateKey:'SECRET'},fundComposition:{corporateUsd:70,liquidity:30,privateKey:'SECRET'}};
const snapshots=[
 {id:'private-snapshot',positionId:p.id,currency:'USD',capturedAt:new Date('2026-12-01T12:00:00Z'),balance:1000,nav:10,shares:100,note:'private-snapshot-note'},
 {positionId:p.id,currency:'USD',capturedAt:new Date('2026-06-01T12:00:00Z'),balance:900,nav:9,shares:100},
 {positionId:'orphan-id',currency:'ARS',balance:999,notes:'orphan-secret'},
];
test('defaults protect amounts and names and do not export raw identifiers or notes',()=>{
 const result=buildPortfolioAiContext([p],snapshots,{},now);
 expect(result.schemaVersion).toBe(AI_CONTEXT_VERSION);
 expect(result.privacy).toMatchObject({amountsIncluded:false,namesIncluded:false,sourceLinksIncluded:false});
 expect(result.positions[0]).toMatchObject({assetId:'asset-001',balance:null,principal:null,annualRatePct:0,reportedLifetimeEarnings:null,fund:{shares:null,nav:10,monthlyReturnsPct:{jan:0,mar:1.25}}});
 expect(result.positions[0]).not.toHaveProperty('institution');
 expect(result.positions[0]).not.toHaveProperty('history');
 expect(result.currencyTotals[0].knownBalanceTotal).toBeNull();
 expect(result.coverage).toMatchObject({storedObservationsForCurrentPositions:2,exportedObservations:0,excludedOrphanObservations:1});
 expect(serializePortfolioAiContext(result)).not.toMatch(/private-|Example Bank|Example fund|SECRET|orphan-id|password/);
});
test('opt-in exports only allowlisted fields and strips sensitive URL components',()=>{
 const result=buildPortfolioAiContext([p],snapshots,{includeAmounts:true,includeNames:true,includeSources:true,history:'90d'},now);
 expect(result.positions[0]).toMatchObject({institution:'Example Bank',balance:1000,feesReported:null,sources:{sourceUrl:'https://example.com/fund',officialInfoUrl:null},fund:{monthlyReturnsPct:{jan:0,mar:1.25}}});
 expect(result.positions[0].history).toHaveLength(1);
 expect(result.coverage.reconciliationUsesAllStoredObservations).toBe(true);
 expect(serializePortfolioAiContext(result)).not.toMatch(/private-|SECRET|password|orphan-id/);
 expect(buildPortfolioAiContext([p],snapshots,{includeSources:true},now).positions[0]).not.toHaveProperty('sources');
});
test('separate native currency totals report missing balance coverage without substituting zero',()=>{
 const result=buildPortfolioAiContext([p,{id:'b',currency:'USD',balance:''},{id:'c',currency:'ARS',balance:4000},{id:'d',currency:'EUR',balance:0}],[],{includeAmounts:true},now);
 expect(result.currencyTotals).toEqual([{currency:'USD',positionCount:2,knownBalanceCount:1,knownBalanceTotal:1000},{currency:'ARS',positionCount:1,knownBalanceCount:1,knownBalanceTotal:4000},{currency:'EUR',positionCount:1,knownBalanceCount:1,knownBalanceTotal:0}]);
 expect(result.positions[1].balance).toBeNull();
});
test('history preserves split flows and nulls; optional sections can be omitted',()=>{
 const result=buildPortfolioAiContext([p],[{positionId:p.id,currency:'USD',capturedAt:{seconds:1796000000},changeType:'mixed',observedEarning:-499.55,cashFlow:-500,confirmedEarning:0.45}],{includeAmounts:true,history:'all',includeFundData:false,includeReconciliation:false},now);
 expect(result.positions[0].history[0]).toMatchObject({changeType:'mixed',observedBalanceChange:-499.55,netCapitalFlow:-500,creditedInterest:0.45,balance:null});
 expect(result.positions[0]).not.toHaveProperty('fund');
 expect(result.positions[0]).not.toHaveProperty('reconciliation');
});
test('Markdown carries the same JSON and guards its fence; optional web instruction is explicit',()=>{
 const context=buildPortfolioAiContext([{...p,name:'backtick ``` name'}],[],{includeNames:true,target:'Claude',purpose:'risk',allowWeb:true},now);
 const md=buildPortfolioAiMarkdown(context);
 const data=md.split('```json\n')[1].split('\n```')[0];
 expect(JSON.parse(data)).toEqual(context);
 expect(context.analysisRequest).toMatchObject({target:'Claude',purpose:'risk',allowWeb:true});
 expect(md).toContain('fuentes oficiales');
});

test('analytics export is allowlisted and excludes derived exposures when amounts are hidden',()=>{
 const position={...p,category:'Cuenta remunerada',trackingMode:'DAILY_RATE',rateType:'TNA',annualRate:6,maxInterestBearingBalance:'Sin tope'};
 const hidden=buildPortfolioAiContext([position],[],{},now);
 expect(hidden.analytics.currencies[0]).toMatchObject({annualGrossInterest:null,largestInstitutionSharePct:null,hhi:null,projectionCoveragePct:null});
 expect(hidden.analytics.positions[0]).toMatchObject({assetId:'asset-001',annualGrossInterest:null,annualEquivalentPct:6});
 expect(serializePortfolioAiContext(hidden)).not.toContain('private-doc-123');
 expect(serializePortfolioAiContext(hidden)).not.toContain('Example Bank');
 const visible=buildPortfolioAiContext([position],[],{includeAmounts:true,includeNames:true},now);
 expect(visible.analytics.currencies[0]).toMatchObject({annualGrossInterest:60,largestInstitutionSharePct:100,hhi:10000});
 expect(buildPortfolioAiContext([position],[],{includeAnalytics:false},now)).not.toHaveProperty('analytics');
});

test('historical metrics require reconciliation and respect amount privacy',()=>{
 const position={...p,category:'Cuenta remunerada',trackingMode:'DAILY_RATE',balance:1100};
 const rows=[{positionId:p.id,currency:'USD',capturedAt:new Date('2025-01-01'),balance:1000},{positionId:p.id,currency:'USD',capturedAt:new Date('2026-01-01'),balance:1100,changeType:'earning',observedEarning:100,confirmedEarning:100}];
 const visible=buildPortfolioAiContext([position],rows,{includeAmounts:true},now).positions[0].historicalReturns;
 expect(visible.xirr.valuePct).toBeCloseTo(10);
 expect(visible.twr.valuePct).toBeCloseTo(10);
 const hidden=buildPortfolioAiContext([position],rows,{},now).positions[0].historicalReturns;
 expect(hidden.xirr).toEqual({status:'hidden',valuePct:null,reason:null});
 expect(hidden.periodGain).toBeNull();
 expect(buildPortfolioAiContext([position],rows,{includeReconciliation:false},now).positions[0]).not.toHaveProperty('historicalReturns');
});
