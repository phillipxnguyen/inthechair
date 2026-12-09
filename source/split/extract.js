const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  await p.goto('http://localhost:8777/index.html#book');
  await p.waitForFunction(() => window.chairsideBook && window.chairsideBook.ready(), null, { timeout: 120000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => window.chairsideBook.preparePrint()); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const box = document.getElementById('printBook');
    const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
    const pp = [...box.querySelectorAll(':scope > .pp')].map((el, i) => {
      const sh = el.querySelector('.sheet');
      const op = sh.querySelector('.op');
      return { i, cls: sh.className, fo: (sh.querySelector('.fo') || {}).textContent || '', rh: (sh.querySelector('.rh') || {}).textContent || '',
        cn: op ? ((op.querySelector('.chap .cn') || {}).textContent || '') : '', ck: op ? ((op.querySelector('.chap .ck') || {}).textContent || '') : '',
        h1: (sh.querySelector('h1') || {}).textContent || '', html: el.outerHTML };
    });
    return { css, style: box.getAttribute('style'), cls: box.className, pp };
  });
  fs.writeFileSync(out + '/pages.json', JSON.stringify(r));
  console.log(r.pp.length, [...new Set(r.pp.map(x => x.cls))]);
  r.pp.filter(x => !/k-content/.test(x.cls)).forEach(x => console.log(x.i, x.cls, x.fo, '|', x.cn, '|', x.ck, '|', x.h1.slice(0, 60)));
  await b.close();
})();
