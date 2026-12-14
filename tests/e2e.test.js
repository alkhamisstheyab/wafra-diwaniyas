// End-to-end tests in Chromium: the real page (index.html + js/*.js + app.css + _headers CSP),
// the real Cloudflare Functions (middleware, gateway, share pages, image proxy) and the
// simulated Apps Script server. Nothing reaches Google; every check is an assertion.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
// BROWSER=webkit runs the same tests on WebKit (the engine of Safari); the default is Chromium
const pw = require('playwright');
const ENGINE = process.env.BROWSER === 'webkit' ? pw.webkit : pw.chromium;
// Playwright can intercept a service worker's own network requests only in Chromium, so the four offline-app tests
// run there; on Safari the offline app was checked on a real iPhone (stages 3 and 5).
const SW_SKIP = ENGINE === pw.webkit ? 'service-worker routing is Chromium-only in Playwright; checked on a real iPhone' : false;
const { loadGas } = require('./helpers/gas-mock');

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://wafra.test';
const GAS_URL = 'https://script.google.com/macros/s/TEST/exec';
const GW = 'g'.repeat(40);
const PIN = 'correct-pin-123';
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });

const SV_H = ['الاسم', 'المهنة', 'الهاتف', 'يخدم مناطق', 'ملاحظات', 'رابط الموقع', 'صورة'];
const EV_H = ['النوع', 'الاسم', 'العائلة', 'من تاريخ', 'إلى تاريخ', 'مكان الرجال', 'العنوان', 'وقت الرجال', 'مكان النساء', 'وقت النساء', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'صورة', 'سبب الدعوة', 'الدفن'];
const DIW_H = ['اسم الديوان', 'صاحب الديوان', 'القطعة', 'الشارع / المنزل', 'الأيام', 'وقت الاستقبال', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'الاعتذار', 'سبب الاعتذار', 'صورة', 'شعار'];
const AD_H = ['العنوان', 'الجهة', 'من تاريخ', 'إلى تاريخ', 'المكان', 'الوقت', 'التفاصيل', 'رابط', 'الهاتف', 'رابط الموقع', 'صورة', 'فيديو'];

// static CSP + headers from _headers ("/*" block)
const STATIC_HEADERS = (() => {
  const h = {}; let on = false;
  for (const line of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) {
    if (/^\S/.test(line)) on = line.trim() === '/*';
    else if (on && line.includes(':')) { const i = line.indexOf(':'); h[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim(); }
  }
  return h;
})();

let mods;
const openBrowsers = new Set();
// close every browser after each test, also when an assertion fails (otherwise the run would hang)
test.afterEach(async () => { for (const b of openBrowsers) await b.close().catch(() => {}); openBrowsers.clear(); });
async function loadMods() {
  mods = mods || {
    mw: await import('../functions/_middleware.js'),
    api: await import('../functions/api/[[route]].js'),
    img: await import('../functions/img.js'),
    e: await import('../functions/e/[id].js'),
    d: await import('../functions/d/[id].js'),
    a: await import('../functions/a/[id].js')
  };
  return mods;
}

function makeServer(opts = {}) {
  const G = loadGas({
    start: opts.start || Date.parse('2026-11-27T13:00:00Z'),
    fetch: opts.fetch,
    props: Object.assign({ GATEWAY_SECRET: GW, PIN }, opts.props || {}),
    sheets: {
      'المناسبات': [EV_H, ['فرح', 'محمد سالم', 'آل سالم', '2026-11-29', '2026-11-29', 'صالة الوفرة', 'قطعة 3', 'بعد صلاة العشاء', '', '', '', '', '', '', '', ''],
        ['دعوة عشاء', 'أبو فهد', 'آل ناصر', '2026-11-27', '2026-11-27', 'ديوان', 'قطعة 6', 'بعد صلاة العشاء', '', '', '', '', '', '', '', ''],
        ['عزاء', 'قديم', 'آل', '2026-10-01', '2026-10-03', '', '', '', '', '', '', '', '', '', '', '']],
      'الدواوين': [DIW_H, ['ديوان أحمد', 'أحمد', '6', '', 'الأحد', 'بعد العشاء', '99887766', '', '', '', '', '', ''], ['ديوان أحمد', 'آخر', '3', '', 'الاثنين', '', '', '', '', '', '', '', '']],
      'الإعلانات': [AD_H, ['إعلان جارٍ', 'جهة', '2026-11-20', '2026-12-10', '', '', '', '', '', '', '', ''], ['إعلان منتهٍ', 'جهة', '2026-11-01', '2026-11-05', '', '', '', '', '', '', '', '']],
      'الخدمات': [SV_H, ['أبو محمد', 'حداد', '99887766', '', '', '', ''], ['أبو علي', 'كهربائي', '55443322', '', '', '', '']],
      'الصيدليات': [['اسم الصيدلية', 'الهاتف', 'ساعات العمل', 'التوصيل', 'العنوان', 'رابط الموقع', 'حساب إنستغرام أو رابط', 'ملاحظات', 'صورة أو شعار'], ['صيدلية الوفرة', '22224444', '24 ساعة', '', '', '', '', '', '']]
    }
  });
  G.down = false;
  return G;
}

async function newPage(G, browserOpts = {}) {
  await loadMods();
  const env = { GAS_URL, GATEWAY_SECRET: GW };
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (url === GAS_URL) {
      if (G.down) throw new Error('simulated outage');
      if (G.latency) await new Promise(r => setTimeout(r, G.latency)); // a slow Apps Script
      const out = JSON.stringify(JSON.parse(G.api.doPost({ postData: { contents: init.body } }).t));
      // the server finishes the work, but the answer never reaches Cloudflare in time
      const b = JSON.parse(init.body);
      if (G.timeoutOn && b.req && b.req.action === G.timeoutOn) { G.timeoutOn = null; const e = new Error('The operation was aborted'); e.name = 'AbortError'; throw e; }
      return new Response(out);
    }
    if (url.startsWith('https://drive.google.com/thumbnail')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), { headers: { 'content-type': 'image/png' } });
    throw new Error('unexpected fetch ' + url);
  };
  const browser = await ENGINE.launch();
  openBrowsers.add(browser);
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kuwait', locale: 'ar-KW' }, browserOpts));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(G.clock.t));
  const log = { errors: [], csp: [], posts: [], external: [] };
  page.on('pageerror', e => log.errors.push(e.message));
  page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) log.csp.push(m.text()); });
  await ctx.route('**/*', async route => {
    const req = route.request();
    if (/^(blob|data):/.test(req.url())) return route.continue(); // WebKit also routes in-page blob: and data: URLs
    if (G.offline) return route.abort('internetdisconnected'); // routed requests ignore setOffline, so the harness cuts them too
    const url = new URL(req.url());
    if (url.origin !== ORIGIN) { log.external.push(url.href); return route.abort(); } // nothing leaves the test (fonts, Google)
    if (/^\/(api|img|e|d|a)(\/|$)/.test(url.pathname)) {
      if (url.pathname.startsWith('/api/') && req.method() === 'POST') { try { log.posts.push(JSON.parse(req.postData() || '{}').action || url.pathname); } catch (e) {} }
      const headers = new Headers(await req.allHeaders());
      headers.set('cf-connecting-ip', '1.1.1.1');
      // ...and does not show the cookies it sends: the harness adds them from the browser's own cookie store
      if (ENGINE === pw.webkit && !headers.has('cookie')) { const ck = await ctx.cookies(req.url()); if (ck.length) headers.set('cookie', ck.map(c => c.name + '=' + c.value).join('; ')); }
      const request = new Request(req.url(), { method: req.method(), headers, body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postDataBuffer() });
      const waits = [];
      const wu = p => waits.push(p);
      const next = async () => {
        if (url.pathname.startsWith('/api/')) return mods.api.onRequest({ request, env, params: { route: url.pathname.slice(5).split('/') }, waitUntil: wu });
        if (url.pathname === '/img') return mods.img.onRequestGet({ request, env, waitUntil: wu });
        const m = url.pathname.match(/^\/([eda])\/(.*)$/);
        return mods[m[1]].onRequestGet({ request, env, params: { id: decodeURIComponent(m[2]) }, waitUntil: wu });
      };
      const res = await mods.mw.onRequest({ request, env, next });
      await Promise.all(waits);
      const h = {}; res.headers.forEach((v, k) => { h[k] = v; });
      // Playwright's WebKit ignores Set-Cookie on intercepted responses; the harness stores the same cookie itself
      // (same name, value, flags and lifetime), so the page and the gateway behave as with a real server
      if (ENGINE === pw.webkit && h['set-cookie']) {
        const parts = h['set-cookie'].split(';').map(x => x.trim()), [name, ...val] = parts[0].split('='), value = val.join('=');
        const maxAge = Number((parts.find(x => /^max-age=/i.test(x)) || '').split('=')[1]);
        if (!value || maxAge === 0) await ctx.clearCookies({ name });
        else await ctx.addCookies([{ name, value, domain: new URL(ORIGIN).hostname, path: '/', httpOnly: parts.some(x => /^httponly$/i.test(x)), secure: true, sameSite: 'Lax', expires: maxAge ? Math.floor(Date.now() / 1000) + maxAge : -1 }]);
      }
      return route.fulfill({ status: res.status, headers: h, body: Buffer.from(await res.arrayBuffer()) });
    }
    if (G.files && G.files[url.pathname]) { const o = G.files[url.pathname]; return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': o.type }, STATIC_HEADERS), body: o.body }); }
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const p = path.join(ROOT, path.normalize(file));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({ status: 404, body: '' });
    const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8' }[path.extname(p)] || 'application/octet-stream';
    return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': type }, STATIC_HEADERS), body: fs.readFileSync(p) });
  });
  return { browser, ctx, page, log };
}
const open = async (page, hash) => { await page.goto(ORIGIN + '/' + (hash || '')); await page.waitForFunction(() => !/جارٍ التحميل|جارٍ تحميل/.test(document.body.innerText), null, { timeout: 15000 }); await page.waitForTimeout(300); };

// a valid RGB PNG of the given size, built without any image library
function makePng(w, h) {
  const zlib = require('zlib');
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 200; raw[o + 1] = 120 + y; raw[o + 2] = 40 + x; }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
async function loginUI(page, pin) {
  await page.click('#adminIn');
  await page.fill('#pin-in', pin || PIN);
  await page.click('#pinGo');
}

test('visitor: page loads from the gateway, old stored PIN is wiped, no CSP violations', async () => {
  const G = makeServer();
  const { browser, page, log, ctx } = await newPage(G);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wafra-admin-pin', 'old-secret'); sessionStorage.setItem('seeded', '1'); } } catch (e) {} });
  await open(page, '#events'); // v1.1: the app starts on the home page; the section strip is on the inner pages
  assert.equal(await page.evaluate(() => localStorage.getItem('wafra-admin-pin')), null);
  const ev = await page.innerText('#view-events');
  assert.ok(ev.includes('محمد سالم'));
  assert.ok(!ev.includes('قديم'), 'expired item is not even sent to visitors');
  for (const tab of ['diwaniyas', 'ads', 'services', 'pharmacies', 'mosques', 'salons', 'realestate', 'restaurants', 'cafes']) {
    await page.click('#tab-' + tab); await page.waitForTimeout(150);
    assert.equal(await page.isVisible('#view-' + tab), true, tab);
  }
  await page.click('#tab-ads');
  assert.ok(!(await page.innerText('#view-ads')).includes('إعلان منتهٍ'));
  assert.deepEqual(log.errors, []);
  assert.deepEqual(log.csp, [], 'no Content-Security-Policy violations');
  assert.equal(G.props.stat_views, '1');
  await browser.close();
});

test('admin login uses an HttpOnly cookie; no secret is readable by the page', async () => {
  const G = makeServer();
  const { browser, page, ctx, log } = await newPage(G);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])', { timeout: 10000 });
  const cookies = await ctx.cookies();
  const c = cookies.find(x => x.name === '__Host-wafra_s');
  assert.ok(c && c.httpOnly && c.secure && c.sameSite === 'Strict');
  assert.equal(await page.evaluate(() => document.cookie.includes('wafra_s')), false);
  const ls = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!ls.includes(PIN) && !ls.includes(c.value), 'nothing secret in localStorage');
  assert.deepEqual(log.csp, []);
  await browser.close();
});

test('wrong PIN message, then per-connection wait after repeated failures', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  await loginUI(page, 'wrong');
  await page.waitForSelector('#pinErr:not([hidden])');
  assert.equal(await page.textContent('#pinErr'), 'الرمز غير صحيح.');
  for (let i = 0; i < 5; i++) { await page.fill('#pin-in', 'wrong' + i); await page.click('#pinGo'); await page.waitForTimeout(150); }
  await page.fill('#pin-in', PIN); await page.click('#pinGo'); await page.waitForTimeout(300);
  assert.match(await page.textContent('#pinErr'), /حاول بعد \d+ دقيقة/);
  await browser.close();
});

test('admin: add through the form (double-click saves once), delete, restore', async () => {
  const G = makeServer();
  const { browser, page, log } = await newPage(G);
  page.setDefaultTimeout(8000);
  const step = m => { if (process.env.E2E_DEBUG) console.log('STEP', m); };
  await open(page);
  await loginUI(page); step('login');
  await page.waitForSelector('#adminBar:not([hidden])');
  await page.waitForTimeout(1200); step('reloaded');
  await page.evaluate(() => { location.hash = 'services'; });
  await page.click('#addSv'); await page.waitForTimeout(300);
  await page.fill('#s-name', 'أبو اختبار'); await page.fill('#s-phone', '90001234');
  await page.locator('#s-crafts input').first().check();
  const save = page.locator('#svForm button[type=submit]').first();
  step('form filled');
  await save.evaluate(b => { b.click(); b.click(); b.click(); });
  step('clicked');
  await page.waitForTimeout(1500);
  assert.equal(log.posts.filter(a => a === 'append').length, 1, 'saved exactly once');
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أبو اختبار').length, 1);
  // delete from its card
  const card = page.locator('#svOut article, #svOut .card').filter({ hasText: 'أبو اختبار' }).first();
  await card.locator('button:has-text("تعديل")').click(); await page.waitForTimeout(300);
  await page.click('#s-del'); await page.waitForTimeout(200);
  await page.click('#s-delYes'); await page.waitForTimeout(1200);
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أبو اختبار').length, 0);
  await page.click('#trashBtn'); await page.waitForTimeout(800);
  assert.ok((await page.innerText('#trashList')).includes('أبو اختبار'));
  await page.locator('#trashList button:has-text("استرجاع")').first().click(); await page.waitForTimeout(1500);
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أبو اختبار').length, 1);
  await browser.close();
});

test('session expiry and logout return the page to visitor mode', async () => {
  const G = makeServer();
  const { browser, page, ctx } = await newPage(G);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])');
  await page.waitForTimeout(1000);
  G.clock.advance(13 * 3600e3);
  await page.click('#trashBtn'); await page.waitForTimeout(800);
  assert.equal(await page.isHidden('#adminBar'), true, 'expired session leaves admin mode');
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(900);
  await page.click('#adminOut'); await page.waitForTimeout(1200);
  assert.equal((await ctx.cookies()).some(c => c.name === '__Host-wafra_s' && c.value), false);
  assert.equal(await page.isHidden('#adminBar'), true);
  await browser.close();
});

test('changing the PIN from the security panel logs every device out', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(900);
  await page.click('#secBtn'); await page.waitForTimeout(500);
  assert.match(await page.textContent('#secInfo'), /الأجهزة الداخلة الآن/);
  await page.fill('#pc-old', PIN); await page.fill('#pc-new', 'brand-new-pin-42'); await page.fill('#pc-new2', 'brand-new-pin-42');
  await page.click('#pcGo'); await page.waitForTimeout(1500);
  assert.equal(await page.isHidden('#adminBar'), true);
  assert.ok(G.props.PIN_HASH && !G.props.PIN);
  await loginUI(page, 'brand-new-pin-42');
  await page.waitForSelector('#adminBar:not([hidden])');
  await browser.close();
});

test('visitor requests need consent; every card has a report link', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page, '#services');
  const report = page.locator('#svOut a.report').first();
  const href = await report.getAttribute('href');
  assert.match(decodeURIComponent(href), /القسم: الخدمات/);
  await page.click('#addSv'); await page.waitForTimeout(300);
  await page.fill('#s-name', 'زائر'); await page.fill('#s-phone', '90009999');
  await page.locator('#s-crafts input').first().check();
  await page.locator('#svForm button[type=submit]').first().click(); await page.waitForTimeout(500);
  assert.equal(await page.getAttribute('#sendLink', 'aria-disabled'), 'true');
  assert.equal(await page.getAttribute('#sendLink', 'href'), '#');
  await page.check('#sendConsent');
  const link = await page.getAttribute('#sendLink', 'href');
  assert.match(link, /^https:\/\/wa\.me\//);
  assert.match(decodeURIComponent(link), /موافق على نشر بيانات التواصل/);
  await browser.close();
});

test('outage: first visit explains the problem; a returning visitor sees the last public copy', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  G.down = true;
  await page.reload(); await page.waitForTimeout(1500);
  const note = await page.textContent('#statusNote');
  assert.match(note, /آخر نسخة حُفظت على جهازك/);
  assert.ok((await page.innerText('#view-events')).includes('محمد سالم'));
  const fresh = await newPage(G);
  await fresh.page.goto(ORIGIN + '/'); await fresh.page.waitForTimeout(1500);
  assert.match(await fresh.page.textContent('#statusNote'), /البيانات غير متاحة الآن/);
  await fresh.browser.close();
  await browser.close();
});

test('regression: deep links, Arabic search, Kuwait time for a visitor abroad', async () => {
  const G = makeServer({ start: Date.parse('2026-11-27T22:30:00Z') }); // 01:30 on the 28th in Kuwait
  const { browser, page } = await newPage(G, { timezoneId: 'America/New_York' });
  await open(page, '#pharmacies');
  assert.equal(await page.isVisible('#view-pharmacies'), true);
  assert.match(await page.textContent('#todayLine'), /28 نوفمبر/);
  assert.ok(!(await page.innerText('#view-events')).includes('أبو فهد'), "yesterday's dinner is over");
  await page.click('#tab-diwaniyas'); await page.fill('#q', 'احمد'); await page.waitForTimeout(300);
  assert.ok((await page.innerText('#view-diwaniyas')).includes('ديوان أحمد'));
  await browser.close();
});

test('layout from 320 to 1920 pixels: no horizontal scrolling', async () => {
  const G = makeServer();
  for (const width of [320, 390, 768, 1280, 1920]) {
    const { browser, page } = await newPage(G, { viewport: { width, height: 900 } });
    await open(page, '#events'); // v1.1: the app starts on the home page; the section strip is on the inner pages
    for (const tab of ['events', 'diwaniyas', 'services', 'realestate']) {
      await page.click('#tab-' + tab); await page.waitForTimeout(120);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 0, width + 'px ' + tab + ' overflows by ' + over);
    }
    await browser.close();
  }
});

test('share pages and image proxy through the browser', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  const res = await page.goto(ORIGIN + '/e/' + encodeURIComponent('x</script><script>window.pwned=1</script>'));
  assert.ok(res.headers()['content-security-policy']);
  assert.ok(!(await res.text()).includes('<script>window.pwned'), 'the id never reaches the page unescaped');
  await page.waitForURL(/#ev-$/); // the share page forwards to the app at once; let it finish before the next visit
  assert.equal(await page.evaluate(() => window.pwned), undefined);
  const img = await page.goto(ORIGIN + '/img?id=NOTPUBLISHED1234567890ab');
  assert.equal(img.status(), 404);
  await browser.close();
});

test('stage 2: share links use the record id; an old link still opens its card', async () => {
  const G = makeServer();
  G.api.migrateIds();
  const { browser, page, ctx } = await newPage(G);
  if (ENGINE === pw.chromium) await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  await open(page);
  const sh = G.sheets['المناسبات'], c = sh.d[0].indexOf('المعرّف'), id = sh.d[1][c];
  assert.match(id, /^[0-9a-hjkmnp-tv-z]{10}$/);
  assert.equal(await page.locator('#ev-' + id).count(), 1, 'the card is addressed by its id');
  const oldKey = await page.getAttribute('#ev-' + id, 'data-k');
  // a link sent on WhatsApp before stage 2
  await page.goto(ORIGIN + '/e/' + oldKey.slice(3));
  await page.waitForURL(new RegExp('#ev-' + id + '$'));
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(i => document.getElementById('ev-' + i).classList.contains('focus'), id), true);
  // the two diwans with the same name now have different links
  await page.click('#tab-diwaniyas'); await page.waitForTimeout(200);
  const ids = await page.$$eval('#view-diwaniyas article[id^="dw-"]', a => a.map(x => x.id));
  assert.equal(new Set(ids).size, 2);
  await browser.close();
});

test('stage 2: admin edit reaches the right record even when the page is out of date', async () => {
  const G = makeServer();
  G.api.migrateIds();
  const { browser, page } = await newPage(G);
  page.setDefaultTimeout(8000);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(1200);
  const sh = G.sheets['الخدمات'], c = sh.d[0].indexOf('المعرّف'), target = sh.d[2][c]; // أبو علي
  // meanwhile someone deletes the row above it in Google Sheets: the page still thinks it is row 3
  sh.d.splice(1, 1);
  await page.evaluate(() => { location.hash = 'services'; }); await page.waitForTimeout(300);
  const card = page.locator('#svOut article').filter({ hasText: 'أبو علي' }).first();
  await card.locator('button:has-text("تعديل")').click(); await page.waitForTimeout(300);
  await page.fill('#s-name', 'أبو علي المعدّل');
  await page.locator('#svForm button[type=submit]').first().click(); await page.waitForTimeout(1500);
  const row = sh.d.find(r => r[c] === target);
  assert.equal(row[0], 'أبو علي المعدّل');
  assert.equal(sh.d.length, 2, 'nothing else was added or overwritten');
  await browser.close();
});

test('stage 2: a save whose answer is lost is retried once and stored once', async () => {
  const G = makeServer();
  G.api.migrateIds();
  const { browser, page, log } = await newPage(G);
  page.setDefaultTimeout(15000);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(1200);
  await page.evaluate(() => { location.hash = 'services'; });
  await page.click('#addSv'); await page.waitForTimeout(300);
  await page.fill('#s-name', 'أبو مهلة'); await page.fill('#s-phone', '90004321');
  await page.locator('#s-crafts input').first().check();
  await page.evaluate(() => { window.__toasts = []; new MutationObserver(() => window.__toasts.push(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true }); });
  G.timeoutOn = 'append';
  await page.locator('#svForm button[type=submit]').first().click();
  await page.waitForFunction(() => window.__toasts.some(t => /لم يتكرر/.test(t)), null, { timeout: 12000 });
  assert.equal(log.posts.filter(a => a === 'append').length, 2, 'the app retried by itself');
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أبو مهلة').length, 1, 'stored once');
  await browser.close();
});

// ---------- stage 3: speed and the installed app ----------
const swReady = page => page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });

test('stage 3: a returning visitor sees the saved copy at once, even when the server is slow', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  G.latency = 4000;
  const t0 = Date.now();
  await page.reload({ waitUntil: 'commit' });
  await page.waitForFunction(() => /محمد سالم/.test(document.body.innerText), null, { timeout: 10000 });
  const ms = Date.now() - t0;
  assert.ok(ms < 2500, 'events shown after ' + ms + ' ms while the server takes 4000 ms');
  // the fresh copy still replaces it
  G.sheets['المناسبات'].d[1][1] = 'محمد سالم المحدّث';
  await page.waitForFunction(() => /محمد سالم المحدّث/.test(document.body.innerText), null, { timeout: 15000 });
  await browser.close();
});

test('stage 3: no request leaves the site on load (fonts and photos are served from it)', async () => {
  const G = makeServer();
  G.sheets['الدواوين'].d[1][11] = 'https://drive.google.com/file/d/PUBLISHEDPHOTO1234567890ab/view';
  const { browser, page, log } = await newPage(G);
  await open(page, '#diwaniyas');
  await page.waitForTimeout(800);
  assert.deepEqual(log.external, []);
  const src = await page.getAttribute('#view-diwaniyas img.photo', 'src');
  assert.equal(src, '/img?id=PUBLISHEDPHOTO1234567890ab&w=640');
  assert.equal(await page.evaluate(() => document.fonts.check('16px "IBM Plex Sans Arabic"', 'مرحبا')), true);
  assert.deepEqual(log.csp, []);
  await browser.close();
});

test('stage 3: the page does not jump while data arrives (layout shift under 0.1)', async () => {
  const G = makeServer(); G.latency = 1500;
  const { browser, page, ctx } = await newPage(G);
  await ctx.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await open(page);
  await page.waitForTimeout(1500);
  const cls = await page.evaluate(() => window.__cls);
  assert.ok(cls < 0.1, 'layout shift ' + cls.toFixed(3));
  await browser.close();
});

test('stage 3: the installed app opens without a connection', { skip: SW_SKIP }, async () => {
  const G = makeServer();
  const { browser, page, ctx } = await newPage(G);
  await open(page);
  await swReady(page);
  await page.reload(); await page.waitForTimeout(800);
  await ctx.setOffline(true);
  G.down = true;
  await page.reload();
  await page.waitForFunction(() => /محمد سالم/.test(document.body.innerText), null, { timeout: 10000 });
  assert.match(await page.textContent('#statusNote'), /آخر نسخة حُفظت على جهازك/);
  assert.ok(!(await page.innerText('#view-events')).includes('قديم'), 'expired items stay hidden offline');
  await browser.close();
});

test('stage 3: a new version reaches the phone on the first visit after it is published', { skip: SW_SKIP }, async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  await swReady(page);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace('<title>دواوين الوفرة</title>', '<title>دواوين الوفرة – نسخة جديدة</title>');
  G.files = { '/': { type: 'text/html; charset=utf-8', body: html } };
  await page.reload(); await page.waitForTimeout(500);
  assert.equal(await page.title(), 'دواوين الوفرة – نسخة جديدة');
  await browser.close();
});

test('stage 3: admin requests are never stored by the service worker', { skip: SW_SKIP }, async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  await swReady(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(1200);
  await page.click('#trashBtn'); await page.waitForTimeout(600);
  const urls = await page.evaluate(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(r.url); return out; });
  assert.ok(urls.length > 0);
  assert.ok(!urls.some(u => /\/api\//.test(u)), urls.filter(u => /api/.test(u)).join(' '));
  const ls = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!ls.includes('الأجهزة الداخلة') && !ls.includes('trash'), 'no admin data in local storage');
  await browser.close();
});

test('stage 3: the emergency switch removes the service worker and its files from every phone', { skip: SW_SKIP }, async () => {
  // Browsers fetch sw.js afresh on every visit (it is never cached: checked here) and install it when its bytes
  // change. The test browser cannot serve that update request, so this test starts from a phone that already holds
  // the saved files and receives the switched-off sw.js, which is exactly the state after the browser's update.
  assert.match(fs.readFileSync(path.join(ROOT, '_headers'), 'utf8'), /^\/sw\.js\n {2}Cache-Control: no-cache$/m);
  const G = makeServer();
  G.files = { '/sw.js': { type: 'text/javascript', body: fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').replace('const KILL = false;', 'const KILL = true;') } };
  const { browser, page, ctx } = await newPage(G);
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); caches.open('wafra-shell-old').then(c => c.put('/', new Response('old page'))); caches.open('wafra-img-v1').then(c => c.put('/img?id=x', new Response('photo'))); } });
  await open(page);
  await page.waitForTimeout(2500);
  await page.reload(); await page.waitForTimeout(1500);
  assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('wafra-'))), ['wafra-sw-off'], 'the saved files are gone; only the small marker is left');
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'the worker removed itself and is not registered again');
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null);
  assert.ok((await page.innerText('#view-events')).includes('محمد سالم'), 'the site still works');
  await browser.close();
});

test('stage 3/4: every script and app.css carry the version of their own content (npm run stamp was run)', () => {
  const { version, scripts, css, block } = require('../tools/stamp.js');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.equal(scripts.length, fs.readdirSync(path.join(ROOT, 'js')).length, 'every file in js/ is loaded');
  assert.ok(html.includes(block), 'index.html loads every script, in order, with its version');
  assert.ok(html.includes('<link rel="stylesheet" href="' + css + '">'));
  assert.ok(sw.includes('const VERSION = "' + version + '";'));
  assert.ok(sw.includes('const ASSETS = ' + JSON.stringify([css].concat(scripts)) + ';'));
});

test('stage 3: robots.txt is a real robots file', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  const res = await page.goto(ORIGIN + '/robots.txt');
  const text = await res.text();
  assert.match(text, /^User-agent: \*/m);
  assert.match(text, /^Disallow: \/api\//m);
  await browser.close();
});

// ---------- stage 4: reading, search, image reading ----------
test('stage 4: one search box finds results in every section and opens the right one', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  await page.fill('#gq', 'حداد');
  await page.waitForTimeout(300);
  const box = await page.innerText('#view-gsearch');
  assert.match(box, /الخدمات \(1\)/);
  assert.match(box, /أبو محمد/);
  assert.equal(await page.isHidden('#view-events'), true, 'the section lists step aside while searching');
  await page.click('#view-gsearch .gs-item');
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#view-services'), true);
  assert.equal(await page.inputValue('#sq'), 'حداد', 'the section opens with the same search');
  // Arabic spelling variants match, as in the section search
  await page.fill('#gq', 'احمد'); await page.waitForTimeout(300);
  assert.match(await page.innerText('#view-gsearch'), /ديوان أحمد/);
  await page.fill('#gq', 'zzzz'); await page.waitForTimeout(300);
  assert.match(await page.innerText('#view-gsearch'), /لا توجد نتائج/);
  await browser.close();
});

test('stage 4/6: readable text and buttons of at least 44 x 44 on a phone', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page, '#events'); // v1.1: the app starts on the home page; the section strip is on the inner pages
  for (const tab of ['events', 'diwaniyas', 'services', 'pharmacies']) {
    await page.click('#tab-' + tab); await page.waitForTimeout(150);
    const small = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .filter(e => !e.closest('.tab,.tabs')).map(e => [e.tagName + '.' + e.className, parseFloat(getComputedStyle(e).fontSize)]).filter(([, f]) => f < 15));
    assert.deepEqual(small, [], tab + ': text below 15px');
    // stage 6: every visible button, tab and link-button is at least 44 x 44 CSS pixels
    const tiny = await page.evaluate(() => [...document.querySelectorAll('button.btn, a.btn, .tabs button, .tab, .gs-item')].filter(e => e.offsetParent)
      .map(e => { const b = e.getBoundingClientRect(); return [e.className + ' «' + e.textContent.trim().slice(0, 12) + '»', Math.round(b.width), Math.round(b.height)]; }).filter(([, w, h]) => w < 44 || h < 44));
    assert.deepEqual(tiny, [], tab + ': buttons smaller than 44 x 44');
  }
  await browser.close();
});

test('stage 4: reading an image fills the form and frames the fields the reader was unsure of', async () => {
  const reply = { section: 'events', kind: 'wedding', person: 'سالم التجربة', family: 'آل تجربة', startDate: '2026-12-05', venue: 'صالة الوفرة', unclear: ['startDate', 'venue'] };
  const G = makeServer({ props: { GEMINI_KEY: 'k' }, fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }) }) });
  const { browser, page, log } = await newPage(G);
  page.setDefaultTimeout(15000);
  await open(page);
  await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(1200);
  page.on('console', m => { if (process.env.E2E_DEBUG) console.log('CONSOLE', m.type(), m.text()); });
  const png = makePng(64, 48); // a small but ordinary photo-sized image (1 x 1 images are not decoded by every engine)
  await page.setInputFiles('#readImgFile', { name: 'invite.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction(() => document.querySelector('#e-person') && document.querySelector('#e-person').value === 'سالم التجربة', null, { timeout: 15000 })
    .catch(async e => { console.log('DEBUG', JSON.stringify({ note: await page.textContent('#statusNote'), posts: log.posts, errors: log.errors })); throw e; });
  assert.equal(await page.inputValue('#e-start'), '2026-12-05');
  assert.deepEqual(await page.$$eval('.unclear', els => els.map(e => e.id).sort()), ['e-start', 'e-venue']);
  assert.match(await page.innerText('.unclear-note'), /التاريخ، المكان|المكان، التاريخ/);
  assert.equal(await page.$eval('#e-person', e => e.classList.contains('unclear')), false);
  await page.fill('#e-start', '2026-12-06');
  assert.equal(await page.$eval('#e-start', e => e.classList.contains('unclear')), false, 'the frame goes once the field is checked');
  await browser.close();
});

test('stage 5: text on ended occasions keeps at least 4.5:1 contrast, in light and dark mode', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const G = makeServer({ start: Date.parse('2026-12-02T13:00:00Z') }); // the wedding of the 29th has ended
    const { browser, page } = await newPage(G, { colorScheme });
    await open(page);
    const found = await page.evaluate(() => {
      const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
      const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) return c.slice(0, 3); } return [255, 255, 255]; };
      const cards = [...document.querySelectorAll('.card.past')];
      const out = [];
      for (const card of cards) for (const e of card.querySelectorAll('*')) {
        if (!e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        let faded = false; for (let a = e; a; a = a.parentElement) if (parseFloat(getComputedStyle(a).opacity) < 1) faded = true;
        const fg = lum(rgb(getComputedStyle(e).color).slice(0, 3)), bg = lum(bgOf(e));
        const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        if (faded || ratio < 4.5) out.push(e.tagName + '.' + e.className + ' «' + e.textContent.trim().slice(0, 20) + '» ' + ratio.toFixed(2) + (faded ? ' faded' : ''));
      }
      return { cards: cards.length, out };
    });
    assert.ok(found.cards >= 1, colorScheme + ': an ended occasion is on the page');
    assert.deepEqual(found.out, [], colorScheme + ': low-contrast text on ended occasions');
    await browser.close();
  }
});

test('stage 5: headings go down one level at a time (no jump from h1 to h3) in every tab', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page, '#events'); // v1.1: the app starts on the home page; the section strip is on the inner pages
  for (const tab of ['events', 'diwaniyas', 'ads', 'services', 'pharmacies']) {
    if (!(await page.$('#tab-' + tab))) continue;
    await page.click('#tab-' + tab); await page.waitForTimeout(150);
    const jumps = await page.evaluate(() => { let last = 0; const out = [];
      for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) { if (!h.offsetParent) continue; const n = +h.tagName[1]; if (last && n > last + 1) out.push(h.tagName + ' «' + h.textContent.trim().slice(0, 25) + '» after H' + last); last = n; }
      return out; });
    assert.deepEqual(jumps, [], tab + ': heading level skipped');
  }
  await browser.close();
});

test('stage 6: two devices edit the same record; the second is refused with a clear Arabic message and its form stays open', async () => {
  const G = makeServer();
  G.api.migrateIds(); G.api.migrateMeta();
  const a = await newPage(G), b = await newPage(G);
  for (const p of [a.page, b.page]) {
    p.setDefaultTimeout(8000);
    await open(p); await loginUI(p);
    await p.waitForSelector('#adminBar:not([hidden])'); await p.waitForTimeout(1200);
    await p.evaluate(() => { location.hash = 'services'; }); await p.waitForTimeout(300);
    await p.locator('#svOut article').filter({ hasText: 'أبو علي' }).first().locator('button:has-text("تعديل")').click();
    await p.waitForTimeout(300);
  }
  // the phone saves first
  await a.page.fill('#s-name', 'أبو علي من الجوال');
  await a.page.locator('#svForm button[type=submit]').first().click(); await a.page.waitForTimeout(1500);
  // the computer, opened before that save, tries to save its own change
  await b.page.fill('#s-name', 'أبو علي من الكمبيوتر');
  await b.page.locator('#svForm button[type=submit]').first().click(); await b.page.waitForTimeout(1500);
  const sh = G.sheets['الخدمات'];
  assert.ok(sh.d.some(r => r[0] === 'أبو علي من الجوال'), 'the first save is kept');
  assert.ok(!sh.d.some(r => r[0] === 'أبو علي من الكمبيوتر'), 'the second does not overwrite it');
  assert.match(await b.page.textContent('#statusNote'), /تغيّر من جهاز آخر/);
  assert.equal(await b.page.inputValue('#s-name'), 'أبو علي من الكمبيوتر', 'what was typed is not lost');
  await a.browser.close(); await b.browser.close();
});

test('stage 6: a likely duplicate asks the admin first; cancelling adds nothing, confirming adds it; a shared phone only warns', async () => {
  const G = makeServer();
  G.api.migrateIds();
  const { browser, page } = await newPage(G);
  page.setDefaultTimeout(8000);
  await open(page); await loginUI(page);
  await page.waitForSelector('#adminBar:not([hidden])'); await page.waitForTimeout(1200);
  const count = n => G.sheets['المناسبات'].d.filter(r => r[1] === n).length;
  const asked = [];
  const answerNext = yes => page.once('dialog', d => { asked.push(d.message()); yes ? d.accept() : d.dismiss(); });
  const send = () => page.evaluate(() => api({ action: 'append', sheet: 'events', row: ['فرح', 'محمد سالم', 'آل سالم', '2026-11-29', '2026-11-29', 'صالة الوفرة', 'قطعة 3', '', '', '', '', '', '', '', '', ''] }).then(() => 'ok', e => e.code));
  answerNext(false);
  assert.equal(await send(), 'duplicate');
  assert.match(asked[0], /يوجد سجل مشابه/);
  assert.equal(count('محمد سالم'), 1, 'cancelled: nothing added');
  answerNext(true);
  assert.equal(await send(), 'ok');
  assert.equal(count('محمد سالم'), 2, 'confirmed: added once');
  // services: a second person with the same (family or shop) phone is a warning, then saved on the second press
  await page.evaluate(() => { location.hash = 'services'; }); await page.waitForTimeout(300);
  await page.click('#addSv'); await page.waitForTimeout(300);
  await page.fill('#s-name', 'أم محمد'); await page.fill('#s-phone', '99887766');
  await page.locator('#s-crafts input').nth(2).check();
  await page.locator('#svForm button[type=submit]').first().click(); await page.waitForTimeout(800);
  assert.match(await page.textContent('#s-dup'), /رقماً مشتركاً/);
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أم محمد').length, 0);
  await page.locator('#svForm button[type=submit]').first().click(); await page.waitForTimeout(1500);
  assert.equal(G.sheets['الخدمات'].d.filter(r => r[0] === 'أم محمد').length, 1);
  await browser.close();
});

test('stage 6: the copy kept on the phone is not shown after 7 days; the last update time is shown when it is', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  G.down = true;
  await page.reload(); await page.waitForTimeout(1500);
  assert.match(await page.textContent('#statusNote'), /آخر تحديث: /);
  await page.evaluate(() => { const j = JSON.parse(localStorage.getItem('wafra-public-cache')); j.checkedAt = Date.now() - 8 * 864e5; j.at = '2026-11-19 10:00:00'; localStorage.setItem('wafra-public-cache', JSON.stringify(j)); });
  await page.reload(); await page.waitForTimeout(1500);
  assert.match(await page.textContent('#statusNote'), /البيانات غير متاحة الآن/);
  assert.ok(!(await page.innerText('#view-events')).includes('محمد سالم'), 'an expired copy is not shown');
  assert.equal(await page.evaluate(() => localStorage.getItem('wafra-public-cache')), null, 'and it is removed');
  // nothing administrative is ever kept on the phone
  const stored = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  assert.ok(!/token|pin|session|wafra_s/i.test(stored));
  await browser.close();
});

test('final notes: the phone keeps the time the server confirmed the data; an old or repeated copy never makes it look newer or replaces newer data', async () => {
  const G = makeServer();
  const { browser, page } = await newPage(G);
  await open(page);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('wafra-public-cache')));
  const first = await stored();
  assert.ok(first.at, 'stored with the server time');
  assert.equal(first.keptAt, undefined, 'no download time is stored');
  // the same data downloaded again later does not move its time forward
  const t0 = await page.evaluate(() => srcTime(JSON.parse(localStorage.getItem('wafra-public-cache'))));
  await page.evaluate(() => fetchPublic());
  assert.equal(await page.evaluate(() => srcTime(JSON.parse(localStorage.getItem('wafra-public-cache')))), t0);
  // an older revision arriving later (another tab, or an old copy from Cloudflare) does not replace the newer one
  const r = await page.evaluate(() => {
    const cur = JSON.parse(localStorage.getItem('wafra-public-cache'));
    const newer = Object.assign({}, cur, { rev: 9, checkedAt: Date.now() - 60e3, events: [{ v: ['فرح', 'نسخة أحدث', '', '2026-11-28', '2026-11-28'] }] });
    const older = Object.assign({}, cur, { rev: 8, checkedAt: Date.now(), events: [] });
    keepNewer(newer);
    const kept = keepNewer(older);
    return { kept: kept.rev, stored: JSON.parse(localStorage.getItem('wafra-public-cache')).rev };
  });
  assert.deepEqual(r, { kept: 9, stored: 9 });
  // an impossible date (in the future, or missing) is not trusted and does not replace stored data
  const bad = await page.evaluate(() => {
    const cur = JSON.parse(localStorage.getItem('wafra-public-cache'));
    keepNewer(Object.assign({}, cur, { rev: 99, checkedAt: Date.now() + 864e5, at: '2099-01-01 00:00:00' }));
    keepNewer(Object.assign({}, cur, { rev: 98, checkedAt: 'x', at: '' }));
    return JSON.parse(localStorage.getItem('wafra-public-cache')).rev;
  });
  assert.equal(bad, 9);
  // a copy confirmed 8 days ago, downloaded just now while the server is down, is still treated as 8 days old
  G.down = true;
  await page.evaluate(() => { const j = JSON.parse(localStorage.getItem('wafra-public-cache')); j.rev = 1; j.checkedAt = Date.now() - 8 * 864e5; j.at = '2026-11-19 10:00:00'; localStorage.setItem('wafra-public-cache', JSON.stringify(j)); });
  await page.reload(); await page.waitForTimeout(1500);
  assert.match(await page.textContent('#statusNote'), /البيانات غير متاحة الآن/);
  await browser.close();
});

test('final notes: saved photos are dated; after a day the phone asks again, a photo no longer published is removed, offline they last 7 days, at most 120 are kept', { skip: SW_SKIP }, async () => {
  const G = makeServer();
  const A = 'PUBLISHEDPHOTOAAAA1234567890', B = 'PUBLISHEDPHOTOBBBB1234567890';
  G.sheets['الدواوين'].d[1][11] = 'https://drive.google.com/file/d/' + A + '/view';
  G.sheets['الدواوين'].d[2][11] = 'https://drive.google.com/file/d/' + B + '/view';
  const { browser, page, ctx } = await newPage(G);
  await open(page, '#diwaniyas');
  await swReady(page);
  await page.reload(); await page.waitForTimeout(1500);
  const urlA = '/img?id=' + A + '&w=640', urlB = '/img?id=' + B + '&w=640';
  const get = u => page.evaluate(async u => { try { const r = await fetch(u); return r.status; } catch (e) { return 'offline'; } }, u);
  const saved = u => page.evaluate(async u => { const c = await caches.open('wafra-img-v1'); const r = await c.match(new URL(u, location.origin).href); return r ? Number(r.headers.get('x-wafra-saved')) : null; }, u);
  // the service worker uses the real clock; the page clock is fixed, so ages are set from here
  const age = (u, ms) => page.evaluate(async ([u, when]) => { const c = await caches.open('wafra-img-v1'); const k = new URL(u, location.origin).href; const r = await c.match(k); const h = new Headers(r.headers); h.set('x-wafra-saved', String(when)); await c.put(k, new Response(await r.blob(), { status: 200, headers: h })); }, [u, Date.now() - ms]);
  assert.equal(await get(urlA), 200); assert.equal(await get(urlB), 200);
  assert.ok(await saved(urlA) > 0, 'saved with its time');
  // A is removed from its record in the sheet; the saved copy is younger than a day, so it is still shown...
  G.sheets['الدواوين'].d[1][11] = '';
  assert.equal(await get(urlA), 200);
  // ...but once it is older than a day the phone asks again, gets "not published" and removes it
  await age(urlA, 25 * 3600e3);
  assert.equal(await get(urlA), 404);
  assert.equal(await saved(urlA), null, 'removed from the phone');
  // offline: a photo saved 3 days ago is still shown, one saved 8 days ago is not, and is removed
  await age(urlB, 3 * 864e5);
  await ctx.setOffline(true); G.offline = true;
  assert.equal(await get(urlB), 200);
  await age(urlB, 8 * 864e5);
  assert.equal(await get(urlB), 'offline');
  assert.equal(await saved(urlB), null);
  await ctx.setOffline(false); G.offline = false;
  // never more than 120 photos: 130 saved, then one more fetched
  await page.evaluate(async now => { const c = await caches.open('wafra-img-v1'); for (let i = 0; i < 130; i++) await c.put(location.origin + '/img?id=FILLER' + String(i).padStart(20, '0') + '&w=640', new Response('x', { headers: { 'x-wafra-saved': String(now - 3600e3 + i) } })); }, Date.now());
  assert.equal(await get(urlB), 200);
  const n = await page.evaluate(async () => (await (await caches.open('wafra-img-v1')).keys()).length);
  assert.ok(n <= 120, 'kept ' + n);
  assert.ok(await saved(urlB) > 0, 'the newest photo is kept');
  await browser.close();
});

test('final notes: a replaced photo is removed from the phone on the next update', { skip: SW_SKIP }, async () => {
  const G = makeServer();
  const A = 'PUBLISHEDPHOTOAAAA1234567890', C = 'PUBLISHEDPHOTOCCCC1234567890';
  G.sheets['الدواوين'].d[1][11] = 'https://drive.google.com/file/d/' + A + '/view';
  const { browser, page } = await newPage(G);
  await open(page, '#diwaniyas');
  await swReady(page);
  await page.reload(); await page.waitForTimeout(1500);
  await page.evaluate(u => fetch(u), '/img?id=' + A + '&w=640');
  const ids = () => page.evaluate(async () => (await (await caches.open('wafra-img-v1')).keys()).map(k => new URL(k.url).searchParams.get('id')));
  assert.ok((await ids()).includes(A));
  G.sheets['الدواوين'].d[1][11] = 'https://drive.google.com/file/d/' + C + '/view';
  await page.reload(); await page.waitForTimeout(2000);
  assert.ok(!(await ids()).includes(A), 'the old photo is gone');
  await browser.close();
});

test('wedding invitation: the host name typed when sharing starts the message, is remembered on this phone, and the photo is ready before the tap', async () => {
  const G = makeServer();
  G.sheets['المناسبات'].d[1][13] = 'https://drive.google.com/file/d/WEDDINGPHOTO1234567890ab/view';
  const { browser, page, ctx } = await newPage(G);
  // a phone that can share files, and refuses the first share the way iPhone does when the tap is too old
  await ctx.addInitScript(() => {
    window.__shared = []; window.__refuse = 1;
    navigator.canShare = () => true;
    navigator.share = async d => { if (window.__refuse > 0) { window.__refuse--; const e = new Error('no gesture'); e.name = 'NotAllowedError'; throw e; } window.__shared.push({ text: d.text, files: (d.files || []).map(f => f.name + ':' + f.type) }); };
  });
  const imgs = [];
  page.on('request', r => { if (r.url().includes('/img?id=WEDDINGPHOTO1234567890ab&w=1200')) imgs.push(r.url()); }); // the share-size photo, not the card's
  await open(page, '#events');
  const card = page.locator('#view-events article').filter({ hasText: 'محمد سالم' }).first();
  await card.locator('button:has-text("مشاركة واتساب")').click();
  await page.waitForTimeout(500);
  assert.ok(imgs.length >= 1, 'the photo is fetched when the share menu opens, before choosing');
  await page.fill('.msgpick .host-in', 'سالم فرج الدوسري');
  await page.locator('.msgpick button:has-text("تذكير")').click();
  await page.waitForTimeout(500);
  // the first share was refused: one tap on the ready button sends photo + text
  await page.locator('.share-again button:has-text("إرسال")').click();
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__shared);
  assert.equal(s.length, 1);
  assert.match(s[0].text, /^🔔 تذكير بحفل الزواج/);
  assert.match(s[0].text, /💍 يتشرف سالم فرج الدوسري بدعوتكم لحضور حفل زواج محمد سالم/);
  assert.deepEqual(s[0].files, ['دعوة.jpg:image/png']);
  // remembered for this wedding on this phone
  await card.locator('button:has-text("مشاركة واتساب")').click();
  assert.equal(await page.inputValue('.msgpick .host-in'), 'سالم فرج الدوسري');
  // empty host: the message is as before
  await page.fill('.msgpick .host-in', '');
  await page.locator('.msgpick button:has-text("إعلان")').click();
  await page.waitForTimeout(400);
  const s2 = await page.evaluate(() => window.__shared);
  assert.match(s2[1].text, /^حفل زواج: محمد سالم/);
  // condolences have no host field
  await browser.close();
});

test('diwan invitation: the photo is ready before the tap and goes with the message (iPhone), with one more tap if the phone refuses', async () => {
  const G = makeServer();
  G.sheets['الدواوين'].d[1][11] = 'https://drive.google.com/file/d/DIWANPHOTO12345678901234/view';
  const { browser, page, ctx } = await newPage(G);
  await ctx.addInitScript(() => {
    window.__shared = []; window.__refuse = 1;
    navigator.canShare = () => true;
    navigator.share = async d => { if (window.__refuse > 0) { window.__refuse--; const e = new Error('no gesture'); e.name = 'NotAllowedError'; throw e; } window.__shared.push({ text: d.text, files: (d.files || []).map(f => f.name) }); };
  });
  const imgs = [];
  page.on('request', r => { if (r.url().includes('/img?id=DIWANPHOTO12345678901234&w=1200')) imgs.push(r.url()); });
  await open(page, '#diwaniyas');
  const card = page.locator('#view-diwaniyas article').first();
  await card.locator('button:has-text("واتساب"), button:has-text("دعوة")').first().click();
  await page.waitForTimeout(500);
  assert.ok(imgs.length >= 1, 'prepared when the menu opens');
  await page.locator('.msgpick button').first().click();
  await page.waitForTimeout(400);
  await page.locator('.share-again button:has-text("إرسال")').click();
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__shared);
  assert.equal(s.length, 1);
  assert.deepEqual(s[0].files, ['دعوة.jpg']);
  await browser.close();
});

test('diwan invitation: a photo from another site falls back to the Drive logo, and any refusal offers one more tap', async () => {
  const G = makeServer();
  G.sheets['الدواوين'].d[1][11] = 'https://example.com/diwan.jpg';
  G.sheets['الدواوين'].d[1][12] = 'https://lh3.googleusercontent.com/d/DIWANLOGO123456789012345';
  const { browser, page, ctx } = await newPage(G);
  await ctx.addInitScript(() => {
    window.__shared = []; window.__refuse = 1;
    navigator.canShare = () => true;
    navigator.share = async d => { if (window.__refuse > 0) { window.__refuse--; throw new TypeError('share failed'); } window.__shared.push({ text: d.text, files: (d.files || []).map(f => f.name) }); };
  });
  const imgs = [];
  page.on('request', r => { if (r.url().includes('/img?id=DIWANLOGO123456789012345&w=1200')) imgs.push(r.url()); });
  await open(page, '#diwaniyas');
  const card = page.locator('#view-diwaniyas article').first();
  await card.locator('button:has-text("دعوة واتساب")').click();
  await page.waitForTimeout(500);
  assert.ok(imgs.length >= 1, 'the logo is prepared when the photo is not a Drive file');
  await page.locator('.msgpick button').first().click();
  await page.waitForTimeout(400);
  await page.locator('.share-again button:has-text("إرسال")').click();
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => window.__shared);
  assert.equal(s.length, 1);
  assert.deepEqual(s[0].files, ['دعوة.jpg']);
  await browser.close();
});

test('v1.1 home page: section tiles with counts, diwans receiving today from real data, tiles open their sections', async () => {
  const G = makeServer();
  const { browser, page, log } = await newPage(G);
  await open(page);
  assert.equal(await page.isVisible('#view-home'), true, 'the app starts on the home page');
  assert.equal(await page.isVisible('nav.tabs'), false, 'no section strip on the home page');
  const tiles = await page.$$eval('#homeGrid .htile', b => b.map(x => x.dataset.go));
  assert.deepEqual(tiles, ['diwaniyas', 'events', 'ads', 'services', 'restaurants', 'cafes', 'pharmacies', 'mosques', 'salons', 'realestate'], 'all ten sections, none removed');
  assert.equal(await page.textContent('#homeGrid [data-go="diwaniyas"] .htile-n'), '2');
  // 27 Nov 2026 is a Friday: neither test diwan receives today, and nothing is invented
  assert.match(await page.innerText('#homeToday'), /لا يوجد ديوان مسجّل يستقبل اليوم/);
  assert.match(await page.innerText('#homeEvents'), /محمد سالم/);
  assert.ok(!(await page.innerText('#homeEvents')).includes('قديم'), 'ended occasions are not listed');
  assert.match(await page.innerText('#homeSv'), /حداد/);
  await page.click('#homeGrid [data-go="pharmacies"]'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#view-pharmacies'), true);
  assert.equal(await page.isVisible('nav.tabs'), true, 'the section strip is back on inner pages');
  assert.equal(await page.getAttribute('#bn-more', 'aria-current'), 'page');
  await page.click('#bn-home'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#view-home'), true);
  assert.equal(await page.getAttribute('#bn-home', 'aria-current'), 'page');
  // a service category opens the services section filtered to it
  await page.click('#homeSv .hcraft:has-text("حداد")'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#view-services'), true);
  assert.equal(await page.getAttribute('#svCrafts button[aria-pressed="true"]', 'aria-pressed'), 'true');
  assert.match(await page.textContent('#svCrafts button[aria-pressed="true"]'), /حداد/);
  assert.deepEqual(log.errors, []); assert.deepEqual(log.csp, []);
  await browser.close();
});

test('v1.1 bottom bar: add opens the existing visitor forms, more lists every section, events and search work, nothing is covered', async () => {
  const G = makeServer();
  const { browser, page, log } = await newPage(G);
  await open(page);
  await page.click('#bn-add'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#pickPanel'), true);
  assert.equal(await page.locator('#pickList .pick').count(), 11, 'one entry per existing «أرسل…» form');
  await page.click('#pickList .pick:has-text("ديوان")'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#diwForm'), true, 'the same diwan form as «أرسل ديوانك»');
  await page.click('#diwForm [data-close]');
  await page.click('#bn-more'); await page.waitForTimeout(200);
  assert.equal(await page.locator('#pickList .htile').count(), 10);
  assert.equal(await page.locator('#pickList a[href="/privacy.html"]').count(), 1);
  await page.click('#pickList .htile[data-go="mosques"]'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#overlay'), false);
  assert.equal(await page.isVisible('#view-mosques'), true);
  await page.click('#bn-events'); await page.waitForTimeout(200);
  assert.equal(await page.isVisible('#view-events'), true);
  await page.click('#bn-search'); await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'gq', 'search puts the cursor in the search box');
  // the last button of the page stays above the bar
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(200);
  const gap = await page.evaluate(() => document.querySelector('#bnav').getBoundingClientRect().top - document.querySelector('#adminIn').getBoundingClientRect().bottom);
  assert.ok(gap >= 0, 'the bottom bar covers the page by ' + (-gap) + 'px');
  // every bar button is a comfortable target
  const small = await page.$$eval('#bnav button', b => b.map(x => x.getBoundingClientRect()).filter(r => r.width < 44 || r.height < 44).length);
  assert.equal(small, 0);
  assert.deepEqual(log.errors, []); assert.deepEqual(log.csp, []);
  await browser.close();
});

test('v1.1 colours: body text, labels and buttons keep at least 4.5:1 contrast in light and dark', async () => {
  const G = makeServer();
  for (const scheme of ['light', 'dark']) {
    const { browser, page } = await newPage(G, { colorScheme: scheme });
    await open(page);
    const bad = await page.evaluate(() => {
      const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const bgOf = e => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; const a = rgb(c); if (a.length === 3 || (a.length === 4 && a[3] > .9)) return a.slice(0, 3); } return [255, 255, 255]; };
      const out = [];
      for (const e of document.querySelectorAll('#view-home *, #bnav *, .hero *')) {
        if (!e.offsetParent && !e.closest('#bnav')) continue; if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        if (getComputedStyle(e).backgroundImage !== 'none' || e.closest('header.top')) continue; // text on the header gradient is checked by eye
        const fg = rgb(getComputedStyle(e).color).slice(0, 3), bg = bgOf(e); const L1 = lum(fg), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        if (ratio < 4.5) out.push(e.tagName + '.' + e.className + ' «' + e.textContent.trim().slice(0, 14) + '» ' + ratio.toFixed(2));
      }
      return out;
    });
    assert.deepEqual(bad, [], scheme);
    await browser.close();
  }
});

test('real-estate video: visitors give a link or send it by WhatsApp; the admin uploads a phone video in pieces and the card plays it', async () => {
  // Drive's resumable upload, as the server sees it
  const puts = [];
  const fetch = (url, o) => {
    if (/uploadType=resumable$/.test(url)) return { getResponseCode: () => 200, getHeaders: () => ({ Location: 'https://upload.test/s1' }), getContentText: () => '' };
    if (url === 'https://upload.test/s1') {
      const m = o.headers['Content-Range'].match(/^bytes (\d+)-(\d+)\/(\d+)$/); puts.push([+m[1], +m[2]]);
      return +m[2] + 1 < +m[3] ? { getResponseCode: () => 308, getHeaders: () => ({}), getContentText: () => '' }
        : { getResponseCode: () => 201, getHeaders: () => ({}), getContentText: () => JSON.stringify({ id: 'RENTALVIDEO1234567890abcd' }) };
    }
    throw new Error('unexpected fetch ' + url);
  };
  const G = makeServer({ fetch });
  // a visitor: link field, no file picker, and the WhatsApp text mentions the video
  let { browser, page, log } = await newPage(G);
  await open(page, '#realestate');
  await page.click('#add-rentals'); await page.waitForTimeout(150);
  assert.equal(await page.locator('#gvfile').count(), 0, 'visitors do not upload files');
  assert.equal(await page.locator('#gf-video').count(), 1);
  assert.match(await page.innerText('#gFields'), /حتى 60 ثانية/);
  await page.selectOption('#gf-type', 'شقة');
  await page.fill('#gf-phone', '99112233');
  await page.fill('#gf-video', 'https://youtu.be/abcdefghijk');
  await page.click('#g-save'); await page.waitForTimeout(200);
  const msg = await page.innerText('#sendPanel');
  assert.match(msg, /فيديو: https:\/\/youtu\.be\/abcdefghijk/);
  assert.match(msg, /وفيديو قصير \(حتى 60 ثانية\)/);
  await browser.close();
  // the admin: an iPhone MOV goes up through the pieces route (one piece at this size) and is saved with the record
  ({ browser, page, log } = await newPage(G));
  await open(page, '#realestate');
  await loginUI(page, PIN);
  await page.click('#add-rentals'); await page.waitForTimeout(150);
  await page.selectOption('#gf-type', 'شقة');
  await page.fill('#gf-block', '3');
  await page.fill('#gf-phone', '99112233');
  const mov = Buffer.alloc(600 * 1024, 7); mov.write('ftypqt  ', 4, 'latin1');
  await page.setInputFiles('#gvfile', { name: 'IMG_0001.MOV', mimeType: 'video/quicktime', buffer: mov });
  await page.click('#g-save');
  await page.waitForFunction(() => !document.querySelector('#overlay') || document.querySelector('#overlay').hidden, null, { timeout: 30000 });
  const sh = G.sheets['عقارات للإيجار'];
  assert.equal(sh.d[0][12], 'فيديو');
  assert.equal(sh.d[1][12], 'https://drive.google.com/file/d/RENTALVIDEO1234567890abcd/view');
  assert.ok(puts.length >= 1 && puts[puts.length - 1][1] === mov.length - 1, JSON.stringify(puts));
  // the card plays it inside the app (Drive player), and sharing the card includes the link
  await page.waitForTimeout(300);
  const frame = await page.getAttribute('#re-rentals .dcard .vid iframe', 'src');
  assert.equal(frame, 'https://drive.google.com/file/d/RENTALVIDEO1234567890abcd/preview');
  assert.deepEqual(log.errors, []); assert.deepEqual(log.csp, []);
  await browser.close();
});
