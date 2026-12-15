// Tests de l'inventaire périodique, des statistiques et de la suppression de compte (migration 0003).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

async function createUser(email) {
  const { rows } = await pool.query(`insert into auth.users (email) values ($1) returning id`, [email]);
  return { id: rows[0].id, email };
}

async function as(user, sql, params) {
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
    const result = await client.query(sql, params);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

const one = async (user, sql, params) => (await as(user, sql, params)).rows[0];
const DENIED = (e) => e.code === '42501';
const INVALID = (e) => e.code === '22023';

const saveItem = (user, home, fields) =>
  one(
    user,
    `select public.save_item($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as id`,
    [home, fields.id ?? null, fields.name, fields.category ?? null, fields.location ?? null, fields.unit ?? null,
     fields.quantity ?? null, fields.minQuantity ?? null, fields.expiresOn ?? null, fields.notes ?? null],
  ).then((r) => r.id);

const qty = async (itemId) =>
  Number((await pool.query(`select quantity from public.items where id = $1`, [itemId])).rows[0].quantity);


let owner, admin, member, viewer, stranger, home, otherHome, rice, pasta;

async function addMember(user, household, role) {
  await pool.query(`insert into public.household_members (household_id, user_id, role_key) values ($1, $2, $3)`, [
    household, user.id, role,
  ]);
}

before(async () => {
  const s = Date.now();
  owner = await createUser(`inv-owner.${s}@test.fr`);
  admin = await createUser(`inv-admin.${s}@test.fr`);
  member = await createUser(`inv-member.${s}@test.fr`);
  viewer = await createUser(`inv-viewer.${s}@test.fr`);
  stranger = await createUser(`inv-stranger.${s}@test.fr`);
  home = (await one(owner, `select public.create_household('Inventaire') as id`)).id;
  otherHome = (await one(stranger, `select public.create_household('Autre') as id`)).id;
  await addMember(admin, home, 'admin');
  await addMember(member, home, 'member');
  await addMember(viewer, home, 'viewer');
  rice = await saveItem(owner, home, { name: 'Riz basmati', unit: 'paquet', quantity: 3, category: 'epicerie' });
  pasta = await saveItem(owner, home, { name: 'Pâtes', unit: 'paquet', quantity: 5, category: 'epicerie' });
});

after(() => pool.end());

test('la RLS est activée sur les tables d’inventaire', async () => {
  const { rows } = await pool.query(`select relname from pg_class where relname = any($1) and not relrowsecurity`, [
    ['inventory_sessions', 'inventory_counts'],
  ]);
  assert.deepEqual(rows, []);
});

test('inventaire : seuls propriétaire et admin le lancent, un seul à la fois', async () => {
  await assert.rejects(as(member, `select public.start_inventory($1)`, [home]), DENIED);
  await assert.rejects(as(stranger, `select public.start_inventory($1)`, [home]), DENIED);
  const id = (await one(admin, `select public.start_inventory($1) as id`, [home])).id;
  await assert.rejects(as(owner, `select public.start_inventory($1)`, [home]), (e) => e.code === '23505');
  const lines = await as(viewer, `select item_id, expected from public.inventory_counts where session_id = $1`, [id]);
  assert.equal(lines.rowCount, 2);
  const none = await as(stranger, `select * from public.inventory_counts where session_id = $1`, [id]);
  assert.equal(none.rowCount, 0);
  await as(owner, `select public.cancel_inventory($1)`, [id]);
});

test('inventaire : on compte à plusieurs, la validation corrige le stock et trace', async () => {
  const id = (await one(owner, `select public.start_inventory($1) as id`, [home])).id;
  await as(member, `select public.set_inventory_count($1, $2, 1)`, [id, rice]);
  await as(member, `select public.set_inventory_count($1, $2, 5)`, [id, pasta]);
  await assert.rejects(as(viewer, `select public.set_inventory_count($1, $2, 0)`, [id, rice]), DENIED);
  await assert.rejects(as(stranger, `select public.set_inventory_count($1, $2, 0)`, [id, rice]), DENIED);
  await assert.rejects(as(member, `select public.set_inventory_count($1, $2, -1)`, [id, rice]), INVALID);
  // Produit créé pendant l'inventaire : ajouté à la session au moment du comptage.
  const oil = await saveItem(owner, home, { name: 'Huile', unit: 'bouteille', quantity: 1 });
  await as(member, `select public.set_inventory_count($1, $2, 2)`, [id, oil]);
  // Un produit d'un autre foyer ne peut pas être glissé dans la session.
  const foreign = await saveItem(stranger, otherHome, { name: 'Ailleurs', quantity: 1 });
  await assert.rejects(as(owner, `select public.set_inventory_count($1, $2, 1)`, [id, foreign]), /introuvable/);

  await assert.rejects(as(member, `select public.validate_inventory($1)`, [id]), DENIED);
  const n = await one(owner, `select public.validate_inventory($1) as n`, [id]);
  assert.equal(Number(n.n), 2); // riz 3 → 1, huile 1 → 2 ; pâtes inchangées
  assert.equal(await qty(rice), 1);
  assert.equal(await qty(pasta), 5);
  assert.equal(await qty(oil), 2);
  const mv = await one(owner, `select reason, delta from public.stock_movements where item_id = $1 order by id desc limit 1`, [rice]);
  assert.equal(mv.reason, 'inventaire');
  assert.equal(Number(mv.delta), -2);
  await assert.rejects(as(member, `select public.set_inventory_count($1, $2, 3)`, [id, rice]), INVALID);
  await assert.rejects(as(owner, `select public.validate_inventory($1)`, [id]), INVALID);
});

test('inventaire : fréquence réservée aux gestionnaires et bornée', async () => {
  await assert.rejects(as(member, `select public.set_inventory_frequency($1, 30)`, [home]), DENIED);
  await assert.rejects(as(owner, `select public.set_inventory_frequency($1, 0)`, [home]), INVALID);
  await as(owner, `select public.set_inventory_frequency($1, 30)`, [home]);
  let h = await one(owner, `select settings from public.households where id = $1`, [home]);
  assert.equal(h.settings.inventory_every_days, 30);
  await as(owner, `select public.set_inventory_frequency($1, null)`, [home]);
  h = await one(owner, `select settings from public.households where id = $1`, [home]);
  assert.equal(h.settings.inventory_every_days, undefined);
});

test('statistiques : agrégats du foyer, refusées à un autre foyer', async () => {
  await as(member, `select public.adjust_stock($1, -1, 'consommation')`, [pasta]);
  await as(member, `select public.adjust_stock($1, -1, 'consommation')`, [pasta]);
  await as(member, `select public.adjust_stock($1, -1, 'perte')`, [rice]);
  const { s } = await one(viewer, `select public.household_stats($1, 30) as s`, [home]);
  assert.equal(s.days, 30);
  assert.equal(s.by_reason.consommation, 2);
  assert.equal(s.by_reason.perte, 1);
  assert.equal(s.top_consumed[0].name, 'Pâtes');
  assert.equal(Number(s.top_consumed[0].quantity), 2);
  assert.equal(s.losses[0].name, 'Riz basmati');
  assert.equal(s.by_category.epicerie, 2);
  assert.ok(s.weekly.length >= 1);
  assert.equal(s.stock.items, 3);
  await assert.rejects(as(stranger, `select public.household_stats($1, 30)`, [home]), DENIED);
  await assert.rejects(as(owner, `select public.household_stats($1, 0)`, [home]), INVALID);
});

test('suppression de compte : la propriété passe au membre de plus haut rang', async () => {
  await as(owner, `select public.delete_my_account()`);
  const users = await pool.query(`select 1 from auth.users where id = $1`, [owner.id]);
  assert.equal(users.rowCount, 0);
  const h = await pool.query(`select owner_id from public.households where id = $1`, [home]);
  assert.equal(h.rows[0].owner_id, admin.id);
  const role = await pool.query(`select role_key from public.household_members where household_id = $1 and user_id = $2`, [home, admin.id]);
  assert.equal(role.rows[0].role_key, 'owner');
  // Les données du foyer restent, l'historique n'est plus rattaché au compte supprimé.
  assert.equal(await qty(pasta), 3);
  const mine = await pool.query(`select 1 from public.stock_movements where actor_id = $1`, [owner.id]);
  assert.equal(mine.rowCount, 0);
  const profile = await pool.query(`select 1 from public.profiles where id = $1`, [owner.id]);
  assert.equal(profile.rowCount, 0);
});

test('suppression de compte : seul membre, le foyer et ses données disparaissent', async () => {
  await as(stranger, `select public.delete_my_account()`);
  const h = await pool.query(`select 1 from public.households where id = $1`, [otherHome]);
  assert.equal(h.rowCount, 0);
  const items = await pool.query(`select 1 from public.items where household_id = $1`, [otherHome]);
  assert.equal(items.rowCount, 0);
});

test('le journal d’audit reste non modifiable en direct', async () => {
  await assert.rejects(pool.query(`update public.audit_logs set action = 'x.y'`), DENIED);
  await assert.rejects(pool.query(`delete from public.audit_logs`), DENIED);
});

test('un anonyme ne peut pas supprimer de compte', async () => {
  await assert.rejects(as(null, `select public.delete_my_account()`), DENIED);
});
