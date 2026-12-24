import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

function loadTypeScript(file, dependencies = {}) {
  const source = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiled = { exports: {} };
  vm.runInNewContext(code, {
    module: compiled, exports: compiled.exports, Request, Response, URL, Buffer, process,
    require: name => {
      if (name === 'node:crypto') return crypto;
      if (name in dependencies) return dependencies[name];
      throw new Error('Unexpected dependency: ' + name);
    },
  }, { filename: file });
  return compiled.exports;
}

const phone = loadTypeScript('app/lib/telegram-phone.ts');
let calls = [];
let rpcResult = { data: 42, error: null };
const supabase = { createClient: () => ({ rpc: async (name, args) => {
  calls.push({ name, args });
  return rpcResult;
} }) };
const { POST } = loadTypeScript('app/api/crm/requests/route.ts', {
  '@supabase/supabase-js': supabase,
  '../../../lib/telegram-phone': phone,
});
const payload = {
  id: '12345678-1234-4234-8234-123456789abc', kind: 'selection', phone: '90 123 45 67',
  consent: true, source: 'instagram', campaign: 'profile',
};
function request(body, origin = 'https://example.test') {
  return new Request('https://example.test/api/crm/requests', {
    method: 'POST', headers: { origin, 'x-vercel-forwarded-for': '192.0.2.1' },
    body: JSON.stringify(body),
  });
}

test('CRM intake validates origin and required fields before writing', async () => {
  calls = [];
  assert.equal((await POST(request(payload, 'https://other.test'))).status, 403);
  for (const changes of [{ consent: false }, { phone: '123' }, { kind: 'complaint', message: '' },
    { website: 'spam' }, { propertyId: 'invalid' }, { message: 'x'.repeat(2001) }]) {
    assert.equal((await POST(request({ ...payload, ...changes }))).status, 400);
  }
  assert.equal(calls.length, 0);
});

test('CRM intake saves normalized source and phone and reports limits and outages', async () => {
  const previous = { key: process.env.SUPABASE_SERVICE_ROLE_KEY, url: process.env.NEXT_PUBLIC_SUPABASE_URL };
  try {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-test-key';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.test';
    calls = [];
    rpcResult = { data: 42, error: null };
    const response = await POST(request(payload));
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { number: 42 });
    assert.equal(calls[0].name, 'crm_submit');
    assert.equal(calls[0].args.payload.phone, '+998901234567');
    assert.equal(calls[0].args.payload.source, 'instagram');
    assert.equal(calls[0].args.payload.campaign, 'profile');
    assert.match(calls[0].args.visitor_bucket, /^[a-f0-9]{64}$/);
    rpcResult = { data: null, error: null };
    assert.equal((await POST(request(payload))).status, 429);
    rpcResult = { data: null, error: { message: 'unavailable' } };
    assert.equal((await POST(request(payload))).status, 503);
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal((await POST(request(payload))).status, 503);
  } finally {
    if (previous.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
    if (previous.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previous.url;
  }
});
