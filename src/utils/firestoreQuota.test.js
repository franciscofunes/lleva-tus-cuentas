import {isFirestoreQuotaError,plannerErrorMessage} from './firestoreQuota';
test.each([{code:'resource-exhausted'},{code:'firestore/resource-exhausted'},{status:429},{message:'Server responded with status 429'}])('quota errors are actionable: %j',e=>{expect(isFirestoreQuotaError(e)).toBe(true);expect(plannerErrorMessage(e)).toContain('Tus cambios no se confirmaron');});
test('permission errors remain distinct',()=>expect(isFirestoreQuotaError({code:'permission-denied'})).toBe(false));
