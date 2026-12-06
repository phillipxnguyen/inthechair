(function () {
  "use strict";
  const DATA = window.CHAIRSIDE_DATA || { topics: [], translations: [], meta: {} };
  const KEY = "chairside.local.changes.v1";

    let changes = {};
  try { changes = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { changes = {}; }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(changes)); } catch (e) { console.warn("Could not save local changes", e); } };
  const base = {
    topics: Object.fromEntries(DATA.topics.map(d => [d.id, d.data])),
    translations: Object.fromEntries(DATA.translations.map(d => [d.id, d.data])),
    meta: { book: DATA.meta || {} }
  };
  function collection(name) {
    const out = Object.assign({}, base[name] || {});
    const over = changes[name] || {};
    for (const id in over) { if (over[id] === null) delete out[id]; else out[id] = over[id]; }
    return out;
  }
  const listeners = {};
  const listen = (name, fn) => { (listeners[name] = listeners[name] || new Set()).add(fn); setTimeout(fn, 0); return () => listeners[name].delete(fn); };
  const notify = name => (listeners[name] || []).forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  const snapDoc = (id, d) => ({ id, exists: !!d, data: () => (d ? JSON.parse(JSON.stringify(d)) : undefined), metadata: { fromCache: true } });
  function write(name, id, value) { changes[name] = changes[name] || {}; changes[name][id] = value; persist(); notify(name); }

  const db = {
    collection(name) {
      return {
        onSnapshot(next) {
          return listen(name, () => {
            const docs = Object.entries(collection(name)).map(([id, d]) => snapDoc(id, d));
            next({ docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: true } });
          });
        },
        doc(id) { return db.doc(name + "/" + id); }
      };
    },
    doc(path) {
      const [name, id] = String(path).split("/");
      return {
        id,
        onSnapshot(next) { return listen(name, () => next(snapDoc(id, collection(name)[id]))); },
        async get() { return snapDoc(id, collection(name)[id]); },
        async set(data) { write(name, id, JSON.parse(JSON.stringify(data))); },
        async update(patch) { write(name, id, Object.assign({}, collection(name)[id] || {}, JSON.parse(JSON.stringify(patch)))); },
        async delete() { write(name, id, null); }
      };
    }
  };

    let tts = null;
  if ("speechSynthesis" in window) {
    const ODD = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Pipe Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Fred|Kathy|Princess|Agnes|Bruce|Vicki|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
    const LANG = { en: "en-US", zh: "zh-CN", ko: "ko-KR", vi: "vi-VN" };
    let voices = [];
    const load = () => { voices = speechSynthesis.getVoices(); };
    load();
    if ("onvoiceschanged" in speechSynthesis) speechSynthesis.addEventListener("voiceschanged", load);
    const norm = v => v.lang.toLowerCase().replace("_", "-");
    const sameLang = lang => {
      if (!voices.length) load();
      const pre = lang.split("-")[0].toLowerCase(), same = voices.filter(v => norm(v).startsWith(pre)), plain = same.filter(v => !ODD.test(v.name));
      return plain.length ? plain : same;
    };
    const RANK = [/natural|neural/i, /online/i, /google/i, /premium|enhanced/i];
    const rank = v => { const i = RANK.findIndex(re => re.test(v.name)); return i < 0 ? RANK.length : i; };
    function ranked(lang) {
      const exact = lang.toLowerCase();
      const en = /^en/.test(exact) ? v => /^en-(us|gb)/.test(norm(v)) ? 0 : 1 : () => 0;
      return sameLang(lang).slice().sort((a, b) => rank(a) - rank(b) || (norm(a) === exact ? 0 : 1) - (norm(b) === exact ? 0 : 1) || en(a) - en(b));
    }
    const SLOT = { glassy: 0, rounded: 1, airy: 2, buttery: 0 };
    function voiceFor(lang, slot) {
      const list = ranked(lang);
      if (!list.length) return null;
      const top = list.filter(v => rank(v) === rank(list[0]));
      const pool = top.length > 1 ? top : list;
      return pool[(SLOT[slot] || 0) % pool.length];
    }
    const chunks = text => {
      const out = [];
      String(text || "").split(/(?<=[.!?。！？…])\s+/).forEach(s => {
        s = s.trim(); if (!s) return;
        const last = out[out.length - 1];
        if (last && last.length + s.length < 160) out[out.length - 1] = last + " " + s; else out.push(s);
      });
      return out;
    };
    let onLine = null, run = 0, cancelAt = 0;
    const cancel = () => { cancelAt = performance.now(); speechSynthesis.cancel(); };
    function say(text, lang, voice, rate, token) {
      return new Promise((resolve, reject) => {
        let tries = 0;
        const go = v => {
          if (token !== run) return reject({ code: "cancelled", message: "Stopped" });
          const u = new SpeechSynthesisUtterance(text);
          u.lang = lang; u.rate = rate; if (v) u.voice = v;
          let started = false, done = false;
          const end = ok => { if (done) return; done = true; clearTimeout(dog); ok ? resolve() : reject({ code: "cancelled", message: "Stopped" }); };
          u.onstart = () => { started = true; };
          u.onend = () => end(token === run);
          u.onerror = e => {
            if (done) return;
            if (token !== run || e.error === "canceled" || e.error === "interrupted") return end(false);
            done = true; clearTimeout(dog); resolve();
          };
          if (speechSynthesis.paused) speechSynthesis.resume();
          speechSynthesis.speak(u);
          const dog = setTimeout(() => {
            if (started || done || token !== run) return;
            done = true; u.onend = u.onerror = null; speechSynthesis.cancel();
            const local = sameLang(lang).find(x => x.localService && x !== v);
            if (tries++ < 1) setTimeout(() => go(local || null), 120); else resolve();
          }, 3000);
        };
        const wait = Math.round(cancelAt + 120 - performance.now());
        if (wait > 0) setTimeout(() => go(voice), wait); else go(voice);
      });
    }
    tts = {
      local: true,
      onLine(fn) { onLine = fn; return () => { if (onLine === fn) onLine = null; }; },
      onState() { return () => {}; },
      onPosition() { return () => {}; },
      speaking() { return speechSynthesis.speaking || speechSynthesis.pending; },
      stop() { run++; cancel(); },
      pause() { speechSynthesis.pause(); },
      resume() { speechSynthesis.resume(); },
      async speak(what, opts) {
        const token = ++run;
        if (speechSynthesis.speaking || speechSynthesis.pending) cancel();
        const lines = typeof what === "string" ? [{ text: what }] : what;
        const rate = (opts && opts.rate) || 1;
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i];
          const code = l.lang || (opts && opts.language) || "en";
          const lang = LANG[code] || code;
          const voice = voiceFor(lang, l.voice);
          if (onLine) onLine({ line: i, id: l.id });
          for (const part of chunks(l.text)) await say(part, lang, voice, rate, token);
        }
        return { playedMs: 0 };
      }
    };
  }

    const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: /\.html$/.test(filename) ? "text/html" : "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return "saved";
    }
  };

    const user = {
    async isOwner() { return true; }, async canEdit() { return true; }, async can() { return true; },
    async id() { return "local-owner"; }, async me() { return { id: "local-owner", name: "You", isMe: true }; },
    async profiles() { return {}; }
  };

    window.chairsideBackup = function () {
    const blob = new Blob([JSON.stringify(changes, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "chairside-local-changes.json"; a.click();
  };
  window.chairsideRestore = function (json) { changes = typeof json === "string" ? JSON.parse(json) : json; persist(); location.reload(); };
  window.chairsideReset = function () { localStorage.removeItem(KEY); location.reload(); };

  const services = { db, tts, downloads, user, sample: null };
  // Keep the artifact platform (if this page runs as a claude.ai artifact) for mark-up notes.
  window.claudePlatform = window.claude && window.claude.use ? window.claude : null;
  window.claudeLocal = { use: name => Promise.resolve(Object.prototype.hasOwnProperty.call(services, name) ? services[name] : null) };
  try { window.claude = window.claudeLocal; } catch (e) { /* on claude.ai window.claude is the platform's and stays */ }
})();
