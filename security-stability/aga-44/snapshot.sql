-- AGA-44. Run against two isolated databases with the same role and no concurrent writers.
-- One consistent read. Only aggregate data, permission flags and policy counts leave PostgreSQL.
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = pg_catalog;

WITH totals(rel, n) AS (
  VALUES
    ('public.properties', (SELECT count(*) FROM public.properties)),
    ('public.property_images', (SELECT count(*) FROM public.property_images)),
    ('public.property_submissions', (SELECT count(*) FROM public.property_submissions)),
    ('public.property_comments', (SELECT count(*) FROM public.property_comments)),
    ('public.property_favorites', (SELECT count(*) FROM public.property_favorites)),
    ('public.catalog_banners', (SELECT count(*) FROM public.catalog_banners)),
    ('public.site_messages', (SELECT count(*) FROM public.site_messages)),
    ('public.listing_removals', (SELECT count(*) FROM public.listing_removals)),
    ('public.telegram_otp_send_limits', (SELECT count(*) FROM public.telegram_otp_send_limits)),
    ('storage.objects', (SELECT count(*) FROM storage.objects))
),
inventory AS (
  SELECT jsonb_object_agg(t.rel, jsonb_build_object(
    'rows', t.n, 'rls', c.relrowsecurity, 'filtered', row_security_active(c.oid),
    'policies', (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid),
    'policyDigest', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(
      policyname, permissive, roles, cmd, qual, with_check) ORDER BY policyname)::text, '[]'), 'UTF8')), 'hex')
      FROM pg_policies pol WHERE pol.schemaname = split_part(t.rel, '.', 1)
        AND pol.tablename = split_part(t.rel, '.', 2)),
    'grants', (SELECT jsonb_object_agg(r.role_name || ':' || a.action,
        has_any_column_privilege(r.role_name, c.oid, a.action))
      FROM (VALUES ('anon'::text), ('authenticated')) r(role_name)
      CROSS JOIN (VALUES ('SELECT'::text), ('INSERT'), ('UPDATE')) a(action)),
    'anonDelete', has_table_privilege('anon', c.oid, 'DELETE'),
    'userDelete', has_table_privilege('authenticated', c.oid, 'DELETE')
  )) AS data FROM totals t JOIN pg_class c ON c.oid = t.rel::regclass
),
buckets AS (
  SELECT jsonb_object_agg(b.id, jsonb_build_object(
    'public', b.public, 'files', (SELECT count(*) FROM storage.objects o WHERE o.bucket_id = b.id)
  )) AS data FROM storage.buckets b WHERE b.id IN ('property-photos', 'property-submission-photos', 'catalog-banners')
),
quota AS (
  SELECT p.oid FROM pg_proc p
  WHERE p.oid = 'public.reserve_telegram_otp_send(text)'::regprocedure
)
SELECT jsonb_build_object(
  'version', 1, 'tables', inventory.data, 'buckets', buckets.data,
  'quotaServiceOnly', (
    SELECT has_function_privilege('service_role', oid, 'EXECUTE')
       AND NOT has_function_privilege('anon', oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', oid, 'EXECUTE')
    FROM quota
  )
) FROM inventory CROSS JOIN buckets;
ROLLBACK;
