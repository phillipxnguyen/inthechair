# In the Chair

*What Patients Need* is a bilingual textbook of doctor–patient conversations for the international dental clinic. Each chapter is one complete clinical case, from the first phone call to the follow-up visit, with branches for anxious, sceptical, quiet or cost-worried patients, difficult moments, a phrasebook and complications.

**Open it:** https://phillipxnguyen.github.io/inthechair/

There is no build step and nothing to install. The site is `index.html` with its chapters in `data.js`. On a phone, add it to the home screen and it runs full screen like an app; once opened, it keeps working without a connection.

## Chapters

1. Toothache at an International Dental Clinic
2. Bleeding Gums and Gum Disease
3. Painful Lower Wisdom Tooth
4. A Broken Front Tooth
5. A Child's First Dental Treatment

Every chapter has the same nine parts: A. Scenario, B. Patient profile, C. Clinical background, D. Main conversation in fifteen stages, E. Alternative responses, F. Branching conversations, G. Difficult communication situations, H. Useful collocations, I. Follow-up and complications.

## The book

- A cloth-bound book that opens and turns its pages in 3D. Drag a page corner, tap the outer edge, or use ← and →. Space turns forward; Home goes to the contents.
- Two pages side by side on a computer, one page on a phone. Running heads, page numbers, a contents page with page numbers you can click, and an opener page for each chapter with a case summary.
- **Editions:** English, English · 中文, English · 한국어, or the translation alone. The Chinese and Korean translations are written as people speak in the clinic, line by line under the English.
- **Workbook:** choose your role (dentist, patient or receptionist). Your lines become ruled blanks, with the translation as a cue in a bilingual edition; say the line, then tap to check.
- A bookmark ribbon, text size (A− A+), page sound, and the page you were reading is remembered.

## Study tools

| Tool | What it does |
| --- | --- |
| Role-play | One chapter section at a time. Hide the dentist, patient or staff lines; show them blurred, as first letters or as a translation cue; go line by line with the other lines read aloud; type or say your line and get a match score with the missed words marked. |
| Phrasebook | Every expression from every chapter's section H, searchable, with translations. |
| Manuscript | Chapter status (draft, reviewed, book-ready), which chapters go in the book, title and author, and export of the whole manuscript as Markdown or print-ready HTML, in English or English with a translation. |
| Import | Paste a chapter written by another AI (copy the format instructions from the page first). It is checked and tidied, then bound into the book. |

Changes you make (status, imported chapters, book details) are saved in your own browser. Speech input needs Chrome or Edge.

## Source

- `index.html`: the app.
- `data.js`: the chapters and translations.
- `claude-local.js`: storage, read-aloud, speech input and downloads in the browser.
- `source/topics/`: each chapter as Markdown.
- `source/topics/tr/`: the Chinese and Korean translations, the speaker labels, and `assemble.js`, which checks that every translated line sits under its English line.
- `source/make_web.py`: rebuilds this site from an export of the chapter library.

Clinical content is for communication training and follows common practice; it is not treatment advice for a particular patient.
