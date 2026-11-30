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
const FRESH_SECONDS = 60;
const KV_KEY = "public-v2";
const EDGE_KEY = "https://cache.wafra.internal/public-v2";
const MAX_SERVE_OLD_MS = 24 * 3600e3; // never answer a visitor with a copy older than a day while Apps Script is reachable
const HARD_MAX_MS = 72 * 3600e3;      // and never with one older than 72 hours, even when Apps Script is down
// A copy from KV may replace another only if its data revision (raised by every save) is not older
const revOf = body => { try { return Number(JSON.parse(body).rev) || 0; } catch (e) { return 0; } };

// The "at" timestamp changes on every read, so it is left out when comparing two copies
const sameData = (a, b) => { try { const x = JSON.parse(a), y = JSON.parse(b); delete x.at; delete y.at; return JSON.stringify(x) === JSON.stringify(y); } catch (e) { return false; } };

async function edgePut(cache, body) {
  if (cache) await cache.put(EDGE_KEY, new Response(body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + FRESH_SECONDS } }));
}

// Reads Apps Script and stores the result. Returns the data.
export async function refreshPublic(env) {
  const data = await gas(env, { op: "public" }, 12000);
  if (!data || !data.ok) throw new Error("public read failed: " + (data && data.error));
  const body = JSON.stringify(data);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  await edgePut(cache, body);
  if (env.PUBLIC_KV) {
    const prev = await env.PUBLIC_KV.get(KV_KEY, "json");
    // two reads running at the same time: the slower one must not put back an older copy
    if (prev && revOf(prev.body) > revOf(body)) return data;
    if (!prev || !sameData(prev.body, body)) await env.PUBLIC_KV.put(KV_KEY, JSON.stringify({ at: Date.now(), body }));
    else if (Date.now() - prev.at > 6 * 3600e3) await env.PUBLIC_KV.put(KV_KEY, JSON.stringify({ at: Date.now(), body })); // a few writes a day at most
  }
  return data;
}

export async function getPublic(env, ctx, { fresh = true } = {}) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (fresh && cache) {
    const hit = await cache.match(EDGE_KEY);
    if (hit) return await hit.json();
  }
  const later = p => { p = p.catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(p); return p; };
  if (fresh && env.PUBLIC_KV) {
    const kv = await env.PUBLIC_KV.get(KV_KEY, "json");
    if (kv && Date.now() - kv.at < MAX_SERVE_OLD_MS) {
      // answer now; check Apps Script in the background (the edge copy stops repeated checks for a minute)
      if (cache) await edgePut(cache, kv.body);
      later(refreshPublic(env));
      return JSON.parse(kv.body);
    }
  }
  try {
    return await refreshPublic(env);
  } catch (err) {
    if (env.PUBLIC_KV) {
      const kv = await env.PUBLIC_KV.get(KV_KEY, "json");
      // Apps Script is down: an older copy is shown, marked as old and with its time, but never past HARD_MAX_MS
      if (kv && Date.now() - kv.at < HARD_MAX_MS) { const d = JSON.parse(kv.body); d.stale = true; d.savedAt = kv.at; return d; }
    }
    throw err;
  }
}

// After a save from the admin panel: visitors see the change on their next visit, not a minute later
export async function publicChanged(env) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) await cache.delete(EDGE_KEY);
  await refreshPublic(env);
}
