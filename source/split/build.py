import json, re, os, sys, html
D = sys.argv[1]
r = json.load(open(D + '/pages.json')); pp = r['pp']
kind = lambda x: x['cls'].split()[-1]
starts = [(0, 'FM', 'Front matter', 'Title, how to use, guide, contents')]
cnt = {'P1': 0, 'P2': 0, 'P3': 0, 'P4': 0}
part_of = {'Part One': 'P1', 'Part Two': 'P2', 'Chapter': 'P3', 'Part Four': 'P4'}
partname = {'P1': 'Part One', 'P2': 'Part Two', 'P3': 'Part Three', 'P4': 'Part Four'}
for x in pp:
    if kind(x) != 'k-opener': continue
    pk = next(v for k, v in part_of.items() if x['ck'].startswith(k))
    cnt[pk] += 1
    s = x['i']
    while s - 1 > 0 and kind(pp[s - 1]) in ('k-front', 'k-part'): s -= 1
    if pk == 'P1' and cnt[pk] == 1: s = x['i']
    starts.append((s, f'{pk}-{cnt[pk]:02d}', partname[pk], f'{cnt[pk]:02d} {x["h1"]}'))
seen = set()
for x in pp[400:]:
    m = re.search(r'Appendix ([A-Z])</div><h1 class="toc-h">([^<]*)', x['html'])
    if m and m.group(1) not in seen:
        seen.add(m.group(1)); starts.append((x['i'], 'AP-' + m.group(1), 'Back matter', f'Appendix {m.group(1)} · {html.unescape(m.group(2))}'))
    if x['rh'] == 'References' and 'REF' not in seen: seen.add('REF'); starts.append((x['i'], 'REF', 'Back matter', 'References'))
    if x['rh'] == 'Index' and 'IDX' not in seen: seen.add('IDX'); starts.append((x['i'], 'IDX', 'Back matter', 'Index of Key Phrases'))
starts.sort()
# the blank before an appendix start belongs to the previous unit; first appendix starts at 658
extra = '''
html,body{margin:0;padding:0;background:#d9d6cf}body::before{display:none!important}
#printBook{display:flex!important;flex-direction:column;align-items:center;gap:28px;padding:20px 12px 80px}
#printBook .pp{position:relative;width:7in;height:10in;overflow:hidden;background:#fff;box-shadow:0 2px 14px rgba(0,0,0,.18)}
#printBook .pp>.sheet{right:auto;bottom:auto;width:var(--pw);height:var(--ph);transform:scale(var(--pz));transform-origin:0 0;box-shadow:none!important;border-radius:0!important}
.unit-h{font:600 15px/1.4 system-ui,sans-serif;color:#1d3a3c;text-align:center;padding:18px 12px 0}.unit-h span{display:block;font-weight:400;font-size:13px;color:#555}
@media(max-width:700px){#printBook{gap:14px;padding:12px 0 40px}#printBook .pp{zoom:calc(100vw / 7.2in)}}
'''
fonts = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Nunito+Sans:ital,opsz,wght@0,6..12,400;0,6..12,600;0,6..12,700;1,6..12,400&family=Noto+Serif+SC:wght@400;600&family=Noto+Serif+KR:wght@400;600&family=IBM+Plex+Mono:wght@400;500&display=swap">'
os.makedirs(D + '/out', exist_ok=True)
idx = []
for k, (s, code, part, title) in enumerate(starts):
    e = starts[k + 1][0] if k + 1 < len(starts) else len(pp)
    body = ''.join(x['html'] for x in pp[s:e])
    head = f'What Patients Need · {part} · {title}'
    doc = f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WPN {code} · {html.escape(part)} · {html.escape(title)}</title>{fonts}<style>{r["css"]}{extra}</style></head><body><div class="unit-h">{html.escape(head)}<span>Trang PDF {s+1}–{e} ({e-s} trang)</span></div><div id="printBook" class="{r["cls"]}" style="{r["style"]}">{body}</div></body></html>'
    fn = f'wpn-{code.lower()}.html'
    open(D + '/out/' + fn, 'w').write(doc)
    idx.append((code, part, title, s + 1, e, fn, len(doc)))
for i in idx: print(*i)
json.dump(idx, open(D + '/out/index.json', 'w'))
