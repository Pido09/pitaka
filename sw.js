// Pitaka service worker: makes the app open instantly and work offline.
// When you upload a new index.html, change VERSION (pitaka-v12, pitaka-v12, ...)
// and the app will show "Update available" with a Refresh button.
const VERSION = "pitaka-v49";
const SHELL = [
  "./", "./index.html", "./app.css", "./app.js",
  "./js/utils.js", "./js/modals.js", "./js/csv.js", "./js/share.js", "./js/splits.js", "./js/finance.js", "./js/crypto.js", "./js/outlook.js",
  "./js/coach.js", "./js/planning.js", "./js/quickadd.js",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];
const MEDIA = [
  "./icons/cards/cimb.webp", "./icons/cards/gcash.webp", "./icons/cards/gotyme.webp", "./icons/cards/komo.webp",
  "./icons/cards/maribank.webp", "./icons/cards/maya-black.webp", "./icons/cards/maya.webp", "./icons/cards/palawanpay.webp",
  "./icons/cards/pnb.webp", "./icons/cards/tonik.webp", "./icons/cards/unionbank-cashback.webp", "./icons/cards/unionbank-lazada.webp",
  "./icons/cards/unionbank-mercury.webp", "./icons/cards/unionbank-miles.webp", "./icons/cards/unionbank-shell.webp", "./icons/cards/unionbank-snr.webp",
  "./icons/cards/unionbank-u.webp", "./icons/cards/unionbank.webp", "./icons/cards/uno.webp",
  "./icons/logos/coinsph.webp", "./icons/logos/gotrade.png", "./icons/logos/maya.png", "./icons/logos/pagibig.png", "./icons/logos/unionbank.png"
];

self.addEventListener("install", e => {
  // cache: "reload" skips the browser cache so the new files are really fetched
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(SHELL.map(u => new Request(u, {cache: "reload"})));
    await Promise.allSettled(MEDIA.map(u => c.add(new Request(u, {cache: "reload"}))));
  }));
});
self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("pitaka-v") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === "POST" && url.origin === location.origin && url.pathname.endsWith("/share-receipt")) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        const f = fd.get("receipt");
        if (f) {
          const cache = await caches.open("pitaka-share-v1");
          await cache.put("./shared-receipt", new Response(f, {
            headers: {
              "Content-Type": f.type || "image/png",
              "X-Share-Name": encodeURIComponent(f.name || "receipt.png")
            }
          }));
        }
      } catch {}
      return Response.redirect("./?share=receipt", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  // Never cache your Google Sheet sync or price calls.
  if (url.hostname.endsWith("google.com") || url.hostname.endsWith("googleusercontent.com")) return;
  // Fonts: cache first.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(VERSION).then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; })));
    return;
  }
  // App files: serve this version's cached copy instantly; fall back to the network.
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(async c => (await c.match(req, {ignoreSearch: true})) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
  }
});
