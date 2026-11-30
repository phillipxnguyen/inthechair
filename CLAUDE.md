# In the Chair

The site, *In the Chair*, publishes the book *What Patients Need*. It is `index.html` plus `data.js` (chapters and translations) and `claude-local.js` (browser storage, read-aloud, downloads). The user runs it from GitHub Pages, built from `main`. `README.md` documents what users see.

The master copy of the chapters lives in the user's In the Chair library artifact on claude.ai (https://claude.ai/artifact/LRfA43QR6SsS86ga2kAWg6). This repo is a published snapshot.

## Rules

- **Translations are written as real speech in that language, not translated.** Every line must read as if a native speaker said it in a real conversation in that language and culture, so that a native reader cannot tell it was ever English: change what people say where the culture would (spelling a name out letter by letter is English; in Chinese offer to write it down or show an ID, in Korean confirm the characters or ask for the 성함 again), use the forms of address, politeness levels, fillers and turns of phrase people really use, and never keep an English sentence pattern word for word. Keep only the same line structure (same speakers, same number of lines) so the units stay aligned.
- **New chapters come with Chinese and Korean.** Translations are written by hand at book quality, as a mirror Markdown file with the same structure as the English (same headings, list lengths, table rows, English `**Speaker:**` labels). Check them with `source/topics/tr/assemble.js` before publishing; it must report every unit aligned. Add any new speaker label to `labels.zh.tsv` and `labels.ko.tsv`.
- **Rebuild, don't hand-edit `data.js`.** Export the library, then run `python3 source/make_web.py <export-dir> .`.
- **Specialty chapters** (Part Two) are topics with `kind: "specialty"` in the library. Their sections are scenes, each ending with a `### Key phrases` list in the form `- **term**: "example"`. Case chapters (no `kind`) keep the fifteen-stage structure that Part One is built from.
- **Rebuild `vocab.js` when translations change:** `python3 source/make_vocab.py data.js <cedict.tsv> <kengdic.tsv> vocab.js` (CC-CEDICT from the `cc-cedict` npm package, flattened to `simplified<TAB>pinyin<TAB>english`; Kengdic from github.com/garfieldnate/kengdic). Add missing dental terms, names and Korean verb forms to `source/vocab_extra.tsv`.
- **Sentence explanations** are written by hand in `source/explain/<lang>.md` (Vietnamese, one `### <sentence>` per line of the translation; skip very easy lines and very simple words), then built with `python3 source/make_explain.py .`.
- Keep `README.md` (chapter list and features) in step with every user-visible change.
- **Every addition comes with its sources.** New chapters, sections or clinical details must name the guidelines, studies or other sources they rely on, added to the References page (`refsBlocks` in `source/chairside-english.html`) in the same change. Check each citation (authors, year, journal, volume, pages) against PubMed, a DOI or the publisher before adding it; mark anything unverified and tell the user. The existing references were written from memory and still need checking before the book is printed.
