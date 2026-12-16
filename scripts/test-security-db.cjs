/* Run with @electric-sql/pglite installed in a temporary NODE_PATH.
   No network access or production database credentials are used. */
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function check() {
  const db = new PGlite();
  const exec = sql => db.exec(sql);
  const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
  const a = '00000000-0000-4000-8000-000000000001';
  const b = '00000000-0000-4000-8000-000000000002';
  try {
    await exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create function public.rls_auto_enable() returns boolean language sql security definer as $$ select true $$;
      create schema auth;
      create table auth.users(id uuid primary key);
      create table auth.sessions(id uuid, user_id uuid, created_at timestamptz);
      insert into auth.users values ('${a}'), ('${b}');
      create function auth.uid() returns uuid language sql as
        $$ select current_setting('test.uid',true)::uuid $$;
      create function auth.jwt() returns jsonb language sql as
        $$ select jsonb_build_object('session_id', current_setting('test.session', true)) $$;
      grant usage on schema auth to authenticated;
    `);
    for (const file of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) {
      await exec(fs.readFileSync('supabase/migrations/' + file, 'utf8'));
    }
    for (const role of ['anon', 'authenticated']) {
      await exec('set role ' + role);
      for (const sql of ['select rls_auto_enable()', 'select * from email_waitlist', 'select * from waitlist_limits',
        "select submit_waitlist('sample@example.com')"]) {
        await assert.rejects(exec(sql), { code: '42501' });
      }
      if (role === 'anon') {
        for (const table of ['closet_pieces', 'studio_backups']) {
          await assert.rejects(exec('select * from ' + table), { code: '42501' });
        }
      }
      await exec('reset role');
    }
    await exec(`set role authenticated; set test.uid = '${a}';
      insert into studio_backups(user_id,snapshot) values ('${a}','{"version":1}');
      insert into closet_pieces(id,name,url,category) values ('${b}','Top','https://example.org','tops');
      set test.uid = '${b}';`);
    for (const table of ['closet_pieces', 'studio_backups']) {
      assert.equal(await scalar('select count(*)::int from ' + table), 0);
    }
    await exec("delete from closet_pieces; update studio_backups set revision=2");
    await assert.rejects(exec("select delete_my_account('DELETE')"), { code: '42501' });
    await exec(`set test.uid = '${a}'`);
    assert.equal(await scalar('select revision from studio_backups'), 1);
    assert.equal(await scalar('select count(*)::int from closet_pieces'), 1);
    await exec(`reset role; insert into auth.sessions values ('${a}','${a}',now());
      set role authenticated; set test.session = '${a}'; select delete_my_account('DELETE'); reset role;`);
    assert.equal(await scalar('select id from auth.users'), b);
    await exec('set role service_role');
    const signup = i => scalar("select submit_waitlist('person" + i + "@example.org')");
    for (let i = 0; i < 5; i++) assert.equal(await signup(0), true);
    assert.equal(await signup(0), false);
    for (let i = 1; i <= 115; i++) assert.equal(await signup(i), true);
    assert.equal(await signup(116), false);
    await exec("reset role; update waitlist_limits set started_at = now() - interval '2 minutes'; set role service_role");
    assert.equal(await signup(0), true);
    assert.equal(await scalar('select count(*)::int from email_waitlist'), 116);
    console.log('Passed migrations, access isolation, deletion, quotas, expiry and deduplication');
  } finally {
    await db.close();
  }
}
check().catch(error => { console.error(error.message, error.code); process.exitCode = 1; });
