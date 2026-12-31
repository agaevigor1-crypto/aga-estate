import { readFile, readdir } from 'node:fs/promises';
import { scan } from './preflight.mjs';

const site = new URL('../../site/', import.meta.url);
const read = path => readFile(new URL(path, site), 'utf8');
try {
  const stops = scan({
    migrations: (await readdir(new URL('supabase/migrations/', site))).filter(s => s.endsWith('.sql')),
    telegram: await read('app/account/TelegramAuth.tsx'),
    account: await read('app/account/AccountClient.tsx'),
    hook: await read('supabase/functions/telegram-sms-hook/index.ts'),
  });
  for (const stop of stops) console.error('REVIEW', stop);
  console.log('Static checks only. Confirm CAPTCHA, balance caps, permissions and restore on the isolated target.');
  process.exitCode = stops.length ? 1 : 0;
} catch {
  console.error('STOP: source snapshot incomplete');
  process.exitCode = 2;
}
