const projectUrl = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const siteOrigin = Deno.env.get('WAITLIST_ORIGIN');

const databaseHeaders = {
  apikey: serviceKey ?? '',
  Authorization: `Bearer ${serviceKey ?? ''}`,
  'Content-Type': 'application/json',
};

Deno.serve(async request => {
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Origin': siteOrigin ?? '',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
  const reply = (status: number) => new Response(null, { status, headers });

  if (!siteOrigin || siteOrigin === 'null' || siteOrigin === '*' || origin !== siteOrigin) return reply(403);
  if (request.method === 'OPTIONS') return reply(204);
  if (request.method !== 'POST') return reply(405);
  if (!projectUrl || !serviceKey) return reply(503);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415);

  if (!request.body) return reply(400);
  const limit = 2048;
  if (Number(request.headers.get('Content-Length')) > limit) return reply(413);
  const reader = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  let payload;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > limit) {
        await reader.cancel().catch(() => {});
        return reply(413);
      }
      bytes.set(value, length);
      length += value.length;
    }
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
  } catch {
    return reply(400);
  } finally {
    reader.releaseLock();
  }
  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const validEmail = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
  if (email.length > 254 || !validEmail.test(email)) return reply(400);

  try {
    const table = new URL('/rest/v1/rpc/submit_waitlist', projectUrl);
    const insert = await fetch(table, {
      method: 'POST',
      headers: databaseHeaders,
      body: JSON.stringify({ p_email: email }),
      signal: AbortSignal.timeout(4000),
    });
    if (!insert.ok) throw new Error('Could not save signup');

    const accepted = await insert.json();
    if (accepted === false) return new Response(null, { status: 429, headers: { ...headers, 'Retry-After': '60' } });
    if (accepted !== true) return reply(502);
    return reply(204);
  } catch {
    console.error('Waitlist signup failed');
    return reply(502);
  }
});
