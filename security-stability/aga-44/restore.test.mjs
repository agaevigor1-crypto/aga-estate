import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBucket, compareSnapshots } from './restore.mjs';

function snapshot() {
  const tables = {};
  for (const name of ['public.properties', 'public.property_images', 'public.property_submissions',
    'public.property_comments', 'public.property_favorites', 'public.catalog_banners', 'public.site_messages', 'public.listing_removals',
    'public.telegram_otp_send_limits', 'storage.objects']) {
    const grants = {};
    for (const role of ['anon','authenticated']) for (const privilege of ['SELECT','INSERT','UPDATE'])
      grants[role + ':' + privilege] = false;
    tables[name] = { rows: 3, policies: 2, policyDigest: 'a'.repeat(64), grants, filtered: false, rls: true, anonDelete: false, userDelete: false };
  }
  return { version: 1, quotaServiceOnly: true, tables, buckets: {
    'catalog-banners': { public: true, files: 0 },
    'property-photos': { public: true, files: 2 },
    'property-submission-photos': { public: false, files: 1 }
  }};
}

test('same aggregate checks in different key order', () => {
  const b = snapshot();
  b.tables = Object.fromEntries(Object.entries(b.tables).reverse());
  assert.equal(compareSnapshots(snapshot(), b).length, 0);
});

for (const [label, change] of [
  ['missing messages table', s => delete s.tables['public.site_messages']],
  ['lost removal', s => s.tables['public.listing_removals'].rows--],
  ['incomplete reader', s => s.tables['storage.objects'].filtered = true],
  ['disabled RLS', s => s.tables['public.properties'].rls = false],
  ['changed policy under same name', s => s.tables['storage.objects'].policyDigest = 'b'.repeat(64)],
  ['missing policy', s => s.tables['public.property_images'].policies--],
  ['guest photos exposed', s => s.buckets['property-submission-photos'].public = true],
  ['missing bucket', s => delete s.buckets['property-photos']],
  ['exposed quota', s => s.tables['public.telegram_otp_send_limits'].grants['anon:SELECT'] = true],
  ['exposed survey', s => s.tables['public.listing_removals'].userDelete = true],
  ['exposed messages', s => s.tables['public.site_messages'].grants['anon:UPDATE'] = true],
  ['unprotected Gateway RPC', s => s.quotaServiceOnly = false],
  ['malformed counts', s => s.tables['public.properties'].rows = -1],
]) {
  test('block ' + label, () => {
    const b = snapshot();
    change(b);
    assert.ok(compareSnapshots(snapshot(), b).length > 0);
    assert.ok(compareSnapshots(b, snapshot()).length > 0);
  });
}
test('two equally unsafe snapshots do not cancel each other out', () => {
  const s = snapshot();
  s.quotaServiceOnly = false;
  assert.ok(compareSnapshots(s, s).length > 0);
  assert.ok(compareSnapshots(null, {}).length > 0);
});
test('storage compares file identities, names, sizes and contents', () => {
  const files = (identity, digest = 'a', bytes = 7, name = 'fixture') =>
    new Map([[name, { identity, digest, bytes }]]);
  const a = files('one');
  assert.ok(compareBucket(1, a, files('two')));
  assert.ok(!compareBucket(1, a, a));
  assert.ok(!compareBucket(1, a, files('two', 'b')));
  assert.ok(!compareBucket(1, a, files('two', 'a', 8)));
  assert.ok(!compareBucket(1, a, files('two', 'a', 7, 'other')));
  assert.ok(!compareBucket(2, a, files('two')));
  assert.ok(!compareBucket(1, a, new Map()));
});
