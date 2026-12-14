// Real-estate video (December 2026): the «فيديو» column for rentals and offices, its migration,
// and the chunked video upload to Google Drive. Runs on the Apps Script simulator.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGas } = require('./helpers/gas-mock');

const GW = 'g'.repeat(40);
const PIN = 'correct-pin-123';
const OFF_H = ['اسم المكتب', 'المسؤول', 'الهاتف', 'الخدمات', 'العنوان', 'رابط الموقع', 'حساب إنستغرام أو رابط', 'ملاحظات', 'صورة أو شعار'];
const office = (name, phone) => [name, 'أبو خالد', phone, 'تأجير', 'قطعة 3', '', '', '', ''];

// the production sheet as it is today: nine fields, then «المعرّف» and the three version columns (stage 6)
const META_H = ['المعرّف', 'الإصدار', 'أُنشئ', 'عُدّل'];
function fresh(o) {
  o = o || {};
  return loadGas({ props: { GATEWAY_SECRET: GW, PIN }, fetch: o.fetch,
    sheets: { 'المكاتب العقارية': [OFF_H.concat(META_H), office('مكتب الوفرة', '99887766').concat(['a1b2c3d4e5', '1', '', '']), office('مكتب الأمل', '55443322').concat(['f6g7h8j9k0', '1', '', ''])] } });
}
const login = G => G.post({ gw: GW, op: 'login', ip: '1.1.1.1', pin: PIN }).token;
const admin = (G, token, req) => G.post({ gw: GW, op: 'admin', ip: '1.1.1.1', token, req });
const offices = (G, t) => admin(G, t, { action: 'data' }).offices;

test('offices made before the video column: read safely, saving waits for migrateVideo, which backs up, inserts the column and keeps ids', () => {
  const G = fresh();
  const sh = G.sheets['المكاتب العقارية'];
  const idsBefore = sh.d.slice(1).map(r => r[9]);
  assert.equal(sh.d[0][9], 'المعرّف');
  const t = login(G);
  // the id column is never read as a video
  const before = offices(G, t);
  assert.equal(before[0].v.length, 10);
  assert.equal(before[0].v[9], '');
  assert.equal(before[0].id, idsBefore[0]);
  // a save now would write the video over «المعرّف»: refused with a clear message
  const row = office('مكتب جديد', '66554433').concat(['https://youtu.be/abcdefghijk']);
  const r = admin(G, t, { action: 'append', sheet: 'offices', row, opId: 'op-a1' });
  assert.equal(r.ok, false); assert.equal(r.error, 'migrate'); assert.match(r.reason, /migrateVideo/);
  const u = admin(G, t, { action: 'update', sheet: 'offices', id: idsBefore[0], ver: 1, row: office('مكتب الوفرة', '99887766').concat(['']), opId: 'op-u1' });
  assert.equal(u.error, 'migrate');
  assert.equal(sh.d.length, 3, 'nothing written');
  // the dry run changes nothing
  const snap = JSON.stringify(sh.d);
  const dry = G.api.migrateVideoDryRun();
  assert.match(dry.lines.join(' '), /سيُدرج عمود «فيديو» قبل «المعرّف» \(2 سجل/);
  assert.equal(JSON.stringify(sh.d), snap);
  // the real run: a full backup first, then the column, ids and versions moved one column on
  G.events.length = 0;
  const res = G.api.migrateVideo();
  assert.match(res.lines.join(' '), /أُدرج عمود «فيديو»/);
  assert.deepEqual(sh.d[0].slice(8, 14), ['صورة أو شعار', 'فيديو', 'المعرّف', 'الإصدار', 'أُنشئ', 'عُدّل']);
  assert.deepEqual(sh.d.slice(1).map(r => r[10]), idsBefore, 'ids keep their values');
  assert.deepEqual(sh.d.slice(1).map(r => r[9] || ''), ['', '']);
  assert.ok(G.events.includes('copy'), 'a full backup copy was made first');
  const copy = Object.values(G.others).find(b => b.sheets && b.sheets['المكاتب العقارية']);
  assert.equal(copy.sheets['المكاتب العقارية'].d[0][9], 'المعرّف', 'the backup holds the sheet as it was before the change');
  // running it again changes nothing
  const snap2 = JSON.stringify(sh.d);
  assert.match(G.api.migrateVideo().lines.join(' '), /عمود «فيديو» موجود/);
  assert.equal(JSON.stringify(sh.d), snap2);
  // now a video is saved in its own column and the id stays in place
  const ok = admin(G, t, { action: 'append', sheet: 'offices', row, opId: 'op-a2' });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const last = sh.d[sh.d.length - 1];
  assert.equal(last[9], 'https://youtu.be/abcdefghijk');
  assert.equal(last[10], ok.id);
  const pub = G.api.publicData();
  assert.ok(pub.offices.some(x => x.v[9] === 'https://youtu.be/abcdefghijk'), 'the video link is public with its card');
});

test('a deleted office restored after migrateVideo does not bring its id back as a video', () => {
  const G = fresh();
  const sh = G.sheets['المكاتب العقارية'];
  const t = login(G);
  const id = sh.d[1][9];
  const del = admin(G, t, { action: 'delete', sheet: 'offices', id, ver: 1, opId: 'op-d1' });
  assert.equal(del.ok, true, JSON.stringify(del));
  G.api.migrateVideo();
  const tr = admin(G, t, { action: 'trash' });
  const item = (tr.items || []).find(x => x.key === 'offices');
  assert.ok(item, JSON.stringify(tr).slice(0, 300));
  const back = admin(G, t, { action: 'restore', trashId: item.trashId, opId: 'op-r1' });
  assert.equal(back.ok, true, JSON.stringify(back));
  const row = sh.d[sh.d.length - 1];
  assert.equal(row[0], 'مكتب الوفرة');
  assert.equal(row[9] || '', '', 'the video cell stays empty');
  assert.equal(row[10], back.id);
});

test('rentals: a new sheet is created with the video column, and a video link is saved and published', () => {
  const G = fresh();
  const t = login(G);
  const row = ['شقة', '3', '350', '3', '2', 'مدخل خاص', '99112233', 'أبو محمد', '', '', '2026-12-14', 'متاح', 'https://drive.google.com/file/d/VIDEOFILE1234567890abcdef/view'];
  const r = admin(G, t, { action: 'append', sheet: 'rentals', row, opId: 'op-rn1' });
  assert.equal(r.ok, true, JSON.stringify(r));
  const sh = G.sheets['عقارات للإيجار'];
  assert.equal(sh.d[0][12], 'فيديو');
  assert.equal(sh.d[1][12], row[12]);
  assert.equal(admin(G, t, { action: 'data' }).rentals[0].v[12], row[12]);
  // only https links are accepted
  const bad = admin(G, t, { action: 'append', sheet: 'rentals', row: row.slice(0, 12).concat(['javascript:alert(1)']), opId: 'op-rn2' });
  assert.equal(bad.ok, false); assert.equal(bad.field, 'فيديو');
});

// ---------- chunked upload ----------
function fakeDrive() {
  const log = { starts: [], puts: [], total: 0 };
  const fetch = (url, o) => {
    if (/^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?uploadType=resumable$/.test(url)) {
      log.starts.push({ meta: JSON.parse(o.payload), headers: o.headers });
      log.total = Number(o.headers['X-Upload-Content-Length']);
      return { getResponseCode: () => 200, getHeaders: () => ({ Location: 'https://upload.test/session-1' }), getContentText: () => '' };
    }
    if (url === 'https://upload.test/session-1' && o.method === 'put') {
      const m = o.headers['Content-Range'].match(/^bytes (\d+)-(\d+)\/(\d+)$/);
      log.puts.push({ from: +m[1], to: +m[2], len: o.payload.length });
      if (+m[2] + 1 < +m[3]) return { getResponseCode: () => 308, getHeaders: () => ({}), getContentText: () => '' };
      return { getResponseCode: () => 200, getHeaders: () => ({}), getContentText: () => JSON.stringify({ id: 'VIDEOID1234567890abcdefgh', name: 'x.mov' }) };
    }
    throw new Error('unexpected fetch ' + url);
  };
  return { fetch, log };
}
const K256 = 256 * 1024;
function movBytes(n) { const b = Buffer.alloc(n, 7); b.write('ftypqt  ', 4, 'latin1'); return b; }

test('video upload in pieces: iPhone MOV accepted, pieces appended in order, a repeated piece resumes, the file is private until saved', () => {
  const D = fakeDrive();
  const G = fresh({ fetch: D.fetch });
  const t = login(G);
  const file = movBytes(2 * K256 + 1000);
  const st = admin(G, t, { action: 'vstart', type: 'video/quicktime', size: file.length });
  assert.equal(st.ok, true, JSON.stringify(st));
  assert.equal(st.chunk, 4 * 1024 * 1024);
  assert.match(D.log.starts[0].meta.name, /^wafra-\d{8}-[\w-]{8}\.mov$/);
  assert.equal(D.log.starts[0].meta.parents.length, 1, 'into the pending folder');
  assert.equal(D.log.starts[0].headers.Authorization, 'Bearer token');
  assert.ok(!JSON.stringify(st).includes('upload.test'), 'the session address never reaches the page');
  const piece = (a, b) => file.subarray(a, b).toString('base64');
  const r1 = admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: piece(0, K256) });
  assert.deepEqual([r1.ok, r1.got], [true, K256]);
  // the same piece sent again (its answer was lost): the page is told where to continue
  const again = admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: piece(0, K256) });
  assert.deepEqual([again.ok, again.error, again.got], [false, 'offset', K256]);
  const r2 = admin(G, t, { action: 'vchunk', up: st.up, offset: K256, data: piece(K256, 2 * K256) });
  assert.equal(r2.got, 2 * K256);
  const r3 = admin(G, t, { action: 'vchunk', up: st.up, offset: 2 * K256, data: piece(2 * K256, file.length) });
  assert.equal(r3.done, true);
  assert.equal(r3.url, 'https://drive.google.com/file/d/VIDEOID1234567890abcdefgh/view');
  assert.deepEqual(D.log.puts.map(p => [p.from, p.to, p.len]), [[0, K256 - 1, K256], [K256, 2 * K256 - 1, K256], [2 * K256, file.length - 1, 1000]]);
  // finished: the upload id is gone
  assert.equal(admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: piece(0, K256) }).error, 'expired');
});

test('video upload refuses: other types, too large, not a video, uneven pieces, visitors', () => {
  const D = fakeDrive();
  const G = fresh({ fetch: D.fetch });
  const t = login(G);
  assert.equal(admin(G, t, { action: 'vstart', type: 'video/x-msvideo', size: 1000 }).error, 'filetype');
  assert.equal(admin(G, t, { action: 'vstart', type: 'video/mp4', size: 151 * 1024 * 1024 }).error, 'filesize');
  assert.equal(admin(G, t, { action: 'vstart', type: 'video/mp4', size: 0 }).error, 'filesize');
  assert.equal(D.log.starts.length, 0, 'nothing reached Drive');
  // a file that is not MP4/MOV is stopped at its first piece
  let st = admin(G, t, { action: 'vstart', type: 'video/mp4', size: 2 * K256 });
  const notVideo = Buffer.alloc(K256, 1).toString('base64');
  assert.equal(admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: notVideo }).error, 'filecorrupt');
  assert.equal(D.log.puts.length, 0);
  // a middle piece that is not a multiple of 256 KB (Drive would reject it)
  st = admin(G, t, { action: 'vstart', type: 'video/mp4', size: 2 * K256 });
  const odd = movBytes(K256 - 10).toString('base64');
  assert.equal(admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: odd }).error, 'filesize');
  // more bytes than announced
  st = admin(G, t, { action: 'vstart', type: 'video/mp4', size: K256 });
  assert.equal(admin(G, t, { action: 'vchunk', up: st.up, offset: 0, data: movBytes(2 * K256).toString('base64') }).error, 'filesize');
  // visitors cannot upload
  const v = G.post({ gw: GW, op: 'admin', ip: '1.1.1.1', token: 'nope', req: { action: 'vstart', type: 'video/mp4', size: 1000 } });
  assert.equal(v.ok, false);
  assert.equal(D.log.starts.length, 3);
});
