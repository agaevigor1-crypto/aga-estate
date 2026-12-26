// Offline triage only. A successful scan is not proof of deployed Auth/Storage settings.
export function scan({ migrations, telegram, account, hook }) {
  const stops = [];
  const versions = new Map();
  if (!migrations.length) stops.push('NO_MIGRATIONS');
  for (const name of migrations) {
    const match = /^(\d+)_.*\.sql$/.exec(name);
    if (!match) { stops.push('INVALID_MIGRATION_NAME'); continue; }
    const version = match[1];
    versions.set(version, (versions.get(version) ?? 0) + 1);
  }
  for (const [version, n] of [...versions].sort()) {
    if (n > 1) stops.push('CHECK_HISTORY_' + version + '_x' + n);
  }
  for (const [label, source, methods] of [
    ['TELEGRAM', telegram, ['signInWithOtp']],
    ['EMAIL', account, ['signUp', 'signInWithPassword', 'resetPasswordForEmail']]
  ]) {
    for (const method of methods) {
      const parts = source.split('.auth.' + method + '(').slice(1);
      if (!parts.length || parts.some(part => !/\bcaptchaToken\b/.test(part.split(';', 1)[0])))
        stops.push('CHECK_CAPTCHA_' + label + '_' + method);
    }
  }
  const order = ['await verifyHookSignature(', 'await reserveSend(', 'https://gatewayapi.telegram.org/sendVerificationMessage'];
  const offsets = order.map(s => hook.indexOf(s));
  if (offsets[0] < 0 || offsets[0] >= offsets[1] || offsets[1] >= offsets[2])
    stops.push('CHECK_HOOK_ORDER');
  return stops;
}
