"use strict";
/* Vorgelesen – privater Hörbuch-Player. Audio bleibt lokal im Gerät (IndexedDB). */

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
  const { name, file } = e.data;
  try {
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(name, { create: true });
    const h = await fh.createSyncAccessHandle();
    h.truncate(0);
    let off = 0;
    while (off < file.size) {
      const buf = new Uint8Array(await file.slice(off, off + ${CHUNK}).arrayBuffer());
      let w = 0;
      while (w < buf.length) w += h.write(buf.subarray(w), { at: off + w });
      off += buf.length;
      postMessage({ progress: off / file.size });
    }
    h.flush(); h.close();
    postMessage({ done: true });
  } catch (err) { postMessage({ error: (err && err.name ? err.name + ": " : "") + (err && err.message || err) }); }
};`;
function opfsWrite(name, file, onProgress) {
  return new Promise((res, rej) => {
    const w = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" })));
    w.onmessage = (e) => {
      if (e.data.progress != null) onProgress(e.data.progress);
      if (e.data.done) { w.terminate(); res(); }
      if (e.data.error) { w.terminate(); const er = new Error(e.data.error); if (/Quota/i.test(e.data.error)) er.name = "QuotaExceededError"; rej(er); }
    };
    w.onerror = (e) => { w.terminate(); rej(new Error(e.message || "Worker-Fehler")); };
    w.postMessage({ name, file });
  });
}
async function saveAudio(id, file, onProgress) {
  if (navigator.storage && navigator.storage.getDirectory && typeof Worker !== "undefined") {
    try { await opfsWrite(fname(id), file, onProgress); return "opfs"; }
    catch (err) { if (err.name === "QuotaExceededError") throw err; console.warn("OPFS fehlgeschlagen, nutze IndexedDB", err); }
  }
  onProgress(0.5);
  await idbPut(id, { blob: file });
  onProgress(1);
  return "idb";
}
async function loadAudio(id) {
  const m = meta[id];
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
    <svg class="em" viewBox="0 0 64 64" aria-hidden="true"><use href="#em-${book.id}"/></svg>
    <span class="num">${book.id}</span></div>`;
}
const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
let toastT;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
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
function chapterLabel(ch, i) { return ch.title && ch.title.trim() ? ch.title : `Kapitel ${i + 1}`; }

/* ---------------- Bibliothek ---------------- */
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 17 ? "Hallo" : h < 22 ? "Guten Abend" : "Gute Nacht";
}
function renderLibrary() {
  $("#greeting").textContent = greeting();
  const shelf = $("#shelf");
  shelf.innerHTML = BOOKS.map((b) => {
    const m = meta[b.id];
    const pos = store.get("pos-" + b.id, 0);
    let sub = "Noch nicht geladen";
    if (m) sub = pos > 5 ? `${Math.round((pos / m.duration) * 100)} % gehört` : fmtLong(m.duration);
    return `<button class="volume" data-book="${b.id}" aria-label="Band ${b.id}: ${b.title}">
      ${coverHTML(b, m ? "" : "empty")}<span class="plank" aria-hidden="true"></span>
      <span class="vol-meta"><strong>${b.title}</strong>${sub}</span></button>`;
  }).join("");
  shelf.querySelectorAll(".volume").forEach((el) => el.addEventListener("click", () => openBook(+el.dataset.book)));

  const last = store.get("last", null);
  const lb = last && meta[last] ? BOOKS.find((b) => b.id === last) : null;
  $("#resume").hidden = !lb;
  if (lb) {
    const m = meta[lb.id], pos = store.get("pos-" + lb.id, 0);
    const i = chapterIndexAt(m.chapters, pos);
    $("#resume-cover").innerHTML = coverHTML(lb);
    $("#resume-cover").firstElementChild.style.height = "100%";
    $("#resume-title").textContent = lb.title;
    $("#resume-meta").textContent = `${chapterLabel(m.chapters[i], i)}, noch ${fmtLong(m.duration - pos)}`;
    $("#resume-bar").style.width = `${(pos / m.duration) * 100}%`;
  }
  const loaded = Object.keys(meta).length;
  $("#storage-note").textContent = loaded === 0
    ? "Lade die Hörbücher einmal in die App, danach funktioniert alles auch ohne Internet."
    : "";
}

/* ---------------- Buchansicht ---------------- */
let shownBook = null;
function show(view) {
  $("#view-library").hidden = view !== "library";
  $("#view-book").hidden = view !== "book";
  window.scrollTo(0, 0);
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
    list.innerHTML = "";
    return;
  }
  const pos = store.get("pos-" + b.id, 0);
  const curI = chapterIndexAt(m.chapters, pos);
  const isCur = current && current.book.id === b.id;
  acts.innerHTML = `<button class="btn primary" id="go">${ICON_PLAY}${pos > 5 ? "Weiterhören" : "Anhören"}</button>`;
  $("#go").addEventListener("click", () => startBook(b.id, null, true));
  list.innerHTML = m.chapters.map((c, i) => {
    const end = i + 1 < m.chapters.length ? m.chapters[i + 1].start : m.duration;
    const cls = i < curI ? "done" : i === curI && (pos > 5 || isCur) ? "current" : "";
    return `<li class="${cls}"><button data-i="${i}"><span class="n">${i + 1}</span><span class="t">${chapterLabel(c, i)}</span><span class="d">${fmt(end - c.start)}</span></button></li>`;
  }).join("") + `<li><button id="remove" class="remove"><span></span><span class="t help">Hörbuch von diesem Handy entfernen</span><span></span></button></li>`;
  list.querySelectorAll("button[data-i]").forEach((el) =>
    el.addEventListener("click", () => startBook(b.id, m.chapters[+el.dataset.i].start, true)));
  let armed = false;
  $("#remove").addEventListener("click", async (e) => {
    const t = e.currentTarget.querySelector(".t");
    if (!armed) { armed = true; t.textContent = "Nochmal tippen zum Entfernen"; setTimeout(() => { armed = false; t.textContent = "Hörbuch von diesem Handy entfernen"; }, 3500); return; }
    if (current && current.book.id === b.id) { audio.pause(); audio.removeAttribute("src"); current = null; updateMini(); }
    await removeAudio(b.id); delete meta[b.id]; store.set("meta", meta);
    toast("Hörbuch entfernt"); renderBook(); renderLibrary();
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
async function startBook(id, at = null, open = false) {
  const book = BOOKS.find((b) => b.id === id);
  if (!current || current.book.id !== id) {
    let blob = null;
    try { blob = await loadAudio(id); } catch (err) { console.error(err); }
    if (!blob) { toast("Dieses Hörbuch ist nicht mehr auf dem Handy. Wähle die Datei erneut."); delete meta[id]; store.set("meta", meta); renderLibrary(); return; }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(blob);
    current = { book, chapters: meta[id].chapters, duration: meta[id].duration };
    audio.src = objectUrl;
    audio.playbackRate = store.get("speed", 1);
    const pos = at ?? store.get("pos-" + id, 0);
    await new Promise((r) => { if (audio.readyState >= 1) r(); else audio.addEventListener("loadedmetadata", r, { once: true }); });
    audio.currentTime = pos >= current.duration - 2 ? 0 : pos;
  } else if (at != null) {
    audio.currentTime = at;
  }
  audio.defaultPlaybackRate = audio.playbackRate = store.get("speed", 1);
  store.set("last", id);
  try { await audio.play(); } catch {}
  setMediaSession();
  updateAll();
  if (open) openPlayer();
}
function togglePlay() {
  if (!current) { const last = store.get("last", null); if (last && meta[last]) startBook(last); return; }
  audio.paused ? audio.play() : audio.pause();
}
function seekBy(d) { if (current) audio.currentTime = Math.min(Math.max(0, audio.currentTime + d), current.duration - 0.5); }
function gotoChapter(delta) {
  if (!current) return;
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  const [s] = chapterBounds(i);
  let target = i + delta;
  if (delta < 0 && audio.currentTime - s > 4) target = i; // erst an den Kapitelanfang
  target = Math.max(0, Math.min(current.chapters.length - 1, target));
  audio.currentTime = current.chapters[target].start + 0.01;
}
function savePos() { if (current && audio.currentTime > 0) store.set("pos-" + current.book.id, audio.currentTime); }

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
  const t = audio.currentTime || 0;
  const i = chapterIndexAt(current.chapters, t);
  const [s, e] = chapterBounds(i);
  const playing = !audio.paused;
  $("#player").classList.toggle("playing", playing);
  $("#play").innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
  $("#play").setAttribute("aria-label", playing ? "Pausieren" : "Abspielen");
  $("#player-chapter").textContent = chapterLabel(current.chapters[i], i);
  const restBook = (current.duration - t) / (audio.playbackRate || 1);
  let rem = `noch ${fmtLong(restBook)} im Buch`;
  if (sleep.mode === "chapter") rem = "Stoppt am Ende des Kapitels";
  else if (sleep.mode !== "off") rem = `Stoppt in ${Math.max(1, Math.ceil((sleep.until - Date.now()) / 60000))} Min.`;
  $("#player-remaining").textContent = rem;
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
    : `${Math.max(1, Math.ceil((sleep.until - Date.now()) / 60000))} Min.`;
}
function updateMini() {
  const mini = $("#mini");
  const last = store.get("last", null);
  const book = current ? current.book : last && meta[last] ? BOOKS.find((b) => b.id === last) : null;
  mini.hidden = !book;
  if (!book) return;
  const m = current ? current : meta[book.id];
  const t = current ? audio.currentTime : store.get("pos-" + book.id, 0);
  const i = chapterIndexAt(m.chapters, t);
  if (!$("#mini-cover").firstElementChild || $("#mini-cover").dataset.b != book.id) {
    $("#mini-cover").innerHTML = coverHTML(book); $("#mini-cover").dataset.b = book.id;
  }
  $("#mini-title").textContent = chapterLabel(m.chapters[i], i);
  $("#mini-sub").textContent = `Band ${book.id}`;
  $("#mini-toggle").innerHTML = current && !audio.paused ? ICON_PAUSE : ICON_PLAY;
  $("#mini-toggle").setAttribute("aria-label", current && !audio.paused ? "Pausieren" : "Abspielen");
  $("#mini-progress").style.width = `${(t / m.duration) * 100}%`;
}

/* ---------------- Media Session (Sperrbildschirm) ---------------- */
function setMediaSession() {
  if (!("mediaSession" in navigator) || !current) return;
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: chapterLabel(current.chapters[i], i),
    artist: "Vorgelesen",
    album: `Band ${current.book.id}: ${current.book.title}`,
    artwork: [{ src: `icons/cover-${current.book.id}.png`, sizes: "512x512", type: "image/png" }],
  });
  const ms = navigator.mediaSession;
  const set = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  set("play", () => audio.play());
  set("pause", () => audio.pause());
  set("seekbackward", () => seekBy(-30));
  set("seekforward", () => seekBy(30));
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
function setSleep(mode) {
  sleep = mode === "off" ? { mode: "off", until: 0 }
    : mode === "chapter" ? { mode: "chapter", until: 0, chapter: chapterIndexAt(current.chapters, audio.currentTime) }
    : { mode: "min", until: Date.now() + mode * 60000 };
  closeSheets();
  toast(mode === "off" ? "Schlaftimer aus" : mode === "chapter" ? "Stoppt am Ende des Kapitels" : `Stoppt in ${mode} Minuten`);
  updatePlayer();
}
function checkSleep() {
  if (sleep.mode === "off" || !current || audio.paused) return;
  if (sleep.mode === "min" && Date.now() >= sleep.until) {
    audio.pause(); sleep = { mode: "off", until: 0 }; toast("Gute Nacht. Wiedergabe gestoppt.");
  } else if (sleep.mode === "chapter") {
    const [, e] = chapterBounds(sleep.chapter);
    if (audio.currentTime >= e - 0.35) {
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
  const i0 = chapterIndexAt(current.chapters, audio.currentTime);
  $("#sheet-ch-title").textContent = `Band ${current.book.id}: Kapitel`;
  $("#sheet-ch-list").innerHTML = current.chapters.map((c, i) => {
    const [s, e] = chapterBounds(i);
    return `<li class="${i < i0 ? "done" : i === i0 ? "current" : ""}"><button data-i="${i}"><span class="n">${i + 1}</span><span class="t">${chapterLabel(c, i)}</span><span class="d">${fmt(e - s)}</span></button></li>`;
  }).join("");
  $("#sheet-ch-list").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    audio.currentTime = current.chapters[+b.dataset.i].start + 0.01; audio.play(); closeSheets();
  }));
  openSheet("#sheet-chapters");
  const cur = $("#sheet-ch-list .current"); if (cur) cur.scrollIntoView({ block: "center" });
});

/* ---------------- Ereignisse ---------------- */
$("#play").addEventListener("click", togglePlay);
$("#back30").addEventListener("click", () => seekBy(-30));
$("#fwd30").addEventListener("click", () => seekBy(30));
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
  if (!current) { const last = store.get("last", null); if (last) startBook(last, null, true).then(() => audio.pause()); return; }
  openPlayer();
});
$("#resume-btn").addEventListener("click", () => startBook(store.get("last", null), null, true));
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
  if (!current) return;
  const i = chapterIndexAt(current.chapters, audio.currentTime);
  const [s, e] = chapterBounds(i);
  audio.currentTime = Math.min(e - 0.5, s + (seek.value / 1000) * (e - s));
  seeking = false;
});

let lastSave = 0;
audio.addEventListener("timeupdate", () => {
  const now = Date.now();
  if (now - lastSave > 5000) { savePos(); lastSave = now; }
  const i = current ? chapterIndexAt(current.chapters, audio.currentTime) : -1;
  if (i !== lastChapterIdx) { lastChapterIdx = i; setMediaSession(); }
  checkSleep(); updateAll();
});
audio.addEventListener("play", () => { updateAll(); updatePositionState(); });
audio.addEventListener("pause", () => { savePos(); updateAll(); renderLibrary(); });
audio.addEventListener("seeked", () => { savePos(); updatePositionState(); updateAll(); });
audio.addEventListener("ratechange", updatePositionState);
audio.addEventListener("ended", () => { savePos(); toast("Ende des Buches"); updateAll(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) savePos(); else { renderLibrary(); updateAll(); } });
window.addEventListener("pagehide", savePos);

window.addEventListener("popstate", (e) => {
  const v = e.state && e.state.v;
  if (!$("#player").hidden && v !== "player") { closePlayer(); if (v === "book") renderBook(); return; }
  if (v === "book" && shownBook) { renderBook(); show("book"); } else { renderLibrary(); show("library"); }
});

/* ---------------- Start ---------------- */
(async function init() {
  history.replaceState({ v: "library" }, "");
  Object.assign(meta, store.get("meta", {}));
  // Metadaten mit der Datenbank abgleichen
  try {
    for (const b of BOOKS) {
      if (!meta[b.id]) continue;
      let ok = false;
      try { ok = !!(await loadAudio(b.id)); } catch {}
      if (!ok) delete meta[b.id];
    }
    store.set("meta", meta);
  } catch {}
  renderLibrary(); updateMini();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
