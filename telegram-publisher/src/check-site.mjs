import { moderatorClient, siteConfig, SiteError } from './site-publish.mjs';

try {
  const config = siteConfig();
  if (!config) throw new SiteError('Проверьте адрес проекта, публичный ключ и данные модератора.');
  const client = moderatorClient(config);
  await client.authorize();
  await client.call('/rest/v1/properties?select=id,is_published,property_images(storage_path,sort_order)&limit=0',
    {}, 'доступ к каталогу');
  console.log('Website moderator access verified.');
} catch (error) {
  console.error(error instanceof SiteError ? error.message : 'Cannot verify website access.');
  process.exitCode = 1;
}
