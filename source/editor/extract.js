const { chromium } = require('playwright'); const route = (process.env.FONTROUTE ? require(process.env.FONTROUTE) : async () => {}); const fs = require('fs');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); await route(ctx, process.env.FONTDIR);
 const p = await ctx.newPage(); await p.goto('file://' + require('path').resolve(process.argv[2] || '.', 'index.html'));
 await p.waitForFunction(() => window.chairsideBook && window.chairsideBook.ready(), null, { timeout: 120000 }); await p.waitForTimeout(2000);
 await p.evaluate(() => window.chairsideBook.preparePrint()); await p.waitForTimeout(1500);
 const out = await p.evaluate(() => {
   const SEL = 'h1,h2,h3,h4,h5,h6,p,li,.li,.voc,.tcf,.tc,.tpart,.dlg,tr,.gk,.ilb,.kk,.ct,.cs,.cpub,.ced,.stg-t,.cap,figcaption,blockquote,dt,dd,.fn,.ref,.sum,.case,.row2';
   const T = el => el.textContent.replace(/\s+/g, ' ').trim();
   const TH = el => { const g = []; let last = null; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())){ if (n.parentElement.closest('svg')) continue; const t = n.data.replace(/\s+/g, ' '); if (!t.trim()) continue; if (g.length && (n.parentElement === last) || g.length && /^(B|I|EM|STRONG|A)$/.test(n.parentElement.nodeName) || (last && /^(B|I|EM|STRONG|A)$/.test(last.nodeName))) g[g.length - 1] = (g[g.length - 1] || '') + t; else g.push(t); last = n.parentElement; } return g.map(x => x.trim()).filter(Boolean).join(' · '); };
   const pages = [...document.querySelectorAll('#printBook > .pp')]; const blocks = [];
   pages.forEach((pp, pi) => {
     const sheet = pp.querySelector('.sheet'); const kind = (sheet.className.match(/k-(\w+)/) || [])[1] || '';
     const folio = (pp.querySelector('.fo, .folio, .pn') || {}).textContent || '';
     const root = pp.querySelector('.pin') || sheet; const taken = new Set();
     // leaf-level text containers not inside another one
     const cand = [...root.querySelectorAll(SEL)];
     cand.forEach(el => {
       for (let a = el.parentElement; a && a !== root; a = a.parentElement) if (taken.has(a)) return;
       let blk;
       if (el.matches('.dlg')) blk = { k: 'dlg', who: el.querySelector('.who') ? T(el.querySelector('.who')) : '', t: [...el.querySelectorAll('.say p.main')].map(T).join(' '), src: el.dataset.k || '' };
       else if (el.matches('.voc')) blk = { k: 'phrase', t: T(el.querySelector('.term') || el), ex: T(el.querySelector('.ex') || el) };
       else if (el.matches('tr')) blk = { k: 'row', cells: [...el.children].map(T) };
       else if (el.matches('.tc,.tcf')) blk = { k: 'toc', t: T(el.querySelector('.t') || el.firstElementChild || el), pg: T(el.lastElementChild || el) };
       else { const tag = el.tagName.toLowerCase(); blk = { k: /^h\d$/.test(tag) ? tag : el.matches('.tpart') ? 'tpart' : el.matches('.li,li') ? 'li' : 'p', t: /^h\d$/.test(tag) ? TH(el) : T(el), cls: el.className || '' }; }
       taken.add(el);
       if ((blk.t || (blk.cells || []).join('')).trim()) { blk.page = pi; blocks.push(blk); }
     });
     // text not caught by the selectors
     const rest = [], restSet = new Set();
     [...root.querySelectorAll('*')].forEach(e => {
       if (cand.some(c => c === e || c.contains(e))) return;
       for (let a = e.parentElement; a && a !== root; a = a.parentElement) if (restSet.has(a)) return;
       if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return;
       // the outermost element that holds text directly
       let top = e; for (let a = e.parentElement; a && a !== root && !cand.some(c => c === a); a = a.parentElement) if ([...a.childNodes].some(n => n.nodeType === 3 && n.data.trim())) top = a;
       if (restSet.has(top)) return; restSet.add(top); rest.push(top);
     });
     rest.forEach(e => { const t = TH(e); if (!/[A-Za-z\u4e00-\u9fff\uac00-\ud7af]/.test(t)) return; if (e.closest('.roles,.chips,.cast-chips') || (e.className === 'cn' && e.parentElement && /role|chip/.test(e.parentElement.className))) return; blocks.push({ k: 'x', t, cls: e.className + ' < ' + (e.parentElement ? e.parentElement.className : ''), page: pi }); });
   });
   const folios = pages.map(pp => { const f = pp.querySelector('.folio,.fo,.pno,.pnum'); return f ? f.textContent.trim() : ''; });
   const kinds = pages.map(pp => ((pp.querySelector('.sheet').className.match(/k-(\w+)/) || [])[1] || ''));
   return { blocks, folios, kinds };
 });
 fs.writeFileSync((process.argv[3] || '.') + '/raw.json', JSON.stringify(out));
 const c = {}; out.blocks.forEach(x => c[x.k] = (c[x.k] || 0) + 1); console.log(out.blocks.length, c, out.folios.slice(0, 20), [...new Set(out.kinds)]);
 console.log(out.blocks.filter(x => x.k === 'x').slice(0, 60).map(x => x.cls + ' :: ' + x.t.slice(0, 60)).join('\n'));
 await b.close(); })();
