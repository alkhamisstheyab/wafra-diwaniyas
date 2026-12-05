// Service worker: the installed app opens without a connection, and updates still reach everyone on the first
// visit after they are published.
//   - the page and its scripts come from the network first; the saved copy is used only when the network fails or takes
//     more than 3 seconds;
//   - versioned files (js/*.js?v=…, app.css?v=…, fonts, icons) are kept and served from the phone;
//   - photos: see imageFetch (a day as they are, then checked online; 7 days at most offline; 120 at most);
//     photos of records no longer published are removed;
//   - nothing under /api/ is ever stored here (admin data and sessions never touch the phone's storage; the public
//     copy for offline use is kept by js/15-start.js).
// Emergency switch: set KILL = true and publish. Every phone then removes this worker and its saved files on its
// next visit, and the site works exactly as it did without it. Phones look again a week later; set KILL back to
// false (with the fix) to turn the offline app on again.
const KILL = false;
const ASSETS = ["/app.css?v=6066a34493","/js/01-core.js?v=015ac542b9","/js/02-share.js?v=72b97e0a22","/js/03-events.js?v=096867c279","/js/04-diwaniyas.js?v=9eafca4485","/js/05-forms.js?v=82f4d36e82","/js/06-admin.js?v=43121696b4","/js/07-directories.js?v=533a2762c5","/js/08-ads.js?v=4a6176bd2b","/js/09-services.js?v=c118709cb5","/js/10-read-image.js?v=f3833e403e","/js/11-greetings.js?v=edc555c0a6","/js/12-apology.js?v=d3119a356d","/js/13-paste.js?v=73a522b4d7","/js/14-tabs.js?v=5e6ed8e802","/js/15-start.js?v=1785cf7ae8","/js/16-home.js?v=2954191a9a"];
const VERSION = "8761aabe64";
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
    if (keys.includes(IMAGES)) await trimImages(await caches.open(IMAGES)); // photos saved before this version had no time: they go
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
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

// Photos: kept on the phone with the time they were saved (in a header of the stored copy; Cache Storage ignores
// Cache-Control). Used as they are for a day; after that the network is asked first, so a photo that is no longer
// published (404) is removed at once and not shown again. Offline, a saved photo is shown for 7 days at most.
// At most 120 photos are kept (the oldest go first); expired ones are removed on every update.
const IMG_FRESH_MS = 24 * 3600e3, IMG_MAX_MS = 7 * 24 * 3600e3, IMG_KEEP = 120, STAMP = "x-wafra-saved";
const savedAt = r => Number(r && r.headers.get(STAMP)) || 0;
async function stamped(res) {
  const h = new Headers(res.headers);
  h.set(STAMP, String(Date.now()));
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: h });
}
async function trimImages(cache) {
  const now = Date.now(), live = [];
  for (const k of await cache.keys()) {
    const r = await cache.match(k);
    if (!savedAt(r) || now - savedAt(r) > IMG_MAX_MS) await cache.delete(k); else live.push([savedAt(r), k]);
  }
  live.sort((x, y) => x[0] - y[0]);
  for (const [, k] of live.slice(0, Math.max(0, live.length - IMG_KEEP))) await cache.delete(k);
}
async function imageFetch(req) {
  const cache = await caches.open(IMAGES);
  const hit = await cache.match(req);
  const age = hit ? Date.now() - savedAt(hit) : Infinity;
  if (hit && age < IMG_FRESH_MS) return hit;
  try {
    const res = await timeout(fetch(req), 5000);
    if (res.ok) { await cache.put(req, await stamped(res.clone())); await trimImages(cache); return res; }
    if (res.status === 404 || res.status === 410) { await cache.delete(req); return res; } // no longer published
    if (hit && age < IMG_MAX_MS) return hit; // the server failed: the saved copy is still allowed
    return res;
  } catch (e) {
    if (hit && age < IMG_MAX_MS) return hit; // offline
    if (hit) await cache.delete(req);
    throw e;
  }
}

// the page sends the list of photos still published; any other saved photo is removed from the phone
self.addEventListener("message", e => {
  if (KILL || !e.data || e.data.type !== "purge-img" || !Array.isArray(e.data.keep)) return;
  const keep = new Set(e.data.keep.map(String));
  e.waitUntil((async () => {
    if (!(await caches.has(IMAGES))) return;
    const c = await caches.open(IMAGES);
    for (const req of await c.keys()) { const id = new URL(req.url).searchParams.get("id"); if (id && !keep.has(id)) await c.delete(req); }
    await trimImages(c);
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
  if (p === "/img") return e.respondWith(imageFetch(req));
  if (((p.startsWith("/js/") || p === "/app.css") && url.searchParams.get("v")) || p.startsWith("/fonts/") || /^\/(icon-\d+|favicon)\.png$/.test(p) || p === "/manifest.webmanifest") return e.respondWith(cacheFirst(req, SHELL));
});
