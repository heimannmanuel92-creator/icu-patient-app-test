/* ICU-Speak Pro – Offline-First Service Worker (Zero User-Data Storage, Asset-Cache only) */
const CACHE_NAME = "icu-speak-pro-v0.13.1-pwa-1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg"
];

const CACHEABLE_EXTERNAL_HOSTS = [
  "cdn.jsdelivr.net",
  "storage.googleapis.com"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isMediaPipeAsset = CACHEABLE_EXTERNAL_HOSTS.includes(url.hostname);
  if (!isSameOrigin && !isMediaPipeAsset) return;

  if (isSameOrigin && (req.mode === "navigate" || url.pathname.endsWith(".html"))) {
    /* Network-First für App-HTML (holt Updates im Prototyp-Betrieb, fällt im Flugmodus sofort auf Cache zurück) */
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  /* Cache-First für statische Assets & MediaPipe WASM/Modelle (ermöglicht 100% Flugmodus nach 1x Laden) */
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
