// Service worker: the installed app opens without a connection, and updates still reach everyone on the first
// visit after they are published.
//   - the page and app.js come from the network first; the saved copy is used only when the network fails or takes
//     more than 3 seconds;
//   - versioned files (app.js?v=…, app.css?v=…, fonts, icons) are kept and served from the phone;
//   - photos are kept (the last 120) for offline viewing;
//   - nothing under /api/ is ever stored here (admin data and sessions never touch the phone's storage; the public
//     copy for offline use is kept by app.js).
// Emergency switch: set KILL = true and publish. Every phone then removes this worker and its saved files on its
// next visit, and the site works exactly as it did without it. Phones look again a week later; set KILL back to
// false (with the fix) to turn the offline app on again.
const KILL = false;
const ASSETS = { js: "e00fad9028", css: "837145cbf7" };
const VERSION = "dac4beec46";
const SHELL = "wafra-shell-" + VERSION;
const IMAGES = "wafra-img-v1";
const PRECACHE = ["/", "/app.js?v=" + ASSETS.js, "/app.css?v=" + ASSETS.css, "/manifest.webmanifest", "/icon-192.png", "/icon-180.png", "/favicon.png",
  "/fonts/plex-arabic-400.woff2", "/fonts/plex-arabic-500.woff2", "/fonts/plex-arabic-600.woff2", "/fonts/reem-kufi-500.woff2", "/fonts/reem-kufi-700.woff2"];

self.addEventListener("install", e => {
  if (KILL) { self.skipWaiting(); return; }
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    if (KILL) {
      await Promise.all(keys.filter(k => k.startsWith("wafra-")).map(k => caches.delete(k)));
      // tells app.js not to register a worker again for a week (it then checks whether the switch is still on)
      await (await caches.open("wafra-sw-off")).put("/sw-off", new Response(String(Date.now())));
      await self.registration.unregister();
      const list = await self.clients.matchAll({ type: "window" });
      list.forEach(c => c.navigate(c.url));
      return;
    }
    await Promise.all(keys.filter(k => (k.startsWith("wafra-shell-") && k !== SHELL) || k === "wafra-sw-off").map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);

async function networkFirst(req, key) {
  const cache = await caches.open(SHELL);
  try {
    const res = await timeout(fetch(req), 3000);
    if (res.ok) cache.put(key || req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(key || req);
    if (hit) return hit;
    throw e;
  }
}
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    if (name === IMAGES) { const keys = await cache.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - 120))) await cache.delete(k); }
  }
  return res;
}

self.addEventListener("fetch", e => {
  if (KILL) return;
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/api/") || /^\/[eda]\//.test(p) || p === "/sw.js") return;
  if (req.mode === "navigate") {
    if (p !== "/" && p !== "/index.html") return e.respondWith(networkFirst(req));
    return e.respondWith(networkFirst(req, "/"));
  }
  if (p === "/img") return e.respondWith(cacheFirst(req, IMAGES));
  if (((p === "/app.js" || p === "/app.css") && url.searchParams.get("v")) || p.startsWith("/fonts/") || /^\/(icon-\d+|favicon)\.png$/.test(p) || p === "/manifest.webmanifest") return e.respondWith(cacheFirst(req, SHELL));
});
