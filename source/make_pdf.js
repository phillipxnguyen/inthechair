#!/usr/bin/env node
// Build the downloadable PDFs of the book (7 x 10 in pages, the same pages as the app).
//
// Usage: node source/make_pdf.js <site-dir> [editions]
//   <site-dir>  the repo root (index.html, data.js, ...); PDFs are written to <site-dir>/pdf/
//   [editions]  comma-separated, default "en,bi-zh,bi-ko"
// Needs Playwright with Chromium. The book's typefaces come from Google Fonts; where Google Fonts
// cannot be reached, set FONTS_CSS to a local stylesheet whose font files are served from
// https://fonts.gstatic.com/local/<absolute path> (the script serves those paths from disk).
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const FILES = { "en": "what-patients-need-english.pdf", "bi-zh": "what-patients-need-english-chinese.pdf", "bi-ko": "what-patients-need-english-korean.pdf",
  "tr-zh": "what-patients-need-chinese.pdf", "tr-ko": "what-patients-need-korean.pdf" };

(async () => {
  const site = path.resolve(process.argv[2] || ".");
  const eds = (process.argv[3] || "en,bi-zh,bi-ko").split(",");
  const out = path.join(site, "pdf"); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const ed of eds) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    if (process.env.FONTS_CSS) {
      const css = fs.readFileSync(process.env.FONTS_CSS, "utf8");
      await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, contentType: "text/css", body: css }));
      await ctx.route(/fonts\.gstatic\.com\/local/, r => { const f = decodeURIComponent(new URL(r.request().url()).pathname.slice("/local".length)); r.fulfill({ status: 200, contentType: f.endsWith(".woff2") ? "font/woff2" : "font/woff", body: fs.readFileSync(f) }); });
    }
    const page = await ctx.newPage();
    await page.addInitScript(e => { localStorage.setItem("chairside.prefs", JSON.stringify({ ed: e })); }, ed);
    await page.goto("file://" + path.join(site, "index.html"));
    await page.waitForFunction(() => window.chairsideBook && window.chairsideBook.ready(), null, { timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.chairsideBook.preparePrint());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    await page.emulateMedia({ media: "print" });
    const file = path.join(out, FILES[ed] || `what-patients-need-${ed}.pdf`);
    await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
    console.log(ed, "->", path.relative(site, file), Math.round(fs.statSync(file).size / 1e6) + " MB");
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
