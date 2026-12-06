# Content editor

A plain editor for the book's text, published as the claude.ai artifact "What Patients Need — Content editor".
It shows every line of the book in reading order (English edition), with page numbers, and keeps a history of
changes (edit, add, delete, move, note) with undo. Changes are stored in the artifact's `ops` collection
(`meta/head` says how many of them are in effect); Claude reads them and applies them to `source/topics/*.md`.

Rebuild the content after the book changes:

    node source/editor/extract.js . <out-dir>      # writes <out-dir>/raw.json (Playwright)
    python3 source/editor/build.py <out-dir>/      # writes book.json and book.js

then publish `index.html` and `book.js`.
