const phases=['login','consent'];
export function readOAuthChallenge(search='',hash=''){
 const sources=[new URLSearchParams(search),new URLSearchParams(hash.replace(/^#/,''))];
 const matches=sources.flatMap(params=>phases.flatMap(phase=>params.getAll(phase+'_challenge').map(challenge=>({phase,challenge}))));
 if(matches.length!==1||!(/^[A-Za-z0-9._~-]{16,4096}$/).test(matches[0].challenge))return null;
 return matches[0];
}
export function verifiedOAuthRedirect(result){
 if(typeof result?.issuer!=='string'||typeof result?.redirectTo!=='string')throw Error('Respuesta de autorización inválida.');
 const issuer=new URL(result.issuer),redirect=new URL(result.redirectTo);
 if(issuer.protocol!=='https:'||redirect.origin!==issuer.origin||redirect.pathname!=='/oauth2/auth'||redirect.username||redirect.password||redirect.hash)throw Error('Destino de autorización inválido.');
 return redirect.href;
}
