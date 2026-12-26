// One scheduled check. No production calls unless explicitly started with --notify.
import { open, readFile, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { evaluate, summary } from './monitor.mjs';

async function probe() {
  try {
    const response = await fetch('https://www.agaestate.uz/', {
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000)
    });
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html')) return false;
    const html = await response.text();
    return /A\.G\.A\.?\s*Estate/i.test(html) && html.includes('/catalog') && !html.includes('id="__next_error__"');
  } catch { return false; }
}

async function privateAlert(events) {
  const token = process.env.AGA_ALERT_BOT_TOKEN;
  const chat = process.env.AGA_ALERT_OWNER_ID;
  if (!/^\d+:[\w-]+$/.test(token ?? '') || !/^[1-9]\d{1,15}$/.test(chat ?? ''))
    throw new Error('configuration');
  const result = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: 'A.G.A Estate\n' + summary(events) })
  });
  if (!result.ok) throw new Error('alert transport');
  const data = await result.json();
  if (data.ok !== true || data.result?.chat?.type !== 'private' ||
      String(data.result?.chat?.id) !== chat || !data.result?.message_id)
    throw new Error('alert acknowledgement');
}

async function loadReport(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch { return null; }
}

async function main() {
  const [mode, path, stateDir, ...extra] = process.argv.slice(2);
  if (!path || !['--notify', '--dry-run'].includes(mode) || !stateDir || extra.length)
    throw new Error('usage');
  const notify = mode === '--notify';
  const statePath = stateDir + (notify ? '/alerts.json' : '/simulation.json');
  let previous;
  try { previous = JSON.parse(await readFile(statePath, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; previous = {}; }
  const siteOK = notify ? await probe() : process.env.AGA_SIMULATE_SITE_DOWN !== '1';
  const report = await loadReport(path);
  const now = Date.now();
  const { active, events } = evaluate({
    now, siteOK, report, previous,
    staleMs: Number(process.env.AGA_HEARTBEAT_MS),
    lateMs: Number(process.env.AGA_DELIVERY_MS)
  });
  if (events.length) {
    const at = new Date(now).toISOString();
    for (const event of events) {
      const source = event.reason === 'site' ? 'site' : event.key.startsWith('delivery:') ? 'channel' : 'bot';
      console.log(JSON.stringify({ at, source, kind: event.kind, reason: event.reason, simulation: !notify }));
    }
    const tmp = statePath + '.' + randomUUID();
    const file = await open(tmp, 'wx', 0o600);
    try {
      await file.writeFile(JSON.stringify(active));
      await file.sync();
    } finally { await file.close(); }
    // Leave prior alert state intact if Telegram does not acknowledge the private message.
    try {
      if (notify) await privateAlert(events);
      await rename(tmp, statePath);
    } finally {
      await unlink(tmp).catch(() => {});
    }
  }
  console.log(JSON.stringify({ simulation: !notify, active: Object.keys(active).length, changes: events.length }));
}

try { await main(); }
catch {
  // Avoid reporting request URLs, credentials, paths or raw upstream errors.
  console.error('AGA_MONITOR_ERROR: check configuration, state directory and alert transport');
  process.exitCode = 2;
}
