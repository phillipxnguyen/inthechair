#!/usr/bin/env python3
"""Build the offline copy of In the Chair.

Usage: python3 build.py <exported-data-dir> <output-dir>
  <exported-data-dir> holds topics/*.json, translations/*.json and meta/book.json
  (one JSON file per database document, as exported from the artifact).
"""
import json, os, shutil, stat, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
data_dir, out = sys.argv[1], sys.argv[2]

def load_dir(sub):
    p = os.path.join(data_dir, sub)
    return [{"id": f[:-5], "data": json.load(open(os.path.join(p, f), encoding="utf-8"))}
            for f in sorted(os.listdir(p)) if f.endswith(".json")]

topics, translations = load_dir("topics"), load_dir("translations")
meta = json.load(open(os.path.join(data_dir, "meta", "book.json"), encoding="utf-8"))

if os.path.exists(out):
    shutil.rmtree(out)
os.makedirs(os.path.join(out, "app"))

# data.js
with open(os.path.join(out, "app", "data.js"), "w", encoding="utf-8") as f:
    f.write("/* Chapters and translations exported from the In the Chair library. */\n")
    f.write("window.CHAIRSIDE_DATA = ")
    json.dump({"topics": topics, "translations": translations, "meta": meta}, f, ensure_ascii=False)
    f.write(";\n")

shutil.copy(os.path.join(HERE, "claude-local.js"), os.path.join(out, "app", "claude-local.js"))

# index.html = same page as the artifact, wrapped in a normal document
page = open(os.path.join(ROOT, "chairside-english.html"), encoding="utf-8").read()
head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}'
        'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>\n'
        '<script src="data.js"></script>\n<script src="vocab.js"></script>\n<script src="explain.js"></script>\n<script src="claude-local.js"></script>\n</head>\n<body>\n')
with open(os.path.join(out, "app", "index.html"), "w", encoding="utf-8") as f:
    f.write(head + page + "\n</body>\n</html>\n")

# launchers
mac = """#!/bin/bash
# Double-click to open In the Chair in your browser.
cd "$(dirname "$0")/app"
PORT=8777
if ! lsof -i :$PORT >/dev/null 2>&1; then
  python3 -m http.server $PORT >/dev/null 2>&1 &
  sleep 1
fi
open "http://localhost:$PORT/index.html"
echo "In the Chair is open at http://localhost:$PORT"
echo "Keep this window open while you read. Close it to stop."
wait
"""
p = os.path.join(out, "Open In the Chair (Mac).command")
open(p, "w").write(mac)
os.chmod(p, os.stat(p).st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

win = ("@echo off\r\ncd /d \"%~dp0app\"\r\n"
       "start \"In the Chair server\" /min python -m http.server 8777\r\n"
       "timeout /t 2 >nul\r\nstart \"\" http://localhost:8777/index.html\r\n")
open(os.path.join(out, "Open In the Chair (Windows).bat"), "w").write(win)

# sources
src = os.path.join(out, "source")
os.makedirs(os.path.join(src, "topics", "tr"))
shutil.copy(os.path.join(ROOT, "chairside-english.html"), os.path.join(src, "chairside-english.html"))
for f in sorted(os.listdir(os.path.join(ROOT, "topics"))):
    if f.endswith(".md"):
        shutil.copy(os.path.join(ROOT, "topics", f), os.path.join(src, "topics", f))
for f in sorted(os.listdir(os.path.join(ROOT, "topics", "tr"))):
    shutil.copy(os.path.join(ROOT, "topics", "tr", f), os.path.join(src, "topics", "tr", f))
shutil.copy(os.path.join(HERE, "build.py"), os.path.join(src, "build.py"))
shutil.copy(os.path.join(HERE, "claude-local.js"), os.path.join(src, "claude-local.js"))
shutil.copy(os.path.join(HERE, "README.md"), os.path.join(out, "README.md"))

print(f"Built {out}: {len(topics)} chapters, {len(translations)} translations")
