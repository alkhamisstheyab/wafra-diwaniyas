// In-memory simulation of the Google Apps Script services that apps-script/Code.gs uses.
// Loads Code.gs into an isolated VM context with a controllable clock, so tests can
// exercise sessions, expiry, rate limits, sheets, Drive files and logging without Google.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function makeClock(start) {
  const clock = { t: start || Date.parse('2026-11-27T13:00:00Z') };
  const Real = Date;
  class FakeDate extends Real {
    constructor(...a) { if (a.length) super(...a); else super(clock.t); }
    static now() { return clock.t; }
  }
  FakeDate.UTC = Real.UTC; FakeDate.parse = Real.parse;
  clock.Date = FakeDate;
  clock.advance = ms => { clock.t += ms; };
  return clock;
}

function makeSheet(name, rows) {
  const d = (rows || []).map(r => r.slice());
  const formats = {};
  const sh = {
    name, d, formats, rtl: false,
    getName: () => sh.name,
    getLastRow: () => d.length,
    getLastColumn: () => Math.max(0, ...d.map(r => r.length)),
    getRange(r, c, nr = 1, nc = 1) {
      const R = {
        setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) formats[(r + i) + ':' + (c + j)] = f; return R; },
        setFontWeight: () => R, setFontColor: () => R, setBackground: () => R,
        protect: () => { const P = { setDescription: () => P, setWarningOnly: () => { sh.protected = (sh.protected || 0) + 1; return P; } }; return P; },
        getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (d[r - 1 + i] || [])[c - 1 + j]; row.push(v === undefined ? '' : v); } o.push(row); } return o; },
        getValue() { const v = (d[r - 1] || [])[c - 1]; return v === undefined ? '' : v; },
        setValues(v) {
          if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('setValues dimension mismatch');
          for (let i = 0; i < nr; i++) { d[r - 1 + i] = d[r - 1 + i] || []; for (let j = 0; j < nc; j++) d[r - 1 + i][c - 1 + j] = sheetsStore(v[i][j], formats[(r + i) + ':' + (c + j)]); }
          return R;
        },
        setValue(v) { d[r - 1] = d[r - 1] || []; d[r - 1][c - 1] = sheetsStore(v, formats[r + ':' + c]); return R; }
      };
      return R;
    },
    insertColumnBefore(c) { d.forEach(r => { while (r.length < c - 1) r.push(''); r.splice(c - 1, 0, ''); }); },
    deleteRow(r) { d.splice(r - 1, 1); },
    deleteRows(r, n) { d.splice(r - 1, n); },
    getMaxRows: () => Math.max(1000, d.length),
    clearContents() { d.length = 0; },
    setRightToLeft(v) { sh.rtl = v; }, setFrozenRows() {}
  };
  return sh;
}
// Models how Sheets keeps a typed value: a leading apostrophe marks text and is not stored.
// A value starting with "=" in a cell NOT formatted as text would become a formula: flagged so tests catch it.
function sheetsStore(v, fmt) {
  const s = v;
  if (typeof s === 'string' && s[0] === "'") return s.slice(1);
  if (typeof s === 'string' && /^[=]/.test(s) && fmt !== '@') return { FORMULA: s };
  return s;
}

function makeDrive(clock, hooks) {
  let n = 0;
  const files = {}, folders = {};
  const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  function folder(name, parent) {
    const id = 'fold' + (++n);
    const f = {
      id, name, parent, sharing: 'PRIVATE',
      getId: () => id, getName: () => name, getSharingAccess: () => f.sharing,
      getFoldersByName: nm => iter(Object.values(folders).filter(x => x.parent === id && x.name === nm)),
      createFolder: nm => folder(nm, id),
      createFile(blob) {
        const fid = 'file' + String(++n).padStart(28, '0');
        const file = { id: fid, name: blob.name, type: blob.type, bytes: blob.bytes, parent: id, shared: false, trashed: false, created: clock.t,
          getId: () => fid, getParents: () => iter([folders[file.parent]]), moveTo(fo) { file.parent = fo.getId(); },
          setSharing(access) { if (file.failSharing) throw new Error('simulated sharing failure'); file.shared = access === 'ANYONE_WITH_LINK'; },
          getSharingAccess: () => (file.shared ? 'ANYONE_WITH_LINK' : 'PRIVATE'),
          getDateCreated: () => new Date(file.created), setTrashed(v) { file.trashed = v; }, isTrashed: () => file.trashed,
          owner: 'owner@example.com', getOwner: () => ({ getEmail: () => file.owner }),
          getName: () => file.name,
          makeCopy(nm, fo) { const c = folders[fo ? fo.getId() : id].createFile({ name: nm, type: file.type, bytes: file.bytes }); c.copyOf = fid; return c; } };
        files[fid] = file; return file;
      },
      getFiles: () => iter(Object.values(files).filter(x => x.parent === id && !x.trashed))
    };
    folders[id] = f; return f;
  }
  const root = folder('root', null);
  return {
    files, folders,
    api: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW', NONE: 'NONE' },
      getFoldersByName: nm => iter(Object.values(folders).filter(x => x.name === nm)),
      createFolder: nm => folder(nm, root.id),
      getFileById: id => {
        if (id === 'ss1') return { getId: () => 'ss1', getName: () => 'دواوين الوفرة', makeCopy: (nm, fo) => { const c = folders[fo.getId()].createFile({ name: nm, type: 'sheet', bytes: [] }); if (hooks.onCopy) hooks.onCopy(c, nm); return c; } };
        if (!files[id]) throw new Error('No item with the given ID'); return files[id];
      },
      getRootFolder: () => root,
      storage: { used: 1e9, limit: 15e9 },
      getStorageUsed() { return this.storage.used; }, getStorageLimit() { return this.storage.limit; }
    }
  };
}

function loadGas(opts = {}) {
  const clock = makeClock(opts.start);
  const props = Object.assign({}, opts.props || {});
  const cache = {};
  const sheets = {};
  if (opts.shareSheets) Object.assign(sheets, opts.shareSheets);
  else Object.entries(opts.sheets || {}).forEach(([name, rows]) => { sheets[name] = makeSheet(name, rows); });
  const hooks = {};
  const drive = makeDrive(clock, hooks);
  const events = [];
  const failLogWrites = { n: 0 };
  const book = (store, id, nm) => ({
    getSheetByName: n => store[n] || null,
    insertSheet: n => { if (store === sheets && failLogWrites.n && n === 'سجل العمليات') throw new Error('simulated'); const sh = makeSheet(n, []); bindName(store, sh); store[n] = sh; return sh; },
    deleteSheet: sh => { delete store[sh.name]; },
    getSheets: () => Object.values(store),
    getId: () => id, getName: () => nm
  });
  // setName on a sheet moves it under its new name in its spreadsheet
  function bindName(store, sh) { sh.setName = nm => { if (failLogWrites.rename && nm === failLogWrites.rename) { failLogWrites.rename = null; throw new Error('simulated rename failure'); } delete store[sh.name]; sh.name = nm; store[nm] = sh; return sh; }; }
  Object.values(sheets).forEach(sh => bindName(sheets, sh));
  const ss = book(sheets, 'ss1', 'دواوين الوفرة');
  // a Drive copy of the spreadsheet is a real, separate copy that openById can read
  hooks.onCopy = (file, nm) => { events.push('copy'); const st = {}; Object.values(sheets).forEach(sh => { const c = makeSheet(sh.name, JSON.parse(JSON.stringify(sh.d))); bindName(st, c); st[sh.name] = c; }); others[file.getId()] = book(st, file.getId(), nm); others[file.getId()].sheets = st; if (hooks.afterCopy) hooks.afterCopy(st); };
  const others = {};
  const mails = [];
  const triggers = [];
  const fmtParts = (date, tz) => {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      .formatToParts(date).forEach(x => { p[x.type] = x.value; });
    if (p.hour === '24') p.hour = '00';
    return p;
  };
  const ctx = {
    console,
    Date: clock.Date, Math, JSON, String, Number, Object, Array, Error, RegExp, isNaN, parseInt, Intl,
    SpreadsheetApp: { flush: () => { events.push('flush'); }, getActiveSpreadsheet: () => ss, openById: id => { if (!others[id]) throw new Error('not found'); return others[id]; } },
    MailApp: { sendEmail: o => { mails.push(o); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = String(v); },
      setProperties: o => { Object.assign(props, o); },
      deleteProperty: k => { delete props[k]; },
      getProperties: () => Object.assign({}, props)
    }) },
    CacheService: { getScriptCache: () => ({
      get: k => { const e = cache[k]; if (!e || e.exp <= clock.t) return null; return e.v; },
      put: (k, v, ttl) => { events.push('cache.put:' + k.slice(0, 3)); cache[k] = { v: String(v), exp: clock.t + (ttl || 600) * 1000 }; },
      remove: k => { delete cache[k]; }
    }) },
    LockService: { getScriptLock: () => ({
      waitLock: () => { events.push('lock'); }, tryLock: () => { events.push('lock'); return true; },
      releaseLock: () => { events.push('unlock'); }
    }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
      getUuid: () => crypto.randomUUID(),
      base64Decode: s => { if (!/^[A-Za-z0-9+/=]*$/.test(s)) throw new Error('bad base64'); return Array.from(Buffer.from(s, 'base64')).map(b => (b > 127 ? b - 256 : b)); },
      newBlob: (bytes, type, name) => ({ bytes, type, name }),
      formatDate: (date, tz, pattern) => {
        const p = fmtParts(date, tz);
        return pattern.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
      },
      sleep: ms => { events.push('sleep:' + ms); }
    },
    ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    DriveApp: drive.api,
    UrlFetchApp: { fetch: opts.fetch || (() => { throw new Error('network disabled in tests'); }) },
    ScriptApp: {
      WeekDay: { FRIDAY: 'FRIDAY' }, getOAuthToken: () => 'token',
      getProjectTriggers: () => triggers.map(t => ({ getHandlerFunction: () => t.fn })), deleteTrigger() {},
      newTrigger: fn => { const t = { fn }; const ch = { timeBased: () => ch, everyDays: n => { t.days = n; return ch; }, onWeekDay: d => { t.weekday = d; return ch; }, atHour: h => { t.hour = h; return ch; }, inTimezone: z => { t.tz = z; return ch; }, create: () => { triggers.push(t); } }; return ch; }
    }
  };
  vm.createContext(ctx);
  const code = opts.code || fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', 'Code.gs'), 'utf8');
  vm.runInContext(code, ctx, { filename: 'Code.gs' });
  // top-level function declarations become properties of the context; older code simply lacks the newer ones
  const api = {};
  ['doPost', 'doGet', 'validateRow', 'publicData', 'checkSession', 'migrateIds', 'migrateIdsDryRun', 'verifyIds', 'ensureIds', 'mediaBackup',
    'weeklyEmailBackup', 'setupBackups', 'restoreFromBackup', 'dailyBackup', 'legacyKey', 'adminData', 'extractImage', 'cleanExtract', 'extractSchema',
    'migrateMeta', 'migrateMetaDryRun', 'migrateVideo', 'migrateVideoDryRun', 'syncMediaSharing', 'securityReport'].forEach(n => { if (typeof ctx[n] === 'function') api[n] = ctx[n]; });
  // reuse another simulator's sheets (same objects), e.g. to run older code on data migrated by the new code

  const post = body => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(body) } }).t);
  const get = params => JSON.parse(api.doGet({ parameter: params || {} }).t);
  // a second spreadsheet (a backup copy) that restoreFromBackup can read
  const addSpreadsheet = (id, name, data) => { const sh = {}; Object.entries(data).forEach(([n, rows]) => { sh[n] = makeSheet(n, rows); bindName(sh, sh[n]); }); others[id] = book(sh, id, name); return sh; };
  return { api, post, get, props, cache, sheets, drive, clock, events, failLogWrites, ctx, mails, triggers, addSpreadsheet, others, hooks };
}

module.exports = { loadGas };
