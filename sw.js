/* Suiter Stays shell service worker: app-shell caching only.
   The shell document is served NETWORK-FIRST (full polish
   pass): after a version bump, the very next load already runs
   the new shell instead of serving the stale one once and only
   catching up on the load after. The cache answers only when
   the network fails. Static assets stay cache-first. */
const CACHE = "suiter-stays-v0.1.8";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./suiter-mark.svg",
  "./SuiterStays_logo.png",
  "./SuiterStays_Hearticon_mini.png",
  "./icon-192.png",
  "./icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API calls pass through
  const isShell = req.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith("/index.html");
  if (isShell) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req).then((hit) => hit || caches.match("./index.html"))
      )
    );
    return;
  }
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }))
  );
});
