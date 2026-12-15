const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/account.js'), 'utf8');
function setup({ embedded = false, href = 'http://127.0.0.1:3000/#account', oauthError = null, user = null } = {}) {
  const calls = [], writes = [], clients = [];
  const client = { auth: {
    onAuthStateChange() {},
    getSession: async () => ({ data: { session: user ? { user } : null }, error: null }),
    signInWithOAuth: async options => { calls.push(options); return { data: {}, error: oauthError }; },
  } };
  const window = { supabase: { createClient: (...args) => { clients.push(args); return client; } } };
  window.parent = embedded ? {} : window;
  const c = vm.createContext({
    URL, URLSearchParams, window, location: new URL(href),
    history: { replaceState: (...args) => writes.push(String(args[2])) },
    accountConfig: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test', googleEnabled: true, emailEnabled: false },
    main: { querySelector: () => null },
    createBackupStore: () => ({ read: async () => null }), setTimeout,
  });
  vm.runInContext(source, c);
  return { c, calls, writes, clients };
}
test('Google-only sign-in hides magic-link forms', () => {
  const { c } = setup();
  vm.runInContext('accountReady=true', c);
  const html = vm.runInContext('accountPanel()', c);
  assert.match(html, /Continue with Google/);
  assert.doesNotMatch(html, /data-account-form="email"|copy the link|data-account-form="code"/);
});
test('Google OAuth uses the account callback and account chooser', async () => {
  const { c, calls, clients } = setup();
  await vm.runInContext('connectAccount();', c);
  await vm.runInContext("runAccountAction('google')", c);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].provider, 'google');
  assert.equal(calls[0].options.redirectTo, 'http://127.0.0.1:3000/?account_callback=1');
  assert.equal(calls[0].options.queryParams.prompt, 'select_account');
  assert.equal(clients[0][2].auth.flowType, 'pkce');
  assert.equal(clients[0][2].auth.persistSession, true);
  assert.equal(clients[0][2].auth.autoRefreshToken, true);
  assert.equal(clients[0][2].auth.detectSessionInUrl, true);
});
test('a disabled provider produces a useful error without suggesting email', async () => {
  const { c } = setup({ oauthError: { code: 'validation_failed' } });
  await vm.runInContext('connectAccount()', c);
  await vm.runInContext("runAccountAction('google')", c);
  const message = vm.runInContext('accountMessage', c);
  assert.match(message, /Google sign-in may still need to be enabled/);
  assert.doesNotMatch(message, /signing in with email/);
  assert.equal(vm.runInContext('accountLoading', c), false);
});
test('embedded accounts open a normal tab and cannot start iframe OAuth', async () => {
  const { c, calls } = setup({ embedded: true });
  await vm.runInContext('connectAccount()', c);
  const html = vm.runInContext('accountPanel()', c);
  assert.match(html, /target="_blank"/);
  assert.match(html, /http:\/\/127\.0\.0\.1:3000\/#account/);
  assert.doesNotMatch(html, /data-account-action="google"/);
  await vm.runInContext("runAccountAction('google')", c);
  assert.equal(calls.length, 0);
});
test('cancelled callback gives retry guidance and removes callback errors', async () => {
  const { c, writes } = setup({ href: 'http://127.0.0.1:3000/?account_callback=1#error=access_denied&error_description=untrusted-text' });
  await vm.runInContext('connectAccount()', c);
  assert.match(vm.runInContext('accountMessage', c), /cancelled/);
  assert.deepEqual(writes, ['http://127.0.0.1:3000/#account']);
});
test('successful callback keeps the session and cleans the authorization code', async () => {
  const { c, writes } = setup({ href: 'https://build-a-fit.netlify.app/?account_callback=1&code=one-use-code', user: { id: 'test-user', email: 'test@example.com' } });
  await vm.runInContext('connectAccount()', c);
  assert.equal(vm.runInContext('accountUser.id', c), 'test-user');
  assert.equal(vm.runInContext('accountReady', c), true);
  assert.equal(vm.runInContext('cloudBackup', c), null);
  assert.deepEqual(writes, ['https://build-a-fit.netlify.app/#account']);
});
