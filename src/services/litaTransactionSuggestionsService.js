import { auth } from '../shared/config/firebase/firebase.config';
import { LITA_CHAT_LOCALHOST, LITA_CHAT_VERCEL_URL } from '../shared/constants/urls.const';

export async function requestTransactionSuggestions({ category, currency, fields, uid, signal }) {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) throw new Error('Iniciá sesión para consultar a Lita.');
  const token = await current.getIdToken();
  if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  const base = process.env.NODE_ENV === 'development' ? LITA_CHAT_LOCALHOST : LITA_CHAT_VERCEL_URL;
  const response = await fetch(new URL('/api/ltc/transaction-suggestions', base).toString(), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ category, currency, fields }), cache: 'no-store', signal,
  });
  if (!response.ok) throw new Error('Las sugerencias no están disponibles. Podés seguir manualmente.');
  const payload = await response.json();
  if (auth.currentUser?.uid !== uid || signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  return payload;
}
