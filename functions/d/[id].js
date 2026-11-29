// Share page for one diwaniya: gives WhatsApp a preview (title + invitation photo), then opens the app on that card
import { getPublic } from "../_lib/gas.js";
import { findShared, cleanLinkId } from "../_lib/links.js";

const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export async function onRequestGet({ params, request, env, waitUntil }) {
  // Share ids are a record id (10 characters) or an older short hash; anything else is ignored so it never reaches the page.
  const id = cleanLinkId(params.id);
  const origin = new URL(request.url).origin;
  let target = origin + "/#dw-" + id;
  let title = "دواوين الوفرة", desc = "دليل دواوين مدينة الوفرة السكنية والأفراح والتعازي", image = origin + "/icon-512.png";
  try {
    const hit = findShared(await getPublic(env, { waitUntil }), "d", id);
    if (hit) {
      const x = hit.v;
      if (hit.id) target = origin + "/#dw-" + hit.id;
      title = "حياكم ب" + x[0];
      desc = [x[4] ? "أيام الاستقبال: " + x[4] : "", x[5]].filter(Boolean).join(" · ") || desc;
      const m = String(x[11] || x[12] || "").match(/(?:\/file\/d\/|[?&]id=)([\w-]{20,})/);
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
