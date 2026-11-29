// Stage 4 tests: image reading with a strict schema, and the cleaning of whatever comes back.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGas } = require('./helpers/gas-mock');

// a fake Gemini: records the request and answers with `reply` (an object, or raw text)
function gemini(reply, opts = {}) {
  const calls = [];
  const fetch = (url, o) => {
    const body = JSON.parse(o.payload);
    calls.push({ url, body });
    if (opts.rejectSchema && body.generationConfig.responseSchema) return { getResponseCode: () => 400, getContentText: () => '{"error":{"message":"Invalid responseSchema"}}' };
    const text = typeof reply === 'string' ? reply : JSON.stringify(reply);
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }) };
  };
  return { fetch, calls };
}
// values made inside the simulator have its own Array/Object, so compare them as JSON
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const run = (reply, opts) => { const g = gemini(reply, opts); const G = loadGas({ props: { GEMINI_KEY: 'k' }, fetch: g.fetch }); return { r: G.api.extractImage({ data: 'AAAA', type: 'image/jpeg', today: '2026-11-29' }), calls: g.calls, G }; };

test('the request carries a strict schema for every field the app uses', () => {
  const { calls } = run({ section: 'events', kind: 'wedding', person: 'سالم' });
  const s = calls[0].body.generationConfig.responseSchema;
  assert.equal(s.type, 'OBJECT');
  same(s.properties.section.enum.slice(0, 3), ['events', 'ads', 'diwaniyas']);
  for (const k of ['person', 'startDate', 'phone', 'burialWaiting', 'days', 'fields', 'unclear']) assert.ok(s.properties[k], k);
  assert.equal(calls[0].body.generationConfig.temperature, 0);
});

test('a good answer passes through, with dates in Latin digits and the unsure fields kept', () => {
  const { r } = run({ section: 'events', kind: 'condolence', person: ' المرحوم فلان ', startDate: '٢٠٢٦-١٢-٠١', burialWaiting: true, unclear: ['startDate', 'phone'] });
  assert.equal(r.ok, true);
  assert.equal(r.data.person, 'المرحوم فلان');
  assert.equal(r.data.startDate, '2026-12-01');
  assert.equal(r.data.burialWaiting, true);
  same(r.data.unclear, ['startDate', 'phone']);
});

test('anything outside the schema is dropped: unknown keys, wrong types, bad dates, unknown sections', () => {
  const { r } = run({ section: 'hacked', kind: 'party', person: 12345, startDate: 'next friday', endDate: '2026-13-45x', burialWaiting: 'yes',
    script: '<img onerror=alert(1)>', days: 'الأحد، الاثنين', fields: { name: 'مطعم', evil: 'x', services: ['توصيل', { a: 1 }] }, unclear: ['person', 'nonsense'] });
  assert.equal(r.ok, true);
  assert.equal(r.data.section, '');
  assert.equal(r.data.kind, '');
  assert.equal(r.data.person, '12345');
  assert.equal(r.data.startDate, undefined);
  assert.equal(r.data.endDate, undefined);
  assert.equal(r.data.burialWaiting, undefined, 'only a real true counts');
  assert.equal(r.data.script, undefined);
  same(r.data.days, ['الأحد', 'الاثنين']);
  same(r.data.fields, { name: 'مطعم', services: ['توصيل'] });
  same(r.data.unclear, ['person']);
});

test('very long text is cut, so a strange answer cannot flood the form', () => {
  const { r } = run({ section: 'ads', title: 'ع'.repeat(5000), details: 'د'.repeat(9000) });
  assert.equal(r.data.title.length, 300);
  assert.equal(r.data.details.length, 2000);
});

test('an answer that is not JSON gives a clear error, not a half-filled form', () => {
  const { r } = run('Sorry, I cannot read this image.');
  assert.equal(r.ok, false);
  assert.equal(r.error, 'ai');
  assert.match(r.detail, /لم أفهم/);
});

test('a model that refuses the schema is asked again without it, and the answer is still cleaned', () => {
  const { r, calls } = run({ section: 'diwaniyas', name: 'ديوان', extra: 'x' }, { rejectSchema: true });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].body.generationConfig.responseSchema);
  assert.equal(calls[1].body.generationConfig.responseSchema, undefined);
  assert.equal(r.ok, true);
  assert.equal(r.data.name, 'ديوان');
  assert.equal(r.data.extra, undefined);
});
