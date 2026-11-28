/*
 * In the Chair — local runtime.
 *
 * On claude.ai the page gets its database, read-aloud, speech input and downloads
 * from the Artifact runtime through window.claude.use(name). This file provides the
 * same calls offline, so the page code runs unchanged:
 *
 *   db         chapters and translations from data.js, with your own changes
 *              (status, imports, book details) saved in this browser's localStorage
 *   tts        the computer's built-in voices (Web Speech API)
 *   dictation  the browser's speech recognition (Chrome / Edge, needs localhost)
 *   downloads  saves a file through a normal browser download
 *   user       you are always the owner locally
 *   sample     not available offline (Claude drafts translations only on claude.ai)
 */
(function () {
  "use strict";
  const DATA = window.CHAIRSIDE_DATA || { topics: [], translations: [], meta: {} };
  const KEY = "chairside.local.changes.v1";

  /* ---------- database ---------- */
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

  /* ---------- read aloud ---------- */
  let tts = null;
  if ("speechSynthesis" in window) {
    let onLine = null, voices = [];
    const load = () => { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); };
    load(); speechSynthesis.onvoiceschanged = load;
    const slot = { glassy: 0, rounded: 1, airy: 2, buttery: 3 };
    tts = {
      onLine(fn) { onLine = fn; return () => { if (onLine === fn) onLine = null; }; },
      onState() { return () => {}; },
      onPosition() { return () => {}; },
      stop() { speechSynthesis.cancel(); },
      pause() { speechSynthesis.pause(); },
      resume() { speechSynthesis.resume(); },
      speak(what, opts) {
        speechSynthesis.cancel();
        const lines = typeof what === "string" ? [{ text: what }] : what;
        return new Promise((resolve, reject) => {
          let i = 0;
          const nextLine = () => {
            if (i >= lines.length) { resolve({ playedMs: 0 }); return; }
            const l = lines[i];
            const u = new SpeechSynthesisUtterance(l.text);
            u.lang = (opts && opts.language) || "en-GB";
            u.rate = (opts && opts.rate) || 1;
            if (voices.length) u.voice = voices[(slot[l.voice] || 0) % voices.length];
            const idx = i;
            u.onstart = () => { if (onLine) onLine({ line: idx, id: l.id }); };
            u.onend = () => { i++; nextLine(); };
            u.onerror = e => { if (e.error === "canceled" || e.error === "interrupted") reject({ code: "cancelled", message: "Stopped" }); else { i++; nextLine(); } };
            speechSynthesis.speak(u);
          };
          nextLine();
        });
      }
    };
  }

  /* ---------- speech input ---------- */
  let dictation = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR && location.protocol !== "file:") {
    let onP = null, onF = null, onS = null, rec = null;
    dictation = {
      onPartial(fn) { onP = fn; return () => {}; },
      onFinal(fn) { onF = fn; return () => {}; },
      onState(fn) { onS = fn; return () => {}; },
      active() { return !!rec; },
      start(o) {
        return new Promise((resolve, reject) => {
          try {
            rec = new SR();
            rec.lang = (o && o.language) === "en" ? "en-GB" : ((o && o.language) || "en-GB");
            rec.interimResults = true; rec.continuous = true;
            rec.onstart = () => { if (onS) onS({ state: "listening" }); resolve(); };
            rec.onresult = e => {
              let interim = "";
              for (let i = e.resultIndex; i < e.results.length; i++) {
                const t = e.results[i][0].transcript;
                if (e.results[i].isFinal) { if (onF) onF({ text: t }); } else interim += t;
              }
              if (interim && onP) onP({ text: interim });
            };
            rec.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") reject({ code: "not_granted", message: "Microphone blocked" }); };
            rec.onend = () => { rec = null; if (onS) onS({ state: "idle", reason: "stopped" }); };
            rec.start();
          } catch (err) { rec = null; reject({ code: "unavailable", message: String(err) }); }
        });
      },
      stop() { if (rec) rec.stop(); return Promise.resolve(); }
    };
  }

  /* ---------- downloads ---------- */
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

  /* ---------- user ---------- */
  const user = {
    async isOwner() { return true; }, async canEdit() { return true; }, async can() { return true; },
    async id() { return "local-owner"; }, async me() { return { id: "local-owner", name: "You", isMe: true }; },
    async profiles() { return {}; }
  };

  /* ---------- backup helpers (open the browser console to use) ---------- */
  window.chairsideBackup = function () {
    const blob = new Blob([JSON.stringify(changes, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "chairside-local-changes.json"; a.click();
  };
  window.chairsideRestore = function (json) { changes = typeof json === "string" ? JSON.parse(json) : json; persist(); location.reload(); };
  window.chairsideReset = function () { localStorage.removeItem(KEY); location.reload(); };

  const services = { db, tts, dictation, downloads, user, sample: null };
  window.claude = { use: name => Promise.resolve(Object.prototype.hasOwnProperty.call(services, name) ? services[name] : null) };
})();
