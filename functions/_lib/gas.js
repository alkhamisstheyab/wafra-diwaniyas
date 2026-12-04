// Server-to-server calls from Cloudflare Pages Functions to the Apps Script web app.
// The gateway secret lives only in Cloudflare (env.GATEWAY_SECRET) and Apps Script properties.
export class ConfigError extends Error {}

export async function gas(env, body, timeoutMs = 25000) {
  if (!env || !env.GAS_URL || !env.GATEWAY_SECRET) throw new ConfigError("GAS_URL or GATEWAY_SECRET is not set");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(env.GAS_URL, {
      method: "POST",
      headers: { "content-type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({}, body, { gw: env.GATEWAY_SECRET })),
      redirect: "follow",
      signal: ctl.signal
    });
    const text = await r.text();
    try { return JSON.parse(text); } catch (e) { throw new Error("upstream returned non-JSON (HTTP " + r.status + ")"); }
  } finally {
    clearTimeout(timer);
  }
}

// Public data, fastest first:
//   1. the edge cache (60 s, per Cloudflare location);
//   2. when a KV namespace is bound as PUBLIC_KV: the last copy, returned at once, and refreshed from Apps Script
//      in the background when older than a minute. KV is written only when the data actually changed, so the free
//      daily write allowance is never at risk;
//   3. Apps Script itself.
// Without PUBLIC_KV everything still works, a first visit simply waits for Apps Script.
//
// Which copy is newer: every copy carries "rev" (raised by Apps Script on every saved change) and "checkedAt" (when
// Apps Script last confirmed it). A higher rev wins; on the same rev the later checkedAt wins. Neither the edge cache
// nor KV is ever overwritten with an older copy, and a request never returns an older copy than one it has seen.
//
// Consistency limits (documented, not hidden): KV has no compare-and-swap, and each Cloudflare location has its own
// edge cache. Two reads that start at the same time in two locations can still both read KV before either writes;
// the slower one may then store a copy one revision behind. Every later read compares revisions again, so the
// newest copy wins at the next refresh (at most about a minute per location, plus KV's own propagation of up to
// about 60 s). After an admin save, publicChanged refreshes at once. No paid service is needed for this.
const FRESH_SECONDS = 60;
const KV_KEY = "public-v2";
const EDGE_KEY = "https://cache.wafra.internal/public-v2";
const MAX_SERVE_OLD_MS = 24 * 3600e3; // never answer a visitor with a copy older than a day while Apps Script is reachable
const HARD_MAX_MS = 72 * 3600e3;      // and never with one older than 72 hours, even when Apps Script is down

const parse = body => { try { return JSON.parse(body); } catch (e) { return null; } };
const revOf = d => (d && Number(d.rev)) || 0;
const timeOf = d => (d && Number(d.checkedAt)) || 0;
// true when a is newer than b
const newer = (a, b) => !b || revOf(a) > revOf(b) || (revOf(a) === revOf(b) && timeOf(a) > timeOf(b));
// The "at" and "checkedAt" timestamps change on every read, so they are left out when comparing two copies
const sameData = (a, b) => { if (!a || !b) return false; const x = Object.assign({}, a), y = Object.assign({}, b); delete x.at; delete y.at; delete x.checkedAt; delete y.checkedAt; return JSON.stringify(x) === JSON.stringify(y); };

const edge = () => (typeof caches !== "undefined" ? caches.default : null);
async function edgeGet(cache) {
  if (!cache) return null;
  try { const hit = await cache.match(EDGE_KEY); return hit ? await hit.json() : null; } catch (e) { return null; }
}
// writes the edge copy only if it is not older than the one already there
async function edgePut(cache, data) {
  if (!cache || !data) return;
  const cur = await edgeGet(cache);
  if (cur && newer(cur, data)) return;
  await cache.put(EDGE_KEY, new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + FRESH_SECONDS } }));
}
async function kvGet(env) {
  if (!env.PUBLIC_KV) return null;
  const kv = await env.PUBLIC_KV.get(KV_KEY, "json");
  if (!kv || !kv.body) return null;
  const d = parse(kv.body);
  if (!d) return null;
  if (!d.checkedAt) d.checkedAt = kv.at; // copies written before this change
  return { at: kv.at, d };
}

// Reads Apps Script and stores the result where it is newer. Returns the newest copy known to this request.
export async function refreshPublic(env) {
  // Apps Script can take 15-20 s to build the public copy (measured 18 s on 4 Dec 2026). A shorter limit made every
  // refresh fail, so visitors kept seeing the last saved copy and new saves did not reach them.
  const data = await gas(env, { op: "public" }, 28000);
  if (!data || !data.ok) throw new Error("public read failed: " + (data && data.error));
  data.checkedAt = Date.now();
  const cache = edge();
  let best = data;
  if (env.PUBLIC_KV) {
    const prev = await kvGet(env);
    if (prev && newer(prev.d, data)) best = prev.d; // a slower, older answer: KV keeps the newer copy
    else if (!prev || !sameData(prev.d, data) || Date.now() - prev.at > 6 * 3600e3) { // a few writes a day at most
      await env.PUBLIC_KV.put(KV_KEY, JSON.stringify({ at: Date.now(), body: JSON.stringify(data) }));
    }
  }
  const cur = await edgeGet(cache);
  if (cur && newer(cur, best)) best = cur;
  await edgePut(cache, best);
  return best;
}

export async function getPublic(env, ctx, { fresh = true } = {}) {
  const cache = edge();
  if (fresh) {
    const hit = await edgeGet(cache);
    if (hit) return hit;
  }
  const later = p => { p = p.catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(p); return p; };
  if (fresh && env.PUBLIC_KV) {
    const kv = await kvGet(env);
    if (kv && Date.now() - kv.at < MAX_SERVE_OLD_MS) {
      // answer now; check Apps Script in the background (the edge copy stops repeated checks for a minute)
      await edgePut(cache, kv.d);
      later(refreshPublic(env));
      return kv.d;
    }
  }
  try {
    return await refreshPublic(env);
  } catch (err) {
    const kv = await kvGet(env).catch(() => null);
    // Apps Script is down: an older copy is shown, marked as old and with its time, but never past HARD_MAX_MS
    if (kv && Date.now() - kv.at < HARD_MAX_MS) { const d = kv.d; d.stale = true; d.savedAt = kv.at; return d; }
    throw err;
  }
}

// After a save from the admin panel: visitors see the change on their next visit, not a minute later
export async function publicChanged(env) {
  const cache = edge();
  if (cache) await cache.delete(EDGE_KEY);
  await refreshPublic(env);
}
