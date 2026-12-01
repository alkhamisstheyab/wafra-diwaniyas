// Stage 6 – final fixes: concurrent edits, ids only, durable operation numbers, duplicates,
// photo lifecycle, full restore, retention, security report. Runs on the Apps Script simulator.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGas } = require('./helpers/gas-mock');

const GW = 'g'.repeat(40);
const PIN = 'correct-pin-123';
const EV_H = ['النوع', 'الاسم', 'العائلة', 'من تاريخ', 'إلى تاريخ', 'مكان الرجال', 'العنوان', 'وقت الرجال', 'مكان النساء', 'وقت النساء', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'صورة', 'سبب الدعوة', 'الدفن'];
const DIW_H = ['اسم الديوان', 'صاحب الديوان', 'القطعة', 'الشارع / المنزل', 'الأيام', 'وقت الاستقبال', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'الاعتذار', 'سبب الاعتذار', 'صورة', 'شعار'];
const SV_H = ['الاسم', 'المهنة', 'الهاتف', 'يخدم مناطق', 'ملاحظات', 'رابط الموقع', 'صورة'];
const ev = (kind, name, from, to, photo) => [kind, name, 'آل', from, to || from, 'صالة', '', '', '', '', '', '', '', photo || '', '', ''];

function fresh(extra) {
  const o = extra || {};
  return loadGas({
    start: o.start,
    props: Object.assign({ GATEWAY_SECRET: GW, PIN: PIN }, o.props || {}),
    sheets: {
      'المناسبات': [EV_H, ev('فرح', 'محمد', '2026-11-29'), ev('عزاء', 'سالم', '2026-11-26')],
      'الدواوين': [DIW_H,
        ['ديوان أحمد', 'أ', '3', '', 'الأحد', '', '99887766', '', '', '', '', '', ''],
        ['ديوان أحمد', 'ب', '6', '', 'الاثنين', '', '', '', '', '', '', '', '']],
      'الخدمات': [SV_H, ['أبو محمد', 'حداد', '99887766', '', '', '', ''], ['أبو علي', 'كهربائي', '55443322', '', '', '', '']]
    }
  });
}
const login = G => G.post({ gw: GW, op: 'login', ip: '1.1.1.1', pin: PIN }).token;
const admin = (G, token, req) => G.post({ gw: GW, op: 'admin', ip: '1.1.1.1', token, req });
const data = (G, t) => admin(G, t, { action: 'data' });
const col = (sh, title) => sh.d[0].indexOf(title);
const svRow = (name, craft, phone, photo) => [name, craft, phone, '', '', '', photo || ''];

// ---------- concurrent edits ----------

test('migrateMeta: dry run changes nothing; then three columns after the id, version 1, no invented dates, safe to run twice', () => {
  const G = fresh();
  G.api.migrateIds();
  const before = JSON.stringify(G.sheets['الخدمات'].d);
  const dry = G.api.migrateMetaDryRun();
  assert.equal(dry.ok, true);
  assert.equal(JSON.stringify(G.sheets['الخدمات'].d), before);
  G.api.migrateMeta();
  const sh = G.sheets['الخدمات'];
  const idc = col(sh, 'المعرّف');
  assert.deepEqual(sh.d[0].slice(idc + 1, idc + 4), ['الإصدار', 'أُنشئ', 'عُدّل']);
  assert.deepEqual(sh.d.slice(1).map(r => r.slice(0, idc + 1)), JSON.parse(before).slice(1).map(r => r.slice(0, idc + 1)), 'old columns and ids unchanged');
  assert.ok(sh.d.slice(1).every(r => r[idc + 1] === '1' && r[idc + 2] === ''), 'version 1, unknown creation date left empty');
  const snap = JSON.stringify(sh.d);
  G.api.migrateMeta();
  assert.equal(JSON.stringify(sh.d), snap, 'second run changes nothing');
});

test('two devices edit the same record: the second save is refused with an Arabic message and nothing is overwritten', () => {
  const G = fresh();
  G.api.migrateIds(); G.api.migrateMeta();
  const t = login(G);
  const rec = data(G, t).services[0];
  assert.equal(rec.ver, 1);
  // phone and computer both opened version 1
  const phone = admin(G, t, { action: 'update', sheet: 'services', id: rec.id, ver: rec.ver, row: svRow('أبو محمد', 'حداد', '99887700') });
  assert.equal(phone.ok, true); assert.equal(phone.ver, 2);
  const pc = admin(G, t, { action: 'update', sheet: 'services', id: rec.id, ver: rec.ver, row: svRow('أبو محمد', 'حداد', '11112222') });
  assert.equal(pc.ok, false); assert.equal(pc.error, 'conflict');
  assert.match(pc.reason, /تغيّر من جهاز آخر/);
  const sh = G.sheets['الخدمات'];
  assert.equal(sh.d[1][2], '99887700', 'the first edit is kept');
  // after reloading, the computer has version 2 and its save goes through
  const again = admin(G, t, { action: 'update', sheet: 'services', id: rec.id, ver: 2, row: svRow('أبو محمد', 'حداد', '11112222') });
  assert.equal(again.ok, true); assert.equal(again.ver, 3);
  const m = col(sh, 'عُدّل');
  assert.match(sh.d[1][m], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
  // a delete from a stale screen is refused too
  assert.equal(admin(G, t, { action: 'delete', sheet: 'services', id: rec.id, ver: 2 }).error, 'conflict');
  assert.equal(admin(G, t, { action: 'delete', sheet: 'services', id: rec.id, ver: 3 }).ok, true);
});

test('a save without a version is accepted only during the transition (until ROWNUM_EDITS=off); VERSION_CHECK=off is the emergency switch', () => {
  const G = fresh();
  G.api.migrateIds(); G.api.migrateMeta();
  const t = login(G);
  const rec = data(G, t).services[0];
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: rec.id, row: svRow('أبو محمد', 'حداد', '99887701') }).ok, true);
  G.props.ROWNUM_EDITS = 'off';
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: rec.id, row: svRow('أبو محمد', 'حداد', '99887702') }).error, 'conflict');
  G.props.VERSION_CHECK = 'off';
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: rec.id, ver: 1, row: svRow('أبو محمد', 'حداد', '99887703') }).ok, true);
});

test('appended records start at version 1 with creation and update times; the public copy never shows versions', () => {
  const G = fresh();
  G.api.migrateIds(); G.api.migrateMeta();
  const t = login(G);
  const r = admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433') });
  assert.equal(r.ok, true); assert.equal(r.ver, 1);
  const sh = G.sheets['الخدمات'], row = sh.d[sh.d.length - 1];
  assert.equal(row[col(sh, 'الإصدار')], '1');
  assert.match(row[col(sh, 'أُنشئ')], /^2026-11-27 /);
  const pub = G.post({ gw: GW, op: 'public' });
  assert.ok(pub.services.every(x => x.ver === undefined && x.row === undefined));
});

// ---------- ids only ----------

test('an id that does not exist is refused; no fallback to the name or row number (edit, delete, apology)', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const snap = JSON.stringify(G.sheets);
  const gone = 'zzzzzzzzzz';
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: gone, rowNum: 2, expect: 'أبو محمد', row: svRow('أبو محمد', 'حداد', '1') }).error, 'changed');
  assert.equal(admin(G, t, { action: 'delete', sheet: 'services', id: gone, rowNum: 2, expect: 'أبو محمد' }).error, 'changed');
  assert.equal(admin(G, t, { action: 'apology', id: gone, rowNum: 2, name: 'ديوان أحمد', mode: 'pause' }).error, 'notfound');
  assert.equal(JSON.stringify(G.sheets), snap, 'nothing changed');
});

test('apology: only the three known modes; repeated names reach the right diwan by id; rows without id stop after ROWNUM_EDITS=off', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const diw = data(G, t).diwaniyas;
  const sh = G.sheets['الدواوين'];
  assert.equal(admin(G, t, { action: 'apology', id: diw[1].id, mode: 'wipe' }).error, 'invalid');
  assert.equal(admin(G, t, { action: 'apology', id: diw[1].id, mode: '' }).error, 'invalid');
  assert.equal(admin(G, t, { action: 'apology', id: diw[1].id, mode: 'date', date: 'غداً' }).error, 'invalid');
  assert.equal(sh.d[2][9], '', 'an unknown mode clears nothing');
  // the sheet is sorted so the second "ديوان أحمد" moves to the top: the id still finds it
  const hdr = sh.d.shift(); sh.d.reverse(); sh.d.unshift(hdr);
  assert.equal(admin(G, t, { action: 'apology', id: diw[1].id, mode: 'pause', reason: 'سفر' }).ok, true);
  assert.equal(sh.d.find(r => r[1] === 'ب')[9], 'متوقف');
  assert.equal(sh.d.find(r => r[1] === 'أ')[9], '');
  G.props.ROWNUM_EDITS = 'off';
  assert.equal(admin(G, t, { action: 'apology', rowNum: 2, name: 'ديوان أحمد', mode: 'cancel' }).error, 'notfound');
});

test('trash: every deletion has its own id; restore uses it even after other deletions and a reordered trash', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sv = data(G, t).services;
  const d1 = admin(G, t, { action: 'delete', sheet: 'services', id: sv[0].id });
  const d2 = admin(G, t, { action: 'delete', sheet: 'services', id: sv[1].id });
  assert.match(d1.trashId, /^[0-9a-z]{10}$/); assert.notEqual(d1.trashId, d2.trashId);
  const tr = G.sheets['المحذوفات'];
  assert.equal(tr.d[0][7], 'معرّف الحذف');
  const list = admin(G, t, { action: 'trash' });
  assert.deepEqual(list.items.map(x => x.trashId).sort(), [d1.trashId, d2.trashId].sort());
  // reorder the trash sheet by hand
  const hdr = tr.d.shift(); tr.d.reverse(); tr.d.unshift(hdr);
  const r = admin(G, t, { action: 'restore', trashId: d1.trashId });
  assert.equal(r.ok, true); assert.equal(r.id, sv[0].id);
  assert.equal(admin(G, t, { action: 'restore', trashId: d1.trashId }).error, 'changed', 'cannot restore twice');
  assert.equal(admin(G, t, { action: 'restore', trashId: 'nope' }).error, 'changed');
  G.props.ROWNUM_EDITS = 'off';
  assert.equal(admin(G, t, { action: 'restore', trashRow: 2, expect: tr.d[1][0] }).error, 'changed', 'row number restore closed');
});

// ---------- operation numbers ----------

test('operation numbers survive a cleared cache, refuse a reused number with different data, and are recorded with the session', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['الخدمات'], n = sh.d.length;
  const req = { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433'), opId: 'op-aaaaaaaa01' };
  const a = admin(G, t, Object.assign({}, req));
  assert.equal(a.ok, true);
  Object.keys(G.cache).forEach(k => delete G.cache[k]); // CacheService emptied
  const b = admin(G, t, Object.assign({}, req));
  assert.equal(b.replayed, true); assert.equal(b.id, a.id);
  assert.equal(sh.d.length, n + 1);
  const c = admin(G, t, Object.assign({}, req, { row: svRow('شخص آخر', 'نجار', '11110000') }));
  assert.equal(c.error, 'opconflict');
  assert.equal(sh.d.length, n + 1);
  const ops = G.sheets['سجل أرقام العمليات'];
  assert.equal(ops.d.length, 2);
  assert.equal(ops.d[1][1], 'op-aaaaaaaa01'); assert.equal(ops.d[1][4], a.id); assert.ok(ops.d[1][6], 'session recorded');
  assert.equal(JSON.parse(ops.d[1][7]).id, a.id);
});

test('a save that stopped after writing the record but before recording its result is not written twice', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['الخدمات'], n = sh.d.length;
  // simulate the crash: the operation is recorded as started, the row is written, the result never recorded
  const ctx = G.ctx;
  const real = ctx.opFinish_;
  ctx.opFinish_ = () => { throw new Error('execution stopped'); };
  const req = { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433'), opId: 'op-crash-0001' };
  assert.equal(admin(G, t, Object.assign({}, req)).error, 'server');
  ctx.opFinish_ = real;
  assert.equal(sh.d.length, n + 1, 'the row was written before the stop');
  Object.keys(G.cache).forEach(k => delete G.cache[k]);
  const retry = admin(G, t, Object.assign({}, req));
  assert.equal(retry.ok, true); assert.equal(retry.replayed, true);
  assert.equal(sh.d.length, n + 1, 'the retry did not add a second copy');
  assert.equal(retry.id, sh.d[n][sh.d[0].indexOf('المعرّف')]);
  // the same for an edit: the retry finds the values already saved
  const id = retry.id;
  ctx.opFinish_ = () => { throw new Error('execution stopped'); };
  const up = { action: 'update', sheet: 'services', id, row: svRow('أبو سعد', 'نجار', '66554400'), opId: 'op-crash-0002' };
  admin(G, t, Object.assign({}, up));
  ctx.opFinish_ = real;
  const r2 = admin(G, t, Object.assign({}, up));
  assert.equal(r2.ok, true); assert.equal(r2.replayed, true);
});

test('the operation log keeps the last 2000 numbers', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  for (let i = 0; i < 3; i++) admin(G, t, { action: 'append', sheet: 'services', row: svRow('اسم ' + i, 'نجار', '6655440' + i), opId: 'op-keep-000' + i });
  const sh = G.sheets['سجل أرقام العمليات'];
  for (let i = 0; i < 2100; i++) sh.d.push(['', 'x' + i, '', '', '', '', '', '{}']);
  G.ctx.pruneOps_();
  assert.equal(sh.d.length - 1, 2000);
  assert.equal(sh.d[sh.d.length - 1][1], 'x2099', 'the newest are kept');
});

// ---------- duplicates ----------

test('likely duplicates are flagged, not blocked; two crafts and a shared phone are fine', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const d = admin(G, t, { action: 'append', sheet: 'services', row: svRow('ابو محمد', 'حداد', '٩٩٨٨٧٧٦٦') });
  assert.equal(d.error, 'duplicate'); assert.match(d.reason, /أبو محمد/);
  assert.equal(admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو محمد', 'سباك', '99887766') }).ok, true, 'same person, another craft');
  assert.equal(admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو خالد', 'حداد', '99887766') }).ok, true, 'shared phone');
  assert.equal(admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو محمد', 'حداد', '99887766'), allowDup: true }).ok, true, 'confirmed by the admin');
  assert.equal(admin(G, t, { action: 'append', sheet: 'events', row: ev('فرح', 'محمد', '2026-11-29') }).error, 'duplicate');
  assert.equal(admin(G, t, { action: 'append', sheet: 'events', row: ev('فرح', 'محمد', '2026-12-20') }).ok, true, 'same name, another date');
});

// ---------- photos and videos ----------

const b64 = bytes => Buffer.from(bytes).toString('base64');
const JPEG = [0xff, 0xd8, 0xff, 0xe0, ...Array(200).fill(1), 0xff, 0xd9];
const upload = (G, t) => admin(G, t, { action: 'upload', type: 'image/jpeg', data: b64(JPEG) }).url;
const fileOf = (G, url) => G.drive.files[url.match(/\/d\/([\w-]+)/)[1]];

test('replacing a photo stops sharing the old one, unless another published record uses it', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p1 = upload(G, t), p2 = upload(G, t);
  const a = admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433', p1) });
  const b = admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو فهد', 'نجار', '66554434', p1) });
  assert.equal(fileOf(G, p1).shared, true);
  // record a gets a new photo: p1 is still used by b, so it stays shared
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: a.id, row: svRow('أبو سعد', 'نجار', '66554433', p2) }).ok, true);
  assert.equal(fileOf(G, p1).shared, true); assert.equal(fileOf(G, p2).shared, true);
  // record b drops the photo: nobody uses p1 any more
  assert.equal(admin(G, t, { action: 'update', sheet: 'services', id: b.id, row: svRow('أبو فهد', 'نجار', '66554434', '') }).ok, true);
  assert.equal(fileOf(G, p1).shared, false);
  assert.equal(fileOf(G, p1).trashed, false, 'the file itself is kept');
});

test('photos of ended occasions stop being shared by the daily job, and are shared again if the occasion is extended', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p = upload(G, t);
  const r = admin(G, t, { action: 'append', sheet: 'events', row: ev('فرح', 'خالد', '2026-11-28', '2026-11-28', p) });
  assert.equal(fileOf(G, p).shared, true);
  assert.equal(JSON.stringify(G.api.syncMediaSharing()), JSON.stringify({ ok: true, shared: 0, unshared: 0, failed: 0 }));
  G.clock.advance(20 * 864e5); // past the 14 days
  const s1 = G.api.syncMediaSharing();
  assert.equal(s1.unshared, 1); assert.equal(fileOf(G, p).shared, false);
  // the admin moves the date forward: the photo is shared again on save
  const t2 = login(G); // the first session expired during those 20 days
  assert.equal(admin(G, t2, { action: 'update', sheet: 'events', id: r.id, row: ev('فرح', 'خالد', '2026-12-30', '2026-12-30', p) }).ok, true);
  assert.equal(fileOf(G, p).shared, true);
  G.props.MEDIA_EXPIRY = 'off';
  assert.equal(G.api.syncMediaSharing().skipped, 'off');
});

test('only app files are ever shared: a Drive id in a text field, a file outside the app folder, or another owner is left alone', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const other = G.drive.api.createFolder('خاص');
  const priv = other.createFile({ name: 'private.jpg', type: 'image/jpeg', bytes: [] });
  const foreign = upload(G, t);
  fileOf(G, foreign).owner = 'someone@example.com';
  const url = 'https://drive.google.com/file/d/' + priv.getId() + '/view';
  assert.equal(admin(G, t, { action: 'append', sheet: 'services', row: [ 'أبو سعد', 'نجار', '66554433', '', 'انظر ' + url, '', url] }).ok, true);
  assert.equal(priv.shared, false, 'outside the app folder');
  assert.equal(admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو فهد', 'نجار', '66554434', foreign) }).ok, true);
  assert.equal(fileOf(G, foreign).shared, false, 'owned by another account');
  // restore from trash used to share any file in the record: no longer
  const sv = data(G, t).services.find(x => x.v[0] === 'أبو سعد');
  const d = admin(G, t, { action: 'delete', sheet: 'services', id: sv.id });
  assert.equal(admin(G, t, { action: 'restore', trashId: d.trashId }).ok, true);
  assert.equal(priv.shared, false);
});

test('a sharing failure is logged and reported with the save, never silent', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p = upload(G, t);
  fileOf(G, p).failSharing = true;
  const r = admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433', p) });
  assert.equal(r.ok, true); assert.equal(r.mediaWarning, 1);
  assert.ok(G.sheets['سجل الأخطاء'].d.some(row => /publishFiles/.test(row[2])));
});

// ---------- retention ----------

test('ended weddings and condolences stay for the configured days (default 14); dinners disappear after their day', () => {
  const G = fresh();
  const names = p => p.events.map(r => r.v[1]);
  G.clock.advance(10 * 864e5); // 7 Dec: the wedding of 29 Nov ended 8 days ago
  let p = G.post({ gw: GW, op: 'public' });
  assert.deepEqual(p.retain, { wedding: 14, condolence: 14, dinner: 0 });
  assert.ok(names(p).includes('محمد'));
  G.props.RETAIN_WEDDING = '3';
  p = G.post({ gw: GW, op: 'public' });
  assert.ok(!names(p).includes('محمد'));
  assert.equal(p.retain.wedding, 3);
  G.props.RETAIN_WEDDING = '999'; // out of range: back to the default
  assert.equal(G.post({ gw: GW, op: 'public' }).retain.wedding, 14);
});

test('the data revision rises with every saved change, so an older copy never replaces a newer one', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const r0 = G.post({ gw: GW, op: 'public' }).rev;
  admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433') });
  const r1 = G.post({ gw: GW, op: 'public' }).rev;
  admin(G, t, { action: 'append', sheet: 'services', row: svRow('', '', '') }); // refused: no change
  assert.equal(G.post({ gw: GW, op: 'public' }).rev, r1);
  assert.ok(r1 > r0);
});

// ---------- backups and restore ----------

test('each daily backup carries a manifest; a backup that does not match it is refused before anything changes', () => {
  const G = fresh();
  G.api.migrateIds();
  G.api.dailyBackup();
  const copyId = Object.keys(G.others)[0];
  const copy = G.others[copyId];
  const man = copy.getSheetByName('بيان النسخة');
  assert.ok(man, 'manifest written');
  assert.ok(man.d.some(r => r[0] === 'الخدمات' && r[1] === '2'));
  // a damaged copy: one service row missing
  copy.sheets['الخدمات'].d.pop();
  G.props.RESTORE_FROM = 'https://docs.google.com/spreadsheets/d/' + copyId.padEnd(25, '0');
  G.others[copyId.padEnd(25, '0')] = copy;
  const before = JSON.stringify(G.sheets['الخدمات'].d);
  const r = G.api.restoreFromBackup();
  assert.equal(r.ok, false); assert.match(r.problems[0], /الخدمات/);
  assert.equal(JSON.stringify(G.sheets['الخدمات'].d), before);
  assert.equal(G.props.MAINTENANCE, undefined);
});

function backupAndDamage() {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p = upload(G, t);
  admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433', p) });
  // no separate mediaBackup: the daily backup itself must copy the new photo before copying the spreadsheet
  const del = admin(G, t, { action: 'delete', sheet: 'services', id: data(G, t).services[1].id });
  G.api.dailyBackup();
  const copyId = Object.keys(G.others)[0], key = copyId.padEnd(25, '0');
  G.others[key] = G.others[copyId];
  G.props.RESTORE_FROM = 'https://docs.google.com/spreadsheets/d/' + key + '/edit';
  return { G, t, p, del, snapshot: JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(G.sheets).map(([n, s]) => [n, s.d])))) };
}

test('full restore in a separate copy: all sections, trash, old links, operation log and media log come back; a lost photo is copied back and relinked', () => {
  const { G, t, p, snapshot } = backupAndDamage();
  // disaster: sheets emptied, the photo deleted from Drive
  ['الخدمات', 'المناسبات', 'الدواوين', 'المحذوفات', 'الروابط القديمة', 'نسخ الصور'].forEach(n => { if (G.sheets[n]) G.sheets[n].d.length = 1; });
  G.sheets['سجل العمليات'].d.push(['2026-11-27 16:00:00', 'شيء بعد النسخة', '', '', '', '', '', '', '']);
  fileOf(G, p).trashed = true;
  const r = G.api.restoreFromBackup();
  assert.equal(r.ok, true, JSON.stringify(r));
  for (const n of ['الخدمات', 'المناسبات', 'الدواوين', 'المحذوفات', 'الروابط القديمة']) {
    assert.deepEqual(G.sheets[n].d.map(x => x.slice(0, 13)).filter(x => !x.some(c => /drive\.google/.test(String(c)))),
      snapshot[n].map(x => x.slice(0, 13)).filter(x => !x.some(c => /drive\.google/.test(String(c)))), n);
  }
  assert.ok(G.sheets['نسخ الصور'].d.length >= 2, 'media log restored');
  assert.deepEqual(G.sheets['سجل العمليات'].d.slice(0, snapshot['سجل العمليات'].length).map(x => x[1]), snapshot['سجل العمليات'].map(x => x[1]), 'operation log restored');
  const keptLog = Object.keys(G.sheets).find(n => n.startsWith('سجل العمليات – قبل الاسترجاع'));
  assert.ok(keptLog, 'the log from before the restore is kept, not lost');
  assert.ok(G.sheets[keptLog].d.some(x => x[1] === 'شيء بعد النسخة'));
  // photo: a new file from the backup copy, linked in the record and shared
  assert.equal(r.media.restored, 1); assert.equal(r.media.missing, 0);
  const row = G.sheets['الخدمات'].d.find(x => x[0] === 'أبو سعد');
  const newId = row[6].match(/\/d\/([\w-]+)/)[1];
  assert.notEqual(newId, p.match(/\/d\/([\w-]+)/)[1]);
  assert.equal(G.drive.files[newId].shared, true);
  assert.ok(!Object.keys(G.sheets).some(n => n.startsWith('~')), 'no temporary sheets left');
  assert.equal(G.props.MAINTENANCE, undefined); assert.equal(G.props.RESTORE_FROM, undefined);
  assert.ok(Object.values(G.drive.files).some(f => /قبل الاسترجاع/.test(f.name)), 'a copy of the state before the restore exists');
  assert.equal(data(G, t).ok, true);
});

test('a restore that fails half way leaves the sheets exactly as they were', () => {
  const { G } = backupAndDamage();
  const dump = () => JSON.stringify(Object.keys(G.sheets).sort().map(n => [n, G.sheets[n].d]));
  const before = dump().replace(/,\["سجل الأخطاء".*$/, '');
  // the swap fails on the third sheet
  G.failLogWrites.rename = 'الدواوين';
  const r = G.api.restoreFromBackup();
  assert.equal(r.ok, false); assert.equal(r.error, 'swap');
  const after = JSON.stringify(Object.keys(G.sheets).filter(n => n !== 'سجل الأخطاء').sort().map(n => [n, G.sheets[n].d]));
  assert.equal(after, JSON.stringify(JSON.parse(before.endsWith(']') ? before : before + ']').filter(x => x[0] !== 'سجل الأخطاء')));
  assert.equal(G.props.MAINTENANCE, undefined);
});

test('admin saves wait while a restore is running', () => {
  const G = fresh();
  const t = login(G);
  G.props.MAINTENANCE = 'on';
  const r = admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433') });
  assert.equal(r.error, 'maintenance'); assert.match(r.reason, /استرجاع/);
  assert.equal(G.post({ gw: GW, op: 'public' }).ok, true, 'visitors are not affected');
});

test('the test project keeps its backups and photos in its own folders', () => {
  const T = fresh({ props: { ENV: 'test' } });
  T.api.dailyBackup();
  const names = Object.values(T.drive.folders).map(f => f.name);
  assert.ok(names.includes('نسخ دواوين الوفرة الاحتياطية – اختبار'));
  assert.ok(!names.includes('نسخ دواوين الوفرة الاحتياطية'));
  const t = login(T);
  upload(T, t);
  assert.ok(Object.values(T.drive.folders).some(f => f.name === 'صور دواوين الوفرة – اختبار'));
});

test('a shared backup folder is reported', () => {
  const G = fresh();
  G.api.dailyBackup();
  Object.values(G.drive.folders).find(f => f.name === 'نسخ دواوين الوفرة الاحتياطية').sharing = 'ANYONE_WITH_LINK';
  G.api.dailyBackup();
  assert.ok(G.sheets['سجل الأخطاء'].d.some(r => /مشترك/.test(r[3])));
});

test('security report lists every setting without printing any secret', () => {
  const G = fresh({ props: { LEGACY_PIN: 'off', ROWNUM_EDITS: 'off', EMAIL_BACKUP: 'off' } });
  G.api.setupBackups();
  const lines = G.api.securityReport();
  const text = lines.join('\n');
  assert.ok(!text.includes(GW) && !text.includes(PIN));
  assert.match(text, /✓ الطريقة القديمة مقفلة/);
  assert.match(text, /✓ التعديل برقم السطر مغلق/);
  assert.match(text, /✓ موعد النسخة اليومية موجود/);
  const T = fresh({ props: { ENV: 'test', LEGACY_PIN: 'on' } });
  assert.match(T.api.securityReport().join('\n'), /✗ الطريقة القديمة مقفلة/);
});

// ---------- Cloudflare: the public copy and the visit counter ----------
const path = require('path');
const gasMod = () => import(path.join(__dirname, '..', 'functions', '_lib', 'gas.js'));
const GAS_URL = 'https://script.google.com/macros/s/TEST/exec';
function fakeKV() {
  const m = new Map(); const kv = { writes: 0,
    async get(k, type) { const v = m.get(k); return v == null ? null : type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { kv.writes++; m.set(k, v); }, m };
  return kv;
}

test('KV: a slower read with an older data revision never replaces a newer copy', async () => {
  const { refreshPublic } = await gasMod();
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: fakeKV() };
  let answer;
  globalThis.fetch = async () => new Response(JSON.stringify(answer));
  answer = { ok: true, rev: 8, events: [{ v: ['فرح', 'جديد'] }] };
  await refreshPublic(env);
  answer = { ok: true, rev: 7, events: [{ v: ['فرح', 'قديم'] }] }; // started before the save, answered after it
  await refreshPublic(env);
  assert.equal(JSON.parse(JSON.parse(env.PUBLIC_KV.m.get('public-v2')).body).events[0].v[1], 'جديد');
});

test('KV: when Apps Script is down an old copy is shown with its time, but never one older than 72 hours', async () => {
  const { getPublic } = await gasMod();
  const kv = fakeKV();
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: kv };
  globalThis.fetch = async () => { throw new Error('down'); };
  const put = ageH => kv.m.set('public-v2', JSON.stringify({ at: Date.now() - ageH * 3600e3, body: JSON.stringify({ ok: true, rev: 1, events: [] }) }));
  put(30);
  const d = await getPublic(env, {});
  assert.equal(d.stale, true); assert.ok(d.savedAt > 0);
  put(73);
  await assert.rejects(() => getPublic(env, {}), 'too old: unavailable instead');
});

test('visit counter: one count per address per 30 minutes; a counter failure never affects the page', async () => {
  const route = await import(path.join(__dirname, '..', 'functions', 'api', '[[route]].js'));
  const store = new Map();
  globalThis.caches = { default: {
    async match(k) { const e = store.get(String(k.url || k)); return e && e.exp > Date.now() ? new Response(e.body) : undefined; },
    async put(k, r) { const cc = r.headers.get('cache-control') || ''; const s = Number((cc.match(/max-age=(\d+)/) || [])[1] || 60); store.set(String(k.url || k), { body: await r.text(), exp: Date.now() + s * 1000 }); },
    async delete(k) { store.delete(String(k.url || k)); } } };
  let hits = 0, failHit = false;
  globalThis.fetch = async (url, init) => {
    const b = JSON.parse(init.body);
    if (b.op === 'hit') { if (failHit) throw new Error('counter down'); hits++; return new Response('{"ok":true}'); }
    return new Response(JSON.stringify({ ok: true, rev: 1, events: [] }));
  };
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40) };
  const call = async ip => {
    const w = [];
    const res = await route.onRequest({ request: new Request('https://wafra.test/api/public?hit=1', { headers: { 'cf-connecting-ip': ip } }), env, params: { route: ['public'] }, waitUntil: p => w.push(p) });
    await Promise.all(w);
    return res;
  };
  for (let i = 0; i < 100; i++) await call('9.9.9.9');
  assert.equal(hits, 1, '100 requests from one address are counted once');
  await call('8.8.8.8');
  assert.equal(hits, 2);
  failHit = true;
  const r = await call('7.7.7.7');
  assert.equal(r.status, 200, 'the page still loads when the counter fails');
  delete globalThis.caches;
});

test('the daily backup copies new photos before copying the spreadsheet, so the copy knows where each photo copy is (found in the restore drill)', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p = upload(G, t);
  admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433', p) });
  G.api.dailyBackup();
  const copy = Object.values(G.others)[0];
  const media = copy.getSheetByName('نسخ الصور');
  assert.ok(media && media.d.some(r => r[1] === p.match(/\/d\/([\w-]+)/)[1]), 'the photo is listed in the backup copy');
});

test('pending sheet writes are flushed before the spreadsheet is copied, and a copy that misses rows is reported and cannot be restored (found in the restore drill)', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const p = upload(G, t);
  admin(G, t, { action: 'append', sheet: 'services', row: svRow('أبو سعد', 'نجار', '66554433', p) });
  G.events.length = 0;
  // simulate Drive copying the file before the last writes reached it: the copy lacks the new media log row
  G.hooks.afterCopy = st => { st['نسخ الصور'].d.pop(); };
  G.api.dailyBackup();
  const iFlush = G.events.lastIndexOf('flush'), iCopy = G.events.indexOf('copy');
  assert.ok(iFlush >= 0 && iFlush < iCopy, 'flush happens before the copy');
  assert.ok(G.sheets['سجل الأخطاء'].d.some(r => /غير مكتملة/.test(r[3]) && /نسخ الصور/.test(r[3])), 'the incomplete copy is reported at once');
  const id = Object.keys(G.others)[0], key = id.padEnd(25, '0');
  G.others[key] = G.others[id];
  G.props.RESTORE_FROM = 'https://docs.google.com/spreadsheets/d/' + key + '/edit';
  const r = G.api.restoreFromBackup();
  assert.equal(r.ok, false); assert.match(r.problems.join(' '), /نسخ الصور/);
});

// ---------- final notes: edge cache + KV together ----------
function fakeEdge() {
  const store = new Map();
  return { store,
    async match(k) { const e = store.get(String(k.url || k)); return e ? new Response(e) : undefined; },
    async put(k, r) { store.set(String(k.url || k), await r.text()); },
    async delete(k) { store.delete(String(k.url || k)); } };
}
const edgeRev = e => { const v = e.store.get('https://cache.wafra.internal/public-v2'); return v ? JSON.parse(v).rev : null; };
const kvRev = kv => JSON.parse(JSON.parse(kv.m.get('public-v2')).body).rev;

test('edge cache + KV: a slow answer with revision 7 never replaces revision 8 in either, and is never returned', async () => {
  const { refreshPublic, getPublic } = await gasMod();
  const kv = fakeKV(); const e = fakeEdge();
  globalThis.caches = { default: e };
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: kv };
  // the first request reaches Apps Script before a save (rev 7) but its answer is slow;
  // the second starts after the save (rev 8) and answers at once
  let release;
  const slow = new Promise(r => { release = r; });
  let call = 0;
  globalThis.fetch = async () => {
    call++;
    if (call === 1) { await slow; return new Response(JSON.stringify({ ok: true, rev: 7, events: [{ v: ['فرح', 'قديم'] }] })); }
    return new Response(JSON.stringify({ ok: true, rev: 8, events: [{ v: ['فرح', 'جديد'] }] }));
  };
  const older = refreshPublic(env);
  await new Promise(r => setTimeout(r, 10));
  const newerRes = await refreshPublic(env);
  assert.equal(newerRes.rev, 8);
  assert.equal(edgeRev(e), 8); assert.equal(kvRev(kv), 8);
  release();
  const olderRes = await older;
  assert.equal(olderRes.rev, 8, 'the slow request returns the newer copy it found, not its own older answer');
  assert.equal(olderRes.events[0].v[1], 'جديد');
  assert.equal(edgeRev(e), 8, 'edge cache keeps revision 8');
  assert.equal(kvRev(kv), 8, 'KV keeps revision 8');
  // a visitor right after: revision 8 from the edge
  assert.equal((await getPublic(env, {})).rev, 8);
  // the edge copy expires in this location; KV still answers with 8
  e.store.clear();
  globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, rev: 7, events: [] }));
  assert.equal((await getPublic(env, { waitUntil() {} })).rev, 8);
  delete globalThis.caches;
});

test('edge cache: the same revision confirmed later replaces the earlier one; an older one confirmed later does not', async () => {
  const { refreshPublic } = await gasMod();
  const e = fakeEdge(); globalThis.caches = { default: e };
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40) };
  globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, rev: 5, events: [] }));
  const a = await refreshPublic(env);
  await new Promise(r => setTimeout(r, 5));
  const b = await refreshPublic(env);
  assert.ok(b.checkedAt > a.checkedAt);
  assert.equal(JSON.parse(e.store.get('https://cache.wafra.internal/public-v2')).checkedAt, b.checkedAt);
  globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, rev: 4, events: [] }));
  const c = await refreshPublic(env);
  assert.equal(c.rev, 5);
  delete globalThis.caches;
});
