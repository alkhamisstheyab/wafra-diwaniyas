// Finds the record a share link points to. Links made since stage 2 carry the record's fixed id (10 characters).
// Older links are a hash of the name and date, made exactly as the page made them (js/01-core.js, js/02-share.js); they resolve through the
// "links" map the server builds (so they survive later edits), and otherwise by hashing the current rows.
export function evKey(start, person) {
  const t = String(start || "") + "|" + String(person || "").trim();
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}
const pad = n => String(n).padStart(2, "0");
const toLatin = s => String(s || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
// same as normDate in js/01-core.js
export function appDate(s) {
  s = toLatin(s).trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return m[1] + "-" + pad(m[2]) + "-" + pad(m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) { const a = +m[1], b = +m[2]; const [dd, mm] = a > 12 ? [a, b] : b > 12 ? [b, a] : [a, b]; if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return ""; return m[3] + "-" + pad(mm) + "-" + pad(dd); }
  return "";
}
const clean = v => (v || []).map(x => String(x == null ? "" : x).trim());
const LEGACY = {
  e: v => (v[1] ? evKey(appDate(v[3]), v[1]) : ""),
  d: v => (v[0] ? evKey("dw", v[0]) : ""),
  a: v => { if (!v[0]) return ""; const perm = /دائم/.test(v[3]) || /دائم/.test(v[2]); return evKey("ad" + (appDate(v[2]) || (perm ? "2000-01-01" : "")), v[0]); }
};
const SECTION = { e: "events", d: "diwaniyas", a: "ads" };
export const isId = s => /^[0-9a-hjkmnp-tv-z]{10}$/.test(String(s || ""));
export const cleanLinkId = raw => { const s = String(raw || "").toLowerCase(); return /^[0-9a-z]{1,13}$/.test(s) ? s : ""; };

// -> { v: [...values], id: "..."} or null
export function findShared(pub, type, key) {
  const rows = ((pub && pub[SECTION[type]]) || []).map(r => ({ id: r.id || "", v: clean(r.v) }));
  if (!key) return null;
  if (isId(key)) { const r = rows.find(x => x.id === key); if (r) return r; }
  const mapped = pub && pub.links && pub.links[type + ":" + key];
  if (mapped) { const r = rows.find(x => x.id === mapped); if (r) return r; }
  return rows.find(x => LEGACY[type](x.v) === key) || null;
}
