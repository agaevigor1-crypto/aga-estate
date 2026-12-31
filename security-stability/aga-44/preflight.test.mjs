import test from 'node:test';
import assert from 'node:assert/strict';
import { scan } from './preflight.mjs';

function sample() {
  return {
    migrations: ['20261211_one.sql', '20261212_two.sql'],
    telegram: 'client.auth.signInWithOtp({options:{captchaToken}});',
    account: 'client.auth.signUp({options:{captchaToken}}); client.auth.signInWithPassword({options:{captchaToken}}); client.auth.resetPasswordForEmail(email,{captchaToken});',
    hook: 'await verifyHookSignature(); await reserveSend(); https://gatewayapi.telegram.org/sendVerificationMessage'
  };
}

test('review is per call, including repeated requests', () => {
  assert.equal(scan(sample()).length, 0);
  const s = sample();
  s.telegram += 'client.auth.signInWithOtp({});';
  s.account = s.account.replace('captchaToken', 'other');
  assert.equal(scan(s).length, 2);
});
test('duplicate versions, missing hook or missing checkout block the scan', () => {
  const s = sample();
  s.migrations.push('20261211_other.sql');
  s.hook = '';
  assert.ok(scan(s).includes('CHECK_HISTORY_20261211_x2'));
  assert.ok(scan(s).includes('CHECK_HOOK_ORDER'));
  s.migrations = [];
  assert.ok(scan(s).includes('NO_MIGRATIONS'));
});
