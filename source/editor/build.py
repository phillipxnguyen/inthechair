import json,sys
D=sys.argv[1]
j=json.load(open(D+'raw.json')); out=[]; fol=j['folios']
for x in j['blocks']:
    c=x.get('cls','')
    if x['k']=='x' and (c.startswith('cn < cm') or 'mini-bar' in c or c.startswith('rt < route') or c.startswith('rp < route')): continue
    b={'k':x['k']}; pg=x['page']; f=fol[pg] or ''
    b['pg']=f if f else ('cover' if pg==0 else '')
    for key in ('t','who','ex','cells','src'):
        if x.get(key): b[key]=x[key]
    if x['k']=='toc': b['n']=x.get('pg','')
    if x['k']=='x': b['k']='s'
    if x['k'] in ('h4','h5','h6'): b['k']='h4'
    out.append(b)
for i,b in enumerate(out): b['id']='b%d'%i
json.dump(out,open(D+'book.json','w'),ensure_ascii=False,separators=(',',':'))
d=json.dumps(out,ensure_ascii=False,separators=(',',':'))
open(D+'book.js','w').write('window.BOOK = '+d.replace('</','<\\/')+';\n')
print(len(out), [b['t'] for b in out if b['k']=='s'][:16])
