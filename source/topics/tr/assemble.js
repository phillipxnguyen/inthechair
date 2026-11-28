// Usage: APPJS=<page script> node assemble.js <english.md> <lang> <topicId> <outDir> <mirror parts...>
// Checks that the translated mirror has the same structure as the English topic and writes
// the aligned units document used by the library's translations collection.
const fs=require('fs');const path=require('path');
const src=fs.readFileSync(process.env.APPJS,'utf8');
const pick=n=>{const i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}};
const line=n=>src.match(new RegExp('const '+n+' = .*'))[0];
const {build}=eval('(()=>{'+[line('SPEAKER'),pick('roleOf'),pick('dlgMatch'),pick('parse'),pick('build')].join('\n')+';return {build};})()');
const [en,lang,tid,out,...parts]=process.argv.slice(2);
const E=build({markdown:fs.readFileSync(en,'utf8')});
const M=build({markdown:parts.map(p=>fs.readFileSync(p,'utf8')).join('\n\n')});
const labels=Object.fromEntries(fs.readFileSync(path.join(__dirname,'labels.'+lang+'.tsv'),'utf8').trim().split('\n').map(l=>l.split('\t')));
const errs=[];
const shape=b=>b.t==='ul'||b.t==='ol'?b.t+b.items.length:b.t==='table'?'table'+b.rows.map(r=>r.map(c=>c?1:0).join('')).join('/'):(b.t==='h4'?'h3':b.t);
if(E.secs.length!==M.secs.length)errs.push(`sections: en ${E.secs.map(s=>s.key).join('')} vs tr ${M.secs.map(s=>s.key).join('')}`);
E.secs.forEach((s,si)=>{const m=M.secs[si];if(!m)return;if(m.key!==s.key)errs.push(`section ${si}: key ${s.key} vs ${m.key}`);
  const n=Math.max(s.blocks.length,m.blocks.length);
  for(let i=0;i<n;i++){const a=s.blocks[i],b=m.blocks[i];
    if(!a||!b||shape(a)!==shape(b)||(a.t==='dlg'&&a.who!==b.who)){errs.push(`section ${s.key} block ${i}: en ${a?shape(a)+' '+(a.who||'')+' «'+String(a.say||a.text||(a.items||[])[0]||'').slice(0,70)+'»':'END'} | tr ${b?shape(b)+' '+(b.who||'')+' «'+String(b.say||b.text||(b.items||[])[0]||'').slice(0,40)+'»':'END'}`);break;}}});
if(errs.length){console.log('MISMATCH '+lang+' '+tid+'\n'+errs.join('\n'));process.exit(1);}
const units=M.units.slice();
E.secs.forEach(s=>s.blocks.forEach(b=>{if(b.t==='dlg'){if(!labels[b.who]){errs.push('no label for '+b.who);}units[b.u]=labels[b.who]||b.who;}}));
if(errs.length){console.log(errs.join('\n'));process.exit(1);}
if(units.length!==E.units.length){console.log('unit count',units.length,E.units.length);process.exit(1);}
const same=units.filter((u,i)=>u===E.units[i]&&/[a-z]{4}/.test(u)).length;
fs.writeFileSync(path.join(out,`${tid}-${lang}.json`),JSON.stringify({topic:tid,lang,total:units.length,units,updated:new Date().toISOString()}));
console.log(`OK ${tid}-${lang}: ${units.length} units, ${same} left identical to English`);
