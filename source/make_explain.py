#!/usr/bin/env python3
"""Build explain.js from the hand-written sentence explanations in source/explain/<lang>.md.

Usage: python3 make_explain.py <site dir>
Each "### <sentence>" starts one explanation; the page shows it in the study notes when that
line is chosen. Sentences are matched without spaces, asterisks or quotation marks.
"""
import json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
out = {}
for f in sorted(os.listdir(os.path.join(here, "explain"))):
    if not f.endswith(".md"): continue
    lang = f[:-3]; d = out.setdefault(lang, {})
    text = open(os.path.join(here, "explain", f), encoding="utf-8").read()
    for part in re.split(r"(?m)^### ", text)[1:]:
        head, _, body = part.partition("\n")
        key = re.sub(r"[\s*“”\"「」]", "", head)
        d[key] = body.strip()
with open(os.path.join(sys.argv[1], "explain.js"), "w", encoding="utf-8") as fh:
    fh.write("/* Hand-written explanations of the translated sentences (source/explain/*.md). */\nwindow.CHAIRSIDE_EXPLAIN = ")
    json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    fh.write(";\n")
print({k: len(v) for k, v in out.items()})
