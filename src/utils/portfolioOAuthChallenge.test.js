import {readOAuthChallenge,verifiedOAuthRedirect} from './portfolioOAuthChallenge';
const challenge='a'.repeat(32);
test('only one valid challenge from query or fragment',()=>{
 expect(readOAuthChallenge('', '#login_challenge='+challenge)).toEqual({phase:'login',challenge});
 expect(readOAuthChallenge('?consent_challenge='+challenge)).toEqual({phase:'consent',challenge});
 expect(readOAuthChallenge('?login_challenge='+challenge,'#consent_challenge='+challenge)).toBeNull();
 expect(readOAuthChallenge('?login_challenge=../private')).toBeNull();
});
test('redirect is exact issuer origin and authorization path',()=>{
 const issuer='https://auth.example/';
 expect(verifiedOAuthRedirect({issuer,redirectTo:'https://auth.example/oauth2/auth?login_verifier=abc'})).toContain('login_verifier=abc');
 for(const redirectTo of ['https://evil.example/oauth2/auth','https://auth.example/other','https://user@auth.example/oauth2/auth','javascript:alert(1)'])expect(()=>verifiedOAuthRedirect({issuer,redirectTo})).toThrow();
});
