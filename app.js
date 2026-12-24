"use strict";
/* Denkarium – privater Hörbuch-Player. Audio kommt aus einem privaten Speicher (nur mit Zugangscode)
   oder liegt, wenn gespeichert, direkt auf dem Gerät. */

const BOOKS = [
  { id: 1, title: "Der Stein der Weisen", leather: "#6b2024" },
  { id: 2, title: "Die Kammer des Schreckens", leather: "#1d4a39" },
  { id: 3, title: "Der Gefangene von Askaban", leather: "#2e2b5c" },
];
const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
const SLEEP = [
  { id: "off", label: "Aus" },
  { id: "chapter", label: "Am Ende des Kapitels" },
  { id: 15, label: "In 15 Minuten" },
  { id: 30, label: "In 30 Minuten" },
  { id: 45, label: "In 45 Minuten" },
  { id: 60, label: "In 60 Minuten" },
];

const $ = (s) => document.querySelector(s);
const audio = $("#audio");
const store = {
  get: (k, d) => { try { const v = localStorage.getItem("vg-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => localStorage.setItem("vg-" + k, JSON.stringify(v)),
};

/* ---------------- Privater Speicher (Streaming) ---------------- */
const CLOUD = "https://vorgelesen-audio.vorgelesen-speicher.workers.dev";
const cleanCode = (c) => {
  const t = (/[#&]k=([^&]+)/.exec(c) || [, c])[1].toLowerCase().replace(/[^a-z0-9]/g, "");
  return t.length === 12 ? t.match(/.{4}/g).join("-") : "";
};
const cloudUrl = (file, code = store.get("code", "")) => `${CLOUD}/${code}/${file}`;
let shelfData = store.get("shelf", { books: {} });   // was online liegt
async function fetchShelf(code) {
  const r = await fetch(cloudUrl("regal.json", code), { cache: "no-store" });
  if (r.status === 404) { const e = new Error("Der Zugangscode stimmt nicht."); e.name = "WrongCode"; throw e; }
  if (!r.ok) throw new Error("Speicher antwortet nicht (" + r.status + ")");
  shelfData = await r.json();
  store.set("shelf", shelfData);
}
const onlineBook = (id) => (store.get("code", "") && shelfData.books[id]) || null;
function applyShelf() {
  for (const b of BOOKS) {
    const o = onlineBook(b.id), m = meta[b.id];
    if (m && m.store !== "online") continue;      // auf dem Handy gespeichert: hat Vorrang
    if (o) meta[b.id] = { ...o, store: "online" }; else delete meta[b.id];
  }
  store.set("meta", meta);
}
async function connect(code) {
  await fetchShelf(code);
  store.set("code", code);
  applyShelf();
}

/* ---------------- IndexedDB ---------------- */
let dbp;
function db() {
  return dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open("vorgelesen", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("books");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction("books", mode);
    const req = fn(tx.objectStore("books"));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}
const idbGet = (id) => idb("readonly", (s) => s.get(id));
const idbPut = (id, v) => idb("readwrite", (s) => s.put(v, id));
const idbDel = (id) => idb("readwrite", (s) => s.delete(id));

/* ---------------- Audio-Speicher: privates Dateisystem (OPFS), sonst IndexedDB ---------------- */
const CHUNK = 8 * 1024 * 1024;
const fname = (id) => `buch-${id}.m4b`;
const asAudio = (blob) => blob.slice(0, blob.size, "audio/mp4"); // Safari braucht einen Typ
const WORKER_SRC = `
onmessage = async (e) => {
  const { name, file, url } = e.data;
  const size = file ? file.size : e.data.size;
  const read = async (a, b) => {
    if (file) return new Uint8Array(await file.slice(a, b).arrayBuffer());
    for (let n = 0; ; n++) {
      try {
        const r = await fetch(url, { headers: { Range: "bytes=" + a + "-" + (b - 1) }, cache: "no-store" });
        if (r.status !== 206) throw new Error("Speicher antwortet nicht (" + r.status + ")");
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf.length !== b - a) throw new Error("Verbindung unterbrochen");
        return buf;
      } catch (err) { if (n >= 5) throw err; await new Promise((k) => setTimeout(k, 1000 * 2 ** n)); }
    }
  };
  try {
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(name, { create: true });
    const h = await fh.createSyncAccessHandle();
    h.truncate(0);
    let off = 0;
    while (off < size) {
      const buf = await read(off, Math.min(size, off + ${CHUNK}));
      let w = 0;
      while (w < buf.length) w += h.write(buf.subarray(w), { at: off + w });
      off += buf.length;
      postMessage({ progress: off / size });
    }
    h.flush(); h.close();
    postMessage({ done: true });
  } catch (err) { postMessage({ error: (err && err.name ? err.name + ": " : "") + (err && err.message || err) }); }
};`;
function opfsWrite(name, src, onProgress) {
  return new Promise((res, rej) => {
    const w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" })));
    w.onmessage = (e) => {
      if (e.data.progress != null) onProgress(e.data.progress);
      if (e.data.done) { w.terminate(); res(); }
      if (e.data.error) { w.terminate(); const er = new Error(e.data.error); if (/Quota/i.test(e.data.error)) er.name = "QuotaExceededError"; rej(er); }
    };
    w.onerror = (e) => { w.terminate(); rej(new Error(e.message || "Worker-Fehler")); };
    w.postMessage({ name, ...src });
  });
}
async function saveAudio(id, file, onProgress) {
  if (navigator.storage && navigator.storage.getDirectory && typeof Worker !== "undefined") {
    try { await opfsWrite(fname(id), { file }, onProgress); return "opfs"; }
    catch (err) { if (err.name === "QuotaExceededError") throw err; console.warn("OPFS fehlgeschlagen, nutze IndexedDB", err); }
  }
  onProgress(0.5);
  await idbPut(id, { blob: file });
  onProgress(1);
  return "idb";
}
async function loadAudio(id) {
  const m = meta[id];
  if (m && m.store === "online") return null;
  if (m && m.store === "opfs") {
    const root = await navigator.storage.getDirectory();
    const f = await (await root.getFileHandle(fname(id))).getFile();
    return f.size ? asAudio(f) : null;
  }
  const rec = await idbGet(id);
  return rec && rec.blob ? asAudio(rec.blob) : null;
}
async function removeAudio(id) {
  try { const root = await navigator.storage.getDirectory(); await root.removeEntry(fname(id)); } catch {}
  try { await idbDel(id); } catch {}
}

/* Ganzes Buch aufs Handy speichern, damit es ohne Internet läuft */
const saving = {};   // id -> Fortschritt 0..1
async function saveOffline(id) {
  const o = onlineBook(id);
  if (!o || id in saving) return;
  if (Object.keys(saving).length) { toast("Bitte warte, bis das andere Buch gespeichert ist."); return; }
  if (current && current.book.id === id && meta[id].store !== "online") { toast("Pausiere kurz und wähle ein anderes Buch, dann klappt das Speichern."); return; }
  saving[id] = 0;
  meta[id] = { ...o, store: "online" }; store.set("meta", meta);
  let lock = null;
  try { lock = await navigator.wakeLock.request("screen"); } catch {}
  const paint = () => { const el = $("#save-off"); if (el && shownBook && shownBook.id === id) el.textContent = `Wird gespeichert … ${Math.round(saving[id] * 100)} %`; };
  renderBook();
  try {
    if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch {} }
    await opfsWrite(fname(id), { url: cloudUrl(o.file), size: o.size }, (p) => { saving[id] = p; paint(); });
    meta[id] = { ...o, store: "opfs" }; store.set("meta", meta);
    toast(`Band ${id} läuft jetzt auch ohne Internet`);
  } catch (err) {
    console.error(err);
    await removeAudio(id);
    toast(err.name === "QuotaExceededError" ? "Auf dem Handy ist nicht genug Speicher frei." : "Speichern hat nicht geklappt. Prüf das Internet und versuch es nochmal.");
  }
  delete saving[id];
  try { lock && lock.release(); } catch {}
  if (shownBook) renderBook();
  renderLibrary();
}

/* ---------------- MP4-Kapitel (Nero chpl) lesen ---------------- */
async function readBytes(blob, start, len) {
  return new Uint8Array(await blob.slice(start, start + len).arrayBuffer());
}
async function parseChapters(blob) {
  let off = 0;
  while (off + 8 <= blob.size) {
    const h = await readBytes(blob, off, 16);
    const dv = new DataView(h.buffer);
    let size = dv.getUint32(0);
    const type = String.fromCharCode(h[4], h[5], h[6], h[7]);
    let hdr = 8;
    if (size === 1) { size = Number(dv.getBigUint64(8)); hdr = 16; }
    if (size === 0) size = blob.size - off;
    if (size < 8) break;
    if (type === "moov") {
      if (size > 64 * 1024 * 1024) return null;
      const m = await readBytes(blob, off, size);
      const v0 = new DataView(m.buffer, m.byteOffset);
      let duration = 0;
      for (let i = 4; i < m.length - 32; i++) {
        if (m[i] === 0x6d && m[i + 1] === 0x76 && m[i + 2] === 0x68 && m[i + 3] === 0x64) { // "mvhd"
          const ver = m[i + 4];
          duration = ver === 1 ? Number(v0.getBigUint64(i + 28)) / v0.getUint32(i + 24) : v0.getUint32(i + 20) / v0.getUint32(i + 16);
          break;
        }
      }
      for (let i = 4; i < m.length - 8; i++) {
        if (m[i] === 0x63 && m[i + 1] === 0x68 && m[i + 2] === 0x70 && m[i + 3] === 0x6c) { // "chpl"
          const v = new DataView(m.buffer, m.byteOffset);
          let p = i + 4;
          const version = m[p]; p += 4;
          if (version === 1) p += 4;
          const n = m[p]; p += 1;
          const out = [];
          const td = new TextDecoder();
          for (let c = 0; c < n && p < m.length; c++) {
            const start = Number(v.getBigUint64(p)) / 1e7; p += 8;
            const len = m[p]; p += 1;
            const title = td.decode(m.subarray(p, p + len)); p += len;
            out.push({ start, title });
          }
          return { chapters: out, duration };
        }
      }
      return { chapters: [], duration };
    }
    off += size;
  }
  return null;
}
function audioDuration(blob) {
  return new Promise((res) => {
    const a = new Audio();
    const url = URL.createObjectURL(blob);
    a.preload = "metadata";
    a.onloadedmetadata = () => { res(a.duration); URL.revokeObjectURL(url); };
    a.onerror = () => { res(0); URL.revokeObjectURL(url); };
    a.src = url;
  });
}

/* ---------------- Hilfen ---------------- */
function fmt(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
function fmtLong(sec) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} Std. ${m} Min.` : `${m} Min.`;
}
function coverHTML(book, cls = "") {
  return `<div class="cover ${cls}" style="--leather:${book.leather}">
    <svg class="em em-${book.id}" viewBox="0 0 64 64" aria-hidden="true"><use href="#em-${book.id}"/></svg>
    <span class="num">${book.id}</span></div>`;
}
const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
let toastT;
function toast(msg, action) {                        // action: Tippen auf den Hinweis führt irgendwohin
  const t = $("#toast"); t.textContent = ""; t.classList.toggle("tap", !!action); t.hidden = false;
  if (action) {
    const b = document.createElement("button"); b.textContent = msg;
    b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>');
    b.addEventListener("click", () => { clearTimeout(toastT); t.hidden = true; action(); }); t.append(b);
  } else t.textContent = msg;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), action ? 9000 : 3200);
}

/* ---------------- Zustand ---------------- */
const meta = {};           // id -> {chapters, duration, name} (ohne Blob)
let current = null;        // {book, chapters, duration}
let objectUrl = null;
let sleep = { mode: "off", until: 0 };

function chapterIndexAt(chs, t) {
  let i = 0;
  for (let k = 0; k < chs.length; k++) if (chs[k].start <= t + 0.05) i = k;
  return i;
}
function chapterBounds(i) {
  const chs = current.chapters;
  return [chs[i].start, i + 1 < chs.length ? chs[i + 1].start : current.duration];
}
// Zu Ende gehört: dieselbe Grenze, ab der startBook wieder von vorn beginnt
const isDone = (id) => !!meta[id] && store.get("pos-" + id, 0) >= meta[id].duration - 2;
const nextBook = (id) => BOOKS.find((b) => b.id > id && meta[b.id] && !isDone(b.id)) || null;
// Name des Kapitels; „Kapitel 6: …“ dort, wo die Nummer nicht schon danebensteht
const chapterTitle = (id, ch, i) => chapterName(id, i) || chapterLabel(ch, i);
const chapterFull = (id, ch, i) => (chapterName(id, i) ? `Kapitel ${i + 1}: ${chapterName(id, i)}` : chapterLabel(ch, i));
function chapterLabel(ch, i) { return ch.title && ch.title.trim() ? ch.title : `Kapitel ${i + 1}`; }

/* ---------------- Bibliothek ---------------- */
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 17 ? "Hallo" : h < 22 ? "Guten Abend" : "Gute Nacht";
}
let resumeId = null;   // Buch hinter der großen Karte (bei beendetem Band der nächste)
function renderLibrary() {
  const shelf = $("#shelf");
  shelf.innerHTML = BOOKS.map((b) => {
    const m = meta[b.id];
    const pos = store.get("pos-" + b.id, 0);
    let sub = "Noch nicht geladen";
    if (m) sub = isDone(b.id) ? "Zu Ende gehört" : pos > 5 ? `${Math.round((pos / m.duration) * 100)} % gehört` : fmtLong(m.duration);
    return `<button class="volume" data-book="${b.id}" aria-label="Band ${b.id}: ${b.title}">
      ${coverHTML(b, m ? "" : "empty")}<span class="plank" aria-hidden="true"></span>
      <span class="vol-meta"><strong>${b.title}</strong>${sub}</span></button>`;
  }).join("");
  shelf.querySelectorAll(".volume").forEach((el) => el.addEventListener("click", () => openBook(+el.dataset.book)));

  const last = store.get("last", null);
  let lb = last && meta[last] ? BOOKS.find((b) => b.id === last) : null;
  $("#resume").hidden = !lb;
  if (lb) {
    const done = isDone(lb.id), next = done && nextBook(lb.id);
    $("#resume-label").textContent = next ? `Weiter nach Band ${lb.id}` : done ? "Zu Ende gehört" : "Weiterhören";
    if (next) lb = next;
    const m = meta[lb.id], pos = done && !next ? 0 : store.get("pos-" + lb.id, 0);
    const i = chapterIndexAt(m.chapters, pos);
    resumeId = lb.id;
    $("#resume-cover").innerHTML = coverHTML(lb);
    $("#resume-cover").firstElementChild.style.height = "100%";
    $("#resume-title").textContent = lb.title;
    $("#resume-meta").textContent = pos > 5 ? `${chapterFull(lb.id, m.chapters[i], i)}\nnoch ${fmtLong(m.duration - pos)}`
      : done && !next ? "Nochmal von vorn hören" : `${m.chapters.length} Kapitel, ${fmtLong(m.duration)}`;
    $("#resume-bar").style.width = `${done && !next ? 100 : (pos / m.duration) * 100}%`;
  }
  renderBasinCard();
  $("#code-form").hidden = !!store.get("code", "");
}

/* ---------------- Buchansicht ---------------- */
let shownBook = null;
function show(view) {
  $("#view-library").hidden = view !== "library";
  $("#view-book").hidden = view !== "book";
  $("#view-basin").hidden = view !== "basin";
  if (view !== "basin") basinStop();
  $("#scroll").scrollTop = 0;
}
function openBook(id) {
  shownBook = BOOKS.find((b) => b.id === id);
  renderBook();
  show("book");
  history.pushState({ v: "book", id }, "");
}
function renderBook() {
  const b = shownBook, m = meta[b.id];
  $("#book-hero").innerHTML = `${coverHTML(b, m ? "" : "empty")}
    <div><h1>${b.title}</h1><p>Band ${b.id}${m ? `, ${m.chapters.length} Kapitel, ${fmtLong(m.duration)}` : ""}</p></div>`;
  const acts = $("#book-actions"), list = $("#chapters");
  if (!m) {
    acts.innerHTML = `<button class="btn primary" id="pick">Hörbuch-Datei wählen</button>
      <p class="help">Wähle die Datei „Buch ${b.id}.m4b“ aus der Dateien-App. Sie wird einmal in die App kopiert und bleibt nur auf diesem Handy.</p>`;
    $("#pick").addEventListener("click", () => pickFile(b.id));
    if (!store.get("code", "")) acts.insertAdjacentHTML("afterbegin", `<p class="help">Gib im Regal deinen Zugangscode ein, dann kannst du sofort loshören.</p>`);
    list.innerHTML = "";
    return;
  }
  const pos = store.get("pos-" + b.id, 0);
  const curI = chapterIndexAt(m.chapters, pos);
  const isCur = current && current.book.id === b.id, done = isDone(b.id);
  acts.innerHTML = `<button class="btn primary" id="go">${ICON_PLAY}${done ? "Nochmal hören" : pos > 5 ? "Weiterhören" : "Anhören"}</button>`;
  $("#go").addEventListener("click", () => startBook(b.id, null, true));
  const o = onlineBook(b.id), online = m.store === "online";
  if (o && (online || (m.version && m.version !== o.version))) {
    const mb = Math.round(o.size / 1e6);
    acts.insertAdjacentHTML("beforeend", b.id in saving
      ? `<button class="btn ghost" id="save-off" disabled>Wird gespeichert … ${Math.round(saving[b.id] * 100)} %</button><p class="help">Lass die App so lange offen.</p>`
      : `<button class="btn ghost" id="save-off">${online ? "Für unterwegs speichern" : "Neue Fassung speichern"} (${mb} MB)</button>
         <p class="help">${online ? "Du kannst sofort hören. Zum Hören ohne Internet speicherst du das Buch hier auf dem Handy, am besten im WLAN." : "Es gibt eine überarbeitete Fassung dieses Buchs."}</p>`);
    $("#save-off").addEventListener("click", () => saveOffline(b.id));
  }
  list.innerHTML = m.chapters.map((c, i) => {
    const end = i + 1 < m.chapters.length ? m.chapters[i + 1].start : m.duration;
    const cls = done || i < curI ? "done" : i === curI && (pos > 5 || isCur) ? "current" : "";
    return `<li class="${cls}"><button data-i="${i}"><span class="n">${i + 1}</span><span class="t">${chapterTitle(b.id, c, i)}</span><span class="d">${fmt(end - c.start)}</span></button></li>`;
  }).join("") + (online ? "" : `<li><button id="remove" class="remove"><span></span><span class="t help">Hörbuch von diesem Handy entfernen</span><span></span></button></li>`);
  list.querySelectorAll("button[data-i]").forEach((el) =>
    el.addEventListener("click", () => playChapter(b.id, +el.dataset.i, true)));
  let armed = false;
  if (!online) $("#remove").addEventListener("click", async (e) => {
    const t = e.currentTarget.querySelector(".t");
    if (!armed) { armed = true; t.textContent = "Nochmal tippen zum Entfernen"; setTimeout(() => { armed = false; t.textContent = "Hörbuch von diesem Handy entfernen"; }, 3500); return; }
    if (current && current.book.id === b.id) { audio.pause(); audio.removeAttribute("src"); current = null; updateMini(); }
    await removeAudio(b.id); delete meta[b.id]; applyShelf();
    toast("Vom Handy entfernt"); renderBook(); renderLibrary();
  });
}

/* ---------------- Import ---------------- */
let pickFor = null;
function pickFile(id) { pickFor = id; $("#file").value = ""; $("#file").click(); }
$("#file").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f || !pickFor) return;
  const id = pickFor;
  const btn = $("#pick");
  const setBtn = (t) => { if (btn) { btn.disabled = true; btn.textContent = t; } };
  setBtn("Wird geprüft …");
  try {
    const info = (await parseChapters(f)) || { chapters: [], duration: 0 };
    let dur = info.duration;
    if (!dur) dur = await audioDuration(asAudio(f));
    if (!dur) throw new Error("In dieser Datei wurde kein Hörbuch gefunden. Wähle die Datei „Buch " + id + ".m4b“.");
    const chapters = info.chapters.length ? info.chapters : [{ start: 0, title: "Ganzes Hörbuch" }];
    if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch {} }
    const where = await saveAudio(id, f, (p) => setBtn(`Wird kopiert … ${Math.round(p * 100)} %`));
    meta[id] = { chapters, duration: dur, name: f.name, store: where };
    store.set("meta", meta);
    toast(`Band ${id} ist bereit: ${chapters.length} Kapitel`);
  } catch (err) {
    console.error(err);
    toast(err && err.name === "QuotaExceededError"
      ? "Auf dem Handy ist nicht genug Speicher frei. Mach etwas Platz und versuch es nochmal."
      : "Import fehlgeschlagen: " + ((err && err.message) || err));
  }
  renderBook(); renderLibrary();
});

/* ---------------- Wiedergabe ---------------- */
let pendingSeek = null;   // Zielstelle, solange der Ton noch lädt
const nowTime = () => pendingSeek ?? (audio.currentTime || 0);
let startNo = 0;
async function startBook(id, at = null, open = false, play = true) {
  const book = BOOKS.find((b) => b.id === id);
  if (!current || current.book.id !== id) {
    const no = ++startNo;
    savePos();
    let src;
    if (meta[id].store === "online") src = cloudUrl(meta[id].file);
    else {
      let blob = null;
      try { blob = await loadAudio(id); } catch (err) { console.error(err); }
      if (no !== startNo) return;
      if (!blob) {
        delete meta[id]; applyShelf(); renderLibrary();
        if (!meta[id]) { toast("Dieses Hörbuch ist nicht mehr auf dem Handy. Wähle die Datei erneut."); return; }
        src = cloudUrl(meta[id].file);
      } else src = URL.createObjectURL(blob);
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = src.startsWith("blob:") ? src : null;
    const pos = at ?? store.get("pos-" + id, 0);
    current = { book, chapters: meta[id].chapters, duration: meta[id].duration };
    pendingSeek = pos >= current.duration - 2 ? 0 : pos;
    if (sleep.mode === "chapter") sleep.chapter = chapterIndexAt(current.chapters, pendingSeek);
    threadReset(pendingSeek);
    audio.src = src;
  } else if (at != null) {
    if (pendingSeek != null) pendingSeek = at; else audio.currentTime = at;
  }
  audio.defaultPlaybackRate = audio.playbackRate = store.get("speed", 1);
  store.set("last", id);
  // Sofort starten: iOS erlaubt das nur direkt beim Antippen. Gesprungen wird, sobald die Datei bereit ist.
  if (play) audio.play().catch(() => {});
  setMediaSession();
  updateAll();
  if (open) openPlayer();
}
/* Kapitel antippen: das laufende Kapitel geht an der Hörstelle weiter, sonst Sprung mit Rückweg */
function playChapter(id, i, open) {
  const loaded = current && current.book.id === id;
  const pos = loaded ? nowTime() : store.get("pos-" + id, 0);
  const chs = meta[id].chapters;
  if (pos > 5 && pos < meta[id].duration - 2 && chapterIndexAt(chs, pos) === i) { startBook(id, null, open); return; }
  offerBack(id, pos);
  startBook(id, chs[i].start + (i ? 0.01 : 0), open);
}
let undo = null, undoT;
function offerBack(id, t) {
  if (t <= 5 || t >= meta[id].duration - 2) return;
  if (!undo || undo.id !== id) undo = { id, t };       // bei mehreren Sprüngen zählt die erste Stelle
  $("#undo").hidden = false;
  clearTimeout(undoT); undoT = setTimeout(hideUndo, 10000);
}
function hideUndo() { undo = null; clearTimeout(undoT); $("#undo").hidden = true; }
$("#undo").addEventListener("click", () => {
  if (!undo) return;
  const { id, t } = undo, was = !audio.paused;
  hideUndo();
  startBook(id, t, false, was);
});
audio.addEventListener("loadedmetadata", () => {
  if (pendingSeek != null) { const t = pendingSeek; if (t > 0) audio.currentTime = t; pendingSeek = null; }
  updateAll(); updatePositionState();
});
audio.addEventListener("error", () => {
  if (!current || !audio.getAttribute("src")) return;
  const online = meta[current.book.id] && meta[current.book.id].store === "online";
  savePos(); sleepFreeze(); current = null; pendingSeek = null;     // nächster Tipp auf Abspielen lädt neu
  $("#player").classList.remove("playing"); $("#play").innerHTML = ICON_PLAY;
  toast(online ? "Keine Verbindung. Prüf das Internet und tippe nochmal auf Abspielen." : "Das Hörbuch konnte nicht abgespielt werden.");
  updateMini();
});
function togglePlay() {
  if (!current) { const last = store.get("last", null); if (last && meta[last]) startBook(last); return; }
  audio.paused ? audio.play() : audio.pause();
}
function seekBy(d) { if (current && pendingSeek == null) audio.currentTime = Math.min(Math.max(0, audio.currentTime + d), current.duration - 0.5); }
function gotoChapter(delta) {
  if (!current || pendingSeek != null) return;
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  const [s] = chapterBounds(i);
  let target = i + delta;
  if (delta < 0 && audio.currentTime - s > 4) target = i; // erst an den Kapitelanfang
  target = Math.max(0, Math.min(current.chapters.length - 1, target));
  offerBack(current.book.id, audio.currentTime);
  audio.currentTime = current.chapters[target].start + 0.01;
}
function savePos() { if (current && pendingSeek == null && audio.currentTime > 0) store.set("pos-" + current.book.id, audio.ended ? current.duration : audio.currentTime); }

/* ---------------- Player-UI ---------------- */
function openPlayer() {
  if (!current) return;
  $("#player").hidden = false;
  $("#player").style.setProperty("--leather", current.book.leather);
  $("#player-cover").outerHTML = coverHTML(current.book, "big").replace('class="cover big"', 'class="cover big" id="player-cover"');
  $("#player-book").textContent = `Band ${current.book.id}: ${current.book.title}`;
  updateAll();
  if (!history.state || history.state.v !== "player") history.pushState({ v: "player" }, "");
}
function closePlayer() { $("#player").hidden = true; closeSheets(); }
function updateAll() { updatePlayer(); updateMini(); }
let seeking = false;
function updatePlayer() {
  if (!current) return;
  const t = nowTime();
  const i = chapterIndexAt(current.chapters, t);
  const [s, e] = chapterBounds(i);
  const playing = !audio.paused;
  $("#player").classList.toggle("playing", playing);
  $("#play").innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
  $("#play").setAttribute("aria-label", playing ? "Pausieren" : "Abspielen");
  $("#player-chapter").textContent = chapterTitle(current.book.id, current.chapters[i], i);
  const restBook = (current.duration - t) / (audio.playbackRate || 1);
  let rem = `noch ${fmtLong(restBook)} im Buch`;
  if (sleep.mode === "chapter") rem = "Stoppt am Ende des Kapitels";
  else if (sleep.mode !== "off") rem = `Stoppt in ${sleepMinutes()} Min.`;
  else if (t >= current.duration - 2) rem = "Zu Ende gehört";
  $("#player-remaining").textContent = `Kapitel ${i + 1}, ${rem[0] === "n" ? rem : rem[0].toLowerCase() + rem.slice(1)}`;
  if (!seeking) {
    const p = (t - s) / (e - s || 1);
    $("#seek").value = Math.round(p * 1000);
    $("#seek").style.setProperty("--p", p * 100 + "%");
    $("#t-cur").textContent = fmt(t - s);
    $("#t-left").textContent = "-" + fmt(e - t);
  }
  $("#speed").textContent = String(audio.playbackRate || 1).replace(".", ",") + "×";
  $("#sleep").classList.toggle("on", sleep.mode !== "off");
  $("#sleep-label").textContent = sleep.mode === "off" ? "Schlaftimer" : sleep.mode === "chapter" ? "Kapitelende"
    : `${sleepMinutes()} Min.`;
}
function updateMini() {
  const mini = $("#mini");
  const last = store.get("last", null);
  const book = current ? current.book : last && meta[last] ? BOOKS.find((b) => b.id === last) : null;
  mini.hidden = !book;
  if (!book) return;
  const m = current ? current : meta[book.id];
  const t = current ? nowTime() : store.get("pos-" + book.id, 0);
  const i = chapterIndexAt(m.chapters, t);
  if (!$("#mini-cover").firstElementChild || $("#mini-cover").dataset.b != book.id) {
    $("#mini-cover").innerHTML = coverHTML(book); $("#mini-cover").dataset.b = book.id;
  }
  $("#mini-title").textContent = chapterTitle(book.id, m.chapters[i], i);
  $("#mini-sub").textContent = `Band ${book.id}, ` + (t >= m.duration - 2 ? "zu Ende gehört" : `Kapitel ${i + 1}`);
  $("#mini-toggle").innerHTML = current && !audio.paused ? ICON_PAUSE : ICON_PLAY;
  $("#mini-toggle").setAttribute("aria-label", current && !audio.paused ? "Pausieren" : "Abspielen");
  const von = m.chapters[i].start, bis = m.chapters[i + 1]?.start ?? m.duration;   // nur das laufende Kapitel, nicht das ganze Buch
  $("#mini-progress").style.width = `${Math.min(100, Math.max(0, (t - von) / (bis - von || 1)) * 100)}%`;
}

/* ---------------- Media Session (Sperrbildschirm) ---------------- */
function setMediaSession() {
  if (!("mediaSession" in navigator) || !current) return;
  const i = chapterIndexAt(current.chapters, nowTime());
  navigator.mediaSession.metadata = new MediaMetadata({
    title: chapterFull(current.book.id, current.chapters[i], i),
    artist: "Denkarium",
    album: `Band ${current.book.id}: ${current.book.title}`,
    artwork: [{ src: `icons/cover-${current.book.id}.png`, sizes: "512x512", type: "image/png" }],
  });
  const ms = navigator.mediaSession;
  const set = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  set("play", () => audio.play());
  set("pause", () => audio.pause());
  set("seekbackward", () => seekBy(-10));
  set("seekforward", () => seekBy(10));
  set("previoustrack", () => gotoChapter(-1));
  set("nexttrack", () => gotoChapter(1));
  set("seekto", (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; });
}
let lastChapterIdx = -1;
function updatePositionState() {
  if (!("mediaSession" in navigator) || !current || !navigator.mediaSession.setPositionState) return;
  try { navigator.mediaSession.setPositionState({ duration: current.duration, position: Math.min(audio.currentTime, current.duration), playbackRate: audio.playbackRate || 1 }); } catch {}
}

/* ---------------- Schlaftimer ---------------- */
// Die Minuten laufen nur, während das Buch läuft: in der Pause ist until = 0 und left hält den Rest
const sleepLeft = () => (sleep.until ? sleep.until - Date.now() : sleep.left || 0);
const sleepMinutes = () => Math.max(1, Math.ceil(sleepLeft() / 60000));
function sleepFreeze() { if (sleep.mode === "min" && sleep.until) { sleep.left = Math.max(1000, sleepLeft()); sleep.until = 0; } }
function setSleep(mode) {
  sleep = mode === "off" ? { mode: "off", until: 0 }
    : mode === "chapter" ? { mode: "chapter", until: 0, chapter: chapterIndexAt(current.chapters, nowTime()) }
    : { mode: "min", until: 0, left: mode * 60000 };
  closeSheets();
  toast(mode === "off" ? "Schlaftimer aus" : mode === "chapter" ? "Stoppt am Ende des Kapitels" : `Stoppt in ${mode} Minuten`);
  updatePlayer();
}
function checkSleep() {
  if (sleep.mode === "off" || !current || audio.paused || audio.seeking || pendingSeek != null) return;
  if (sleep.mode === "min" && !sleep.until) sleep.until = Date.now() + sleep.left;
  if (sleep.mode === "min" && Date.now() >= sleep.until) {
    audio.pause(); sleep = { mode: "off", until: 0 }; toast("Gute Nacht. Wiedergabe gestoppt.");
  } else if (sleep.mode === "chapter") {
    const [, e] = chapterBounds(sleep.chapter);
    if (audio.currentTime >= e - 0.35) {
      earnThread(current.book.id, sleep.chapter);
      audio.pause(); audio.currentTime = e + 0.01; sleep = { mode: "off", until: 0 }; toast("Kapitel zu Ende. Gute Nacht.");
    }
  }
  updatePlayer();
}
setInterval(checkSleep, 1000);

/* ---------------- Sheets ---------------- */
function openSheet(id) { $("#backdrop").hidden = false; $(id).hidden = false; }
function closeSheets() { $("#backdrop").hidden = true; document.querySelectorAll(".sheet").forEach((s) => (s.hidden = true)); }
$("#backdrop").addEventListener("click", closeSheets);
$("#sleep").addEventListener("click", () => {
  $("#sleep-options").innerHTML = SLEEP.map((o) => {
    const on = (o.id === "off" && sleep.mode === "off") || (o.id === "chapter" && sleep.mode === "chapter");
    return `<button data-v="${o.id}" class="${on ? "on" : ""}">${o.label}</button>`;
  }).join("");
  $("#sleep-options").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.v; setSleep(v === "off" || v === "chapter" ? v : +v);
  }));
  openSheet("#sheet-sleep");
});
$("#player-list").addEventListener("click", () => {
  if (!current) return;
  const i0 = chapterIndexAt(current.chapters, nowTime());
  $("#sheet-ch-title").textContent = `Band ${current.book.id}: Kapitel`;
  $("#sheet-ch-list").innerHTML = current.chapters.map((c, i) => {
    const [s, e] = chapterBounds(i);
    return `<li class="${i < i0 ? "done" : i === i0 ? "current" : ""}"><button data-i="${i}"><span class="n">${i + 1}</span><span class="t">${chapterTitle(current.book.id, c, i)}</span><span class="d">${fmt(e - s)}</span></button></li>`;
  }).join("");
  $("#sheet-ch-list").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    closeSheets(); if (current) playChapter(current.book.id, +b.dataset.i, false);
  }));
  openSheet("#sheet-chapters");
  const cur = $("#sheet-ch-list .current"); if (cur) cur.scrollIntoView({ block: "center" });
});

/* ---------------- Ereignisse ---------------- */
$("#play").addEventListener("click", togglePlay);
$("#back10").addEventListener("click", () => seekBy(-10));
$("#fwd10").addEventListener("click", () => seekBy(10));
$("#prev-ch").addEventListener("click", () => gotoChapter(-1));
$("#next-ch").addEventListener("click", () => gotoChapter(1));
$("#speed").addEventListener("click", () => {
  const cur = audio.playbackRate || 1;
  const next = SPEEDS[(SPEEDS.findIndex((s) => Math.abs(s - cur) < 0.01) + 1) % SPEEDS.length];
  audio.playbackRate = audio.defaultPlaybackRate = next; store.set("speed", next); updatePlayer(); updatePositionState();
});
$("#player-close").addEventListener("click", () => history.back());
$("#book-back").addEventListener("click", () => history.back());
$("#mini").addEventListener("click", (e) => {
  if (e.target.closest("#mini-toggle")) { e.stopPropagation(); togglePlay(); return; }
  if (!current) { const last = store.get("last", null); if (last) startBook(last, null, true, false); return; }
  openPlayer();
});
$("#resume-btn").addEventListener("click", () => startBook(resumeId, null, true));
const seek = $("#seek");
seek.addEventListener("input", () => {
  if (!current) return; seeking = true;
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  const [s, e] = chapterBounds(i);
  const t = s + (seek.value / 1000) * (e - s);
  seek.style.setProperty("--p", seek.value / 10 + "%");
  $("#t-cur").textContent = fmt(t - s); $("#t-left").textContent = "-" + fmt(e - t);
});
seek.addEventListener("change", () => {
  if (!current || pendingSeek != null) { seeking = false; return; }
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  const [s, e] = chapterBounds(i);
  if (Math.abs(s + (seek.value / 1000) * (e - s) - audio.currentTime) > 60) offerBack(current.book.id, audio.currentTime);
  audio.currentTime = Math.min(e - 0.5, s + (seek.value / 1000) * (e - s));
  seeking = false;
});

let lastSave = 0;
audio.addEventListener("timeupdate", () => {
  if (pendingSeek != null) return;
  const now = Date.now();
  if (now - lastSave > 5000) { savePos(); lastSave = now; }
  const i = current ? chapterIndexAt(current.chapters, audio.currentTime) : -1;
  if (i !== lastChapterIdx) { lastChapterIdx = i; setMediaSession(); }
  threadTick(); checkSleep(); updateAll();
});
// Nach jedem Sprung gilt „Ende des Kapitels“ für das Kapitel, in dem man gelandet ist
audio.addEventListener("seeking", () => {
  if (!current || pendingSeek != null) return;
  if (sleep.mode === "chapter") sleep.chapter = chapterIndexAt(current.chapters, audio.currentTime);
  threadReset(audio.currentTime);
});
audio.addEventListener("play", () => { updateAll(); updatePositionState(); });
audio.addEventListener("pause", () => { sleepFreeze(); savePos(); updateAll(); renderLibrary(); });
audio.addEventListener("seeked", () => { savePos(); updatePositionState(); updateAll(); });
audio.addEventListener("ratechange", updatePositionState);
audio.addEventListener("ended", () => {
  savePos(); sleep = { mode: "off", until: 0 };
  toast("Ende des Buches");
  if (current) earnThread(current.book.id, current.chapters.length - 1);
  updateAll(); renderLibrary(); if (!$("#view-book").hidden) renderBook();
});
document.addEventListener("visibilitychange", () => { if (document.hidden) savePos(); else { renderLibrary(); updateAll(); if (!$("#view-start").hidden) renderStart(); } });
window.addEventListener("pagehide", savePos);

window.addEventListener("popstate", (e) => {
  const v = e.state && e.state.v;
  if (!$("#view-start").hidden) { hideStart(); show("library"); }     // Vorwärts-Wischen von der Startseite
  diveCancel(); closeMemory();
  if (v === "player") { if (current) openPlayer(); return; }
  if (!$("#player").hidden) closePlayer();
  renderLibrary();
  if (v === "book" && shownBook) { renderBook(); if ($("#view-book").hidden) show("book"); }
  else if (v === "basin") { if ($("#view-basin").hidden) showBasin(); }
  else if ($("#view-library").hidden) show("library");
});

/* ---------------- Persönliche Startseite ---------------- */
// Name, Daten, Foto und Sprachnachricht liegen nur im privaten Speicher (start.json) und werden auf dem Gerät gemerkt:
// { name, seit: "JJJJ-MM-TT", geburtstag: "JJJJ-MM-TT", geburtstagVonMir: "MM-TT", foto, nachricht }
const personal = () => store.get("persoenlich", {});
const isoDate = (x) => { const [y, m, d] = x.split("-").map(Number); return new Date(y, m - 1, d, 12); };
async function loadPersonal() {
  try {
    const r = await fetch(cloudUrl("start.json"), { cache: "no-store" });
    if (r.ok) store.set("persoenlich", await r.json());
  } catch {}                                       // ohne Internet gilt der letzte Stand
  if (!$("#view-start").hidden) renderStart();
  showPersonalFiles();
}
const shownFiles = {};
async function showPersonalFiles() {
  const p = personal();
  if (p.foto && shownFiles.foto !== p.foto) try {
    const url = URL.createObjectURL(await memoryFile(p.foto, "image/jpeg"));
    document.querySelectorAll("[data-foto]").forEach((i) => { i.src = url; i.hidden = false; });
    shownFiles.foto = p.foto;
  } catch {}
  if (p.nachricht && shownFiles.nachricht !== p.nachricht) try {
    voice.src = URL.createObjectURL(await memoryFile(p.nachricht, "audio/mp4"));
    shownFiles.nachricht = p.nachricht; $("#st-voice").hidden = false; updateVoice();
  } catch {}
}

// Zum Ausprobieren: ?datum=2027-02-21 in der Adresse zeigt die Seite für diesen Tag
function heute() {
  const q = new URLSearchParams(location.search).get("datum");
  const m = q && /^(\d{4})-(\d{2})-(\d{2})$/.exec(q);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
  d.setHours(12, 0, 0, 0);
  return d;
}
function ostersonntag(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day, 12);
}
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
function monateZusammen(d, seit) {
  return (d.getFullYear() - seit.getFullYear()) * 12 + d.getMonth() - seit.getMonth() - (d.getDate() < seit.getDate() ? 1 : 0);
}
function sonderText(d, name) {
  const tag = d.getDate(), monat = d.getMonth() + 1, jahr = d.getFullYear(), p = personal();
  const an = (x) => !!x && x.slice(-5) === `${String(monat).padStart(2, "0")}-${String(tag).padStart(2, "0")}`;
  const seit = p.seit && isoDate(p.seit);
  if (an(p.geburtstag))
    return `Alles Liebe zu deinem ${jahr - isoDate(p.geburtstag).getFullYear()}. Geburtstag, ${name}! Heute dreht sich alles nur um dich.`;
  if (an(p.geburtstagVonMir))
    return "Heute hab ich Geburtstag, und mein schönstes Geschenk bist du.";
  if (seit && an(p.seit) && jahr > seit.getFullYear()) {
    const j = jahr - seit.getFullYear();
    return `Heute vor ${j} ${j === 1 ? "Jahr" : "Jahren"} hat alles angefangen. Danke für jeden einzelnen Tag mit dir.`;
  }
  if (!name) return "";
  if (monat === 12 && tag === 24) return `Frohe Weihnachten, ${name}. Mit dir ist Weihnachten am allerschönsten.`;
  if (monat === 12 && (tag === 25 || tag === 26)) return `Frohe Weihnachten, ${name}!`;
  const ostern = ostersonntag(jahr), ostermontag = new Date(ostern); ostermontag.setDate(ostern.getDate() + 1);
  if (sameDay(d, ostern) || sameDay(d, ostermontag)) return `Frohe Ostern, ${name}!`;
  if (seit && tag === seit.getDate()) return `Heute sind es ${monateZusammen(d, seit)} Monate mit dir. Ich hab dich lieb.`;
  return "";
}
function renderStart() {
  const d = heute();
  const p = personal(), name = p.name || "", seit = p.seit ? isoDate(p.seit) : null;

  // Look nach dem Band, das sie gerade hört
  const last = store.get("last", null);
  const book = BOOKS.find((b) => b.id === last) || BOOKS[0];
  $("#view-start").style.setProperty("--leather", book.leather);

  $("#st-date").textContent = d.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  $("#st-greet").textContent = greeting() + (name ? "," : "");
  $("#st-name").textContent = name; $("#st-name").hidden = !name;
  const sp = sonderText(d, name);
  $("#st-special").hidden = !sp;
  $("#st-special").textContent = sp;

  $("#st-count").hidden = !seit;
  if (seit) {
    const tage = Math.round((d - seit) / 86400000) + 1;   // der erste Tag zählt mit
    $("#st-days").textContent = tage.toLocaleString("de-DE");
    $("#st-days-label").textContent = tage === 1 ? "Tag zusammen" : "Tage zusammen";
    const mon = monateZusammen(d, seit), j = Math.floor(mon / 12), rm = mon % 12;
    const teile = [];
    if (j) teile.push(`${j} ${j === 1 ? "Jahr" : "Jahre"}`);
    if (rm) teile.push(`${rm} ${rm === 1 ? "Monat" : "Monate"}`);
    // Tage seit dem letzten Monatstag (gibt es ihn im Monat nicht, zählt der letzte Tag)
    const m0 = new Date(seit.getFullYear(), seit.getMonth() + mon, 1, 12);
    m0.setDate(Math.min(seit.getDate(), new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()));
    const rt = Math.round((d - m0) / 86400000);
    if (rt > 0) teile.push(`${rt} ${rt === 1 ? "Tag" : "Tage"}`);
    $("#st-since").textContent = `${teile.length ? [teile.slice(0, -1).join(", "), teile.at(-1)].filter(Boolean).join(" und ") : "frisch verliebt"}\nseit dem ${seit.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}`;
  }

  // Hör-Fortschritt
  const m = last && meta[last];
  const prog = $("#st-progress");
  if (m) {
    const pos = store.get("pos-" + last, 0);
    const i = chapterIndexAt(m.chapters, pos);
    const pct = Math.min(100, Math.round((pos / m.duration) * 100)), done = isDone(last), next = done && nextBook(last);
    prog.innerHTML = done ? `<span class="lbl">Band ${book.id} zu Ende gehört</span><span class="ttl">${next ? "Als Nächstes: " + next.title : book.title}</span>`
      : `<span class="lbl">Du hörst gerade Band ${book.id}</span><span class="ttl">${book.title}</span>
      <span class="sub"><span>${chapterFull(book.id, m.chapters[i], i)}</span><span>${pct}&nbsp;%</span></span>
      <span class="bar"><span class="bar-fill" style="width:${pct}%"></span></span>`;
  } else {
    const n = Object.keys(meta).length;
    prog.innerHTML = `<span class="lbl">Dein Regal</span><span class="ttl">${n ? "Such dir ein Buch aus, ich lese es dir vor." : "Drei Bücher warten auf dich, vorgelesen von mir."}</span>`;
  }
  document.body.classList.add("on-start");
}
function leaveStart() {
  const s = $("#view-start");
  if (s.hidden || s.classList.contains("leaving")) return;
  voice.pause();
  s.classList.add("leaving");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) startLeft();
}
function hideStart() {
  voice.pause();
  $("#view-start").hidden = true; $("#view-start").classList.remove("leaving"); document.body.classList.remove("on-start");
}
function startLeft() {
  if (!$("#view-start").classList.contains("leaving")) return;
  hideStart(); show("library"); renderLibrary(); updateMini();
}
$("#view-start").addEventListener("animationend", (e) => { if (e.target === e.currentTarget) startLeft(); });
$("#st-go").addEventListener("click", leaveStart);
function showStart() {
  closePlayer();
  $("#view-library").hidden = true; $("#view-book").hidden = true; $("#view-basin").hidden = true; basinStop();
  renderStart();
  $("#view-start").hidden = false;
  $("#scroll").scrollTop = 0;
}
$("#to-start").addEventListener("click", showStart);

// Sprachnachricht: Knopf erscheint nur, wenn im privaten Speicher eine liegt
const voice = $("#voice");
function updateVoice() {
  const on = !voice.paused;
  $("#st-voice").classList.toggle("playing", on);
  $("#st-voice-icon").innerHTML = on ? ICON_PAUSE : ICON_PLAY;
}
$("#st-voice").addEventListener("click", () => {
  if (voice.paused) { if (!audio.paused) audio.pause(); voice.play().catch(() => {}); } else voice.pause();
});
["play", "pause", "ended"].forEach((ev) => voice.addEventListener(ev, updateVoice));

/* ---------------- Versteckt: alles auf Anfang (3 Sekunden auf „Denkarium“ über dem Regal drücken) ---------------- */
{
  const w = $("#wordmark"); let timer = 0, x = 0, y = 0;
  const stop = () => clearTimeout(timer);
  w.addEventListener("pointerdown", (e) => { x = e.clientX; y = e.clientY; stop(); timer = setTimeout(() => openSheet("#sheet-reset"), 3000); });
  w.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 14) stop(); });
  for (const n of ["pointerup", "pointercancel", "pointerleave"]) w.addEventListener(n, stop);
  w.addEventListener("contextmenu", (e) => e.preventDefault());
  $("#reset-no").addEventListener("click", closeSheets);
  $("#reset-yes").addEventListener("click", resetAll);
}
async function resetAll() {
  if (Object.keys(saving).length) { closeSheets(); toast("Gerade wird noch ein Buch gespeichert. Warte kurz und versuch es dann nochmal."); return; }
  const b = $("#reset-yes"); b.disabled = true; b.textContent = "Wird zurückgesetzt …";
  audio.pause();
  store.set = () => {};                             // ab jetzt schreibt nichts mehr den alten Stand zurück
  try { await idb("readwrite", (s) => s.clear()); } catch {}
  for (const bk of BOOKS) try { await (await navigator.storage.getDirectory()).removeEntry(fname(bk.id)); } catch {}
  Object.keys(localStorage).filter((k) => k.startsWith("vg-")).forEach((k) => localStorage.removeItem(k));
  location.replace(location.pathname);
}

/* ---------------- Zugangscode ---------------- */
$("#code-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = cleanCode($("#code").value), b = $("#code-go");
  if (!code) { toast("Der Code hat 12 Zeichen, z. B. abcd-efgh-jkmn."); return; }
  b.disabled = true; b.textContent = "Wird geprüft …";
  try { await connect(code); seedThreads(); loadMemories(); loadPersonal(); $("#code").blur(); toast("Alles bereit. Viel Spaß beim Hören!"); }
  catch (err) { toast(err.name === "WrongCode" ? err.message : "Keine Verbindung. Prüf das Internet und versuch es nochmal."); }
  b.disabled = false; b.textContent = "Freischalten";
  renderLibrary(); renderStart();
});

/* ---------------- Start ---------------- */
(async function init() {
  history.replaceState({ v: "library" }, "");
  Object.assign(meta, store.get("meta", {}));
  // Metadaten mit der Datenbank abgleichen
  try {
    for (const b of BOOKS) {
      if (!meta[b.id] || meta[b.id].store === "online") continue;
      let ok = false;
      try { ok = !!(await loadAudio(b.id)); } catch {}
      if (!ok) delete meta[b.id];
    }
    store.set("meta", meta);
  } catch {}
  applyShelf(); seedThreads();
  renderLibrary(); renderStart();
  showPersonalFiles();
  // Persönlicher Link (…#k=CODE) oder gespeicherter Code: Regal im Hintergrund auffrischen
  const code = (/[#&]k=/.test(location.hash) && cleanCode(location.hash)) || store.get("code", "");
  if (code) connect(code).then(() => {
    seedThreads(); loadMemories(); loadPersonal(); renderLibrary(); updateMini();
    if (!$("#view-start").hidden) renderStart();
    if (!$("#view-book").hidden && shownBook && !(shownBook.id in saving)) renderBook();
  }).catch((err) => { if (err.name === "WrongCode") toast(err.message); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
})();
