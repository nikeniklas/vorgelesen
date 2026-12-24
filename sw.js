const CACHE = "vorgelesen-v18";
const SHELL = ["./", "index.html", "app.css", "app.js", "zauber.js", "kapitelzauber.js", "kapitelzauber2.js", "erinnerungen.js", "manifest.webmanifest",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/cover-1.png", "icons/cover-2.png", "icons/cover-3.png",
  "fonts/alegreya-latin-400-normal.woff2", "fonts/alegreya-latin-400-italic.woff2", "fonts/alegreya-latin-500-normal.woff2",
  "fonts/alegreya-latin-700-normal.woff2", "fonts/alegreya-sans-latin-400-normal.woff2", "fonts/alegreya-sans-latin-500-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Netzwerk zuerst (für Updates), bei Offline aus dem Cache
  e.respondWith(fetch(e.request.url, { cache: "no-cache" }).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html"))));
});
