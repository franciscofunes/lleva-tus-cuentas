export function isFirestoreQuotaError(error){
 const code=String(error?.code||'').toLowerCase();
 return code==='resource-exhausted'||code==='firestore/resource-exhausted'||code==='429'||Number(error?.status)===429||/\b429\b|resource.exhausted|quota exceeded|too many requests/i.test(String(error?.message||''));
}
export const quotaMessage='Firestore alcanzó un límite de solicitudes (429). Tus cambios no se confirmaron. Evitá reintentos seguidos y volvé a intentar más tarde.';
export function plannerErrorMessage(error,fallback='No se pudo guardar.'){
 return isFirestoreQuotaError(error)?quotaMessage:error?.message||fallback;
}
