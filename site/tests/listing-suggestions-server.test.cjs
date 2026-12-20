const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  module._compile(output, filename);
};

const calls = [];
let responses = [];
const supabase = { from(table) {
  const call = {table, filters: [], orders: []};
  calls.push(call);
  const chain = {
    select(value) { call.select = value; return this; },
    eq(key, value) { call.filters.push([key, value]); return this; },
    or(value) { call.or = value; return this; },
    order(key) { call.orders.push(key); return this; },
    limit(value) { call.limit = value; return this; },
    abortSignal(value) { call.signal = value; return Promise.resolve(responses.shift()); },
  };
  return chain;
}};
const originalLoad = Module._load;
Module._load = function(request, parent, ...rest) {
  if (request === 'server-only') return {};
  if (request === './supabase' && parent?.filename.endsWith('listing-suggestions-server.ts')) return {supabase};
  return originalLoad.call(this, request, parent, ...rest);
};
const {getListingSuggestions} = require('../app/lib/listing-suggestions-server.ts');
Module._load = originalLoad;

test('autocomplete queries bounded public candidates and returns display fields only', async () => {
  calls.length = 0;
  const rows = Array.from({length: 7}, (_, index) => ({
    id: String(index), title: 'Квартира', district: 'Юнусабадский', category: 'apartment',
    deal_type: 'sale', area: 75, price: 97000, currency: 'USD', description: 'private detail',
  }));
  responses = [{data: rows, error: null}];
  const result = await getListingSuggestions('Yunusobod');
  assert.equal(result.length, 6);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].limit, 300);
  assert.deepEqual(calls[0].filters, [['is_published', true]]);
  assert.match(calls[0].or, /district\.ilike\.%юнусабад%/);
  assert.equal('description' in result[0], false);
});

test('fallback is bounded, deduplicated and database errors propagate', async () => {
  calls.length = 0;
  const row = {id: '1', title: 'Квартира', district: 'Юнусабадский', category: 'apartment', deal_type: 'sale'};
  responses = [{data: [row], error: null}, {data: [row, {...row, id: '2'}], error: null}];
  assert.deepEqual((await getListingSuggestions('Yunusobod')).map(item => item.id), ['1', '2']);
  assert.deepEqual(calls.map(call => call.limit), [300, 300]);
  responses = [{data: null, error: new Error('unavailable')}];
  await assert.rejects(getListingSuggestions('Yunusobod'), /unavailable/);
});
