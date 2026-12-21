import { createHash } from 'node:crypto';

const maxPhotoBytes = 10 * 1024 * 1024;
const bucket = '/storage/v1/object/property-photos';

export class SiteError extends Error {}

export function siteConfig(env = process.env) {
  const project = env.PUBLISHER_SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = env.PUBLISHER_SUPABASE_KEY?.trim();
  const email = env.PUBLISHER_SITE_EMAIL?.trim();
  const password = env.PUBLISHER_SITE_PASSWORD;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(project) || !key || !email || !password) return null;
  if (!key.startsWith('sb_publishable_')) {
    // Older Supabase projects use a public JWT for the anon role.
    try {
      const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
      if (payload.role !== 'anon') return null;
    } catch { return null; }
  }
  return {project, key, email, password};
}

async function request(url, options, stage) {
  let response;
  try {
    response = await fetch(url, {...options, redirect: 'error', signal: AbortSignal.timeout(30000)});
  } catch {
    throw new SiteError('Нет ответа на этапе «' + stage + '».');
  }
  if (!response.ok) {
    throw new SiteError('Ошибка на этапе «' + stage + '» (HTTP ' + response.status + ').');
  }
  return response;
}

async function photoBytes(fileId, api, token) {
  const file = await api('getFile', {file_id: fileId});
  if (!/^photos\/[A-Za-z0-9_.-]+\.jpe?g$/i.test(file.file_path) || file.file_size > maxPhotoBytes) {
    throw new SiteError('Нужно фото Telegram в формате JPEG до 10 МБ.');
  }
  const response = await request('https://api.telegram.org/file/bot' + token + '/' + file.file_path,
    {}, 'получение фото');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > maxPhotoBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new SiteError('Не удалось прочитать фото Telegram.');
  }
  return bytes;
}

function jsonBody(body) {
  return {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)};
}

// Use the same moderator login and atomic RPC as /admin/bulk-import.
export function moderatorClient(config) {
  const {project, key, email, password} = config;
  let accessToken;
  let validUntil = 0;
  const call = (path, options, stage) => request(project + path, {
    ...options, headers: {...options.headers, apikey:key, Authorization:'Bearer ' + accessToken},
  }, stage);

  async function authorize() {
    if (Date.now() >= validUntil) {
      const payload = jsonBody({email, password});
      payload.headers.apikey = key;
      const response = await request(project + '/auth/v1/token?grant_type=password', payload, 'вход модератора');
      const session = await response.json();
      if (!session.access_token) throw new SiteError('Проверьте вход модератора.');
      accessToken = session.access_token;
      validUntil = Date.now() + Math.max(0, Number(session.expires_in) - 60) * 1000;
    }
    // Check the current server-assigned role even for a cached session.
    const response = await call('/auth/v1/user', {}, 'проверка прав').catch(error => {
      validUntil = 0;
      throw error;
    });
    const user = await response.json();
    if (!user.id || user.app_metadata?.aga_moderator !== true) {
      validUntil = 0;
      throw new SiteError('Аккаунту сайта нужна роль модератора.');
    }
  }

  return {authorize, call};
}

export function createSitePublisher({config, api, token}) {
  if (!config) return null;
  const {authorize, call} = moderatorClient(config);

  async function isPublished(id, count) {
    const path = '/rest/v1/properties?id=eq.' + id + '&select=id,is_published,property_images(storage_path,sort_order)';
    const result = await call(path, {cache:'no-store'}, 'проверка карточки');
    const rows = await result.json();
    if (Array.isArray(rows) && rows.length === 0) return false;
    const row = rows[0];
    if (row?.id !== id || !row.is_published || row.property_images?.length !== count) {
      throw new SiteError('Карточка уже существует, проверьте статус и фотографии в кабинете.');
    }
    return true;
  }

  return async function publish({id, listing, photos}) {
    if (!photos.length || photos.length > 10) throw new SiteError('Требуется от 1 до 10 фото.');
    await authorize();
    if (await isPublished(id, photos.length)) return;
    const paths = [];
    try {
      for (const [index, fileId] of photos.entries()) {
        const image = await photoBytes(fileId, api, token);
        const digest = createHash('sha256').update(image).digest('hex');
        const path = id + '/bulk-' + index + '-' + digest + '.jpg';
        await call(bucket + '/' + path, {
          method:'POST', headers:{'Content-Type':'image/jpeg', 'x-upsert':'true'}, body:image,
        }, 'загрузка фото ' + (index + 1));
        paths.push(path);
      }
    } catch (error) {
      // No RPC has run on this attempt. Keep files if a prior attempt might have succeeded.
      if (paths.length && !(await isPublished(id, photos.length))) {
        await call(bucket, {...jsonBody({prefixes:paths}), method:'DELETE'}, 'очистка незавершённой загрузки')
          .catch(() => console.error('Site photo cleanup failed for', id));
      }
      throw error;
    }
    // A timeout here can mean the transaction committed. Never delete images on that path.
    await call('/rest/v1/rpc/publish_bulk_listing_with_phone',
      jsonBody({listing_id:id, listing, photo_paths:paths}), 'публикация');
    if (!await isPublished(id, photos.length)) {
      throw new SiteError('Сайт пока не подтвердил карточку.');
    }
  };
}
