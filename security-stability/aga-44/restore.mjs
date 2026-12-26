// Validates the selected AGA tables and three Storage buckets, never a deployment approval.
export const buckets = ['property-photos', 'property-submission-photos', 'catalog-banners'];
const tables = [
  'public.properties', 'public.property_images', 'public.property_submissions',
  'public.property_comments', 'public.property_favorites', 'public.catalog_banners', 'public.site_messages', 'public.listing_removals',
  'public.telegram_otp_send_limits', 'storage.objects'
];
const count = value => Number.isSafeInteger(value) && value >= 0;
const roles = ['anon', 'authenticated'];
const privileges = roles.flatMap(role => ['SELECT', 'INSERT', 'UPDATE'].map(op => role + ':' + op));

export function compareSnapshots(source, restored) {
  const errors = new Set();
  for (const snapshot of [source, restored]) {
    if (snapshot?.version !== 1) errors.add('snapshot:version');
    if (snapshot?.quotaServiceOnly !== true) errors.add('gateway:rpc-grants');
    for (const name of tables) {
      const row = snapshot?.tables?.[name];
      if (!count(row?.rows) || !count(row?.policies) || row?.filtered !== false)
        errors.add(name + ':incomplete');
      if (!/^[a-f0-9]{64}$/.test(row?.policyDigest ?? '')) errors.add(name + ':policy-report');
      if (row?.rls !== true) errors.add(name + ':rls');
      if (!privileges.every(k => typeof row?.grants?.[k] === 'boolean')
          || typeof row?.anonDelete !== 'boolean' || typeof row?.userDelete !== 'boolean')
        errors.add(name + ':missing-grants');
      if (name === 'public.telegram_otp_send_limits' || name === 'public.listing_removals') {
        if (row?.anonDelete || row?.userDelete || privileges.some(k => row?.grants?.[k]))
          errors.add(name + ':direct-access');
      }
      if (name === 'public.site_messages' &&
          (row?.anonDelete || row?.userDelete || row?.grants?.['authenticated:INSERT'] ||
           privileges.some(k => k.startsWith('anon:') && row?.grants?.[k])))
        errors.add(name + ':direct-access');
    }
    for (const name of buckets) {
      const bucket = snapshot?.buckets?.[name];
      if (!count(bucket?.files) || typeof bucket?.public !== 'boolean') errors.add(name + ':missing');
      if (name === 'property-submission-photos' && bucket?.public !== false)
        errors.add(name + ':privacy');
    }
  }
  for (const name of tables) {
    const a = source?.tables?.[name], b = restored?.tables?.[name];
    if (['rows', 'policies', 'policyDigest', 'rls', 'anonDelete', 'userDelete'].some(k => a?.[k] !== b?.[k]) ||
        privileges.some(k => a?.grants?.[k] !== b?.grants?.[k])) errors.add(name + ':changed');
  }
  for (const name of buckets) {
    const a = source?.buckets?.[name], b = restored?.buckets?.[name];
    if (a?.files !== b?.files || a?.public !== b?.public) errors.add(name + ':changed');
  }
  return [...errors];
}

// Files are enumerated by the adapter, not by paths supplied in the report.
export function compareBucket(countExpected, before, after) {
  if (!count(countExpected) || before.size !== countExpected || after.size !== countExpected) return false;
  for (const [name, file] of before) {
    const copy = after.get(name);
    if (!copy || !file.bytes || !file.digest || !file.identity || !copy.identity ||
        file.identity === copy.identity || file.bytes !== copy.bytes || file.digest !== copy.digest)
      return false;
  }
  return true;
}
