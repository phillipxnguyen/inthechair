#!/usr/bin/env python3
"""Build vocab.js: the Chinese and Korean words used in the book's translations, with readings and meanings.

Usage: python3 make_vocab.py <data.js> <cedict.tsv> <kengdic.tsv> <out vocab.js>

  vocab_extra.tsv (next to this script) holds hand-written dental terms, names and Korean verb
  forms; its entries win over the dictionaries.

  cedict.tsv   CC-CEDICT as "simplified<TAB>numbered pinyin<TAB>english" lines
               (CC-CEDICT, https://www.mdbg.net/chinese/dictionary?page=cc-cedict, CC BY-SA 4.0)
  kengdic.tsv  Kengdic, https://github.com/garfieldnate/kengdic (MPL 2.0 or LGPL 2.0+)

Only words that occur in the translations are kept, so the file stays small. The page finds the
words in a passage the same way: longest match for Chinese, and for Korean each word with its
particles and endings taken off (the table "ko_forms" maps every written form to its entry).
"""
import json, re, sys, unicodedata

import os
data_js, cedict_p, kengdic_p, out_p = sys.argv[1:5]
extra = {"zh": {}, "ko": {}, "kof": {}}
for line in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "vocab_extra.tsv"), encoding="utf-8"):
    if line.startswith("#") or not line.strip(): continue
    parts = line.rstrip("\n").split("\t")
    if parts[0] == "kof": extra["kof"][parts[1]] = parts[2]
    else: extra[parts[0]][parts[1]] = (parts[2].strip(), parts[3].strip())
s = open(data_js, encoding="utf-8").read()
data = json.loads(s[s.index("=") + 1:s.rstrip().rindex(";")])
texts = {"zh": [], "ko": []}
for tr in data["translations"]:
    lang = tr["data"].get("lang")
    if lang in texts:
        texts[lang].extend(u for u in tr["data"]["units"] if u)

# ---------- Chinese ----------
TONES = {"a": "āáǎàa", "e": "ēéěèe", "i": "īíǐìi", "o": "ōóǒòo", "u": "ūúǔùu", "ü": "ǖǘǚǜü"}
def mark(syl):
    m = re.match(r"^([A-Za-zü:]+)([1-5])$", syl)
    if not m:
        return syl.replace("u:", "ü")
    base, tone = m.group(1).replace("u:", "ü").replace("v", "ü"), int(m.group(2))
    low = base.lower()
    if "a" in low: i = low.index("a")
    elif "e" in low: i = low.index("e")
    elif "ou" in low: i = low.index("o")
    else:
        i = max((k for k, ch in enumerate(low) if ch in "aeiouü"), default=-1)
        if i < 0: return base
    ch = low[i]; new = TONES[ch][tone - 1]
    if base[i].isupper(): new = new.upper()
    return base[:i] + new + base[i + 1:]
def pinyin(p): return " ".join(mark(x) for x in p.split())

zh = {}
for line in open(cedict_p, encoding="utf-8"):
    parts = line.rstrip("\n").split("\t")
    if len(parts) < 3: continue
    w, p, en = parts
    if re.search(r"^(variant of|old variant of|surname |see )", en):
        if w in zh: continue
    if w in zh:
        if len(zh[w][1]) < 160 and en not in zh[w][1]:
            zh[w] = (zh[w][0] if not zh[w][0][0].isupper() else p, zh[w][1] + " / " + en)
        continue
    zh[w] = (p, en)
MANUAL_ZH = set(extra["zh"])
for w, (py, en) in extra["zh"].items(): zh[w] = (py, en)
MAXLEN = 7
def seg_zh(t):
    out, i = [], 0
    while i < len(t):
        for L in range(min(MAXLEN, len(t) - i), 0, -1):
            w = t[i:i + L]
            if w in zh:
                out.append(w); i += L; break
        else:
            i += 1
    return out
used_zh = {}
for t in texts["zh"]:
    for w in seg_zh(re.sub(r"\*\*|[“”\"]", "", t)):
        if not re.search(r"[一-鿿]", w): continue
        if w not in used_zh:
            p, en = zh[w]
            if w in MANUAL_ZH:
                used_zh[w] = [p, en]; continue
            en = re.sub(r"\s*\[[^\]]*\]", "", en)
            senses = [x.strip() for x in en.split("/") if x.strip() and not x.strip().startswith(("variant of", "old variant", "CL:"))]
            used_zh[w] = [pinyin(p), " / ".join(senses[:4])]

# ---------- Korean ----------
ko = {}
for line in open(kengdic_p, encoding="utf-8"):
    parts = line.rstrip("\n").split("\t")
    if len(parts) < 4 or parts[0] == "id": continue
    surface, hanja, gloss = parts[1].strip(), parts[2].strip(), parts[3].strip()
    if not surface or not gloss or " " in surface: continue
    e = ko.setdefault(surface, [hanja, []])
    if hanja and not e[0]: e[0] = hanja
    if gloss not in e[1] and len(e[1]) < 3: e[1].append(gloss)
for w, (hj, en) in extra["ko"].items(): ko[w] = [hj, [en]]
PARTICLES = sorted("이 가 은 는 을 를 의 에 에서 에게 께 께서 한테 으로 로 와 과 도 만 까지 부터 이나 나 이랑 랑 하고 처럼 보다 마다 요 이요 이에요 예요 입니다 이야 야 씩 이라도 라도 인데 이고 고".split(), key=len, reverse=True)
HAD = "한 해 해요 했 했어요 합니다 하세요 하시 할 하는 하고 하면 해서 하지 하기 되 돼 된 될 되는 됩니다 돼요 시켜 시킵니다 드릴게요 드려요 드립니다".split()
def lemma_ko(tok):
    if tok in extra["kof"]: return extra["kof"][tok]
    if tok in ko: return tok
    for L in range(len(tok), 0, -1):
        stem, rest = tok[:L], tok[L:]
        if stem in ko and (not rest or rest in PARTICLES or any(rest.startswith(h) for h in HAD) or L >= 2):
            if len(stem) >= 2 or not rest or rest in PARTICLES: return stem
        if stem + "다" in ko and L >= 1 and (L >= 2 or rest): return stem + "다"
    return None
used_ko, forms = {}, {}
for t in texts["ko"]:
    for tok in re.findall(r"[가-힣]+", t):
        if tok in forms: continue
        lem = lemma_ko(tok)
        if not lem: continue
        forms[tok] = lem
        if lem not in used_ko:
            hanja, gl = ko[lem]
            used_ko[lem] = [hanja, " / ".join(gl)]

with open(out_p, "w", encoding="utf-8") as f:
    f.write("/* Words used in the book's Chinese and Korean translations, for the study notes.\n"
            "   Chinese: CC-CEDICT (MDBG), CC BY-SA 4.0. Korean: Kengdic (garfieldnate), MPL 2.0. */\n")
    f.write("window.CHAIRSIDE_VOCAB = ")
    json.dump({"zh": used_zh, "ko": used_ko, "ko_forms": forms}, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")
print(f"zh words {len(used_zh)}, ko words {len(used_ko)}, ko forms {len(forms)}")
