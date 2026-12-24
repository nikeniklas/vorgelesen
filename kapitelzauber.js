"use strict";
/* Kapitelnamen, dazu ein Moment aus dem Kapitel und ein kleiner Zauber, der über dem Foto passiert (Band 2 und 3: kapitelzauber2.js) */
const KAPITEL = {
  1: ["Ein Junge überlebt", "Ein Fenster verschwindet", "Briefe von niemandem", "Der Hüter der Schlüssel", "In der Winkelgasse", "Abreise von Gleis neundreiviertel",
    "Der Sprechende Hut", "Der Meister der Zaubertränke", "Duell um Mitternacht", "Halloween", "Quidditch", "Der Spiegel Nerhegeb", "Nicolas Flamel",
    "Norbert, der Norwegische Stachelbuckel", "Der Verbotene Wald", "Durch die Falltür", "Der Mann mit den zwei Gesichtern"],
  2: ["Ein grässlicher Geburtstag", "Dobbys Warnung", "Der Fuchsbau", "Bei Flourish & Blotts", "Die Peitschende Weide", "Gilderoy Lockhart", "Die unheimliche Stimme",
    "Die Todestagsfeier", "Die Schrift an der Wand", "Der besessene Klatscher", "Der Duellierclub", "Der Vielsaft-Trank", "Der sehr geheime Taschenkalender",
    "Cornelius Fudge", "Aragog", "Die Kammer des Schreckens", "Der Erbe Slytherins", "Dobbys Belohnung"],
  3: ["Eulenpost", "Tante Magdas großer Fehler", "Der Fahrende Ritter", "Im Tropfenden Kessel", "Der Dementor", "Teeblätter und Krallen", "Der Irrwicht im Schrank",
    "Die Flucht der fetten Dame", "Eine bittere Niederlage", "Die Karte des Rumtreibers", "Der Feuerblitz", "Der Patronus", "Gryffindor gegen Ravenclaw", "Snapes Groll",
    "Das Finale", "Professor Trelawneys Vorhersage", "Kater, Ratte, Hund", "Vier Freunde", "Lord Voldemorts Knecht", "Der Kuss des Dementors", "Hermines Geheimnis", "Noch einmal Eulenpost"],
};
const chapterName = (id, i) => (KAPITEL[id] && KAPITEL[id][i]) || "";
const MOMENTE = {
  1: ["Dumbledore lässt im Ligusterweg die Laternen erlöschen, und ein Baby mit einer Narbe landet vor der Tür.",
    "Im Zoo verschwindet plötzlich die Scheibe, und die Boa schlängelt sich in die Freiheit.",
    "Erst kommt ein Brief, dann kommen Dutzende. Sie fliegen sogar durch den Kamin.",
    "Bumm! Um Mitternacht klopft Hagrid die Tür aus den Angeln, mit einem Geburtstagskuchen im Mantel.",
    "Hagrid tippt mit dem Schirm an die Mauer, und die Steine geben den Weg in die Winkelgasse frei.",
    "Der Hogwarts-Express fährt los, und zwischen Schokofröschen beginnt eine Freundschaft.",
    "Der Sprechende Hut überlegt lange. Dann ruft er: Gryffindor!",
    "In Snapes Kerker brodeln die Kessel. Einer hält es nicht aus und schmilzt.",
    "Harry stürzt sich mit dem Besen in die Tiefe und fängt Nevilles Erinnermich.",
    "Tausend Fledermäuse flattern durch die Große Halle, und ein Troll macht aus drei Schülern Freunde.",
    "Harry fängt den Goldenen Schnatz. Mit dem Mund.",
    "Der Spiegel Nerhegeb zeigt das, was man sich am sehnlichsten wünscht.",
    "Auf der Karte aus einem Schokofrosch steht endlich der gesuchte Name: Nicolas Flamel.",
    "In Hagrids Hütte knackt ein Ei, und der kleine Norbert niest seine ersten Funken.",
    "Im Verbotenen Wald schauen die Zentauren in die Sterne: Der Mars ist hell heute Nacht.",
    "Unzählige geflügelte Schlüssel schwirren durch die Luft, und nur einer passt.",
    "Der Stein liegt plötzlich in Harrys Tasche, und am Ende gewinnt Gryffindor den Hauspokal."],
};

/* ---------- Bühne: Zeichenfläche über dem Foto ---------- */
const FX_PAD = 56, FX_LEN = 5.6;
function chapterMagic(img, id, nr) {
  const box = img.parentElement, draw = ({ 1: FX, 2: FX2, 3: FX3 }[id] || FX)[nr] || FX.funkeln;
  if (calm() || !box || box.querySelector("canvas")) return;
  const w = img.clientWidth, h = img.clientHeight, k = Math.min(2, devicePixelRatio || 1), c = document.createElement("canvas");
  if (!w) return;
  c.className = "fx"; c.width = (w + 2 * FX_PAD) * k; c.height = (h + 2 * FX_PAD) * k;
  Object.assign(c.style, { left: img.offsetLeft - FX_PAD + "px", top: img.offsetTop - FX_PAD + "px", width: w + 2 * FX_PAD + "px", height: h + 2 * FX_PAD + "px" });
  box.append(c);
  const g = c.getContext("2d"); let seed = 7 + nr * 31 + (id - 1) * 977, t0 = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = { w, h, u: Math.min(w, h) / 300, img, rnd, clip() { g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, 18) : g.rect(0, 0, w, h); g.clip(); }, d: null };
  requestAnimationFrame(function step(now) {
    if (!c.isConnected) return;
    t0 ||= now; const t = (now - t0) / 1000;
    if (t >= FX_LEN) { c.remove(); return; }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w + 2 * FX_PAD, h + 2 * FX_PAD); g.translate(FX_PAD, FX_PAD);
    g.lineCap = g.lineJoin = "round"; c.style.opacity = Math.min(1, t / .3, (FX_LEN - t) / .6);
    g.save(); draw(g, t, S); g.restore();
    requestAnimationFrame(step);
  });
}
const many = (S, n, f) => S.d || (S.d = Array.from({ length: n }, (_, i) => f(i)));
const TAU = 6.2832;
function glow(g, x, y, r, col, a = 1) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${col},${a})`); l.addColorStop(1, `rgba(${col},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
function star4(g, x, y, z) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? z * .24 : z; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); }
function wing(g, len, flap, col) {                // Flügel nach rechts, Ursprung am Körper
  g.fillStyle = col; g.save(); g.rotate(flap); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .4, -len * .55, len, -len * .5);
  g.quadraticCurveTo(len * .8, -len * .3, len * .82, -len * .18); g.quadraticCurveTo(len * .6, -len * .12, len * .55, len * .02); g.quadraticCurveTo(len * .3, -len * .02, 0, len * .1); g.fill(); g.restore();
}
function confetti(g, t, S, start, x, y, n = 70) {
  many(S, n, (i) => ({ a: -Math.PI * S.rnd(), v: 90 + 190 * S.rnd(), r: S.rnd() * TAU, z: 3 + 4 * S.rnd(), c: i % 2 ? "#c22630" : "#f0c24d" }));
  const q = t - start; if (q < 0) return;
  for (const p of S.d) { const f = 1 - Math.exp(-q * 1.6); g.save(); g.translate(x + Math.cos(p.a) * p.v * f * S.u, y + Math.sin(p.a) * p.v * f * S.u + 38 * q * q * S.u); g.rotate(p.r + q * 4); g.scale(1, Math.cos(p.r + q * 7)); g.fillStyle = p.c; g.fillRect(-p.z, -p.z / 2, 2 * p.z, p.z); g.restore(); }
}

const FX = {
  funkeln(g, t, S) {
    many(S, 34, () => ({ x: S.rnd() * S.w, y: S.rnd() * S.h, s: S.rnd() * 4, z: 3 + S.rnd() * 7 })); g.fillStyle = "#e8f1ff";
    for (const p of S.d) { const q = (t - p.s) / 1.2; if (q < 0 || q > 1) continue; g.globalAlpha = Math.sin(q * Math.PI); star4(g, p.x, p.y, p.z * S.u); }
  },
  // Der Ausmacher holt die Lichter weg und lässt sie wieder fliegen
  1(g, t, S) {
    many(S, 7, (i) => ({ x: S.w * (.1 + .8 * i / 6), y: S.h * (.1 + .13 * S.rnd()) }));
    const px = S.w / 2, py = S.h * .97; let lit = 0;
    const L = S.d.map((p, i) => { const out = smooth((t - .25 - i * .13) / .5), back = smooth((t - 2.5 - i * .24) / .6), q = back > 0 ? 1 - back : out; lit += 1 - q; return { q, x: lerp(p.x, px, q), y: lerp(p.y, py, q) - Math.sin(q * Math.PI) * 40 * S.u }; });
    g.save(); S.clip(); g.fillStyle = `rgba(5,8,24,${.88 * (1 - lit / 7)})`; g.fillRect(0, 0, S.w, S.h); g.restore();
    g.globalCompositeOperation = "lighter";
    const end = 1 - smooth((t - 4.7) / .5);
    for (const l of L) { const z = (l.q > .98 ? .15 : 1) * end; glow(g, l.x, l.y, 44 * S.u, "255,208,120", .75 * z); glow(g, l.x, l.y, 9 * S.u, "255,250,225", z); }
    g.globalCompositeOperation = "source-over"; g.strokeStyle = "#c9d2e6"; g.lineWidth = 7 * S.u; g.beginPath(); g.moveTo(px, py + 3); g.lineTo(px, py + 22 * S.u); g.stroke();
  },
  // Die Scheibe verschwindet, die Boa verschwindet auch
  2(g, t, S) {
    const v = 1 - smooth((t - 1.5) / .7);
    g.save(); S.clip();
    if (v > 0) {
      g.globalAlpha = v; g.fillStyle = "rgba(190,225,235,.2)"; g.fillRect(0, 0, S.w, S.h);
      const x = lerp(-S.w * .7, S.w * .6, t / 2.2); g.fillStyle = "rgba(255,255,255,.34)";
      for (const [o, b] of [[0, .2], [.27, .07]]) { g.beginPath(); g.moveTo(x + S.w * (o + .35), 0); g.lineTo(x + S.w * (o + b + .35), 0); g.lineTo(x + S.w * (o + b), S.h); g.lineTo(x + S.w * o, S.h); g.fill(); }
      g.strokeStyle = "rgba(235,250,255,.8)"; g.lineWidth = 6; g.strokeRect(3, 3, S.w - 6, S.h - 6);
    }
    g.restore();
    const head = lerp(-20, S.w + 260 * S.u, (t - 1.5) / 3.7), N = 46, y0 = S.h - 22 * S.u; if (t < 1.4) return;
    const pt = (i) => { const x = head - i * 5 * S.u; return [x, y0 + Math.sin(x / (19 * S.u)) * 9 * S.u]; };
    for (let i = N; i >= 0; i--) { const [x, y] = pt(i), r = (i < 3 ? 8 : 9.5 * (1 - Math.pow(i / N, 3))) * S.u + 1; g.fillStyle = i % 6 < 2 ? "#3f3a1c" : "#8a7a3a"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    const [x, y] = pt(0); g.fillStyle = "#8a7a3a"; g.beginPath(); g.ellipse(x + 6 * S.u, y, 12 * S.u, 8 * S.u, 0, 0, TAU); g.fill();
    g.fillStyle = "#16130a"; g.beginPath(); g.arc(x + 9 * S.u, y - 4 * S.u, 2 * S.u, 0, TAU); g.fill();
    if (t % .8 < .35) { g.strokeStyle = "#d8404a"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 18 * S.u, y); g.lineTo(x + 27 * S.u, y); g.lineTo(x + 32 * S.u, y - 4 * S.u); g.moveTo(x + 27 * S.u, y); g.lineTo(x + 32 * S.u, y + 4 * S.u); g.stroke(); }
  },
  // Briefe
  3(g, t, S) {
    many(S, 34, (i) => ({ x: S.rnd() * S.w, s: .1 + i * .1 + S.rnd() * .2, r: S.rnd() * TAU, v: .8 + S.rnd() * .6, z: .75 + S.rnd() * .5 }));
    for (const p of S.d) {
      const q = t - p.s; if (q < 0) continue; const y = -40 + q * 175 * p.v * S.u; if (y > S.h + 50) continue;
      g.save(); g.translate(p.x + Math.sin(q * 2.6 + p.r) * 26 * S.u, y); g.rotate(Math.sin(q * 2.1 + p.r) * .7); g.scale(p.z * S.u, p.z * S.u);
      g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 6; g.fillStyle = "#efe2c0"; g.fillRect(-23, -15, 46, 30); g.shadowBlur = 0;
      g.strokeStyle = "#b59b66"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-23, -15); g.lineTo(0, 4); g.lineTo(23, -15); g.stroke();
      g.fillStyle = "#a81e28"; g.beginPath(); g.arc(0, 3, 5.5, 0, TAU); g.fill(); g.restore();
    }
  },
  // Sturm und drei Schläge gegen die Tür
  4(g, t, S) {
    const hits = [.7, 1.5, 2.3];
    hits.forEach((h, i) => { if (t >= h && !((S.hit || 0) > i)) { S.hit = i + 1; const a = 5 + i * 3; S.img.animate([{ translate: "0 0" }, { translate: `${a}px -${a / 2}px`, rotate: ".5deg" }, { translate: `-${a}px ${a / 3}px`, rotate: "-.5deg" }, { translate: `${a / 2}px 0` }, { translate: "0 0" }], 380); } });
    g.save(); S.clip(); const dark = .5 * (1 - smooth((t - 2.9) / 1)); g.fillStyle = `rgba(10,16,38,${dark})`; g.fillRect(0, 0, S.w, S.h);
    many(S, 80, () => ({ x: S.rnd() * 1.3, y: S.rnd(), v: 1.4 + S.rnd() })); g.strokeStyle = `rgba(190,212,245,${dark * 1.1})`; g.lineWidth = 1.2; g.beginPath();
    for (const p of S.d) { const y = ((p.y + t * p.v) % 1.1) * S.h, x = p.x * S.w - y * .22; g.moveTo(x, y); g.lineTo(x - 4, y + 17); } g.stroke();
    for (const h of hits) { const q = t - h; if (q > 0 && q < .3) { g.fillStyle = `rgba(235,242,255,${.6 * (1 - q / .3)})`; g.fillRect(0, 0, S.w, S.h); } }
    g.restore();
    const words = ["Bumm!", "Bumm!", "BUMM!"]; g.textAlign = "center"; g.textBaseline = "middle";
    hits.forEach((h, i) => { const q = (t - h) / .75; if (q < 0 || q > 1) return; g.save(); g.translate(S.w * [.24, .76, .5][i], S.h * [.14, .2, .9][i]); g.rotate([-.12, .1, -.03][i]); const z = 1 + .25 * (1 - smooth(q * 4)); g.scale(z, z); g.globalAlpha = 1 - smooth((q - .55) / .45);
      g.font = `700 ${(30 + i * 9) * S.u}px Alegreya, serif`; g.lineWidth = 5; g.strokeStyle = "#1a1530"; g.strokeText(words[i], 0, 0); g.fillStyle = "#f3d58c"; g.fillText(words[i], 0, 0); g.restore(); });
    if (t > 2.9) { g.save(); S.clip(); g.globalCompositeOperation = "lighter"; glow(g, S.w / 2, S.h * .6, S.w * .8, "255,190,105", .3 * Math.sin(clamp01((t - 2.9) / 2.4) * Math.PI)); g.restore(); }
  },
  // Die Mauer zur Winkelgasse öffnet sich
  5(g, t, S) {
    const bh = 20 * S.u, bw = 44 * S.u;
    many(S, 0, () => 0); if (!S.b) { S.b = []; for (let r = 0; r * bh < S.h; r++) for (let c = -1; c * bw < S.w; c++) { const x = (c + (r % 2 ? .5 : 0) + .5) * bw, y = (r + .5) * bh; S.b.push({ x, y, d: Math.hypot((x - S.w / 2) / S.w, (y - S.h * .55) / S.h), k: S.rnd() }); } }
    S.clip(); const op = (b) => clamp01((t - 1.1 - b.d * 3.6 - b.k * .15) / .55);
    for (const b of S.b) {
      const q = op(b); if (q >= 1) continue; const e = smooth(q), a = Math.atan2(b.y - S.h * .55, b.x - S.w / 2);
      g.save(); g.translate(b.x + Math.cos(a) * e * 34 * S.u, b.y + Math.sin(a) * e * 34 * S.u); g.rotate(e * (b.k - .5) * 3); g.scale(1 - e, 1 - e);
      g.fillStyle = "#4b3a35"; g.fillRect(-bw / 2, -bh / 2, bw + .6, bh + .6);
      g.fillStyle = `rgb(${128 + b.k * 38 | 0},${62 + b.k * 22 | 0},${48 + b.k * 14 | 0})`; g.fillRect(-bw / 2 + 1.4, -bh / 2 + 1.4, bw - 2.8, bh - 2.8);
      g.fillStyle = "rgba(255,225,195,.13)"; g.fillRect(-bw / 2 + 1.4, -bh / 2 + 1.4, bw - 2.8, 2.5); g.restore();
    }
    if (t > .55 && t < 1.7) { g.fillStyle = "#ffd9ea"; [0, 1, 2].forEach((i) => { const q = (t - .55 - i * .17) / .45; if (q > 0 && q < 1) { g.globalAlpha = 1 - q; star4(g, S.w / 2 + (i - 1) * 14 * S.u, S.h * .55 - (i % 2) * 16 * S.u, (8 + q * 16) * S.u); } }); }
  },
  // Der Hogwarts-Express dampft vorbei
  6(g, t, S) {
    const u = S.u * .95, y = S.h - 14 * u, x = lerp(-60 * u, S.w + 440 * u, (t - .1) / 5);
    const car = (cx, w) => { g.fillStyle = "#8e1b22"; g.fillRect(cx, y - 40 * u, w, 32 * u); g.fillStyle = "#5c0f15"; g.fillRect(cx - 2 * u, y - 44 * u, w + 4 * u, 6 * u); g.fillStyle = "#d6a24a"; g.fillRect(cx, y - 15 * u, w, 2 * u);
      g.fillStyle = "#ffe3a0"; for (let i = 0; i < 4; i++) g.fillRect(cx + (8 + i * 21) * u, y - 34 * u, 13 * u, 13 * u); };
    const wheel = (wx, r) => { g.fillStyle = "#17131c"; g.beginPath(); g.arc(wx, y - r, r, 0, TAU); g.fill(); g.strokeStyle = "#c2352f"; g.lineWidth = 1.6 * u; g.beginPath(); for (let i = 0; i < 3; i++) { const a = wx / r + i * Math.PI / 3; g.moveTo(wx - Math.cos(a) * r * .75, y - r - Math.sin(a) * r * .75); g.lineTo(wx + Math.cos(a) * r * .75, y - r + Math.sin(a) * r * .75); } g.stroke(); };
    g.save(); S.clip();
    g.strokeStyle = "rgba(30,25,35,.8)"; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(0, y + 1); g.lineTo(S.w, y + 1); g.stroke();
    for (let i = 0; i < 3; i++) { const cx = x - (190 + i * 98) * u; car(cx, 90 * u); wheel(cx + 17 * u, 7 * u); wheel(cx + 73 * u, 7 * u); }
    g.fillStyle = "#a3202a"; g.fillRect(x - 92 * u, y - 52 * u, 30 * u, 42 * u); g.fillStyle = "#17131c"; g.fillRect(x - 96 * u, y - 56 * u, 38 * u, 6 * u); g.fillStyle = "#ffe3a0"; g.fillRect(x - 85 * u, y - 46 * u, 15 * u, 13 * u);
    g.fillStyle = "#a3202a"; g.beginPath(); g.roundRect ? g.roundRect(x - 64 * u, y - 40 * u, 62 * u, 25 * u, 7 * u) : g.rect(x - 64 * u, y - 40 * u, 62 * u, 25 * u); g.fill();
    g.fillStyle = "#17131c"; g.fillRect(x - 92 * u, y - 17 * u, 92 * u, 6 * u); g.fillRect(x - 20 * u, y - 55 * u, 10 * u, 17 * u); g.fillStyle = "#d6a24a"; g.beginPath(); g.arc(x - 40 * u, y - 41 * u, 6 * u, Math.PI, 0); g.fill();
    wheel(x - 76 * u, 11 * u); wheel(x - 49 * u, 11 * u); wheel(x - 20 * u, 7 * u);
    for (let i = 0; i < 46; i++) { const born = i * .115, q = (t - born) / 2.3; if (q < 0 || q > 1) continue; const bx = lerp(-60 * u, S.w + 440 * u, (born - .1) / 5) - 15 * u; if (bx > S.w) continue;
      g.globalAlpha = 1; glow(g, bx - q * 40 * u + Math.sin(i * 7) * 9, y - 58 * u - q * 130 * u, (12 + q * 48) * u, "240,242,250", .62 * (1 - q)); }
    g.restore();
  },
  // Der Hut landet auf dem Rahmen und ruft
  7(g, t, S) {
    confetti(g, t, S, 2.7, S.w / 2, -6);
    const u = S.u * 1.05, fall = smooth(t / .7), y = lerp(-60, 10, fall) + (t > .7 && t < 1 ? Math.sin((t - .7) * 10.5) * 5 : 0), shout = smooth((t - 2.55) / .15) * (1 - smooth((t - 3.7) / .3));
    g.save(); g.translate(S.w / 2, y); g.rotate(Math.sin(t * 3.4) * (t < 2.5 ? .06 : .02)); g.scale(u, u * (1 + shout * .08));
    g.fillStyle = "#6b4a2c"; g.beginPath(); g.moveTo(-34, 2); g.bezierCurveTo(-28, -18, -20, -30, -10, -44); g.bezierCurveTo(-4, -54, 8, -56, 24, -50); g.bezierCurveTo(14, -47, 12, -42, 16, -32); g.bezierCurveTo(22, -20, 28, -12, 34, 2); g.fill();
    g.fillStyle = "#7d5935"; g.beginPath(); g.ellipse(0, 3, 56, 9, 0, 0, TAU); g.fill();
    g.strokeStyle = "#3a2614"; g.lineWidth = 2; g.beginPath(); g.moveTo(-15, -28); g.quadraticCurveTo(-9, -32, -4, -27); g.moveTo(5, -27); g.quadraticCurveTo(10, -32, 16, -28); g.stroke();
    g.fillStyle = "#241509"; g.beginPath(); g.ellipse(1, -12, 15, 1.8 + shout * 7 + (t > 1.2 && t < 2.4 ? Math.abs(Math.sin(t * 9)) * 1.6 : 0), 0, 0, TAU); g.fill();
    g.fillStyle = "#8f6a3e"; g.fillRect(-27, -9, 8, 7); g.restore();
    if (shout > 0) { g.globalAlpha = shout; g.textAlign = "center"; g.font = `700 ${34 * S.u}px Alegreya, serif`; g.lineWidth = 6; g.strokeStyle = "#3b0a10"; g.strokeText("Gryffindor!", S.w / 2, 62 * S.u); g.fillStyle = "#f3d58c"; g.fillText("Gryffindor!", S.w / 2, 62 * S.u); }
  },
  // Ein Kessel brodelt über
  8(g, t, S) {
    many(S, 54, () => ({ x: S.rnd() - .5, s: S.rnd() * 4, v: .7 + S.rnd() * .7, r: 3 + S.rnd() * 9, p: S.rnd() * TAU }));
    const x = S.w * .81, y = S.h - 6 * S.u, u = S.u, melt = smooth((t - 3.4) / 1.3);
    g.save(); g.globalCompositeOperation = "lighter"; for (let i = 0; i < 7; i++) glow(g, x + Math.sin(t * 1.1 + i * 2) * S.w * .28, y - (60 + ((t * 45 + i * 48) % 300)) * u, 62 * u, "80,210,110", .17); g.restore();
    for (const p of S.d) { const q = (t - p.s) * p.v / 1.7; if (q < 0 || q > 1) continue; const bx = x + p.x * 70 * u + Math.sin(q * 6 + p.p) * 16 * u, by = y - 58 * u - q * S.h * .72, r = p.r * u * (.6 + q * .6);
      g.globalAlpha = q > .92 ? (1 - q) / .08 : 1; g.fillStyle = "rgba(125,235,140,.34)"; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill(); g.strokeStyle = "rgba(205,255,205,.85)"; g.lineWidth = 1.2; g.stroke(); g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(bx - r * .35, by - r * .35, r * .2, 0, TAU); g.fill(); }
    g.globalAlpha = 1; g.save(); g.translate(x, y); g.scale(u * (1 + melt * .35), u * (1 - melt * .45));
    g.fillStyle = "#23232e"; g.beginPath(); g.moveTo(-44, -54); g.bezierCurveTo(-64, -14, -38, 6, 0, 6); g.bezierCurveTo(38, 6, 64, -14, 44, -54); g.fill(); g.fillStyle = "#3a3a49"; g.beginPath(); g.ellipse(0, -54, 48, 11, 0, 0, TAU); g.fill();
    g.fillStyle = "#59d06e"; g.beginPath(); g.ellipse(0, -54, 41, 8, 0, 0, TAU); g.fill(); g.fillStyle = "#a8f5ac"; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-28 + i * 14, -54 + Math.sin(t * 6 + i * 2) * 3, 4 + Math.sin(t * 8 + i) * 2, 0, TAU); g.fill(); }
    if (melt > 0) { g.fillStyle = "#59d06e"; for (const [dx, l] of [[-34, 40], [-8, 52], [26, 46]]) { g.beginPath(); g.ellipse(dx, -50 + l * melt / 2, 6, 4 + l * melt / 2, 0, 0, TAU); g.fill(); } }
    g.restore();
  },
  // Sturzflug zum Erinnermich
  9(g, t, S) {
    const way = (q) => [lerp(S.w * .04, S.w * .72, q), S.h * (.12 + .72 * q * q) - Math.sin(q * Math.PI) * S.h * .06];
    const got = clamp01((t - 3.1) / 1.6), q = clamp01(t / 3.1), [bx, by] = way(q), chase = clamp01((t - .7) / 2.4), [hx, hy] = way(Math.pow(chase, .8));
    const lx = got > 0 ? lerp(bx, S.w * 1.25, got * got) : hx, ly = got > 0 ? lerp(by, S.h * .06, got) : hy, ox = got > 0 ? lx + 30 * S.u : bx, oy = got > 0 ? ly : by;
    if (t > .5) {
      g.save(); g.translate(lx - (got > 0 ? 0 : 34 * S.u * (1 - chase * .4)), ly); g.rotate(got > 0 ? -.7 + got * .3 : lerp(.25, .95, chase)); g.scale(S.u, S.u);
      g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5; g.beginPath(); for (let i = -1; i < 2; i++) { g.moveTo(-72, i * 9); g.lineTo(-118 - (i ? 0 : 26), i * 9); } g.stroke();
      g.strokeStyle = "#7a4a22"; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-32, 0); g.quadraticCurveTo(0, -3, 34, 0); g.stroke();
      g.fillStyle = "#c18d45"; g.beginPath(); g.moveTo(-30, -4); g.quadraticCurveTo(-52, -14, -72, -9); g.lineTo(-68, 0); g.lineTo(-72, 9); g.quadraticCurveTo(-52, 14, -30, 4); g.fill(); g.strokeStyle = "#5c3a18"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-36, -6); g.lineTo(-36, 6); g.stroke(); g.restore();
    }
    const r = 13 * S.u; glow(g, ox, oy, r * 2.4, "255,90,80", .4); g.fillStyle = "rgba(235,240,255,.35)"; g.beginPath(); g.arc(ox, oy, r, 0, TAU); g.fill(); g.save(); g.clip(); for (let i = 0; i < 4; i++) glow(g, ox + Math.sin(t * 3 + i * 2) * r * .5, oy + Math.cos(t * 2.4 + i) * r * .5, r * .9, "225,40,45", .75); g.restore();
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1.4; g.beginPath(); g.arc(ox, oy, r, 0, TAU); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(ox - r * .4, oy - r * .45, r * .18, 0, TAU); g.fill();
    if (t > 3.05 && t < 3.7) { g.globalAlpha = 1 - (t - 3.05) / .65; g.fillStyle = "#fff3cf"; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, d = (t - 3.05) * 95 * S.u; star4(g, S.w * .72 + Math.cos(a) * d, S.h * .84 + Math.sin(a) * d, 7 * S.u); } }
  },
  // Fledermäuse und Kürbisse
  10(g, t, S) {
    g.save(); S.clip(); const f = .8 + .2 * Math.sin(t * 9) * Math.sin(t * 5.3); g.globalCompositeOperation = "lighter"; glow(g, 0, S.h, S.w * .75, "255,130,30", .4 * f); glow(g, S.w, S.h, S.w * .75, "255,130,30", .4 * f); g.restore();
    many(S, 40, (i) => ({ s: i * .075 + S.rnd() * .5, a: -Math.PI * (.08 + .84 * S.rnd()), v: 130 + 130 * S.rnd(), z: .5 + S.rnd() * .75, p: S.rnd() * TAU }));
    for (const b of S.d) { const q = t - b.s; if (q < 0 || q > 3.6) continue; const x = S.w / 2 + Math.cos(b.a) * b.v * q * S.u + Math.sin(q * 5 + b.p) * 14, y = S.h * .96 + Math.sin(b.a) * b.v * q * S.u + Math.cos(q * 6 + b.p) * 9; if (y < -50) continue;
      g.save(); g.translate(x, y); g.scale(b.z * S.u, b.z * S.u); const fl = Math.sin(q * 21 + b.p) * .6; g.fillStyle = "#120d1c";
      for (const m of [1, -1]) { g.save(); g.scale(m, 1); g.rotate(fl); g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(12, -17, 31, -11); g.quadraticCurveTo(24, -5, 24, 3); g.quadraticCurveTo(18, -2, 14, 5); g.quadraticCurveTo(8, 0, 0, 5); g.fill(); g.restore(); }
      g.beginPath(); g.ellipse(0, 0, 4.5, 7.5, 0, 0, TAU); g.moveTo(-4, -5); g.lineTo(-4.5, -12); g.lineTo(0, -7); g.lineTo(4.5, -12); g.lineTo(4, -5); g.fill(); g.restore(); }
    for (const [px, z] of [[.1, 1], [.91, .8]]) { g.save(); g.translate(S.w * px, S.h - 20 * S.u + Math.sin(t * 2 + px * 9) * 3); g.scale(S.u * z, S.u * z); g.fillStyle = "#4d7a2e"; g.fillRect(-3, -34, 6, 11); for (const [dx, c] of [[-14, "#c65a12"], [14, "#c65a12"], [0, "#e87a1c"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(dx, -4, 18, 23, 0, 0, TAU); g.fill(); }
      g.fillStyle = `rgba(255,${215 + 30 * f | 0},110,1)`; g.beginPath(); g.moveTo(-17, -9); g.lineTo(-10, -18); g.lineTo(-5, -8); g.moveTo(17, -9); g.lineTo(10, -18); g.lineTo(5, -8); g.moveTo(-18, 2); g.lineTo(-9, 6); g.lineTo(-5, 3); g.lineTo(0, 7); g.lineTo(5, 3); g.lineTo(9, 6); g.lineTo(18, 2); g.quadraticCurveTo(0, 22, -18, 2); g.fill(); g.restore(); }
  },
  // Der Schnatz
  11(g, t, S) {
    const at = (q) => { const o = smooth((q - 4.5) / .8); return [S.w * (.5 + .44 * Math.sin(q * 2.1 + .8) * Math.cos(q * .7)) + o * S.w * .8, S.h * (.42 + .36 * Math.sin(q * 2.9)) - o * S.h * .5]; };
    g.fillStyle = "#f7dc8c"; for (let i = 1; i < 34; i++) { const [x, y] = at(t - i * .022); g.globalAlpha = .55 * (1 - i / 34); g.beginPath(); g.arc(x, y, 3.4 * S.u * (1 - i / 40), 0, TAU); g.fill(); }
    g.globalAlpha = 1; const [x, y] = at(t); glow(g, x, y, 40 * S.u, "255,215,110", .6); g.save(); g.translate(x, y); g.scale(S.u, S.u); const f = Math.sin(t * 55) * .5; for (const m of [1, -1]) { g.save(); g.scale(m, 1); g.translate(7, -3); wing(g, 36, f, "rgba(250,246,230,.92)"); g.restore(); }
    const b = g.createRadialGradient(-4, -4, 1, 0, 0, 12); b.addColorStop(0, "#fff6cf"); b.addColorStop(.5, "#e9b740"); b.addColorStop(1, "#94651a"); g.fillStyle = b; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.strokeStyle = "rgba(110,70,15,.7)"; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 11, 4, .3, 0, TAU); g.stroke(); g.restore();
  },
  // Goldrahmen und Schimmer: der Spiegel
  12(g, t, S) {
    many(S, 40, () => ({ x: S.rnd(), s: S.rnd() * 5, v: .5 + S.rnd() * .5, z: 1.2 + S.rnd() * 2.4 }));
    g.save(); S.clip(); const mist = 1 - smooth((t - .5) / 2); g.fillStyle = `rgba(190,208,235,${.8 * mist})`; g.fillRect(0, 0, S.w, S.h);
    g.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) { const y = ((t * .23 + i / 3) % 1.2 - .1) * S.h, l = g.createLinearGradient(0, y - 45, 0, y + 45); l.addColorStop(0, "rgba(200,220,255,0)"); l.addColorStop(.5, "rgba(200,220,255,.2)"); l.addColorStop(1, "rgba(200,220,255,0)"); g.fillStyle = l; g.fillRect(0, y - 45, S.w, 90); }
    g.fillStyle = "#fff"; g.globalAlpha = .85; for (const p of S.d) { const y = (((t + p.s) * p.v * .28) % 1.05) * S.h; g.beginPath(); g.arc(p.x * S.w + Math.sin(t + p.s * 3) * 9, y, p.z * S.u, 0, TAU); g.fill(); } g.restore();
    const on = smooth(t / .8), r = g.createLinearGradient(0, 0, S.w, S.h); ["#8a5d1c", "#f3d58c", "#c08a33", "#fbe7ad", "#8a5d1c"].forEach((c, i) => r.addColorStop(i / 4, c)); g.globalAlpha = on; g.strokeStyle = r; g.lineWidth = 15 * S.u; g.strokeRect(-3, -3, S.w + 6, S.h + 6); g.strokeStyle = "rgba(80,48,10,.75)"; g.lineWidth = 1.5; g.strokeRect(4 * S.u, 4 * S.u, S.w - 8 * S.u, S.h - 8 * S.u);
    g.fillStyle = r; g.beginPath(); g.moveTo(S.w * .2, -8 * S.u); g.quadraticCurveTo(S.w * .36, -14 * S.u, S.w * .5, -48 * S.u); g.quadraticCurveTo(S.w * .64, -14 * S.u, S.w * .8, -8 * S.u); g.fill(); g.fillStyle = "#fff6d8"; star4(g, S.w / 2, -21 * S.u, (9 + 2 * Math.sin(t * 5)) * S.u);
    for (const [x, y] of [[0, 0], [S.w, 0], [0, S.h], [S.w, S.h]]) { g.fillStyle = r; g.beginPath(); g.arc(x, y, 13 * S.u, 0, TAU); g.fill(); }
  },
  // Der Schokofrosch hüpft, die Karte bleibt
  13(g, t, S) {
    const n = 5, hop = clamp01((t - .3) / 3.9) * n, i = Math.floor(hop), f = hop - i, x = lerp(-40, S.w + 60, (i + smooth(f)) / n), y = S.h - 14 * S.u - Math.sin(f * Math.PI) * 85 * S.u, up = Math.sin(f * Math.PI);
    const c = smooth((t - 1.6) / 1), z = S.u * 1.05; if (c > 0) { g.save(); g.translate(S.w * .5, lerp(-60, 60 * S.u, c)); g.rotate(Math.sin(t * 2) * .06); g.scale(z * Math.cos((1 - c) * 9), z); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 10; g.fillStyle = "#3d2566"; g.fillRect(-52, -36, 104, 72); g.shadowBlur = 0; g.strokeStyle = "#e6bd62"; g.lineWidth = 2.5; g.strokeRect(-47, -31, 94, 62); g.fillStyle = "#f3d58c"; g.textAlign = "center"; g.font = "700 18px Alegreya, serif"; g.fillText("Nicolas", 0, -3); g.fillText("Flamel", 0, 17); g.restore(); }
    g.save(); g.translate(x, y); g.rotate(-Math.cos(f * Math.PI) * .35 * (f > 0 ? 1 : 0)); g.scale(S.u * 1.25, S.u * 1.25 * (.86 + up * .2)); const leg = (x1, y1, x2, y2, x3, y3) => { g.strokeStyle = "#4c2a14"; g.lineWidth = 6; g.beginPath(); g.moveTo(-13, 0); g.lineTo(lerp(x1, x2, up), lerp(y1, y2, up)); g.lineTo(x3 - up * 22, y3 + up * 12); g.lineTo(x3 + 9 - up * 24, y3 + up * 15); g.stroke(); };
    leg(-25, 2, -28, 8, -17, 10);                  // Hinterbein: im Sitzen gefaltet, im Sprung gestreckt
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(9, 0); g.lineTo(13 + up * 7, 10 - up * 3); g.lineTo(20 + up * 8, 10 - up * 3); g.stroke();
    g.fillStyle = "#6f4020"; g.beginPath(); g.moveTo(-22, 2); g.bezierCurveTo(-20, -14, -4, -21, 10, -19); g.bezierCurveTo(22, -18, 28, -11, 27, -6); g.bezierCurveTo(22, 3, 8, 8, -8, 8); g.bezierCurveTo(-18, 8, -23, 7, -22, 2); g.fill();
    g.beginPath(); g.arc(9, -20, 5.6, 0, TAU); g.arc(18, -19, 5.6, 0, TAU); g.fill(); g.fillStyle = "#7f4c28"; g.beginPath(); g.ellipse(-13, 1, 10, 7, -.4, 0, TAU); g.fill();
    g.fillStyle = "#f7e6c4"; g.beginPath(); g.arc(9.6, -21, 3.3, 0, TAU); g.arc(18.8, -20, 3.3, 0, TAU); g.fill(); g.fillStyle = "#1d0f06"; g.beginPath(); g.arc(10.4, -21, 1.6, 0, TAU); g.arc(19.6, -20, 1.6, 0, TAU); g.fill();
    g.strokeStyle = "#3a1e0d"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(26, -6); g.quadraticCurveTo(17, 0, 8, -3); g.stroke(); g.fillStyle = "rgba(255,225,190,.3)"; g.beginPath(); g.ellipse(-6, -10, 8, 3, -.45, 0, TAU); g.fill(); g.restore();
  },
  // Norbert schlüpft
  14(g, t, S) {
    const x = S.w * .8, y = S.h - 8 * S.u, u = S.u * 1.15, open = smooth((t - 2) / .5), wob = t < 2 ? Math.sin(t * 17) * .1 * smooth((t - .4) / 1) : 0, rise = smooth((t - 2.1) / .7), sneeze = t - 3.5;
    g.save(); S.clip(); g.globalCompositeOperation = "lighter"; glow(g, x, y, 170 * u, "255,140,50", .38 + .08 * Math.sin(t * 11)); g.restore();
    const egg = (part) => { g.beginPath(); if (part !== "top") { g.moveTo(-29, -32); g.lineTo(-19, -25); g.lineTo(-11, -36); g.lineTo(0, -26); g.lineTo(10, -37); g.lineTo(19, -26); g.lineTo(29, -32); g.bezierCurveTo(33, -8, 18, 3, 0, 3); g.bezierCurveTo(-18, 3, -33, -8, -29, -32); } else { g.moveTo(-29, -32); g.lineTo(-19, -25); g.lineTo(-11, -36); g.lineTo(0, -26); g.lineTo(10, -37); g.lineTo(19, -26); g.lineTo(29, -32); g.bezierCurveTo(26, -60, 12, -76, 0, -76); g.bezierCurveTo(-12, -76, -26, -60, -29, -32); } const l = g.createRadialGradient(-10, -45, 3, 0, -34, 48); l.addColorStop(0, "#5a566b"); l.addColorStop(1, "#15131d"); g.fillStyle = l; g.fill(); };
    g.save(); g.translate(x, y); g.scale(u, u); g.rotate(wob);
    if (rise > 0) { const dip = sneeze > -.25 && sneeze < 0 ? -.25 : sneeze >= 0 && sneeze < .3 ? .22 : 0; g.save(); g.translate(0, (1 - rise) * 46 - 6);
      for (const m of [1, -1]) { g.save(); g.translate(m * 9, -36); g.scale(m, 1); wing(g, 50, Math.sin(t * 7) * .16 - .1, "#2c2838"); g.restore(); }
      g.strokeStyle = "#34303f"; g.lineWidth = 13; g.beginPath(); g.moveTo(0, -12); g.quadraticCurveTo(-7, -46, 4, -66); g.stroke(); g.translate(4, -70); g.rotate(dip); g.fillStyle = "#3d384b"; g.beginPath(); g.ellipse(3, 0, 13, 10, 0, 0, TAU); g.ellipse(17, 3, 12, 6, .1, 0, TAU); g.fill(); g.strokeStyle = "#3d384b"; g.lineWidth = 3; g.beginPath(); g.moveTo(-5, -7); g.lineTo(-13, -17); g.moveTo(1, -9); g.lineTo(-3, -20); g.stroke();
      g.fillStyle = "#ffa51f"; g.beginPath(); g.arc(8, -3, 3.6, 0, TAU); g.fill(); g.fillStyle = "#111"; g.fillRect(7.3, -6, 1.5, 6); g.restore(); }
    egg("bottom"); if (open < 1) { g.save(); g.translate(open * 44, -open * 30); g.rotate(open * 1.5); g.globalAlpha = 1 - open; egg("top"); g.restore(); }
    if (t > .9 && t < 2.1) { g.strokeStyle = "#ffb45a"; g.lineWidth = 1.6; g.setLineDash([64 * clamp01((t - .9) / 1), 200]); g.beginPath(); g.moveTo(-29, -32); g.lineTo(-19, -25); g.lineTo(-11, -36); g.lineTo(0, -26); g.lineTo(10, -37); g.lineTo(19, -26); g.lineTo(29, -32); g.stroke(); g.setLineDash([]); } g.restore();
    many(S, 60, () => ({ a: -.35 + S.rnd() * .75, v: 120 + S.rnd() * 190, l: .5 + S.rnd() * .9, z: 1.3 + S.rnd() * 2.4 })); if (sneeze > 0) { g.globalCompositeOperation = "lighter"; for (const p of S.d) { const q = sneeze / p.l; if (q > 1) continue; g.globalAlpha = 1 - q; g.fillStyle = q < .3 ? "#fff0b8" : q < .65 ? "#ffa53a" : "#e2451f"; g.beginPath(); g.arc(x + 34 * u + Math.cos(p.a) * p.v * sneeze * S.u, y - 72 * u + Math.sin(p.a) * p.v * sneeze * S.u + 60 * sneeze * sneeze, p.z * S.u, 0, TAU); g.fill(); } }
  },
  // Nacht im Verbotenen Wald
  15(g, t, S) {
    const on = smooth(t / 1.1) * (1 - smooth((t - 4.6) / .9)); g.save(); S.clip(); g.globalAlpha = on;
    const l = g.createLinearGradient(0, 0, 0, S.h); l.addColorStop(0, "rgba(7,11,34,.86)"); l.addColorStop(.5, "rgba(9,16,36,.42)"); l.addColorStop(1, "rgba(5,12,20,.62)"); g.fillStyle = l; g.fillRect(0, 0, S.w, S.h);
    many(S, 46, () => ({ x: S.rnd(), y: S.rnd() * .34, z: .8 + S.rnd() * 1.6, p: S.rnd() * TAU })); g.fillStyle = "#eaf1ff"; for (const p of S.d) { g.globalAlpha = on * (.55 + .45 * Math.sin(t * 3 + p.p)); g.beginPath(); g.arc(p.x * S.w, p.y * S.h, p.z * S.u, 0, TAU); g.fill(); }
    g.globalAlpha = on; const mx = S.w * .72, my = S.h * .11, pu = 1 + .18 * Math.sin(t * 4); g.globalCompositeOperation = "lighter"; glow(g, mx, my, 48 * S.u * pu, "255,70,40", .75); g.fillStyle = "#ffc2a0"; star4(g, mx, my, 12 * S.u * pu); g.globalCompositeOperation = "source-over";
    const grow = 1 - smooth(t / 1.4); for (const [x, z, m] of [[.02, 1, 1], [.13, .78, -1], [.98, 1, -1], [.87, .72, 1]]) { g.save(); g.translate(x * S.w, S.h + grow * S.h * .5); g.scale(m * S.h / 420 * z, S.h / 420 * z); g.fillStyle = z > .9 ? "#04070c" : "#0b1420"; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(-17, 10); g.quadraticCurveTo(-8, -150, -9, -420); g.lineTo(8, -420); g.quadraticCurveTo(6, -150, 20, 10); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(0, -210); g.quadraticCurveTo(26, -246, 58, -252); g.moveTo(0, -290); g.quadraticCurveTo(-24, -326, -46, -330); g.moveTo(2, -330); g.quadraticCurveTo(26, -366, 52, -390); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(30, -245); g.lineTo(44, -278); g.moveTo(28, -358); g.lineTo(58, -352); g.stroke(); g.restore(); }
    for (let i = 0; i < 6; i++) glow(g, ((i * .23 + t * .05) % 1.3 - .15) * S.w, S.h * (.93 + .03 * Math.sin(t + i)), 95 * S.u, "165,190,215", .22); g.restore();
  },
  // Geflügelte Schlüssel
  16(g, t, S) {
    many(S, 26, (i) => ({ y: S.rnd(), s: S.rnd() * 3.4, v: .32 + S.rnd() * .34, p: S.rnd() * TAU, z: .5 + S.rnd() * .4, m: i % 2 ? 1 : -1, c: ["#d9a441", "#b9763a", "#8f98a8"][i % 3], w: ["#9fd0ff", "#ffd98f", "#b8f0c4", "#f2b5cf"][i % 4] }));
    const key = (c, w, f) => { for (const m of [1, -1]) { g.save(); g.translate(0, -8); g.scale(1, m); wing(g, 30, -1.1 + f * .55, w); g.restore(); } g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(-24, 0, 9, 0, TAU); g.moveTo(-15, 0); g.lineTo(27, 0); g.moveTo(26, 0); g.lineTo(26, 10); g.moveTo(17, 0); g.lineTo(17, 8); g.stroke(); };
    for (const k of S.d) { const q = (t - k.s) * k.v; if (q < 0) continue; const u = lerp(-.15, 1.2, q); if (u > 1.2) continue; g.save(); g.translate((k.m > 0 ? u : 1 - u) * S.w, k.y * S.h + Math.sin(q * 13 + k.p) * 20 * S.u); g.scale(k.m * k.z * S.u, k.z * S.u); g.rotate(Math.cos(q * 13 + k.p) * .3); key(k.c, k.w, Math.sin(t * 34 + k.p)); g.restore(); }
    const q = clamp01((t - 1.6) / 3.4); if (q > 0) { const x = q < .5 ? lerp(-60, S.w / 2, smooth(q * 2)) : lerp(S.w / 2, S.w + 90, Math.pow(q * 2 - 1, 3)), y = S.h * .86 + Math.sin(t * 5) * 7; glow(g, x, y, 62 * S.u, "215,230,255", .55); g.save(); g.translate(x, y); g.scale(1.35 * S.u, 1.35 * S.u); key("#e3e9f5", "#6fb2f5", Math.sin(t * 22)); g.restore(); }
  },
  // Der Stein und der Hauspokal
  17(g, t, S) {
    confetti(g, t, S, 2.4, S.w / 2, S.h * .2, 90); const f = smooth(t / 1.1), x = S.w / 2, y = lerp(-70, 58 * S.u, f), z = S.u * 1.35 * (1 + .09 * Math.sin(t * 4)), pop = t > 2.4 ? Math.max(0, 1 - (t - 2.4) * 1.6) : 0;
    g.save(); g.globalCompositeOperation = "lighter"; glow(g, x, y, (95 + pop * 110) * S.u, "255,70,50", .55 + pop * .35); g.translate(x, y); g.rotate(t * .25); g.fillStyle = "rgba(255,205,130,.14)"; for (let i = 0; i < 9; i++) { g.rotate(TAU / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(-11 * S.u, -130 * S.u); g.lineTo(11 * S.u, -130 * S.u); g.fill(); } g.restore();
    g.save(); g.translate(x, y); g.scale(z, z); g.translate(-32, -32); const p = (d) => new Path2D(d), l = g.createLinearGradient(15, 6, 49, 58); l.addColorStop(0, "#ff7a63"); l.addColorStop(.5, "#c0141f"); l.addColorStop(1, "#4f040a"); g.fillStyle = l; g.fill(p("M32 6 44 12 49 24 45 44 32 58 19 44 15 24 20 12Z")); g.fillStyle = "rgba(255,180,160,.4)"; g.fill(p("M26 15h12l4 9-10 4-10-4Z")); g.strokeStyle = "rgba(243,213,140,.6)"; g.lineWidth = .7; g.stroke(p("M32 6 26 15M32 6l6 9M20 12l6 3M44 12l-6 3M15 24h7M49 24h-7M26 15h12l4 9-10 4-10-4Z M22 24 32 58M42 24 32 58M32 28 25 40M32 28l7 12")); g.strokeStyle = "#f3d58c"; g.lineWidth = 1.3; g.stroke(p("M32 6 44 12 49 24 45 44 32 58 19 44 15 24 20 12Z")); g.restore();
    g.fillStyle = "#fff"; g.globalAlpha = .5 + .5 * Math.sin(t * 7); star4(g, x - 15 * S.u, y - 22 * S.u, 10 * S.u);
  },
};
