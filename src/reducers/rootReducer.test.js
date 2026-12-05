import rootReducer from './rootReducer';
jest.mock('../shared/config/firebase/firebase.config',()=>({auth:{signOut:jest.fn()}}));
test('logout or a Firebase account switch clears prior private Redux snapshots',()=>{
 const initial=rootReducer(undefined,{type:'SET_USER',payload:{uid:'a'}});
 const privateState=rootReducer(initial,{type:'GOT_DATA',data:[{id:'private'}]});
 expect(rootReducer(privateState,{type:'SET_USER',payload:{uid:'a'}}).database.docs).toEqual([{id:'private'}]);
 expect(rootReducer(privateState,{type:'SET_USER',payload:{uid:'b'}}).database.docs).toBeNull();
 expect(rootReducer(privateState,{type:'SET_USER',payload:null}).database.docs).toBeNull();
});
