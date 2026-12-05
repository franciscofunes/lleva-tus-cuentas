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
 const changed=action.type==='LOG_OUT'||(action.type==='SET_USER'&&prior!==(action.payload?.uid||null));
 if(changed&&state)state={...state,database:undefined};
 return combinedReducer(state,action);
}
