const CACHE = "nyatet-v5";
const ASSETS = [
  "./", "index.html", "tambah.html", "riwayat.html", "laporan.html", "profil.html",
  "assets/css/style.css", "assets/js/app.js", "assets/js/capacitor.js", "assets/js/lock.js",
  "manifest.json", "favicon.png",
  "icons/icon-192.png", "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
    if (res.ok && res.type === "basic") { const c = res.clone(); caches.open(CACHE).then((cache) => cache.put(e.request, c)); }
    return res;
  })));
});
