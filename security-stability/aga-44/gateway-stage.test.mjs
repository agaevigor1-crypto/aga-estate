// Fixture only, outside supabase/migrations. No connection string, network call or real phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const site = new URL('../../site/', import.meta.url);
const { PGlite } = createRequire(new URL('package.json', site))('@electric-sql/pglite');
const original = await readFile(new URL('supabase/migrations/202612160006_telegram_daily_limit.sql', site), 'utf8');

// This proposal wraps the exact previous counter in a disposable database.
// No row for the current Tashkent day means no spending. Limits here count attempts, not currency.
const proposal = `
  create schema aga44_fixture;
  revoke all on schema aga44_fixture from public, anon, authenticated, service_role;
  create table aga44_fixture.day_budget (
    send_day date primary key,
    ceiling integer not null check (ceiling >= 0),
    used integer not null default 0 check (used between 0 and ceiling)
  );
  revoke all on aga44_fixture.day_budget from public, anon, authenticated, service_role;
  alter function public.reserve_telegram_otp_send(text) set schema aga44_fixture;
  revoke all on function aga44_fixture.reserve_telegram_otp_send(text) from public, anon, authenticated, service_role;
  create function public.reserve_telegram_otp_send(p_phone_hash text)
    returns boolean language plpgsql security definer set search_path = '' as $$
    declare
      today date := (pg_catalog.timezone('Asia/Tashkent', pg_catalog.now()))::date;
    begin
      perform 1 from aga44_fixture.day_budget where send_day = today and used < ceiling for update;
      if not found then return false; end if;
      if aga44_fixture.reserve_telegram_otp_send(p_phone_hash) is not true then return false; end if;
      update aga44_fixture.day_budget set used = used + 1 where send_day = today;
      return true;
    end;
    $$;
  revoke all on function public.reserve_telegram_otp_send(text) from public, anon, authenticated;
  grant execute on function public.reserve_telegram_otp_send(text) to service_role;
`;

test('shared cap and the existing per-number counter reserve in one transaction', async () => {
  const db = new PGlite();
  const reserve = async key => (await db.query(
    'select public.reserve_telegram_otp_send($1::text) as ok', [key])).rows[0].ok;
  const used = async () => (await db.query('select used from aga44_fixture.day_budget')).rows[0].used;
  const first = 'a'.repeat(64);
  const second = 'b'.repeat(64);
  try {
    await db.exec('create role anon; create role authenticated; create role service_role; grant usage on schema public to anon, authenticated, service_role;');
    await db.exec(original);
    await db.exec(proposal);
    await db.exec('set role service_role');
    assert.equal(await reserve(first), false);
    await assert.rejects(() => db.query('select * from aga44_fixture.day_budget'), { code: '42501' });
    await assert.rejects(() => db.query('select aga44_fixture.reserve_telegram_otp_send($1)', [first]), { code: '42501' });
    await db.exec(`reset role;
      insert into aga44_fixture.day_budget(send_day, ceiling)
      values ((timezone('Asia/Tashkent', now()))::date, 6);`);
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(() => reserve(first), { code: '42501' });
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    assert.equal(await reserve(null), false);
    assert.equal(await reserve('bad'), false);
    for (let i = 0; i < 5; i++) assert.equal(await reserve(first), true);
    assert.equal(await reserve(first), false);
    await db.exec('reset role');
    assert.equal(await used(), 5);
    await db.exec('begin; set local role service_role');
    assert.equal(await reserve(second), true);
    await db.exec('rollback');
    assert.equal(await used(), 5);
    await db.exec('set role service_role');
    assert.equal(await reserve(second), true);
    assert.equal(await reserve('c'.repeat(64)), false);
    await db.exec('reset role');
    assert.equal(await used(), 6);
    assert.equal((await db.query('select sum(attempts)::int as n from public.telegram_otp_send_limits')).rows[0].n, 6);
  } finally {
    await db.close();
  }
});
