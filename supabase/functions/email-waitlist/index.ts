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

  if (!siteOrigin || origin !== siteOrigin) return reply(403);
  if (request.method === 'OPTIONS') return reply(204);
  if (request.method !== 'POST') return reply(405);
  if (!projectUrl || !serviceKey) return reply(503);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415);

  const payload = await request.json().catch(() => null);
  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const validEmail = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
  if (email.length > 254 || !validEmail.test(email)) return reply(400);

  try {
    const table = new URL('/rest/v1/email_waitlist', projectUrl);
    const insert = await fetch(table, {
      method: 'POST',
      headers: { ...databaseHeaders, Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(4000),
    });
    if (!insert.ok) throw new Error('Could not save signup');

    return reply(204);
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Waitlist signup failed');
    return reply(502);
  }
});
