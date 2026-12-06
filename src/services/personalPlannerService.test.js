import {setPlannerPriority} from './personalPlannerService';
import {auth,firestore} from '../shared/config/firebase/firebase.config';
const mockSet=jest.fn(),mockDoc=jest.fn(()=>({set:mockSet}));
jest.mock('firebase/compat/app',()=>({__esModule:true,default:{firestore:{FieldValue:{arrayUnion:id=>({union:id}),arrayRemove:id=>({remove:id})}}}}));
jest.mock('../shared/config/firebase/firebase.config',()=>({
 auth:{currentUser:{uid:'qa'}},
 firestore:{collection:jest.fn(()=>({doc:jest.fn(()=>({collection:jest.fn(()=>({doc:(...args)=>mockDoc(...args)}))}))})),runTransaction:jest.fn()}
}));
const day='2026-12-05',ids=['a','b','c','d'];
// CRA enables resetMocks; recreate every mock implementation for each test.
beforeEach(()=>{
 jest.resetAllMocks();
 auth.currentUser={uid:'qa'};
 mockSet.mockResolvedValue(undefined);
 mockDoc.mockReturnValue({set:mockSet});
 firestore.collection.mockImplementation(name=>{
  if(name!=='users')throw Error('Unexpected root collection: '+name);
  return {doc:uid=>{
   if(uid!=='qa')throw Error('Unexpected owner');
   return {collection:name=>{
    if(name!=='plannerDays')throw Error('Unexpected collection: '+name);
    return {doc:mockDoc};
   }};
  }};
 });
});
test('normal priority add writes only a merged atomic array transform without transaction or item lookup',async()=>{
 await setPlannerPriority('qa',day,'a',ids,true,[]);
 expect(firestore.collection).toHaveBeenCalledWith('users');
 expect(mockDoc).toHaveBeenCalledTimes(1);expect(mockDoc).toHaveBeenCalledWith(day);
 expect(mockSet).toHaveBeenCalledWith({priorities:{union:'a'}},{merge:true});
 expect(firestore.runTransaction).not.toHaveBeenCalled();
});
test('remove is atomic, no-op skips writes, fourth item and unauthorized user are rejected',async()=>{
 await setPlannerPriority('qa',day,'a',ids,false,['a','b']);
 expect(mockSet).toHaveBeenCalledWith({priorities:{remove:'a'}},{merge:true});
 mockSet.mockClear();
 await setPlannerPriority('qa',day,'a',ids,true,['a']);
 await expect(setPlannerPriority('qa',day,'d',ids,true,['a','b','c'])).rejects.toThrow('tres prioridades');
 await expect(setPlannerPriority('other',day,'a',ids,true,[])).rejects.toThrow('Sesión inválida');
 expect(mockSet).not.toHaveBeenCalled();
});
test('only full stale lists require one document read and preserve concurrent priorities',async()=>{
 const tx={get:jest.fn().mockResolvedValue({data:()=>({priorities:['old','b','c']})}),set:jest.fn()};
 firestore.runTransaction.mockImplementationOnce(fn=>fn(tx));
 await setPlannerPriority('qa',day,'a',ids,true,['old','b','d']);
 expect(tx.get).toHaveBeenCalledTimes(1);
 expect(tx.set).toHaveBeenCalledWith(expect.anything(),{priorities:['b','c','a']},{merge:true});
 expect(mockSet).not.toHaveBeenCalled();
});
test('server quota and rule rejection propagate without custom retries or optimistic success',async()=>{
 for(const code of ['resource-exhausted','permission-denied']){
  mockSet.mockRejectedValueOnce({code});
  await expect(setPlannerPriority('qa',day,'a',ids,true,[])).rejects.toEqual({code});
 }
 expect(mockSet).toHaveBeenCalledTimes(2);expect(firestore.runTransaction).not.toHaveBeenCalled();
});
