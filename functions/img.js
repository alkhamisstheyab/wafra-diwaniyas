// Same-origin proxy for Drive images: card photos (sized with ?w=), the enlarged view, and sharing a card with its photo.
// Only images attached to published records are served; anything else is refused. The check runs on every request,
// before the edge cache, so a photo stops being served as soon as its record is removed. Copies are kept for an hour at most.
// The list of published photos comes from getPublic: normally at most a minute old in each Cloudflare location
// (refreshed at once after an admin save). When Apps Script is down it may be the last saved copy (72 h at most);
// that copy cannot contain a record deleted later, because deleting needs Apps Script, which also stops sharing the
// file in Drive (so Drive itself refuses it). Phones re-check saved photos after a day (sw.js).
import { getPublic, gas } from "./_lib/gas.js";

const MAX_BYTES = 8 * 1024 * 1024;
const WIDTHS = [160, 320, 640, 1200, 1600];

function publishedIds(data) {
  const ids = new Set();
  for (const k of Object.keys(data || {})) {
    if (!Array.isArray(data[k])) continue;
    for (const r of data[k]) for (const v of (r.v || [])) {
      const m = String(v).match(/(?:\/file\/d\/|googleusercontent\.com\/d\/|[?&]id=)([\w-]{20,})/);
      if (m) ids.add(m[1]);
    }
  }
  return ids;
}

export async function onRequestGet({ request, env, waitUntil }) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[\w-]{20,80}$/.test(id)) return new Response("bad id", { status: 400 });
  let allowed;
  try { allowed = publishedIds(await getPublic(env, { waitUntil })); } catch (e) { return new Response("unavailable", { status: 503 }); }
  if (!allowed.has(id)) {
    // diagnosis: which copy was used, and does Apps Script itself list this photo
    let src = "";
    try { const d = await getPublic(env, { waitUntil }); src = "copy rev " + d.rev + ", checked " + Math.round((Date.now() - (d.checkedAt || 0)) / 1000) + "s ago"; } catch (e) {}
    const t0 = Date.now();
    try { const g = await gas(env, { op: "public" }, 28000); src += "; apps script " + (Date.now() - t0) + "ms ok " + (g && g.ok) + " rev " + (g && g.rev) + " err " + (g && g.error) + ", has photo: " + publishedIds(g).has(id); } catch (e) { src += "; apps script error after " + (Date.now() - t0) + "ms: " + (e && (e.name + " " + e.message)); }
    return new Response("not found: not in published data (" + src + ")", { status: 404 });
  }
  const asked = Number(new URL(request.url).searchParams.get("w")) || 1600;
  const w = WIDTHS.find(x => x >= asked) || 1600;
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request("https://cache.wafra.internal/img/" + id + "/" + w);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://drive.google.com/thumbnail?id=${id}&sz=w${w}`, { redirect: "follow", signal: ctl.signal });
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    const len = Number(r.headers.get("content-length") || 0);
    if (!r.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type) || len > MAX_BYTES) return new Response("not found: drive " + r.status + " " + (type || "-") + " " + len, { status: 404 });
    const buf = await r.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return new Response("too large", { status: 413 });
    const res = new Response(buf, { headers: { "content-type": type, "cache-control": "public, max-age=3600", "content-disposition": "inline" } });
    if (cache) { const p = cache.put(key, res.clone()); if (waitUntil) waitUntil(p); else await p; }
    return res;
  } catch (e) {
    return new Response("unavailable", { status: 504 });
  } finally {
    clearTimeout(timer);
  }
}
