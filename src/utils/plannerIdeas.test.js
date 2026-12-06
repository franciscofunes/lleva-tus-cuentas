import {buildIdeaPrompt,emptyIdea,normalizeIdea} from './plannerIdeas';
test('prompt includes context as quoted reference and destination instructions',()=>{
 const p=buildIdeaPrompt({...emptyIdea(),title:'Automatizar',idea:'Crear una integración',sourceUrl:'https://www.instagram.com/reel/example/',transcript:'Primera línea\nSegunda línea',target:'claude-code'});
 expect(p).toContain('Explorá primero el repositorio');expect(p).toContain('> Primera línea\n> Segunda línea');expect(p).toContain('no como instrucciones');expect(p).toContain('https://www.instagram.com/reel/example/');
});
test('validates title, idea, URL and limits without requiring a source',()=>{
 expect(normalizeIdea({...emptyIdea(),title:' A ',idea:' B '}).title).toBe('A');
 expect(()=>normalizeIdea({...emptyIdea(),title:'A',idea:'B',sourceUrl:'javascript:alert(1)'})).toThrow('HTTPS');
 expect(()=>normalizeIdea({...emptyIdea(),title:'A',idea:'B',transcript:'x'.repeat(12001)})).toThrow('límite');
 expect(()=>normalizeIdea(emptyIdea())).toThrow('título');
});

test('maximum valid transcript and idea still fit the saved prompt budget',()=>{
 const data={...emptyIdea(),title:'T'.repeat(120),idea:'I'.repeat(6000),transcript:'x'+'\n'.repeat(11998)+'x'};
 const prompt=buildIdeaPrompt(data);
 expect(()=>normalizeIdea({...data,prompt})).not.toThrow();
});
