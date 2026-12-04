// Stage 2 tests: stable record ids, the data migration, old share links, safe retries, backups and restore.
// Run on the in-memory Apps Script simulator; every check is an assertion.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { loadGas } = require('./helpers/gas-mock');

const GW = 'g'.repeat(40);
const PIN = 'correct-pin-123';
const EV_H = ['النوع', 'الاسم', 'العائلة', 'من تاريخ', 'إلى تاريخ', 'مكان الرجال', 'العنوان', 'وقت الرجال', 'مكان النساء', 'وقت النساء', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'صورة', 'سبب الدعوة', 'الدفن'];
const DIW_H = ['اسم الديوان', 'صاحب الديوان', 'القطعة', 'الشارع / المنزل', 'الأيام', 'وقت الاستقبال', 'الهاتف', 'رابط الموقع', 'ملاحظات', 'الاعتذار', 'سبب الاعتذار', 'صورة', 'شعار'];
const AD_H = ['العنوان', 'الجهة', 'من تاريخ', 'إلى تاريخ', 'المكان', 'الوقت', 'التفاصيل', 'رابط', 'الهاتف', 'رابط الموقع', 'صورة', 'فيديو'];
const SV_H = ['الاسم', 'المهنة', 'الهاتف', 'يخدم مناطق', 'ملاحظات', 'رابط الموقع', 'صورة'];
const ev = (k, name, d1, d2, photo) => [k, name, 'آل تجربة', d1, d2 || '', 'صالة', '', '', '', '', '', '', '', photo || '', '', ''];
const dw = (name, owner, photo) => [name, owner, '3', '', 'الأحد', '', '', '', '', '', '', photo || '', ''];
const ad = (title, s, e) => [title, 'جهة', s, e, '', '', '', '', '', '', '', ''];

function fresh(extra) {
  return loadGas(Object.assign({
    props: { GATEWAY_SECRET: GW, PIN: PIN },
    sheets: {
      'المناسبات': [EV_H, ev('فرح', 'سالم', '2026-12-03', '2026-12-03'), ev('عزاء', 'المرحوم تجربة', '27/11/2026'), ev('دعوة عشاء', 'أبو تجربة', '٢٠٢٦-١٢-٠١'), ev('عزاء', 'منتهٍ قديم', '2026-10-01', '2026-10-03')],
      'الدواوين': [DIW_H, dw('ديوان أحمد', 'أ'), dw('ديوان أحمد', 'ب'), dw('ديوان خالد', 'خ')],
      'الإعلانات': [AD_H, ad('مهرجان', '2026-11-20', '2026-12-10'), ad('دائم', 'دائم', 'دائم')],
      'الخدمات': [SV_H, ['أبو محمد', 'حداد', '99887766', '', '', '', '']]
    }
  }, extra || {}));
}
const login = G => G.post({ gw: GW, op: 'login', ip: '1.1.1.1', pin: PIN }).token;
const admin = (G, token, req) => G.post({ gw: GW, op: 'admin', ip: '1.1.1.1', token, req });
const pub = G => G.post({ gw: GW, op: 'public' });
const ID = /^[0-9a-hjkmnp-tv-z]{10}$/;
const idColOf = sh => sh.d[0].indexOf('المعرّف');
const copyData = sh => sh.d.map(r => r.slice());
const links = () => import(path.join(__dirname, '..', 'functions', '_lib', 'links.js'));

// The share link exactly as the page builds it, taken from the page's own scripts (js/*.js)
const JS = path.join(__dirname, '..', 'js');
const appSrc = fs.readdirSync(JS).sort().map(f => fs.readFileSync(path.join(JS, f), 'utf8')).join('\n');
const pick = re => appSrc.match(re)[0];
const appFns = new Function(
  pick(/const toLatin=s=>[^\n]*/) + '\nconst pad=n=>String(n).padStart(2,"0");\n' + pick(/function normDate\(s\)\{[\s\S]*?return""\}/) + '\n' + pick(/function evKey\(start,person\)\{[^\n]*/) +
  '\nreturn {normDate,evKey};')();
const appEvLink = v => appFns.evKey(appFns.normDate(v[3]), v[1]);
const appDwLink = v => appFns.evKey('dw', v[0]);
const appAdLink = v => { const perm = /دائم/.test(v[3]) || /دائم/.test(v[2]); return appFns.evKey('ad' + (appFns.normDate(v[2]) || (perm ? '2000-01-01' : '')), v[0]); };

test('dry run counts and changes nothing', () => {
  const G = fresh();
  const before = JSON.stringify(Object.values(G.sheets).map(copyData));
  const r = G.api.migrateIdsDryRun();
  assert.equal(r.total, 10);
  assert.equal(JSON.stringify(Object.values(G.sheets).map(copyData)), before);
  assert.ok(!G.sheets['الروابط القديمة']);
});

test('migration gives every record one unique id, changes no other cell, and is safe to run twice', () => {
  const G = fresh();
  const before = {};
  Object.entries(G.sheets).forEach(([n, sh]) => { before[n] = copyData(sh); });
  const r = G.api.migrateIds();
  assert.equal(r.total, 10);
  const all = [];
  Object.entries(before).forEach(([n, rows]) => {
    const sh = G.sheets[n], c = idColOf(sh);
    assert.equal(c, rows[0].length, n + ': id column goes after the existing columns');
    assert.ok(sh.protected >= 1, n + ': id column carries a warning');
    sh.d.forEach((row, i) => {
      assert.deepEqual(row.slice(0, c), rows[i], n + ' row ' + (i + 1) + ' unchanged');
      if (i) { assert.match(row[c], ID); all.push(row[c]); }
    });
  });
  assert.equal(new Set(all).size, all.length, 'ids are unique');
  const snap = JSON.stringify(Object.values(G.sheets).map(copyData));
  const again = G.api.migrateIds();
  assert.equal(again.links, 0);
  assert.equal(JSON.stringify(Object.values(G.sheets).map(copyData)), snap, 'second run changes nothing');
  assert.equal(G.api.verifyIds().ok, true);
});

test('server old-link keys match app.js exactly, including Arabic digits and day-first dates', () => {
  const G = fresh();
  G.sheets['المناسبات'].d.slice(1).forEach(v => assert.equal(G.api.legacyKey('events', v), appEvLink(v)));
  G.sheets['الدواوين'].d.slice(1).forEach(v => assert.equal(G.api.legacyKey('diwaniyas', v), appDwLink(v)));
  G.sheets['الإعلانات'].d.slice(1).forEach(v => assert.equal(G.api.legacyKey('ads', v), appAdLink(v)));
});

test('every old share link still opens its record; duplicate names keep the old behaviour (first one)', async () => {
  const { findShared } = await links();
  const G = fresh();
  G.api.migrateIds();
  const P = pub(G);
  for (const r of P.events) assert.equal(findShared(P, 'e', appEvLink(r.v)).id, r.id);
  const [a1, a2, kh] = G.sheets['الدواوين'].d.slice(1);
  const c = idColOf(G.sheets['الدواوين']);
  assert.equal(findShared(P, 'd', appDwLink(a1)).id, a1[c], 'old link of a duplicate name opens the first, as before');
  assert.equal(findShared(P, 'd', a2[c]).id, a2[c], 'the second diwan now has its own link');
  assert.equal(findShared(P, 'd', appDwLink(kh)).id, kh[c]);
  for (const r of P.ads) assert.equal(findShared(P, 'a', appAdLink(r.v)).id, r.id);
});

test('an old link keeps working after the name and date are corrected', async () => {
  const { findShared } = await links();
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['المناسبات'], c = idColOf(sh), row = sh.d[1], id = row[c];
  const oldLink = appEvLink(row);
  const fixed = row.slice(0, 16); fixed[1] = 'سالم محمد'; fixed[3] = '2026-12-04'; fixed[4] = '2026-12-04';
  assert.equal(admin(G, t, { action: 'update', sheet: 'events', id: id, row: fixed }).ok, true);
  const P = pub(G);
  assert.notEqual(appEvLink(fixed), oldLink);
  assert.equal(findShared(P, 'e', oldLink).v[1], 'سالم محمد');
  assert.equal(findShared(P, 'e', id).v[1], 'سالم محمد');
  assert.equal(findShared(P, 'e', appEvLink(fixed)).id, id);
});

test('edits by id reach the right record after rows are deleted or the sheet is sorted', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['الدواوين'], c = idColOf(sh);
  const second = sh.d[2][c]; // the second "ديوان أحمد"
  // someone deletes the first row and sorts the sheet by hand in Google Sheets
  sh.d.splice(1, 1); sh.d.splice(1, sh.d.length - 1, ...sh.d.slice(1).reverse());
  const row = dw('ديوان أحمد', 'ب – معدّل');
  assert.equal(admin(G, t, { action: 'update', sheet: 'diwaniyas', id: second, row }).ok, true);
  const hit = sh.d.find(r => r[c] === second);
  assert.equal(hit[1], 'ب – معدّل');
  assert.equal(sh.d.filter(r => r[1] === 'ب – معدّل').length, 1);
  assert.equal(admin(G, t, { action: 'delete', sheet: 'diwaniyas', id: 'zzzzzzzzzz' }).error, 'changed');
});

test('older app versions still edit by row number, until ROWNUM_EDITS=off', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const row = dw('ديوان خالد', 'خ٢');
  assert.equal(admin(G, t, { action: 'update', sheet: 'diwaniyas', rowNum: 4, expect: 'ديوان خالد', row }).ok, true);
  G.props.ROWNUM_EDITS = 'off';
  assert.equal(admin(G, t, { action: 'update', sheet: 'diwaniyas', rowNum: 4, expect: 'ديوان خالد', row }).error, 'changed');
});

test('the same save sent twice (retry after a timeout) is stored once', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['الخدمات'];
  const n = sh.d.length;
  const req = { action: 'append', sheet: 'services', row: ['أبو سعد', 'نجار', '66554433', '', '', '', ''], opId: 'op-1234567890' };
  const a = admin(G, t, Object.assign({}, req));
  const b = admin(G, t, Object.assign({}, req));
  assert.equal(a.ok, true); assert.match(a.id, ID);
  assert.equal(b.replayed, true); assert.equal(b.id, a.id);
  assert.equal(sh.d.length, n + 1);
  assert.equal(sh.d[n][idColOf(sh)], a.id);
  // a different operation number is a new save (stage 6: the same details again are flagged as a likely duplicate first)
  assert.equal(admin(G, t, Object.assign({}, req, { opId: 'op-0987654321' })).error, 'duplicate');
  assert.equal(admin(G, t, Object.assign({}, req, { opId: 'op-0987654322', allowDup: true })).ok, true);
  assert.equal(sh.d.length, n + 2);
  // a failed save is not remembered, so fixing it and retrying works
  const badReq = { action: 'append', sheet: 'services', row: ['', '', '', '', '', '', ''], opId: 'op-bad-000001' };
  assert.equal(admin(G, t, badReq).ok, false);
  assert.equal(admin(G, t, Object.assign({}, badReq, { row: ['أبو فهد', 'نجار', '66554433', '', '', '', ''] })).ok, true);
});

test('delete keeps the id in the trash and restore brings the record back with the same id', () => {
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const sh = G.sheets['الدواوين'], c = idColOf(sh), id = sh.d[3][c];
  assert.equal(admin(G, t, { action: 'delete', sheet: 'diwaniyas', id }).ok, true);
  assert.ok(!sh.d.some(r => r[c] === id));
  const tr = G.sheets['المحذوفات'];
  assert.equal(tr.d[1][6], id);
  assert.equal(admin(G, t, { action: 'restore', trashRow: 2, expect: tr.d[1][0] }).id, id);
  assert.equal(sh.d.find(r => r[c] === id)[0], 'ديوان خالد');
  assert.equal(G.api.verifyIds().ok, true);
});

test('rows added by hand without an id get one on the next admin load', () => {
  const G = fresh();
  G.api.migrateIds();
  const sh = G.sheets['الدواوين'];
  sh.d.push(dw('ديوان يدوي', 'ي'));
  const t = login(G);
  const d = admin(G, t, { action: 'data' });
  const r = d.diwaniyas.find(x => x.v[0] === 'ديوان يدوي');
  assert.match(r.id, ID);
});

test('public data carries ids but no row numbers, and old links only for published records', () => {
  const G = fresh();
  G.api.migrateIds();
  const P = pub(G);
  ['events', 'diwaniyas', 'ads', 'services'].forEach(k => P[k].forEach(r => { assert.match(r.id, ID); assert.equal(r.row, undefined); }));
  const live = new Set([].concat(P.events, P.diwaniyas, P.ads).map(r => r.id));
  Object.values(P.links).forEach(id => assert.ok(live.has(id)));
  assert.ok(!P.events.some(r => r.v[1] === 'منتهٍ قديم'));
});

test('stage 1 code still works on a migrated sheet (rollback is safe)', () => {
  const N = fresh();
  N.api.migrateIds();
  // a reference copy of the stage 1 server (commit f7362d4) is kept in tests/fixtures, so this runs without Git (e.g. from the ZIP)
  const oldCode = fs.readFileSync(path.join(__dirname, 'fixtures', 'Code-stage1.gs'), 'utf8');
  const O = loadGas({ code: oldCode, props: { GATEWAY_SECRET: GW, PIN: PIN }, shareSheets: N.sheets });
  const t = login(O);
  const sh = O.sheets['الدواوين'], c = idColOf(sh);
  const ids = sh.d.slice(1).map(r => r[c]);
  assert.equal(admin(O, t, { action: 'update', sheet: 'diwaniyas', rowNum: 4, expect: 'ديوان خالد', row: dw('ديوان خالد', 'قديم') }).ok, true);
  assert.deepEqual(sh.d.slice(1).map(r => r[c]), ids, 'old code leaves the id column alone');
  assert.equal(pub(O).diwaniyas.length, 3);
  assert.equal(admin(O, t, { action: 'append', sheet: 'diwaniyas', row: dw('جديد', 'ج') }).ok, true);
  // back on the new code, the row the old code added gets an id
  N.api.adminData();
  assert.match(sh.d[sh.d.length - 1][c], ID);
});

test('media backup copies each used file once and skips when Drive is nearly full', () => {
  const G = fresh();
  const t = login(G);
  const up = admin(G, t, { action: 'upload', type: 'image/png', data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 0x49, 0x45, 0x4e, 0x44]).toString('base64') });
  assert.equal(up.ok, true);
  assert.equal(admin(G, t, { action: 'append', sheet: 'diwaniyas', row: dw('ديوان بصورة', 'ص', up.url) }).ok, true);
  const r1 = G.api.mediaBackup();
  assert.equal(r1.copied, 1);
  const copies = Object.values(G.drive.files).filter(f => f.copyOf);
  assert.equal(copies.length, 1);
  assert.equal(G.drive.folders[copies[0].parent].name, 'الصور');
  const man = G.sheets['نسخ الصور'];
  assert.equal(man.d[1][2], copies[0].id);
  assert.match(man.d[1][4], ID);
  assert.equal(G.api.mediaBackup().copied, 0, 'second run copies nothing new');
  G.drive.api.storage.used = 13e9;
  assert.equal(G.api.mediaBackup().skipped, 'storage');
  G.props.MEDIA_BACKUP = 'off';
  assert.equal(G.api.mediaBackup().skipped, 'off');
});

test('weekly email sends the whole spreadsheet as Excel to BACKUP_EMAIL', () => {
  let asked = '';
  const G = fresh({ fetch: (url, o) => { asked = url + ' ' + o.headers.Authorization; return { getResponseCode: () => 200, getBlob: () => ({ name: '', type: '', setName(n) { this.name = n; return this; }, setContentType(t) { this.type = t; return this; } }) }; } });
  G.props.BACKUP_EMAIL = 'alkhamisstheyab@gmail.com';
  assert.equal(G.api.weeklyEmailBackup().ok, true);
  assert.match(asked, /export\?format=xlsx Bearer token/);
  assert.equal(G.mails.length, 1);
  assert.equal(G.mails[0].to, 'alkhamisstheyab@gmail.com');
  // ASCII name and an explicit type, so phones recognise and open the attachment (found on the first weekly email)
  assert.match(G.mails[0].attachments[0].name, /^wafra-diwaniyas-backup-\d{4}-\d{2}-\d{2}\.xlsx$/);
  assert.equal(G.mails[0].attachments[0].type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  assert.match(G.mails[0].body, /المناسبات: 4/);
  G.props.EMAIL_BACKUP = 'off';
  G.api.weeklyEmailBackup();
  assert.equal(G.mails.length, 1);
});

test('setupBackups schedules daily and Friday backups', () => {
  const G = fresh({ fetch: () => ({ getResponseCode: () => 200, getBlob: () => ({ setName() { return this; }, setContentType() { return this; } }) }) });
  G.api.setupBackups();
  assert.ok(G.triggers.some(t => t.fn === 'dailyBackup' && t.hour === 3 && t.tz === 'Asia/Kuwait'));
  assert.ok(G.triggers.some(t => t.fn === 'weeklyEmailBackup' && t.weekday === 'FRIDAY' && t.hour === 5));
  assert.equal(G.mails.length, 1, 'a first email goes out at once, to check it arrives');
});

test('restore from a backup copy brings the data back as text and keeps a copy of the current state first', () => {
  const G = fresh();
  G.api.migrateIds();
  const good = copyData(G.sheets['المناسبات']);
  good[1][12] = '=1+1';
  G.addSpreadsheet('backup-file-id-1234567890abcdef', 'دواوين الوفرة - نسخة', { 'المناسبات': good });
  G.sheets['المناسبات'].d.splice(1, 2); // data lost by mistake
  G.props.RESTORE_FROM = 'https://docs.google.com/spreadsheets/d/backup-file-id-1234567890abcdef/edit';
  assert.equal(G.api.restoreFromBackup().ok, true);
  assert.deepEqual(G.sheets['المناسبات'].d, good, '=1+1 is stored as text, not a formula');
  assert.ok(Object.values(G.drive.files).some(f => /قبل الاسترجاع/.test(f.name)), 'a copy of the current state is kept');
  assert.equal(G.props.RESTORE_FROM, undefined);
  assert.equal(G.api.verifyIds().ok, true);
});

test('a record added after the migration and shared by an older app version keeps its link when edited', async () => {
  const { findShared } = await links();
  const G = fresh();
  G.api.migrateIds();
  const t = login(G);
  const row = ev('فرح', 'ناصر', '2026-12-05', '2026-12-05');
  const id = admin(G, t, { action: 'append', sheet: 'events', row }).id;
  const oldLink = appEvLink(row); // what an older cached app.js would have sent on WhatsApp
  const fixed = row.slice(); fixed[1] = 'ناصر سالم';
  assert.equal(admin(G, t, { action: 'update', sheet: 'events', id, row: fixed }).ok, true);
  assert.equal(findShared(pub(G), 'e', oldLink).id, id);
});
