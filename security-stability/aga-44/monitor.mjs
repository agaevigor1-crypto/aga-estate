// One tick on a host independent of the Publisher. No network, timers or credentials here.
const reasons = new Set(['site', 'telemetry', 'bot', 'late', 'uncertain', 'failed']);
const statuses = new Set(['pending', 'rejected', 'publishing', 'published', 'publish_uncertain', 'failed']);
const validRef = value => typeof value === 'string' && /^[a-f0-9]{16,64}$/.test(value);
const timestamp = (n, now) => Number.isSafeInteger(n) && n > 0 && n <= now;
const deliveryKey = key => key.startsWith('delivery:') && validRef(key.slice(9));

export function evaluate({ now, siteOK, report, previous = {}, staleMs, lateMs }) {
  if (![now, staleMs, lateMs].every(n => Number.isSafeInteger(n) && n > 0) ||
      typeof siteOK !== 'boolean' || !previous || typeof previous !== 'object' || Array.isArray(previous))
    throw new Error('invalid input');
  for (const [key, reason] of Object.entries(previous)) {
    if (!reasons.has(reason) || !(deliveryKey(key) || ['bot', 'telemetry', 'site'].includes(key)))
      throw new Error('invalid prior state');
  }
  const active = {};
  if (!siteOK) active.site = 'site';

  let complete = report?.version === 1 && timestamp(report.observedAt, now) &&
    now - report.observedAt <= staleMs && report.complete === true &&
    Array.isArray(report.deliveries) && timestamp(report.polledAt, report.observedAt);
  const delivery = {};
  const seen = new Set();
  if (complete) {
    for (const item of report.deliveries) {
      if (!validRef(item?.ref) || seen.has(item.ref) || !statuses.has(item.state) ||
          (['publishing', 'published'].includes(item.state) && !timestamp(item.startedAt, report.observedAt))) {
        complete = false;
        break;
      }
      seen.add(item.ref);
      const key = 'delivery:' + item.ref;
      if (item.resolved === true) continue;
      if (item.state === 'publish_uncertain') delivery[key] = 'uncertain';
      else if (item.state === 'failed') delivery[key] = 'failed';
      else if (['publishing', 'published'].includes(item.state) &&
               !(item.state === 'published' && item.channelConfirmed === true) &&
               now - item.startedAt >= lateMs) delivery[key] = 'late';
      // A missing acknowledgement must not clear an earlier alert.
      if (previous[key] && !delivery[key] &&
          !(item.state === 'published' && item.channelConfirmed === true) && item.resolved !== true)
        delivery[key] = previous[key];
    }
  }
  if (!complete) active.telemetry = 'telemetry';
  else {
    if (now - report.polledAt > staleMs) active.bot = 'bot';
    Object.assign(active, delivery);
  }
  for (const [key, value] of Object.entries(previous)) {
    // Losing the source or a queue record is not evidence of recovery.
    if ((!complete && key === 'bot') ||
        (deliveryKey(key) && (!complete || !seen.has(key.slice(9))))) active[key] = value;
  }
  const events = [];
  for (const [key, reason] of Object.entries(active))
    if (previous[key] !== reason) events.push({ key, reason, kind: 'problem' });
  for (const [key, reason] of Object.entries(previous))
    if (!active[key]) events.push({ key, reason, kind: 'recovered' });
  return { active, events };
}

const labels = {
  site: 'сайт не прошёл проверку доступности',
  telemetry: 'нет свежего полного отчёта Publisher',
  bot: 'бот давно не получал успешный ответ Telegram',
  late: 'нет подтверждения публикации в канале',
  uncertain: 'результат отправки неизвестен, проверьте канал до повтора',
  failed: 'публикация не состоялась'
};

export function summary(events) {
  const counts = new Map();
  for (const { reason, kind } of events) {
    if (!reasons.has(reason) || !['problem', 'recovered'].includes(kind)) throw new Error('invalid event');
    const text = (kind === 'problem' ? 'Проблема — ' : 'Закрыто предупреждение — ') + labels[reason];
    counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  return Array.from(counts, ([text, n]) => text + (n > 1 ? ' (' + n + ')' : '')).join('\n');
}
