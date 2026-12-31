import ts from 'typescript';import fs from 'fs';
const R=new URL('../',import.meta.url).pathname;const src=fs.readFileSync(R+'src/app/words/es.ts','utf8');const have=new Set([...src.matchAll(/^  ("(?:[^"\\]|\\.)*"):/gm)].map(m=>JSON.parse(m[1])));
const flat=s=>s.replace(/\s+/g,' ').trim(),out=new Map();
for(const f of process.argv.slice(2)){const sf=ts.createSourceFile(f,fs.readFileSync(R+f,'utf8'),ts.ScriptTarget.Latest,true,f.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 const add=(s,n)=>{s=flat(s);if(!/\p{L}{2}/u.test(s)||have.has(s))return;if(!/[A-Z“"]/.test(s[0])&&!/ /.test(s))return;if(/^(M\d|[a-z-]+$|#|\/|https?:|var\(|linear|\d)/.test(s)||/^M[\d.]/.test(s))return;out.set(s,f.split('/').pop()+':'+(sf.getLineAndCharacterOfPosition(n.getStart()).line+1))};
 const go=n=>{if(ts.isImportDeclaration(n))return;if(ts.isJsxAttribute(n)&&['className','d','src','type','role','key','id','style','data-app','enterKeyHint','autoComplete','loading'].includes(n.name.text??n.name.getText()))return;
  if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))add(n.text,n);else if(ts.isTemplateExpression(n)){let s=n.head.text;n.templateSpans.forEach((p,i)=>{s+=`{${i}}`+p.literal.text});add(s,n)}else if(ts.isJsxText(n))add(n.text,n);ts.forEachChild(n,go)};go(sf)}
for(const [s,w] of out)console.log(w+'\t'+s);
