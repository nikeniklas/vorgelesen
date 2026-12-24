"use strict";
/* Lebendige Einbände: großes Buch antippen.
   Band 1: der Stein sprüht Funken. Band 2: das Tagebuch schreibt zurück. Band 3: der Hirsch galoppiert davon. */

const TAGEBUCH = [
  "Hallo. Wer schreibt denn da?",
  "Nur Mut. Ich beiße nicht. Der Zahn schon.",
  "Noch ein Kapitel? Ich verrate nichts.",
  "Deine Schrift gefällt mir.",
  "Psst. Hör lieber weiter zu.",
  "Schon wieder du? Wie schön.",
  "Ich vergesse nie etwas. Und du?",
  "Bitte keine Kekskrümel zwischen die Seiten.",
];
let magicBusy = false, diaryNo = Math.floor(Math.random() * TAGEBUCH.length);
// Die Zauber sind selbst angetippt und der Kern der App: sie laufen auch, wenn am iPhone „Bewegung reduzieren“ an ist.
// Auf true stellen, um wieder die ruhige Fassung zu zeigen.
const calm = () => false;
const waitMs = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

document.addEventListener("click", async (e) => {
  const cover = e.target.closest("#player-cover, #book-hero .cover:not(.empty)");
  if (!cover || magicBusy) return;
  const em = cover.querySelector(".em");
  if (!em) return;
  magicBusy = true;
  try {
    if (em.classList.contains("em-1")) await magicStone(em);
    else if (em.classList.contains("em-2")) await magicDiary(cover);
    else await magicStag(em);
  } finally { magicBusy = false; }
});

/* Zeichenfläche über dem ganzen Bildschirm, verschwindet danach wieder */
function magicCanvas(ms, draw) {
  return new Promise((done) => {
    const c = document.createElement("canvas"), k = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    c.className = "magic"; c.width = W * k; c.height = H * k;
    document.body.append(c);
    const g = c.getContext("2d"); g.scale(k, k);
    let t0 = 0, last = 0;
    const end = () => { c.remove(); clearTimeout(guard); done(); };
    const guard = setTimeout(end, ms + 1500);      // falls die App dabei in den Hintergrund geht
    requestAnimationFrame(function step(now) {
      if (!c.isConnected) return;
      t0 ||= now; const t = now - t0, dt = Math.min(0.04, (now - (last || now)) / 1000); last = now;
      if (t >= ms) return end();
      g.clearRect(0, 0, W, H); draw(g, t, dt, W, H);
      requestAnimationFrame(step);
    });
  });
}

/* ---------- Band 1 ---------- */
async function magicStone(em) {
  if (calm()) { em.style.filter = "brightness(1.5) drop-shadow(0 0 14px rgba(255,90,70,.9))"; await waitMs(1400); em.style.filter = ""; return; }
  const r = em.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, s = r.width / 150;
  const base = "translate(-50%,-50%)";
  em.animate([
    { transform: base, filter: "brightness(1) drop-shadow(0 0 5px rgba(255,80,70,.45))" },
    { transform: base + " scale(.93)", filter: "brightness(.85) drop-shadow(0 0 3px rgba(255,80,70,.4))", offset: .12 },
    { transform: base + " scale(1.13) rotate(-2deg)", filter: "brightness(1.7) drop-shadow(0 0 22px rgba(255,110,70,.95))", offset: .24 },
    { transform: base + " scale(1.04) rotate(1deg)", filter: "brightness(1.3) drop-shadow(0 0 14px rgba(255,90,70,.8))", offset: .55 },
    { transform: base, filter: "brightness(1) drop-shadow(0 0 5px rgba(255,80,70,.45))" },
  ], { duration: 2100, easing: "ease-out" });
  const cols = ["#fff3cf", "#f3d58c", "#ffb35c", "#ff6b4a"], P = [];
  const burst = (n, v) => { for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, w = v * (0.35 + Math.random());
    P.push({ x: x + Math.cos(a) * r.width * .2, y: y + Math.sin(a) * r.height * .28, vx: Math.cos(a) * w * s, vy: (Math.sin(a) * w - 70) * s, l: 0, m: .7 + Math.random() * .9, c: cols[i % 4], z: 1 + Math.random() * 1.8, star: i % 6 === 0 });
  } };
  let shots = 0;
  await magicCanvas(2300, (g, t, dt) => {
    if (shots === 0 && t > 380) { burst(64, 230); shots = 1; }
    if (shots === 1 && t > 760) { burst(30, 150); shots = 2; }
    g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (const p of P) {
      p.l += dt; if (p.l > p.m) continue;
      p.vy += 260 * s * dt; p.vx *= 1 - 1.3 * dt; p.vy *= 1 - .6 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const q = 1 - p.l / p.m;
      g.globalAlpha = q * (.75 + .25 * Math.sin(p.l * 40 + p.z * 9)); g.strokeStyle = g.fillStyle = p.c;
      if (p.star) {
        const z = p.z * 3.4 * q; g.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? z * .25 : z; g.lineTo(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
        g.fill();
      } else { g.lineWidth = p.z; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); }
    }
  });
}

/* ---------- Band 2 ---------- */
async function magicDiary(cover) {
  const text = TAGEBUCH[diaryNo++ % TAGEBUCH.length], still = calm();
  const page = document.createElement("div"), p = document.createElement("p");
  page.className = "diary"; page.setAttribute("role", "status");
  p.style.fontSize = Math.max(13, cover.clientWidth * .098) + "px"; p.setAttribute("aria-label", text);
  let n = 0;
  for (const word of text.split(" ")) {           // Wörter bleiben beim Umbruch ganz
    const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
    for (const ch of word) { const l = document.createElement("i"); l.textContent = ch; w.append(l); if (!still) l.animate([{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 320, delay: 750 + n * 62, fill: "both" }); n++; }
    n++; p.append(w, " ");
  }
  page.append(p); cover.append(page);
  if (still) { await waitMs(3200); page.remove(); return; }
  page.animate([{ clipPath: "circle(0% at 58% 41%)" }, { clipPath: "circle(110% at 58% 41%)" }], { duration: 800, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" });
  await waitMs(750 + n * 62 + 1700);
  p.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(5px)" }], { duration: 700, fill: "forwards" });   // die Tinte versickert
  await waitMs(650);
  page.animate([{ clipPath: "circle(110% at 58% 41%)" }, { clipPath: "circle(0% at 58% 41%)" }], { duration: 600, easing: "cubic-bezier(.6,0,.7,1)", fill: "both" });
  await waitMs(600);
  page.remove();
}

/* ---------- Band 3 ---------- */
function drawStag(g, x, y, s, ph, tilt, alpha) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s);
  g.globalAlpha = alpha; g.lineCap = g.lineJoin = "round";
  g.shadowColor = "rgba(150,195,255,.95)"; g.shadowBlur = 16;
  const leg = (hx, hy, off, back, far) => {
    const sw = Math.sin(ph + off), a = sw * .78 + (back ? -.08 : .12);
    const lift = Math.max(0, Math.cos(ph + off));
    const kx = hx + Math.sin(a) * .3, ky = hy + Math.cos(a) * .3;
    const b = back ? a - .25 - lift * .75 + .3 : a - lift * 1.25;
    const fx = kx + Math.sin(b) * .33, fy = ky + Math.cos(b) * .33;
    g.strokeStyle = far ? "rgba(165,195,240,.6)" : "#e6f0ff";
    g.lineWidth = .085; g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.stroke();
    g.lineWidth = .042; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.lineTo(fx + .035, fy + .025); g.stroke();
  };
  leg(-.4, .1, 2.6, true, true); leg(.34, .14, -.5, false, true);
  leg(-.42, .06, 3.3, true, false); leg(.38, .1, .2, false, false);
  // Rumpf, Hals und Kopf in einem Zug
  const f = g.createLinearGradient(0, -.75, 0, .3); f.addColorStop(0, "#fff"); f.addColorStop(1, "#a9c6ee");
  g.fillStyle = f; g.beginPath();
  g.moveTo(-.56, -.06);
  g.bezierCurveTo(-.5, -.2, -.3, -.19, -.1, -.15);
  g.bezierCurveTo(.1, -.12, .22, -.16, .32, -.24);
  g.bezierCurveTo(.44, -.36, .5, -.5, .56, -.6);
  g.bezierCurveTo(.62, -.68, .7, -.66, .76, -.6);
  g.lineTo(.93, -.5); g.bezierCurveTo(.96, -.46, .93, -.42, .88, -.43);
  g.lineTo(.73, -.45);
  g.bezierCurveTo(.67, -.3, .62, -.14, .53, .02);
  g.bezierCurveTo(.46, .18, .34, .2, .22, .17);
  g.bezierCurveTo(.02, .12, -.12, .08, -.26, .13);
  g.bezierCurveTo(-.4, .2, -.56, .16, -.56, -.06);
  g.fill();
  g.strokeStyle = "#e6f0ff"; g.lineWidth = .06;
  g.beginPath(); g.moveTo(-.54, -.08); g.quadraticCurveTo(-.63, -.12, -.65, -.04); g.stroke();     // Schwanz
  g.lineWidth = .05; g.beginPath(); g.moveTo(.58, -.6); g.lineTo(.47, -.66); g.stroke();             // Ohr
  // Geweih
  const antler = (dx, col) => {
    g.strokeStyle = col; g.lineWidth = .036; g.beginPath();
    g.moveTo(.63 + dx, -.64); g.bezierCurveTo(.56 + dx, -.82, .36 + dx, -.86, .32 + dx, -1.12); g.stroke();
    g.lineWidth = .026; g.beginPath();
    g.moveTo(.6 + dx, -.72); g.quadraticCurveTo(.7 + dx, -.78, .74 + dx, -.9);
    g.moveTo(.5 + dx, -.83); g.quadraticCurveTo(.56 + dx, -.94, .55 + dx, -1.06);
    g.moveTo(.38 + dx, -.93); g.quadraticCurveTo(.43 + dx, -1.04, .42 + dx, -1.17);
    g.moveTo(.42 + dx, -.89); g.quadraticCurveTo(.28 + dx, -.9, .2 + dx, -.99); g.stroke();
  };
  antler(.07, "rgba(175,203,245,.75)"); antler(0, "#fff");
  g.fillStyle = "#5f7fb8"; g.shadowBlur = 0; g.beginPath(); g.arc(.71, -.57, .018, 0, 7); g.fill();
  g.restore();
}
async function magicStag(em) {
  const r = em.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const S = Math.max(62, r.width * .52);
  if (calm()) { em.style.opacity = "0"; await magicCanvas(1800, (g) => drawStag(g, cx, cy + S * .3, S, 1, 0, 1)); em.style.opacity = ""; return; }
  em.animate([{ opacity: 1 }, { opacity: 0, offset: .09 }, { opacity: 0, offset: .9 }, { opacity: 1 }], { duration: 4000 });
  const P = [];
  const puff = (x, y, n, v) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; P.push({ x: x + (Math.random() - .5) * S, y: y + (Math.random() - .5) * S * .8, vx: Math.cos(a) * v - 14, vy: Math.sin(a) * v, l: 0, m: .5 + Math.random() * .8, z: .7 + Math.random() * 1.7 }); } };
  let mist = false;
  await magicCanvas(4000, (g, t, dt, W) => {
    if (!mist) { puff(cx, cy, 40, 34); mist = true; }
    let x, y, s = S, al = 1, tilt = 0; const ph = t / 1000 * 12.5;
    const x1 = W + S * 1.4, xL = -S * 1.4;
    if (t < 1900) {                                // nach rechts hinaus
      const u = clamp01((t - 250) / 1650); x = cx + (x1 - cx) * Math.pow(u, 1.7); al = smooth(t / 420); s = S * (.62 + .38 * smooth(t / 700));
      y = cy + S * .3 * smooth(t / 700) - Math.abs(Math.sin(ph / 2)) * S * .16; tilt = Math.cos(ph / 2) * .07;
    } else {                                       // links wieder herein und mit einem Sprung zurück ins Buch
      const u = clamp01((t - 2050) / 1600), v = 1 - Math.pow(1 - u, 1.35); x = xL + (cx - xL) * v;
      const j = clamp01((u - .45) / .55);
      y = cy + S * .3 * (1 - j) - Math.sin(j * Math.PI) * S * .75 - (1 - j) * Math.abs(Math.sin(ph / 2)) * S * .16;
      tilt = j > 0 ? -.32 * Math.cos(j * Math.PI) * Math.sin(j * Math.PI + .3) : Math.cos(ph / 2) * .07;
      s = S * (1 - .38 * smooth((u - .7) / .3)); al = 1 - smooth((t - 3480) / 300);
    }
    if (al > .1 && x > -S && x < W + S) puff(x - s * .3, y - s * .1, Math.random() < .75 ? 2 : 1, 12);
    g.globalCompositeOperation = "lighter"; g.fillStyle = "#cfe0ff";
    for (const p of P) { p.l += dt; if (p.l > p.m) continue; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = (1 - p.l / p.m) * .75; g.beginPath(); g.arc(p.x, p.y, p.z, 0, 7); g.fill(); }
    g.globalCompositeOperation = "source-over";
    if (al > 0) drawStag(g, x, y, s, ph, tilt, al);
  });
}
