#!/usr/bin/env python3
"""Build the GitHub Pages site for In the Chair.

Usage: python3 make_web.py <exported-data-dir> <site-dir>

<exported-data-dir> holds topics/*.json, translations/*.json and meta/book.json,
one JSON file per database document exported from the In the Chair library.
<site-dir> is the git working tree of the inthechair repo; everything in it
except .git is replaced.
"""
import json, os, shutil, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
data_dir, site = sys.argv[1], sys.argv[2]
version = time.strftime("%Y%m%d%H%M%S")

# 1. Build the offline app into a temp folder and reuse its files
tmp = tempfile.mkdtemp()
subprocess.run([sys.executable, "-I", os.path.join(HERE, "build.py"), data_dir, os.path.join(tmp, "out")], check=True)
app = os.path.join(tmp, "out", "app")

# 2. Clear the site folder, keeping git history (and vocab.js, which make_vocab.py builds)
os.makedirs(site, exist_ok=True)
keep = {n: open(os.path.join(site, n), encoding="utf-8").read() for n in ("vocab.js", "explain.js") if os.path.exists(os.path.join(site, n))}
for name in os.listdir(site):
    if name == ".git":
        continue
    p = os.path.join(site, name)
    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)

# 3. index.html with home-screen app tags and the offline worker
html = open(os.path.join(app, "index.html"), encoding="utf-8").read()
pwa = ('<meta name="description" content="A bilingual textbook of doctor–patient conversations for the international dental clinic, with role-play practice.">\n'
       '<meta name="theme-color" content="#123F45">\n'
       '<meta name="apple-mobile-web-app-capable" content="yes">\n'
       '<meta name="mobile-web-app-capable" content="yes">\n'
       '<meta name="apple-mobile-web-app-title" content="In the Chair">\n'
       '<meta name="apple-mobile-web-app-status-bar-style" content="default">\n'
       '<link rel="manifest" href="manifest.webmanifest">\n'
       '<link rel="icon" type="image/svg+xml" href="icons/icon.svg">\n'
       '<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">\n'
       '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n')
html = html.replace('<script src="data.js"></script>', pwa + '<script src="data.js"></script>', 1)
sw = ('<script>\nif ("serviceWorker" in navigator && location.protocol === "https:") {\n'
      '  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));\n}\n</script>\n')
cut = html.rindex("</body>")  # the page's own script also contains "</body>" inside a string
html = html[:cut] + sw + html[cut:]
open(os.path.join(site, "index.html"), "w", encoding="utf-8").write(html)
for f in ("data.js", "claude-local.js"):
    shutil.copy(os.path.join(app, f), os.path.join(site, f))
for n, text in keep.items():
    open(os.path.join(site, n), "w", encoding="utf-8").write(text)

# 4. Icons, manifest, offline worker
icons = os.path.join(site, "icons")
os.makedirs(icons)
src_icons = os.path.join(ROOT, "web-icons")
for f in ("icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"):
    shutil.copy(os.path.join(src_icons, f), os.path.join(icons, f))
manifest = {
    "name": "In the Chair — What Patients Need",
    "short_name": "In the Chair",
    "description": "Doctor–patient conversations for the international dental clinic",
    "start_url": "./",
    "scope": "./",
    "display": "standalone",
    "background_color": "#E2E8E6",
    "theme_color": "#123F45",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icons/icon.svg", "sizes": "any", "type": "image/svg+xml"}
    ]
}
json.dump(manifest, open(os.path.join(site, "manifest.webmanifest"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(os.path.join(site, "sw.js"), "w", encoding="utf-8").write(f"""// Keeps the book readable offline. Online, the newest files are always fetched first.
const CACHE = "inthechair-{version}";
const CORE = ["./", "index.html", "data.js", "vocab.js", "explain.js", "claude-local.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg"];
self.addEventListener("install", e => {{ e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); }});
self.addEventListener("activate", e => {{ e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener("fetch", e => {{
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(fetch(req).then(res => {{
    if (res.ok && (new URL(req.url).origin === location.origin || /fonts\\.(googleapis|gstatic)\\.com/.test(req.url))) {{
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy));
    }}
    return res;
  }}).catch(() => caches.match(req, {{ ignoreSearch: true }}).then(r => r || caches.match("index.html"))));
}});
""")
open(os.path.join(site, ".nojekyll"), "w").write("")
open(os.path.join(site, ".gitignore"), "w").write(".DS_Store\n.claude/\n")

# 5. Sources and docs
shutil.copytree(os.path.join(tmp, "out", "source"), os.path.join(site, "source"))
shutil.copy(os.path.join(HERE, "make_web.py"), os.path.join(site, "source", "make_web.py"))
shutil.copytree(src_icons, os.path.join(site, "source", "web-icons"), ignore=shutil.ignore_patterns("*.svg.png"))
for f in ("README.md", "CLAUDE.md"):
    shutil.copy(os.path.join(HERE, "web-" + f), os.path.join(site, f))
shutil.rmtree(tmp)

print(f"Site built in {site} (version {version})")
