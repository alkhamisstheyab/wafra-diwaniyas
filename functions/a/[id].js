// Share page for one announcement: WhatsApp preview (title + photo), then opens the app on that card
import { getPublic } from "../_lib/gas.js";
import { findShared, cleanLinkId } from "../_lib/links.js";

const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export async function onRequestGet({ params, request, env, waitUntil }) {
  // Share ids are a record id (10 characters) or an older short hash; anything else is ignored so it never reaches the page.
  const id = cleanLinkId(params.id);
  const origin = new URL(request.url).origin;
  let target = origin + "/#ad-" + id;
  let title = "إعلانات الوفرة", desc = "مهرجانات وفعاليات وعروض تهم أهالي مدينة الوفرة السكنية", image = origin + "/icon-512.png";
  try {
    const hit = findShared(await getPublic(env, { waitUntil }), "a", id);
    if (hit) {
      const v = hit.v;
      if (hit.id) target = origin + "/#ad-" + hit.id;
      title = "📢 " + v[0];
      desc = [v[1], v[5], v[4]].filter(Boolean).join(" · ") || desc;
      const m = String(v[10] || "").match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/);
      if (m) image = origin + "/img?id=" + m[1];
    }
  } catch (e) {}
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="دواوين الوفرة">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body style="font-family:system-ui;text-align:center;padding:40px">
<p><a href="${esc(target)}">فتح تطبيق دواوين الوفرة</a></p></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
}
