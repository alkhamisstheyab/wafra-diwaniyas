// Service worker: the installed app opens without a connection, and updates still reach everyone on the first
// visit after they are published.
//   - the page and its scripts come from the network first; the saved copy is used only when the network fails or takes
//     more than 3 seconds;
//   - versioned files (js/*.js?v=…, app.css?v=…, fonts, icons) are kept and served from the phone;
//   - photos are kept (the last 120) for offline viewing; photos of records no longer published are removed;
//   - nothing under /api/ is ever stored here (admin data and sessions never touch the phone's storage; the public
//     copy for offline use is kept by js/15-start.js).
// Emergency switch: set KILL = true and publish. Every phone then removes this worker and its saved files on its
// next visit, and the site works exactly as it did without it. Phones look again a week later; set KILL back to
// false (with the fix) to turn the offline app on again.
const KILL = false;
const ASSETS = ["/app.css?v=cc91eec4c0","/js/01-core.js?v=ffb8fae197","/js/02-share.js?v=a291fedba3","/js/03-events.js?v=8d57e96e94","/js/04-diwaniyas.js?v=30812e57d8","/js/05-forms.js?v=30488490cd","/js/06-admin.js?v=3c531666a3","/js/07-directories.js?v=7c993dba6c","/js/08-ads.js?v=c65de38e2d","/js/09-services.js?v=8be7104d25","/js/10-read-image.js?v=f3833e403e","/js/11-greetings.js?v=edc555c0a6","/js/12-apology.js?v=d3119a356d","/js/13-paste.js?v=73a522b4d7","/js/14-tabs.js?v=3206d39829","/js/15-start.js?v=4950b3c468"];
const VERSION = "fa21393265";
const SHELL = "wafra-shell-" + VERSION;
const IMAGES = "wafra-img-v1";
const PRECACHE = ["/"].concat(ASSETS, ["/manifest.webmanifest", "/icon-192.png", "/icon-180.png", "/favicon.png",
  "/fonts/plex-arabic-400.woff2", "/fonts/plex-arabic-500.woff2", "/fonts/plex-arabic-600.woff2", "/fonts/reem-kufi-500.woff2", "/fonts/reem-kufi-700.woff2"]);

self.addEventListener("install", e => {
  if (KILL) { self.skipWaiting(); return; }
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    if (KILL) {
      await Promise.all(keys.filter(k => k.startsWith("wafra-")).map(k => caches.delete(k)));
      // tells js/15-start.js not to register a worker again for a week (it then checks whether the switch is still on)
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

// the page sends the list of photos still published; any other saved photo is removed from the phone
self.addEventListener("message", e => {
  if (KILL || !e.data || e.data.type !== "purge-img" || !Array.isArray(e.data.keep)) return;
  const keep = new Set(e.data.keep.map(String));
  e.waitUntil((async () => {
    if (!(await caches.has(IMAGES))) return;
    const c = await caches.open(IMAGES);
    for (const req of await c.keys()) { const id = new URL(req.url).searchParams.get("id"); if (id && !keep.has(id)) await c.delete(req); }
  })());
});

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
  if (((p.startsWith("/js/") || p === "/app.css") && url.searchParams.get("v")) || p.startsWith("/fonts/") || /^\/(icon-\d+|favicon)\.png$/.test(p) || p === "/manifest.webmanifest") return e.respondWith(cacheFirst(req, SHELL));
});
