"use strict";
/* Erinnerungen im Denkarium: Jedes zu Ende gehörte Kapitel schenkt einen Faden.
   Persönliches (Fotos, Texte, Ton) kommt aus dem privaten Speicher: erinnerungen.json.
   Kapitel ohne eigene Erinnerung bringen einen kleinen Fund aus dieser Liste. */

const FUNDE = {
  1: ["Ein Zitronenbonbon, noch halb eingewickelt.", "Eine Glasscheibe, die plötzlich nicht mehr da ist.", "Ein Brief. Und noch einer. Und noch zwölf.",
    "Ein Geburtstagskuchen, ein bisschen plattgesessen.", "Goldene Funken von einem Zauberstab, der sich gerade entschieden hat.", "Ein Schokofrosch. Leider schon weggehüpft.",
    "Ein Flicken von einem alten Hut. Er summt leise.", "Ein Kessel, der eigentlich nicht so blubbern sollte.", "Ein Hundehaar. Von welchem der drei Köpfe, bleibt offen.",
    "Eine Kürbislaterne, die noch ein wenig nach Troll riecht.", "Ein goldener Schnatz, fast verschluckt.", "Ein Paar dicke Wollsocken.",
    "Eine Sammelkarte. Die Rückseite lohnt sich.", "Eine angekokelte Drachenschuppe.", "Ein silberner Tropfen Mondlicht aus dem Wald.",
    "Ein Schachspringer. Er salutiert.", "Eine Bohne in jeder Geschmacksrichtung. Diese hier ist Ohrenschmalz."],
  2: ["Zwei grüne Augen, die aus der Hecke blinzeln.", "Ein Klecks Sahne von einem Nachtisch, der geflogen ist.", "Ein Gartengnom, noch etwas schwindlig.",
    "Eine Prise Flohpulver. Bitte deutlich sprechen.", "Der Außenspiegel eines hellblauen Autos.", "Ein Autogramm, um das niemand gebeten hat.",
    "Eine Schnecke. Frag lieber nicht.", "Eine Einladung zum fünfhundertsten Todestag.", "Eine Feder, die beim Schreiben kitzelt.",
    "Ein Klatscher mit sehr schlechter Laune.", "Ein leises Zischen, das nur manche verstehen.", "Ein Katzenhaar am falschen Ort.",
    "Ein Tropfen Tinte, der sofort verschwindet.", "Ein limonengrüner Hut.", "Eine Spinne, die es sehr eilig hat.",
    "Ein Taschenspiegel, um vorsichtig um die Ecke zu schauen.", "Eine Phönixfeder, noch warm.", "Eine einzelne Socke. Für manche das schönste Geschenk der Welt."],
  3: ["Ein kleiner Kreisel, der leise pfeift.", "Ein Knopf, der einer sehr runden Tante abgesprungen ist.", "Eine Fahrkarte für einen violetten Bus. Gut festhalten.",
    "Ein rotes Haar von einem sehr großen Kater.", "Ein Stück Schokolade. Hilft wirklich.", "Eine Teetasse, in der man alles Mögliche sehen kann.",
    "Ein Hut mit einem ausgestopften Geier darauf.", "Ein Bilderrahmen. Die Bewohnerin ist kurz ausgegangen.", "Ein Besensplitter. Einen Moment Stille, bitte.",
    "Fußspuren aus Tinte, die einfach weiterlaufen.", "Ein Päckchen ohne Absender.", "Ein Hauch von silbernem Nebel.",
    "Ein Schal, vom Jubeln ganz zerknittert.", "Ein Stück Pergament, das ziemlich frech antwortet.", "Ein Pokal mit sehr vielen Fingerabdrücken.",
    "Eine Kristallkugel. Sie sieht vor allem Nebel.", "Ein Zweig von einem Baum, der zurückschlägt.", "Vier Spitznamen, in eine Tischplatte geritzt.",
    "Ein Umhang. Er liegt hier irgendwo, ganz bestimmt.", "Ein Stück Vollmond, hinter Wolken.", "Eine winzige Sanduhr. Dreimal drehen sollte genügen.",
    "Eine sehr kleine, sehr aufgeregte Eule."],
};

/* ---------- Fäden verdienen ---------- */
// "Band-Kapitel" -> 0 neu, 1 Fund angesehen, 2 eigene Erinnerung angesehen
const faeden = () => store.get("faeden", {});
const memories = () => store.get("erinnerungen", { items: {} }).items || {};
const isNew = (v, k, mem) => v === 0 || (v === 1 && !!mem[k]);     // kommt später etwas Persönliches dazu, leuchtet der Faden wieder
const byChapter = (a, b) => { const [x, y] = a.split("-"), [u, v] = b.split("-"); return x - u || y - v; };

function earnThread(id, i) {
  const f = faeden(), k = `${id}-${i + 1}`;
  if (k in f) return;
  f[k] = 0; store.set("faeden", f);
  renderBasinCard();
  if (!$("#view-basin").hidden) renderThreads();
  if (!document.hidden) toast("Ein neuer Faden wartet bei deinen Erinnerungen");
}
// Kapitel, die schon vor dieser Funktion gehört waren, zählen einmalig mit
function seedThreads() {
  const seeded = store.get("faeden-start", {}), f = faeden();
  for (const b of BOOKS) {
    const m = meta[b.id];
    if (!m || seeded[b.id]) continue;
    seeded[b.id] = 1;
    const n = isDone(b.id) ? m.chapters.length : chapterIndexAt(m.chapters, store.get("pos-" + b.id, 0));
    for (let i = 1; i <= n; i++) f[`${b.id}-${i}`] ??= 0;
  }
  store.set("faeden", f); store.set("faeden-start", seeded);
}
let threadT = 0;                                   // bis hierhin wurde ohne Sprung gehört
function threadReset(t) { threadT = t; }
function threadTick() {
  if (!current || audio.seeking || pendingSeek != null) return;
  const t = audio.currentTime, chs = current.chapters;
  for (let i = 0; i + 1 < chs.length; i++) if (chs[i + 1].start > threadT && chs[i + 1].start <= t) earnThread(current.book.id, i);
  threadT = t;
}

/* ---------- Inhalte aus dem privaten Speicher ---------- */
async function loadMemories() {
  try {
    const r = await fetch(cloudUrl("erinnerungen.json"), { cache: "no-store" });
    if (r.ok) store.set("erinnerungen", await r.json());
    else if (r.status === 404) store.set("erinnerungen", { items: {} });
    else return;
    renderBasinCard();
    if (!$("#view-basin").hidden && !pouring) renderThreads();
  } catch {}                                       // ohne Internet gilt der letzte Stand
}
async function memoryFile(file, type) {
  let rec = null;
  try { rec = await idbGet("mem:" + file); } catch {}
  if (!rec) {
    const r = await fetch(cloudUrl(file));
    if (!r.ok) throw new Error("Erinnerung nicht erreichbar (" + r.status + ")");
    rec = { blob: await r.blob() };
    try { await idbPut("mem:" + file, rec); } catch {}
  }
  return rec.blob.slice(0, rec.blob.size, type);
}

/* ---------- Karte im Regal ---------- */
function newThreads() { const f = faeden(), m = memories(); return Object.keys(f).filter((k) => isNew(f[k], k, m)).sort(byChapter); }
function renderBasinCard() {
  const n = newThreads().length, all = Object.keys(faeden()).length;
  $("#basin-card").hidden = !Object.keys(meta).length;
  $("#basin-card").classList.toggle("glow", n > 0);
  $("#basin-card-sub").textContent = n ? (n === 1 ? "Ein neuer Faden wartet auf dich" : `${n} neue Fäden warten auf dich`)
    : all ? `${all} ${all === 1 ? "Faden" : "Fäden"} gesammelt` : "Hör ein Kapitel zu Ende und schau hinein";
}

/* ---------- Beckenansicht ---------- */
let pouring = false;
function openBasin() { showBasin(); history.pushState({ v: "basin" }, ""); }
function showBasin() { show("basin"); renderThreads(); basinStart(); }
function renderThreads() {
  const news = newThreads(), box = $("#threads"), shown = news.slice(0, 5);
  $("#basin-hint").textContent = news.length ? "Tippe einen Faden an oder zieh ihn ins Becken." + (news.length > 5 ? ` ${news.length - 5} weitere warten.` : "")
    : Object.keys(faeden()).length ? "Mit jedem Kapitel, das du zu Ende hörst, kommt ein neuer Faden dazu." : "Jedes Kapitel, das du zu Ende hörst, schenkt dir einen Faden. Lass ihn ins Becken gleiten.";
  box.innerHTML = "";
  shown.forEach((k, i) => {
    const [b, c] = k.split("-"), el = document.createElement("button"), off = i - (shown.length - 1) / 2;
    el.className = "thread"; el.setAttribute("aria-label", `Faden aus Band ${b}, Kapitel ${c}`);
    el.style.left = `${50 + off * 18.5}%`; el.style.top = `${8 + Math.abs(off) * 9}px`; el.style.setProperty("--d", `${-i * 1.3}s`);
    el.innerHTML = `<svg viewBox="0 0 40 92" aria-hidden="true"><path d="M21 3C6 16 34 26 20 42S8 66 22 88"/><path d="M19 6c-11 12 14 22 3 37S11 68 19 84"/></svg><span>${b}.${c}</span>`;
    dragThread(el, k); box.append(el);
  });
  // schon Angesehenes
  const f = faeden(), mem = memories(), seen = Object.keys(f).filter((k) => !isNew(f[k], k, mem)).sort(byChapter);
  $("#mem-seen").hidden = !seen.length;
  $("#mem-list").innerHTML = "";
  // eigene Erinnerungen zuerst
  for (const k of [...seen.filter((k) => mem[k]), ...seen.filter((k) => !mem[k])]) {
    const li = document.createElement("li"), bt = document.createElement("button"), [b, c] = k.split("-"), m = mem[k];
    const t = document.createElement("span"), d = document.createElement("span");
    t.className = "t"; t.textContent = m ? m.text || (m.bild ? "Ein Foto" : "Eine Aufnahme") : FUNDE[b]?.[c - 1] || "Ein silberner Faden.";
    d.className = "d"; d.textContent = `Band ${b}, Kapitel ${c}`;
    if (m) bt.className = "own";
    bt.append(t, d); bt.addEventListener("click", () => openMemory(k)); li.append(bt); $("#mem-list").append(li);
  }
}
function dragThread(el, k) {
  let sx = 0, sy = 0, dx = 0, dy = 0, down = false;
  el.addEventListener("pointerdown", (e) => { if (pouring) return; down = true; sx = e.clientX; sy = e.clientY; dx = dy = 0; el.setPointerCapture(e.pointerId); el.classList.add("held"); });
  el.addEventListener("pointermove", (e) => { if (!down) return; dx = e.clientX - sx; dy = e.clientY - sy; el.style.translate = `${dx}px ${dy}px`; });
  const drop = (cancel) => {
    if (!down) return; down = false; el.classList.remove("held");
    if (!cancel && (Math.hypot(dx, dy) < 8 || dy > 55)) { pour(el, k); return; }
    el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" }); el.style.translate = "";
  };
  el.addEventListener("pointerup", () => drop(false));
  el.addEventListener("pointercancel", () => drop(true));
  el.addEventListener("click", (e) => { if (e.detail === 0) pour(el, k); });     // Tastatur und VoiceOver
}
async function pour(el, k) {
  if (pouring) return;
  pouring = true;
  try {
    if (!calm()) {
      const a = el.getBoundingClientRect(), c = $("#basin-canvas").getBoundingClientRect();
      const x = c.left + c.width / 2 - (a.left + a.width / 2), y = c.top + c.height * BASIN.y - (a.top + a.height / 2);
      const from = el.style.translate || "0px 0px", [fx, fy] = from.split(" ").map(parseFloat);
      el.style.animation = "none";
      const an = el.animate([{ translate: from, scale: "1", opacity: 1 }, { translate: `${fx + x * .9}px ${fy + y - 50}px`, scale: ".9", opacity: 1, offset: .65 },
        { translate: `${fx + x}px ${fy + y}px`, scale: ".5 .15", opacity: 0 }], { duration: 950, easing: "ease-in-out", fill: "forwards" });
      setTimeout(() => (basinStir = 1), 780);
      await Promise.race([an.finished.catch(() => {}), waitMs(1300)]);
      await waitMs(650);
    }
    if ($("#view-basin").hidden) return;           // inzwischen zurückgegangen: Faden bleibt neu
    openMemory(k);
    const f = faeden(); f[k] = memories()[k] ? 2 : 1; store.set("faeden", f);
  } finally { pouring = false; if (!$("#view-basin").hidden) renderThreads(); renderBasinCard(); }
}

/* ---------- Eine Erinnerung ansehen ---------- */
let memUrls = [], memNo = 0;
function openMemory(k) {
  const m = memories()[k], [b, c] = k.split("-"), box = $("#mem-inner"), no = ++memNo;
  box.innerHTML = "";
  const add = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; box.append(e); return e; };
  const fail = (e, what) => { if (no === memNo) { e.className = "help"; e.textContent = `${what} lädt gerade nicht. Prüf das Internet und schau später nochmal hinein.`; } };
  if (m && m.bild) {
    const ph = add("div", "mem-photo wait");
    memoryFile(m.bild, "image/jpeg").then((blob) => {
      if (no !== memNo) return;
      const img = new Image(); img.alt = m.text || "Eure Erinnerung"; img.src = URL.createObjectURL(blob); memUrls.push(img.src);
      img.onload = () => ph.classList.remove("wait"); ph.append(img);
    }).catch(() => fail(ph, "Das Foto"));
  }
  if (!m || m.text) add("p", m ? "mem-text" : "mem-text find", m ? m.text : FUNDE[b]?.[c - 1] || "Ein silberner Faden.");
  if (m && m.ton) {
    const bt = add("button", "st-voice mem-voice"), a = $("#mem-audio");
    bt.innerHTML = `<span class="st-voice-icon"></span><span>Aufnahme anhören</span>`; bt.disabled = true;
    const paint = () => { bt.classList.toggle("playing", !a.paused); bt.firstElementChild.innerHTML = a.paused ? ICON_PLAY : ICON_PAUSE; bt.setAttribute("aria-label", a.paused ? "Aufnahme anhören" : "Aufnahme pausieren"); };
    a.onplay = a.onpause = a.onended = paint; paint();
    memoryFile(m.ton, "audio/mp4").then((blob) => {
      if (no !== memNo) return;
      a.src = URL.createObjectURL(blob); memUrls.push(a.src); bt.disabled = false;
    }).catch(() => fail(bt, "Die Aufnahme"));
    bt.addEventListener("click", () => { if (a.paused) { audio.pause(); a.play().catch(() => {}); } else a.pause(); });
  }
  add("p", "mem-from", `Aus Band ${b}, Kapitel ${c}`);
  const ok = add("button", "btn ghost mem-close", "Zurück ins Becken");
  ok.addEventListener("click", closeMemory);
  $("#mem").hidden = false; ok.focus({ preventScroll: true });
}
function closeMemory() {
  if ($("#mem").hidden) return;
  memNo++; $("#mem").hidden = true; $("#mem-inner").innerHTML = "";
  const a = $("#mem-audio"); a.pause(); a.onplay = a.onpause = a.onended = null; a.removeAttribute("src");
  memUrls.forEach((u) => URL.revokeObjectURL(u)); memUrls = [];
}

/* ---------- Das Becken ---------- */
const BASIN = { y: .505 };                         // Höhe der Oberfläche in der Zeichnung
let basinRaf = 0, basinStir = 0;
function basinStop() { cancelAnimationFrame(basinRaf); basinRaf = 0; }
function basinStart() {
  basinStop();
  const c = $("#basin-canvas"), W = c.clientWidth, H = c.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (!W) return;
  c.width = W * k; c.height = H * k;
  const g = c.getContext("2d"); g.scale(k, k);
  const cx = W / 2, cy = H * BASIN.y, R = Math.min(W * .43, 190), q = .29;     // Ellipse der Oberfläche
  const strands = Array.from({ length: 26 }, (_, i) => ({ r: .12 + .8 * ((i * .618) % 1), a: i * 2.4, len: .7 + (i % 5) * .28, w: .7 + (i % 4) * .55, v: .16 + (i % 3) * .05 }));
  let rot = 0, last = 0;
  const frame = (now) => {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    basinStir = Math.max(0, basinStir - dt * .55);
    rot += dt * (1 + basinStir * 9);
    g.clearRect(0, 0, W, H);
    basinStone(g, cx, cy, R, q, H);
    // Flüssigkeit
    g.save(); g.beginPath(); g.ellipse(cx, cy, R * .88, R * q * .84, 0, 0, 7); g.clip();
    const f = g.createRadialGradient(cx, cy, 0, cx, cy, R * .9);
    f.addColorStop(0, `rgba(${215 + basinStir * 40 | 0},232,255,${.8 + basinStir * .2})`); f.addColorStop(.35, "#7f9fd0"); f.addColorStop(1, "#1b2850");
    g.fillStyle = f; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (const s of strands) {
      const a0 = s.a + rot * s.v / (.35 + s.r);
      g.strokeStyle = `rgba(205,224,255,${.2 + .3 * (1 - s.r) + basinStir * .2})`; g.lineWidth = s.w;
      g.beginPath();
      for (let i = 0; i <= 14; i++) { const u = i / 14, a = a0 + u * s.len * 1.7, r = R * .88 * s.r * (1 - u * .38); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * q * .95); }
      g.stroke();
    }
    if (basinStir > 0) for (let i = 0; i < 3; i++) {
      const u = (1 - basinStir) * 1.5 - i * .16; if (u <= 0 || u > 1) continue;
      g.strokeStyle = `rgba(240,247,255,${(1 - u) * .8})`; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, R * .88 * u, R * .88 * u * q, 0, 0, 7); g.stroke();
    }
    g.restore();
    // Schein über der Oberfläche
    const l = g.createRadialGradient(cx, cy - 6, 0, cx, cy - 6, R * 1.05);
    l.addColorStop(0, `rgba(180,210,255,${.17 + basinStir * .4})`); l.addColorStop(1, "rgba(180,210,255,0)");
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    if (!calm() && !$("#view-basin").hidden) basinRaf = requestAnimationFrame(frame);
  };
  basinRaf = requestAnimationFrame(frame);
}
function basinStone(g, cx, cy, R, q, H) {
  const bot = cy + R * .82, foot = Math.min(H - 6, bot + R * .3);
  const st = g.createLinearGradient(cx - R, 0, cx + R, 0);
  st.addColorStop(0, "#343b57"); st.addColorStop(.28, "#7a829f"); st.addColorStop(.55, "#545c7b"); st.addColorStop(1, "#1f253d");
  // Fuß
  g.fillStyle = st; g.beginPath();
  g.moveTo(cx - R * .24, bot - 14); g.quadraticCurveTo(cx - R * .2, foot - 14, cx - R * .46, foot - 6);
  g.quadraticCurveTo(cx, foot + 8, cx + R * .46, foot - 6); g.quadraticCurveTo(cx + R * .2, foot - 14, cx + R * .24, bot - 14); g.fill();
  // Schale
  g.beginPath(); g.moveTo(cx - R, cy);
  g.bezierCurveTo(cx - R * .96, cy + R * .5, cx - R * .5, bot, cx, bot);
  g.bezierCurveTo(cx + R * .5, bot, cx + R * .96, cy + R * .5, cx + R, cy); g.fill();
  const sh = g.createLinearGradient(0, cy, 0, bot); sh.addColorStop(0, "rgba(10,13,28,0)"); sh.addColorStop(1, "rgba(10,13,28,.6)");
  g.fillStyle = sh; g.fill();
  // eingeritzte Zeichen entlang der Wölbung
  g.strokeStyle = "rgba(200,218,255,.42)"; g.lineWidth = 1.5; g.lineCap = g.lineJoin = "round";
  const runes = [[[0, 0, 0, 2], [0, .2, 1, .8], [1, .8, 0, 1.3]], [[0, 2, .5, 0], [.5, 0, 1, 2]], [[0, 0, 0, 2], [1, 0, 1, 2], [0, .7, 1, 1.3]], [[.5, 0, .5, 2], [0, .5, .5, 0], [1, .5, .5, 0]], [[0, 0, 1, 2], [1, 0, 0, 2]], [[0, 0, 0, 2], [0, 0, 1, .6], [0, .8, 1, 1.4]], [[.5, 0, 1, 1], [1, 1, .5, 2], [.5, 2, 0, 1], [0, 1, .5, 0]]];
  runes.forEach((ru, i) => {
    const a = (i - 3) * .36, x = cx + Math.sin(a) * R * .9, y = cy + Math.cos(a) * R * q + R * .15, w = 9 * Math.cos(a), h = 8.5;
    g.beginPath(); for (const [x1, y1, x2, y2] of ru) { g.moveTo(x + (x1 - .5) * w, y + y1 * h); g.lineTo(x + (x2 - .5) * w, y + y2 * h); } g.stroke();
  });
  // Rand
  const rim = g.createLinearGradient(cx - R, cy - R * q, cx + R, cy + R * q);
  rim.addColorStop(0, "#5a6280"); rim.addColorStop(.4, "#aab2cc"); rim.addColorStop(1, "#3a415f");
  g.fillStyle = rim; g.beginPath(); g.ellipse(cx, cy, R, R * q, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(230,238,255,.35)"; g.lineWidth = 1; g.stroke();
}
document.querySelector("#basin-card").addEventListener("click", openBasin);
document.querySelector("#basin-back").addEventListener("click", () => history.back());
document.querySelector("#mem").addEventListener("click", (e) => { if (e.target.id === "mem") closeMemory(); });
