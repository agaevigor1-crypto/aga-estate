import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, summary } from './monitor.mjs';

const ref = 'b'.repeat(16);
const base = { now: 10000, staleMs: 1000, lateMs: 2000, siteOK: true };
const good = { version: 1, observedAt: 9900, polledAt: 9800, complete: true, deliveries: [] };
const run = (report, previous = {}, siteOK = true) => evaluate({ ...base, report, previous, siteOK });
const row = (state, extra = {}) => ({ ...good, deliveries: [{ ref, state, startedAt: 7600, ...extra }] });

test('outage, duplicate suppression and one recovery', () => {
  const first = run(good, {}, false);
  assert.equal(first.events[0].reason, 'site');
  assert.equal(run(good, first.active, false).events.length, 0);
  assert.equal(run(good, first.active).events[0].kind, 'recovered');
});
test('bot stopped while its exporter is still running', () => {
  const outage = run({ ...good, polledAt: 8000 });
  assert.equal(outage.events[0].reason, 'bot');
  const missing = run(null, outage.active);
  assert.equal(missing.events.length, 1);
  assert.equal(missing.events[0].reason, 'telemetry');
  assert.equal(run(good, missing.active).events.length, 2);
});
test('stale, future, malformed or partial telemetry never looks healthy', () => {
  for (const report of [null, {}, { ...good, observedAt: 900 }, { ...good, polledAt: 10001 },
    { ...good, complete: false }, row('unknown'), row('published', { ref: 'customer name' }),
    row('publishing', { startedAt: null })])
    assert.equal(run(report).events[0].reason, 'telemetry');
});
test('no warning for moderation or a timely delivery', () => {
  for (const state of ['pending', 'rejected']) assert.equal(run(row(state)).events.length, 0);
  assert.equal(run(row('publishing', { startedAt: 9700 })).events.length, 0);
  assert.equal(run(row('published', { channelConfirmed: true })).events.length, 0);
});
test('immediate errors, late delivery, and missing confirmation', () => {
  assert.equal(run(row('publish_uncertain')).events[0].reason, 'uncertain');
  assert.equal(run(row('failed')).events[0].reason, 'failed');
  assert.equal(run(row('publishing')).events[0].reason, 'late');
  assert.equal(run(row('published')).events[0].reason, 'late');
});
test('no false recovery when a row disappears, retry starts or exporter fails', () => {
  const prev = run(row('failed')).active;
  for (const r of [good, null, row('publishing', { startedAt: 9700 })])
    assert.ok(run(r, prev).active['delivery:' + ref]);
  assert.equal(run(row('published', { channelConfirmed: true }), prev).events[0].kind, 'recovered');
});
test('notifications carry no opaque references or arbitrary text', () => {
  const events = run(row('publish_uncertain', { title: 'private text' })).events;
  const text = summary([...events, ...events]);
  assert.ok(!text.includes(ref) && !text.includes('private text') && text.includes('(2)'));
});
test('manual resolution closes one explicitly identified incident', () => {
  const open = run(row('publish_uncertain')).active;
  assert.equal(run(row('publish_uncertain', { resolved: true }), open).events[0].kind, 'recovered');
});
