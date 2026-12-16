const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { stripTypeScriptTypes } = require('node:module');
const vm = require('node:vm');

test('guest signup validates requests before writing to Supabase', async () => {
  const origin = 'https://signup.example';
  const env = { WAITLIST_ORIGIN: origin, SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'test' };
  let handler;
  const writes = [];
  let accepted = true;
  vm.runInNewContext(stripTypeScriptTypes(readFileSync('supabase/functions/email-waitlist/index.ts', 'utf8')), {
    Deno: { env: { get: name => env[name] }, serve: fn => { handler = fn; } },
    Response, URL, TextDecoder, AbortSignal,
    fetch: async (_, options) => { writes.push(JSON.parse(options.body)); return { ok: true, json: async () => accepted }; },
  });
  const submit = async (body, headers = {}, method = 'POST') =>
    (await handler(new Request(origin, { method, body, headers: {
      Origin: origin, 'Content-Type': 'application/json', ...headers,
    }}))).status;
  const valid = JSON.stringify({ email: ' Test@Example.com ', role: 'admin' });
  assert.equal(await submit(undefined, {}, 'OPTIONS'), 204);
  assert.equal(await submit(valid, { Origin: 'https://other.example' }), 403);
  assert.equal(await submit(valid, { 'Content-Type': 'text/plain' }), 415);
  assert.equal(await submit('{'), 400);
  assert.equal(await submit('{"email":"invalid"}'), 400);
  assert.equal(await submit(valid + ' '.repeat(2048)), 413);
  assert.equal(await submit(valid, { 'Content-Length': '2049' }), 413);
  assert.equal(writes.length, 0);
  assert.equal(await submit(valid), 204);
  assert.deepEqual(writes, [{ p_email: 'test@example.com' }]);
  accepted = false;
  assert.equal(await submit(valid), 429);
  accepted = null;
  assert.equal(await submit(valid), 502);
});

test('studio restricts SDK loading to the pinned bundle with integrity protection', () => {
  const account = readFileSync('src/account.js', 'utf8');
  const url = account.match(/script\.src = '([^']+)'/)[1];
  const headers = readFileSync('_headers', 'utf8');
  assert.equal(headers.split("script-src 'self' ")[1].split(';')[0], url);
  assert.match(account, /script\.integrity = 'sha384-[A-Za-z0-9+/]{64}'/);
  assert.match(account, /script\.crossOrigin = 'anonymous'/);
  const waitlist = readFileSync('waitlist/_headers', 'utf8');
  const endpoint = readFileSync('waitlist/signup.js', 'utf8').match(/endpoint = '([^']+)'/)[1];
  assert.ok(waitlist.includes('connect-src ' + new URL(endpoint).origin + ';'));
  assert.ok(waitlist.includes("form-action 'none'"));
  for (const policy of [headers, waitlist]) {
    assert.ok(policy.includes("object-src 'none'"));
    assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
  }
});

test('closet accepts web links without embedded login details and rejects active URL schemes', () => {
  const context = vm.createContext({ URL });
  vm.runInContext(readFileSync('src/closet.js', 'utf8'), context);
  assert.equal(context.closetProductUrl('https://shop.example/product'), 'https://shop.example/product');
  for (const url of ['javascript:void(0)', 'data:text/html,example', 'https://name:pass@shop.example/']) {
    assert.equal(context.closetProductUrl(url), '');
  }
});
