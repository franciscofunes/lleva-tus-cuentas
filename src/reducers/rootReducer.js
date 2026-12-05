import { authReducer } from "../reducers/authReducer";
import { databaseReducer } from "../reducers/databaseReducer";
import { combineReducers } from "redux";

const combinedReducer = combineReducers({
  database: databaseReducer,
  auth: authReducer,
});

// Clear private Redux snapshots on logout and account changes (including
// Firebase cross-tab auth events). The explicit lock also reloads the page.
export default function rootReducer(state,action){
 const prior=state?.auth?.user?.uid||null;
 const nextUid=action.type==='SET_USER'?action.payload?.uid:['LOG_IN','LOG_IN_GOOGLE','SIGN_UP'].includes(action.type)?action.res?.user?.uid:prior;
 const changed=action.type==='LOG_OUT'||prior!==(nextUid||null);
 if(changed&&state)state={...state,database:undefined};
 return combinedReducer(state,action);
}
