// Stage 3 unit tests: the public copy kept in Cloudflare KV (functions/_lib/gas.js) and the image proxy sizes.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const mod = () => import(path.join(__dirname, '..', 'functions', '_lib', 'gas.js'));
const GAS_URL = 'https://script.google.com/macros/s/TEST/exec';

function fakeKV() {
  const m = new Map(); const kv = { writes: 0, reads: 0,
    async get(k, type) { kv.reads++; const v = m.get(k); return v == null ? null : type === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { kv.writes++; m.set(k, v); } };
  return kv;
}
// a fake Apps Script: answers the public read with the current rows after `delay` ms
function fakeGas(state) {
  globalThis.fetch = async (url, init) => {
    assert.equal(url, GAS_URL);
    state.calls++;
    if (state.down) throw new Error('down');
    await new Promise(r => setTimeout(r, state.delay || 0));
    return new Response(JSON.stringify({ ok: true, at: new Date().toISOString(), events: state.rows.map(v => ({ v })) }));
  };
}
const ctx = () => { const w = []; return { waitUntil: p => w.push(p), settle: () => Promise.all(w) }; };

test('with KV a visitor is answered from the saved copy at once, and the copy refreshes in the background', async () => {
  const { getPublic } = await mod();
  const state = { calls: 0, rows: [['فرح', 'أ']], delay: 0 };
  fakeGas(state);
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: fakeKV() };
  const first = await getPublic(env, ctx());
  assert.equal(first.events[0].v[1], 'أ');
  // Apps Script becomes slow and the data changes
  state.delay = 3000; state.rows = [['فرح', 'ب']];
  const c = ctx(); const t0 = Date.now();
  const second = await getPublic(env, c);
  assert.ok(Date.now() - t0 < 200, 'answered without waiting for Apps Script');
  assert.equal(second.events[0].v[1], 'أ');
  await c.settle();
  assert.equal((await getPublic(env, ctx())).events[0].v[1], 'ب', 'the background refresh stored the new data');
});

test('KV is written only when the data changes (the daily free allowance is never at risk)', async () => {
  const { refreshPublic } = await mod();
  const state = { calls: 0, rows: [['فرح', 'أ']] };
  fakeGas(state);
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: fakeKV() };
  for (let i = 0; i < 20; i++) await refreshPublic(env);
  assert.equal(env.PUBLIC_KV.writes, 1, '20 reads of the same data, one write');
  state.rows = [['عزاء', 'ج']];
  await refreshPublic(env);
  assert.equal(env.PUBLIC_KV.writes, 2);
});

test('when Apps Script is down, the KV copy is served and marked as old', async () => {
  const { getPublic, refreshPublic } = await mod();
  const state = { calls: 0, rows: [['فرح', 'أ']] };
  fakeGas(state);
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: fakeKV() };
  await refreshPublic(env);
  // make the saved copy older than a day so it is not served as fresh
  const saved = await env.PUBLIC_KV.get('public-v2', 'json'); saved.at -= 25 * 3600e3; await env.PUBLIC_KV.put('public-v2', JSON.stringify(saved));
  state.down = true;
  const d = await getPublic(env, ctx());
  assert.equal(d.stale, true);
  assert.equal(d.events[0].v[1], 'أ');
});

test('without KV everything works as before (Apps Script on every visit)', async () => {
  const { getPublic } = await mod();
  const state = { calls: 0, rows: [['فرح', 'أ']] };
  fakeGas(state);
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40) };
  await getPublic(env, ctx()); await getPublic(env, ctx());
  assert.equal(state.calls, 2);
});

test('a save from the admin panel refreshes the public copy at once', async () => {
  const { getPublic, publicChanged } = await mod();
  const state = { calls: 0, rows: [['فرح', 'أ']] };
  fakeGas(state);
  const env = { GAS_URL, GATEWAY_SECRET: 'x'.repeat(40), PUBLIC_KV: fakeKV() };
  await getPublic(env, ctx());
  state.rows = [['فرح', 'معدّل']];
  await publicChanged(env);
  state.delay = 3000; // the next visitor does not wait, and already sees the change
  assert.equal((await getPublic(env, ctx())).events[0].v[1], 'معدّل');
});
