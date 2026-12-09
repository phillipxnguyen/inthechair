# Split edition

The book cut into one claude.ai artifact per unit ("WPN P1-01 · Part One · 01 On the phone" and so on): front matter, the nine Part One places, the ten Part Two specialties, the five Part Three cases, Part Four, Appendices A–I, References and the Index. Each is a static copy of the printed pages (English edition) with the PDF page range at the top.

Rebuild after the book changes (serve the repo on port 8777 first):

    node source/split/extract.js <out-dir>       # writes <out-dir>/pages.json (Playwright)
    python3 source/split/build.py <out-dir>      # writes <out-dir>/out/wpn-*.html and index.json

then republish each `wpn-*.html` to its artifact.
