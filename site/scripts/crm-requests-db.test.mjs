import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('CRM migration preserves requests and restricts access and repeat submissions', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users (id uuid primary key);
      create function auth.jwt() returns jsonb language sql stable as
        'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
      grant usage on schema auth to authenticated;
      create table public.properties (id uuid primary key, is_published boolean not null);
    `);
    const property = randomUUID(), admin = randomUUID();
    await db.query('insert into properties values ($1, true)', [property]);
    await db.query('insert into auth.users values ($1)', [admin]);
    await db.exec(await readFile(new URL('../supabase/migrations/202612181201_crm_requests.sql', import.meta.url), 'utf8'));
    const seed = { id: randomUUID(), kind: 'selection', phone: '+998900000111', name: 'Test',
      message: '', deal: 'buy', district: '', budget: '', rooms: '2', propertyId: property, source: 'site', campaign: '' };
    const submit = async (data, bucket = 'test') => (await db.query(
      'select public.crm_submit($1::jsonb, $2) as number', [JSON.stringify(data), bucket])).rows[0].number;
    await db.exec('set role service_role');
    const number = await submit(seed);
    assert.ok(number);
    assert.equal(await submit(seed), number);
    for (const [kind, source] of [['suggestion', 'telegram'], ['complaint', 'instagram'], ['selection', 'instagram']]) {
      assert.ok(await submit({ ...seed, id: randomUUID(), kind, source, message: 'Test' }));
    }
    assert.ok(await submit({ ...seed, id: randomUUID() }));
    assert.equal(await submit({ ...seed, id: randomUUID() }, 'other-bucket'), null);
    await db.exec('set role anon');
    await assert.rejects(db.query('select phone from crm_requests'), { code: '42501' });
    await assert.rejects(submit(seed), { code: '42501' });
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ user_metadata: { aga_moderator: true } })]);
    assert.equal((await db.query('select phone from crm_requests')).rows.length, 0);
    await assert.rejects(submit(seed), { code: '42501' });
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ app_metadata: { aga_moderator: true } })]);
    const rows = (await db.query('select * from crm_requests order by number')).rows;
    assert.equal(rows.length, 5);
    assert.equal(rows[0].property_id, property);
    assert.deepEqual(rows.slice(1, 4).map(row => row.source), ['telegram', 'instagram', 'instagram']);
    assert.equal((await db.query("update crm_requests set status='working', assignee=$1 where id=$2 returning assignee", [admin, seed.id])).rows[0].assignee, admin);
    await assert.rejects(db.query("update crm_requests set phone='+998900000222'"), { code: '42501' });
    await db.exec('reset role');
    await db.query('delete from properties where id=$1', [property]);
    assert.equal((await db.query('select property_id from crm_requests where id=$1', [seed.id])).rows[0].property_id, null);
  } finally {
    await db.close();
  }
});
