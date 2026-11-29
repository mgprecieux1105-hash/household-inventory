// Tests de sécurité et d'isolation des foyers (migration 0001).
// Exécutés par scripts/db-test.sh sur un PostgreSQL local.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

async function createUser(email, displayName) {
  const { rows } = await pool.query(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [email, JSON.stringify(displayName ? { display_name: displayName } : {})],
  );
  return { id: rows[0].id, email };
}

/** Exécute fn dans une transaction avec le rôle et les claims JWT d'un utilisateur. */
async function as(user, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    if (user) {
      await client.query('set local role authenticated');
      await client.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub: user.id, email: user.email, role: 'authenticated' }),
      ]);
    } else {
      await client.query('set local role anon');
    }
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

const rpc = (user, sql, params) => as(user, (c) => c.query(sql, params));
const DENIED = (e) => e.code === '42501';

let alice, bob, carol, dave, aliceHome, carolHome;

before(async () => {
  const suffix = Date.now();
  alice = await createUser(`alice.${suffix}@test.fr`, 'Alice');
  bob = await createUser(`bob.${suffix}@test.fr`);
  carol = await createUser(`carol.${suffix}@test.fr`, 'Carol');
  dave = await createUser(`dave.${suffix}@test.fr`, 'Dave');
  aliceHome = (await rpc(alice, `select public.create_household($1) as id`, ['Maison Alice'])).rows[0].id;
  carolHome = (await rpc(carol, `select public.create_household($1) as id`, ['Maison Carol'])).rows[0].id;
});

after(() => pool.end());

test('la RLS est activée sur toutes les tables du schéma public', async () => {
  const { rows } = await pool.query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(rows, [], `tables sans RLS : ${rows.map((r) => r.relname).join(', ')}`);
});

test('un profil est créé automatiquement à l’inscription', async () => {
  const { rows } = await pool.query(`select display_name from public.profiles where id = $1`, [bob.id]);
  assert.equal(rows[0].display_name, bob.email.split('@')[0]);
});

test('créer un foyer rend le créateur propriétaire et journalise l’action', async () => {
  const { rows } = await rpc(alice, `select role_key from public.household_members where household_id = $1`, [aliceHome]);
  assert.deepEqual(rows, [{ role_key: 'owner' }]);
  const audit = await rpc(alice, `select action from public.audit_logs where household_id = $1`, [aliceHome]);
  assert.ok(audit.rows.some((r) => r.action === 'household.created'));
});

test('isolation : un utilisateur ne voit aucune donnée d’un autre foyer', async () => {
  for (const table of ['households', 'household_members', 'household_invitations', 'audit_logs']) {
    const col = table === 'households' ? 'id' : 'household_id';
    const { rows } = await rpc(carol, `select * from public.${table} where ${col} = $1`, [aliceHome]);
    assert.equal(rows.length, 0, `fuite via ${table}`);
  }
  const own = await rpc(alice, `select id from public.households`);
  assert.deepEqual(own.rows.map((r) => r.id), [aliceHome]);
});

test('isolation : impossible de modifier le foyer d’un autre', async () => {
  const { rowCount } = await rpc(carol, `update public.households set name = 'piraté' where id = $1`, [aliceHome]);
  assert.equal(rowCount, 0);
  const { rows } = await pool.query(`select name from public.households where id = $1`, [aliceHome]);
  assert.equal(rows[0].name, 'Maison Alice');
});

test('écriture directe interdite sur les tables d’appartenance et d’audit', async () => {
  await assert.rejects(
    rpc(carol, `insert into public.household_members (household_id, user_id, role_key) values ($1, $2, 'owner')`, [aliceHome, carol.id]),
    DENIED,
  );
  await assert.rejects(rpc(alice, `update public.household_members set role_key = 'viewer'`), DENIED);
  await assert.rejects(rpc(alice, `delete from public.audit_logs`), DENIED);
  await assert.rejects(rpc(alice, `update public.households set owner_id = $1 where id = $2`, [carol.id, aliceHome]), DENIED);
});

test('le journal d’audit est immuable, même pour le propriétaire de la base', async () => {
  await assert.rejects(pool.query(`update public.audit_logs set action = 'x.y'`), /ajout seul/);
  await assert.rejects(pool.query(`delete from public.audit_logs`), /ajout seul/);
});

test('un anonyme ne peut ni lire ni appeler les fonctions', async () => {
  await assert.rejects(rpc(null, `select * from public.households`), DENIED);
  await assert.rejects(rpc(null, `select public.create_household('x')`), DENIED);
});

test('un non-membre ne peut pas inviter dans un foyer', async () => {
  await assert.rejects(
    rpc(carol, `select public.create_invitation($1, $2, 'member')`, [aliceHome, carol.email]),
    DENIED,
  );
});

test('invitation : mauvaise adresse refusée, bonne adresse acceptée une seule fois', async () => {
  const token = (await rpc(alice, `select public.create_invitation($1, $2, 'member') as t`, [aliceHome, bob.email])).rows[0].t;
  assert.match(token, /^[0-9a-f]{48}$/);

  const stored = await pool.query(`select token_hash from public.household_invitations where household_id = $1`, [aliceHome]);
  assert.ok(stored.rows.every((r) => r.token_hash !== token), 'le jeton ne doit pas être stocké en clair');

  await assert.rejects(rpc(carol, `select public.accept_invitation($1)`, [token]), DENIED);
  const joined = (await rpc(bob, `select public.accept_invitation($1) as h`, [token])).rows[0].h;
  assert.equal(joined, aliceHome);
  await assert.rejects(rpc(bob, `select public.accept_invitation($1)`, [token]), DENIED);

  const seen = await rpc(bob, `select id from public.households where id = $1`, [aliceHome]);
  assert.equal(seen.rows.length, 1);
});

test('invitation expirée refusée', async () => {
  const token = (await rpc(alice, `select public.create_invitation($1, $2, 'viewer') as t`, [aliceHome, dave.email])).rows[0].t;
  await pool.query(`update public.household_invitations set expires_at = now() - interval '1 minute' where email = $1`, [dave.email]);
  await assert.rejects(rpc(dave, `select public.accept_invitation($1)`, [token]), DENIED);
});

test('un membre ne peut ni inviter, ni changer les réglages, ni lire l’audit', async () => {
  await assert.rejects(rpc(bob, `select public.create_invitation($1, $2, 'viewer')`, [aliceHome, 'x@test.fr']), DENIED);
  const upd = await rpc(bob, `update public.households set name = 'x' where id = $1`, [aliceHome]);
  assert.equal(upd.rowCount, 0);
  const audit = await rpc(bob, `select * from public.audit_logs where household_id = $1`, [aliceHome]);
  assert.equal(audit.rows.length, 0);
});

test('personne ne peut élever ses propres privilèges', async () => {
  await assert.rejects(rpc(bob, `select public.change_member_role($1, $2, 'admin')`, [aliceHome, bob.id]), DENIED);
  await assert.rejects(rpc(alice, `select public.change_member_role($1, $2, 'owner')`, [aliceHome, bob.id]), (e) => e.code === '22023');
});

test('un administrateur ne peut pas créer d’autre administrateur ni toucher au propriétaire', async () => {
  await rpc(alice, `select public.change_member_role($1, $2, 'admin')`, [aliceHome, bob.id]);
  await assert.rejects(rpc(bob, `select public.create_invitation($1, $2, 'admin')`, [aliceHome, 'y@test.fr']), DENIED);
  await assert.rejects(rpc(bob, `select public.remove_member($1, $2)`, [aliceHome, alice.id]), DENIED);
  await assert.rejects(rpc(bob, `select public.change_member_role($1, $2, 'viewer')`, [aliceHome, alice.id]), DENIED);
  // Mais il peut inviter un membre simple.
  const t = await rpc(bob, `select public.create_invitation($1, $2, 'member') as t`, [aliceHome, 'z@test.fr']);
  assert.ok(t.rows[0].t);
});

test('un utilisateur sans foyer commun ne voit pas les profils des autres', async () => {
  const { rows } = await rpc(carol, `select id from public.profiles`);
  assert.deepEqual(rows.map((r) => r.id), [carol.id]);
  const co = await rpc(bob, `select id from public.profiles where id = $1`, [alice.id]);
  assert.equal(co.rows.length, 1);
});

test('transfert de propriété : seul le propriétaire, vers un membre actif', async () => {
  await assert.rejects(rpc(bob, `select public.transfer_ownership($1, $2)`, [aliceHome, bob.id]), DENIED);
  await assert.rejects(rpc(alice, `select public.transfer_ownership($1, $2)`, [aliceHome, carol.id]), (e) => e.code === '22023');
  await rpc(alice, `select public.transfer_ownership($1, $2)`, [aliceHome, bob.id]);
  const { rows } = await pool.query(
    `select user_id, role_key from public.household_members where household_id = $1 and status = 'active' order by role_key`,
    [aliceHome],
  );
  assert.deepEqual(rows, [
    { user_id: alice.id, role_key: 'admin' },
    { user_id: bob.id, role_key: 'owner' },
  ]);
});

test('un membre peut quitter le foyer, puis n’y a plus accès', async () => {
  await rpc(alice, `select public.remove_member($1, $2)`, [aliceHome, alice.id]);
  const { rows } = await rpc(alice, `select id from public.households where id = $1`, [aliceHome]);
  assert.equal(rows.length, 0);
});

test('isolation conservée pour le second foyer', async () => {
  const { rows } = await rpc(bob, `select id from public.households where id = $1`, [carolHome]);
  assert.equal(rows.length, 0);
});
