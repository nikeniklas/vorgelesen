"use strict";
/* Erinnerungen im Denkarium: Jedes zu Ende gehörte Kapitel schenkt einen Faden.
   Persönliches (Fotos, Texte, Ton) kommt aus dem privaten Speicher: erinnerungen.json.
   Kapitel ohne eigene Erinnerung bringen einen kleinen Fund aus dieser Liste. */

// Ein geheimnisvolles Wort je Kapitel, steht unter dem schwebenden Faden
const WORTE = {
  1: ["Lichter", "Boa", "Briefe", "Bumm!", "Zauberstab", "Zugpfiff", "Hut", "Kessel", "Besen", "Kürbis", "Schnatz", "Spiegel", "Karte", "Drachenei", "Mondlicht", "Schlüssel", "Stein"],
  2: ["Augen", "Torte", "Autoflug", "Flohpulver", "Weide", "Wichtel", "Schnecken", "Geister", "Schrift", "Klatscher", "Duell", "Miau?", "Tinte", "Spinnen", "Tuut!", "Tiefe", "Phönix", "Socke"],
  3: ["Eulen", "Ballon", "KNALL!", "Kater", "Frost", "Teesatz", "Irrwicht", "Hiiilfe!", "Donner", "Fußspuren", "Geschenk", "Silber", "Wettflug", "Frechheit", "Pokal", "Kugel", "Pfoten", "Freunde", "Ratte", "Vollmond", "Sanduhr", "Schuhu!"],
};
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
// Band 2 und 3 leihen sich die Fotos aus Band 1, fest durcheinandergemischt. Ein eigenes Foto hat Vorrang.
const GELIEHEN = {
  2: [7, 9, 17, 3, 16, 10, 12, 4, 13, 2, 14, 1, 6, 8, 11, 15, 5, 17],
  3: [5, 16, 10, 13, 15, 9, 11, 2, 6, 14, 17, 4, 12, 1, 8, 3, 7, 15, 11, 5, 14, 17],
};
function memories() {
  const items = { ...(store.get("erinnerungen", { items: {} }).items || {}) };
  for (const b in GELIEHEN) GELIEHEN[b].forEach((von, i) => {
    const k = `${b}-${i + 1}`, bild = items["1-" + von]?.bild;
    if (bild && !items[k]?.bild) items[k] = { ...items[k], bild };
  });
  return items;
}
const isNew = (v, k, mem) => v === 0 || (v === 1 && !!mem[k]);     // kommt später etwas Persönliches dazu, leuchtet der Faden wieder
const byChapter = (a, b) => { const [x, y] = a.split("-"), [u, v] = b.split("-"); return x - u || y - v; };

function earnThread(id, i) {
  const f = faeden(), k = `${id}-${i + 1}`;
  if (k in f) return;
  f[k] = 0; store.set("faeden", f);
  renderBasinCard();
  if (!$("#view-basin").hidden) renderThreads();
  if (!document.hidden) toast("Ein neuer Faden wartet bei deinen Erinnerungen", goBasin);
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
// Vom Hinweis „Ein neuer Faden …“ aus: egal, was gerade offen ist, direkt ans Becken. Das Hörbuch läuft weiter.
function goBasin() {
  if (!$("#view-start").hidden) hideStart();
  closePlayer();
  if (!$("#view-basin").hidden) { if (!pouring) closeMemory(); return; }
  // Aus dem Player heraus nimmt das Becken dessen Platz ein, damit „Regal“ auch zum Regal führt
  if (history.state?.v === "player") { showBasin(); history.replaceState({ v: "basin" }, ""); } else openBasin();
}
function showBasin() { show("basin"); renderThreads(); basinStart(); }
function renderThreads() {
  const news = newThreads(), box = $("#threads"), shown = news.slice(0, 5);
  $("#basin-hint").textContent = news.length ? "Tippe einen Faden an oder zieh ihn ins Becken." + (news.length > 5 ? ` ${news.length - 5} weitere warten.` : "")
    : Object.keys(faeden()).length ? "Mit jedem Kapitel, das du zu Ende hörst, kommt ein neuer Faden dazu." : "Jedes Kapitel, das du zu Ende hörst, schenkt dir einen Faden. Lass ihn ins Becken gleiten.";
  box.innerHTML = "";
  shown.forEach((k, i) => {
    const [b, c] = k.split("-"), el = document.createElement("button"), off = i - (shown.length - 1) / 2;
    el.className = "thread"; el.setAttribute("aria-label", `Faden aus Band ${b}, Kapitel ${c}: ${chapterName(b, c - 1)}`);
    el.style.left = `${50 + off * 18.5}%`; el.style.top = `${8 + Math.abs(off) * 9}px`; el.style.setProperty("--d", `${-i * 1.3}s`);
    el.innerHTML = `<svg viewBox="0 0 40 92" aria-hidden="true"><path d="M21 3C6 16 34 26 20 42S8 66 22 88"/><path d="M19 6c-11 12 14 22 3 37S11 68 19 84"/></svg><span>${WORTE[b]?.[c - 1] || "Faden"}</span>`;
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
    t.className = "t"; t.textContent = m ? chapterName(b, c - 1) || m.text || "Eine Erinnerung" : FUNDE[b]?.[c - 1] || "Ein silberner Faden.";
    d.className = "d"; d.textContent = `Band ${b}, Kapitel ${c}` + (m || !chapterName(b, c - 1) ? "" : `: ${chapterName(b, c - 1)}`);
    if (m) bt.className = "own";
    bt.append(t, d); bt.addEventListener("click", () => revisit(k)); li.append(bt); $("#mem-list").append(li);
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
      const pic = divePhoto(k);                   // Foto schon holen, während der Faden fällt
      setTimeout(() => (basinStir = 1), 780);
      await Promise.race([an.finished.catch(() => {}), waitMs(1300)]);
      await waitMs(200);
      if (!$("#view-basin").hidden) await dive(k, pic);
    }
    if ($("#view-basin").hidden) return;           // inzwischen zurückgegangen: Faden bleibt neu
    openMemory(k);
    const f = faeden(); f[k] = memories()[k] ? 2 : 1; store.set("faeden", f);
  } finally { pouring = false; if (!$("#view-basin").hidden) renderThreads(); renderBasinCard(); }
}

// Schon Angesehenes: gleich eintauchen, ohne Faden
async function revisit(k) {
  if (pouring) return;
  pouring = true;
  try { if (!calm()) await dive(k, divePhoto(k)); if (!$("#view-basin").hidden) openMemory(k); } finally { pouring = false; }
}

/* ---------- Eine Erinnerung ansehen ---------- */
let memUrls = [], memNo = 0;
function openMemory(k) {
  const m = memories()[k], [b, c] = k.split("-"), box = $("#mem-inner"), no = ++memNo;
  box.innerHTML = ""; $("#mem .mem-back")?.remove();
  const add = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; box.append(e); return e; };
  const fail = (e, what) => { if (no === memNo) { e.className = "help"; e.textContent = `${what} lädt gerade nicht. Prüf das Internet und schau später nochmal hinein.`; } };
  if (m && m.bild) {
    const ph = add("div", "mem-photo wait");
    memoryFile(m.bild, "image/jpeg").then((blob) => {
      if (no !== memNo) return;
      const img = new Image(); img.alt = m.text || "Eure Erinnerung"; img.src = URL.createObjectURL(blob); memUrls.push(img.src);
      img.onload = () => { ph.classList.remove("wait"); setTimeout(() => { if (no === memNo) chapterMagic(img, +b, +c); }, 1100); };
      img.addEventListener("click", () => chapterMagic(img, +b, +c)); ph.append(img);
      const bg = img.cloneNode(); bg.alt = ""; bg.className = "mem-back"; $("#mem").prepend(bg);
    }).catch(() => fail(ph, "Das Foto"));
  }
  // Ohne Foto spielt der Zauber auf einer kleinen Bühne im Nebel, darin liegt der Fund
  if (!m || !m.bild) {
    const wrap = add("div", "mem-photo"), st = document.createElement("div"), tx = document.createElement("p");
    st.className = "mem-stage"; tx.textContent = m ? "" : FUNDE[b]?.[c - 1] || "Ein silberner Faden."; st.append(tx); wrap.append(st);
    st.addEventListener("click", () => chapterMagic(st, +b, +c));
    setTimeout(() => { if (no === memNo) chapterMagic(st, +b, +c); }, 1300);
  }
  const moment = MOMENTE[b]?.[c - 1];
  add("p", "mem-from", `Band ${b}, Kapitel ${c}`);
  if (chapterName(b, c - 1)) add("h2", "mem-title", chapterName(b, c - 1));
  if (moment) add("p", "mem-moment", moment);
  if (m && m.text) add("p", "mem-text", m.text);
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
  const ok = add("button", "btn ghost mem-close", "Zurück ins Becken");
  ok.addEventListener("click", surface);
  basinStop();
  $("#mem").hidden = false; ok.focus({ preventScroll: true });
}
function closeMemory() {
  if ($("#mem").hidden) return;
  memNo++; $("#mem").hidden = true; $("#mem .mem-back")?.remove(); $("#mem-inner").innerHTML = "";
  const a = $("#mem-audio"); a.pause(); a.onplay = a.onpause = a.onended = null; a.removeAttribute("src");
  memUrls.forEach((u) => URL.revokeObjectURL(u)); memUrls = [];
  if (!$("#view-basin").hidden) basinStart();
}

/* ---------- Das Becken ---------- */
const BASIN = { y: .505, q: .29 };                 // Höhe der Oberfläche in der Zeichnung, Blickwinkel (1 = genau von oben)
const STRANDS = Array.from({ length: 26 }, (_, i) => ({ r: .12 + .8 * ((i * .618) % 1), a: i * 2.4, len: .7 + (i % 5) * .28, w: .7 + (i % 4) * .55, v: .16 + (i % 3) * .05 }));
const RUNES = [[[0, 0, 0, 2], [0, .2, 1, .8], [1, .8, 0, 1.3]], [[0, 2, .5, 0], [.5, 0, 1, 2]], [[0, 0, 0, 2], [1, 0, 1, 2], [0, .7, 1, 1.3]], [[.5, 0, .5, 2], [0, .5, .5, 0], [1, .5, .5, 0]], [[0, 0, 1, 2], [1, 0, 0, 2]], [[0, 0, 0, 2], [0, 0, 1, .6], [0, .8, 1, 1.4]], [[.5, 0, 1, 1], [1, 1, .5, 2], [.5, 2, 0, 1], [0, 1, .5, 0]]];
let basinRaf = 0, basinStir = 0, basinRot = 0;
function basinStop() { cancelAnimationFrame(basinRaf); basinRaf = 0; }
function basinGeo(W, H) { const cy = H * BASIN.y, R = Math.min(W * .43, 190); return { cx: W / 2, cy, R, q: BASIN.q, foot: Math.min(1.12, (H - 6 - cy) / R) }; }
function basinStart() {
  basinStop();
  const c = $("#basin-canvas"), W = c.clientWidth, H = c.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (!W) return;
  c.width = W * k; c.height = H * k; c.style.visibility = "";
  const g = c.getContext("2d"); g.scale(k, k);
  const geo = basinGeo(W, H);
  let last = 0;
  const frame = (now) => {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    basinStir = Math.max(0, basinStir - dt * .55);
    basinRot += dt * (1 + basinStir * 9);
    g.clearRect(0, 0, W, H);
    paintBasin(g, geo, basinStir);
    if (!calm() && !$("#view-basin").hidden) basinRaf = requestAnimationFrame(frame);
  };
  basinRaf = requestAnimationFrame(frame);
}
function paintBasin(g, { cx, cy, R, q, foot }, stir, under) {
  const d = Math.sqrt(Math.max(0, 1 - q * q)) / Math.sqrt(1 - BASIN.q * BASIN.q);      // sichtbare Höhe der Schale, von oben 0
  const ry = R * q * (.84 + .04 * (1 - d)), thick = Math.pow(Math.max(1, R / 190), .75);
  basinStone(g, cx, cy, R, q, foot, d);
  g.save(); g.beginPath(); g.ellipse(cx, cy, R * .88, ry, 0, 0, 7); g.clip();
  const f = g.createRadialGradient(cx, cy, 0, cx, cy, R * .9);
  f.addColorStop(0, `rgba(${215 + stir * 40 | 0},232,255,${.8 + stir * .2})`); f.addColorStop(.35, "#7f9fd0"); f.addColorStop(1, "#1b2850");
  g.fillStyle = f; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  if (under) under.photo();                        // die Erinnerung liegt unter den Strähnen
  g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  const show = under ? under.strands : 1;
  if (show > 0) for (const s of STRANDS) {
    const a0 = s.a + basinRot * s.v / (.35 + s.r);
    g.strokeStyle = `rgba(205,224,255,${(.2 + .3 * (1 - s.r) + stir * .2) * show})`; g.lineWidth = s.w * thick;
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const u = i / 30, a = a0 + u * s.len * 1.7, r = s.r * (1 - u * .38); g.lineTo(cx + Math.cos(a) * r * R * .88, cy + Math.sin(a) * r * ry); }
    g.stroke();
  }
  if (stir > 0 && !under) for (let i = 0; i < 3; i++) {
    const u = (1 - stir) * 1.5 - i * .16; if (u <= 0 || u > 1) continue;
    g.strokeStyle = `rgba(240,247,255,${(1 - u) * .8})`; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, R * .88 * u, ry * u, 0, 0, 7); g.stroke();
  }
  g.restore();
  // Schein über der Oberfläche
  const l = g.createRadialGradient(cx, cy - 6, 0, cx, cy - 6, R * 1.05), glow = under ? .17 * show : .17 + stir * .4;
  l.addColorStop(0, `rgba(180,210,255,${glow})`); l.addColorStop(1, "rgba(180,210,255,0)");
  g.fillStyle = l; g.fillRect(cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2);
}
function basinRune(g, ru, x, y, w, h) {
  g.beginPath(); for (const [x1, y1, x2, y2] of ru) { g.moveTo(x + (x1 - .5) * w, y + y1 * h); g.lineTo(x + (x2 - .5) * w, y + y2 * h); } g.stroke();
}
function basinStone(g, cx, cy, R, q, foot, d) {
  g.lineCap = g.lineJoin = "round";
  if (d > .02) {
    const bot = cy + R * .82 * d, fy = cy + R * foot * d, e = d * R / 168;
    const st = g.createLinearGradient(cx - R, 0, cx + R, 0);
    st.addColorStop(0, "#343b57"); st.addColorStop(.28, "#7a829f"); st.addColorStop(.55, "#545c7b"); st.addColorStop(1, "#1f253d");
    // Fuß
    g.fillStyle = st; g.beginPath();
    g.moveTo(cx - R * .24, bot - 14 * e); g.quadraticCurveTo(cx - R * .2, fy - 14 * e, cx - R * .46, fy - 6 * e);
    g.quadraticCurveTo(cx, fy + 8 * e, cx + R * .46, fy - 6 * e); g.quadraticCurveTo(cx + R * .2, fy - 14 * e, cx + R * .24, bot - 14 * e); g.fill();
    // Schale
    g.beginPath(); g.moveTo(cx - R, cy);
    g.bezierCurveTo(cx - R * .96, cy + R * .5 * d, cx - R * .5, bot, cx, bot);
    g.bezierCurveTo(cx + R * .5, bot, cx + R * .96, cy + R * .5 * d, cx + R, cy); g.fill();
    const sh = g.createLinearGradient(0, cy, 0, bot); sh.addColorStop(0, "rgba(10,13,28,0)"); sh.addColorStop(1, "rgba(10,13,28,.6)");
    g.fillStyle = sh; g.fill();
    // eingeritzte Zeichen entlang der Wölbung
    g.strokeStyle = `rgba(200,218,255,${.42 * d * d})`; g.lineWidth = 1.5;
    g.save(); g.clip();                              // nur auf der Schale, auch wenn sie kippt
    RUNES.forEach((ru, i) => { const a = (i - 3) * .36; basinRune(g, ru, cx + Math.sin(a) * R * .9, cy + Math.cos(a) * R * q + R * .15 * d, 9 * Math.cos(a), 8.5 * d); });
    g.restore();
  }
  // Rand
  const rim = g.createLinearGradient(cx - R, cy - R * q, cx + R, cy + R * q);
  rim.addColorStop(0, "#5a6280"); rim.addColorStop(.4, "#aab2cc"); rim.addColorStop(1, "#3a415f");
  g.fillStyle = rim; g.beginPath(); g.ellipse(cx, cy, R, R * q, 0, 0, 7); g.fill();
  g.strokeStyle = "rgba(230,238,255,.35)"; g.lineWidth = 1; g.stroke();
  if (d < .5) {                                    // von oben sieht man Zeichen auf dem Rand
    const h = R * .03; g.strokeStyle = `rgba(27,34,62,${.75 * (1 - d * 2)})`; g.lineWidth = R * .008;
    for (let i = 0; i < 21; i++) { g.save(); g.translate(cx, cy); g.scale(1, q); g.rotate(i / 21 * 6.2832); basinRune(g, RUNES[i % 7], 0, -R * .94 - h, h * 1.1, h); g.restore(); }
  }
}

/* ---------- Eintauchen und Auftauchen ---------- */
// Foto vorbereiten: einmal scharf, einmal verschwommen, beide mit weichem Rand
async function divePhoto(k) {
  const m = memories()[k];
  if (!m || !m.bild) return null;
  let url;
  try {
    url = URL.createObjectURL(await memoryFile(m.bild, "image/jpeg"));
    const img = new Image(); img.src = url; await img.decode();
    const f = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * f), h = Math.round(img.naturalHeight * f);
    const canvas = (cw, ch, src) => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, cw, ch); return c; };
    const sharp = canvas(w, h, img), soft = [4, 5, 5, 4, 3, 2, 1].reduce((c, n) => canvas(Math.max(8, w >> n), Math.max(8, h >> n), c), canvas(w >> 2, h >> 2, img));
    for (const c of [sharp, soft]) {
      const x = c.getContext("2d"); x.globalCompositeOperation = "destination-in"; x.setTransform(c.width / 2, 0, 0, c.height / 2, c.width / 2, c.height / 2);
      const r = x.createRadialGradient(0, 0, .6, 0, 0, 1); r.addColorStop(0, "#000"); r.addColorStop(1, "transparent"); x.fillStyle = r; x.fillRect(-1, -1, 2, 2);
    }
    return { sharp, soft, w, h };
  } catch { return null; } finally { if (url) URL.revokeObjectURL(url); }
}
const lerp = (a, b, u) => a + (b - a) * u;
let diving = null;                                 // bricht die laufende Fahrt ab
function diveCancel() { if (diving) diving(); }
/* Kamerafahrt: erst kippt das Becken, bis man von oben hineinsieht, dann geht es hinunter in die Erinnerung.
   back = true spielt den Weg zurück. Antippen überspringt. */
function dive(k, photoReady, back = false) {
  diveCancel();
  return new Promise((done) => {
    const own = $("#basin-canvas"), box = own.getBoundingClientRect(), geo = basinGeo(box.width, box.height);
    const W = innerWidth, H = innerHeight, res = Math.min(2, devicePixelRatio || 1), c = document.createElement("canvas");
    c.className = "dive"; c.width = W * res; c.height = H * res; document.body.append(c);
    const g = c.getContext("2d"); g.scale(res, res);
    const x0 = box.left + geo.cx, y0 = box.top + geo.cy, top = Math.min(W, H) * .47, far = Math.max(W, H) * 1.35;
    let photo = null; if (photoReady) photoReady.then((p) => { photo = p; });
    basinStop(); own.style.visibility = "hidden";
    let start = 0, last = 0, raf = 0, over = false, startStir = basinStir;
    const finish = (fade) => {
      if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(guard); diving = null; own.style.visibility = "";
      if (fade) { c.classList.add("out"); setTimeout(() => c.remove(), 650); } else c.remove();
      done();
    };
    const guard = setTimeout(() => finish(false), 6500);      // falls die App in den Hintergrund geht
    diving = () => finish(false);
    c.addEventListener("click", () => finish(true));
    const frame = (now) => {
      start ||= now; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
      const run = now - start, t = back ? 2350 - run * 1.6 : run, end = photo ? 3500 : 2650;
      if (back ? t <= 0 : t >= end) return finish(!back);
      const tilt = smooth(t / 1250), z = clamp01((t - 850) / 1750), zoom = Math.pow(z, 1.5) * (1.6 - .6 * z);
      const R = lerp(geo.R, top, tilt) * Math.pow(far / top, Math.min(1, zoom)), q = lerp(BASIN.q, 1, tilt);
      const cx = lerp(x0, W / 2, tilt), cy = lerp(y0, H * .48, tilt);
      startStir = Math.max(0, startStir - dt * .8);
      basinRot += (back ? -1 : 1) * dt * (1 + startStir * 6 + tilt * 5 * (1 - z * .6));
      g.globalAlpha = 1; g.clearRect(0, 0, W, H);
      g.fillStyle = `rgba(14,18,36,${smooth((back ? t : t / 1.4) / 420)})`; g.fillRect(0, 0, W, H);
      paintBasin(g, { cx, cy, R, q, foot: geo.foot }, startStir * (1 - tilt) + tilt * .35, {
        strands: photo ? 1 - .85 * smooth((t - 1900) / 800) : 1,
        photo() {
          if (!photo) return;
          const cover = Math.max(W / photo.w, H / photo.h), wide = 1.7 * W / photo.w;      // Querformat nicht zu stark beschneiden
          const f = Math.min(cover * 1.3, wide * 1.15) * Math.pow(R / far, .82) * (1 + .05 * clamp01((t - 2600) / 900));
          const w = photo.w * f, h = photo.h * f * q, sharp = smooth((t - 1750) / 800), al = smooth((t - 950) / 800);
          const sway = (1 - sharp) * w * .02, x = cx - w / 2 + Math.sin(t / 170) * sway, y = cy - h / 2 + Math.cos(t / 210) * sway;
          g.globalAlpha = al * (sharp < 1 ? 1 : 0); if (g.globalAlpha) g.drawImage(photo.soft, x, y, w, h);
          g.globalAlpha = al * sharp; if (g.globalAlpha) g.drawImage(photo.sharp, x, y, w, h);
          g.globalAlpha = 1;
        },
      });
      if (!photo) {                                // ohne Foto taucht man in silbernen Nebel
        const m = smooth((t - 1700) / 850), l = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, H * .75);
        l.addColorStop(0, `rgba(150,182,236,${m * .85})`); l.addColorStop(1, `rgba(24,34,68,${m})`); g.fillStyle = l; g.fillRect(0, 0, W, H);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
}
function surface() {
  if ($("#mem").hidden) return;
  if (calm() || $("#view-basin").hidden) { closeMemory(); return; }
  const way = dive(null, null, true);              // liegt über der Erinnerung, darunter wird sie geschlossen
  closeMemory(); basinStop(); $("#basin-canvas").style.visibility = "hidden";
  way.then(() => { if (!$("#view-basin").hidden && $("#mem").hidden) basinStart(); });
}
document.querySelector("#basin-card").addEventListener("click", openBasin);
document.querySelector("#basin-back").addEventListener("click", () => history.back());
document.querySelector("#mem").addEventListener("click", (e) => { if (e.target.id === "mem") surface(); });
