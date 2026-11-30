// Tests de sécurité et de cohérence de l'inventaire et des courses (migration 0002).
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

let owner, viewer, member, stranger, home, otherHome, milk;

/** Ajoute un membre directement (hors RPC) pour préparer les rôles. */
async function addMember(user, household, role) {
  await pool.query(`insert into public.household_members (household_id, user_id, role_key) values ($1, $2, $3)`, [
    household, user.id, role,
  ]);
}

before(async () => {
  const s = Date.now();
  owner = await createUser(`owner.${s}@test.fr`);
  viewer = await createUser(`viewer.${s}@test.fr`);
  member = await createUser(`member.${s}@test.fr`);
  stranger = await createUser(`stranger.${s}@test.fr`);
  home = (await one(owner, `select public.create_household('Maison') as id`)).id;
  otherHome = (await one(stranger, `select public.create_household('Ailleurs') as id`)).id;
  await addMember(viewer, home, 'viewer');
  await addMember(member, home, 'member');
  milk = await saveItem(owner, home, {
    name: '  Lait   demi-écrémé ', category: 'produits_laitiers', location: 'frigo', unit: 'bouteille',
    quantity: 3, minQuantity: 2, expiresOn: '2026-12-10',
  });
});

after(() => pool.end());

test('la RLS est activée sur les nouvelles tables', async () => {
  const { rows } = await pool.query(`select relname from pg_class where relname = any($1) and not relrowsecurity`, [
    ['items', 'stock_movements', 'shopping_items'],
  ]);
  assert.deepEqual(rows, []);
});

test('création : nom nettoyé, quantité initiale tracée dans l’historique', async () => {
  const item = await one(owner, `select name, quantity from public.items where id = $1`, [milk]);
  assert.equal(item.name, 'Lait demi-écrémé');
  assert.equal(Number(item.quantity), 3);
  const mv = await as(owner, `select reason, delta from public.stock_movements where item_id = $1`, [milk]);
  assert.deepEqual(mv.rows.map((r) => [r.reason, Number(r.delta)]), [['creation', 3]]);
});

test('isolation : un autre foyer ne voit ni ne modifie rien', async () => {
  for (const table of ['items', 'stock_movements', 'shopping_items']) {
    const { rows } = await as(stranger, `select * from public.${table} where household_id = $1`, [home]);
    assert.equal(rows.length, 0, `fuite via ${table}`);
  }
  await assert.rejects(as(stranger, `select public.adjust_stock($1, -1, 'consommation')`, [milk]), DENIED);
  await assert.rejects(as(stranger, `select public.delete_item($1)`, [milk]), DENIED);
  await assert.rejects(saveItem(stranger, home, { name: 'Intrus' }), DENIED);
  await assert.rejects(saveItem(stranger, otherHome, { id: milk, name: 'Piraté' }), /introuvable/);
  assert.equal(await qty(milk), 3);
});

test('écriture directe interdite sur les tables', async () => {
  await assert.rejects(as(owner, `update public.items set quantity = 99 where id = $1`, [milk]), DENIED);
  await assert.rejects(as(owner, `insert into public.items (household_id, name) values ($1, 'x')`, [home]), DENIED);
  await assert.rejects(as(owner, `delete from public.stock_movements`), DENIED);
  await assert.rejects(as(owner, `insert into public.shopping_items (household_id, name) values ($1, 'x')`, [home]), DENIED);
});

test('un lecteur voit le stock mais ne peut pas le modifier', async () => {
  const { rows } = await as(viewer, `select id from public.items where household_id = $1`, [home]);
  assert.equal(rows.length, 1);
  await assert.rejects(as(viewer, `select public.adjust_stock($1, -1, 'consommation')`, [milk]), DENIED);
  await assert.rejects(as(viewer, `select public.add_shopping_item($1, 'Pain')`, [home]), DENIED);
});

test('un membre consomme mais ne peut pas supprimer un produit', async () => {
  const after = await one(member, `select public.adjust_stock($1, -1, 'consommation') as q`, [milk]);
  assert.equal(Number(after.q), 2);
  await assert.rejects(as(member, `select public.delete_item($1)`, [milk]), DENIED);
});

test('le stock ne descend jamais sous zéro et le retrait réel est tracé', async () => {
  const item = await saveItem(owner, home, { name: 'Œufs', quantity: 2 });
  const after = await one(owner, `select public.adjust_stock($1, -5, 'consommation') as q`, [item]);
  assert.equal(Number(after.q), 0);
  const mv = await one(owner, `select delta from public.stock_movements where item_id = $1 and reason = 'consommation'`, [item]);
  assert.equal(Number(mv.delta), -2);
});

test('idempotence : un geste rejoué n’est compté qu’une fois', async () => {
  const item = await saveItem(owner, home, { name: 'Pâtes', unit: 'paquet', quantity: 4 });
  const clientId = randomUUID();
  await as(owner, `select public.adjust_stock($1, -1, 'consommation', $2)`, [item, clientId]);
  await as(owner, `select public.adjust_stock($1, -1, 'consommation', $2)`, [item, clientId]);
  assert.equal(await qty(item), 3);
});

test('valeurs invalides refusées', async () => {
  await assert.rejects(saveItem(owner, home, { name: '   ' }), INVALID);
  await assert.rejects(saveItem(owner, home, { name: 'X', category: 'nimporte' }), INVALID);
  await assert.rejects(saveItem(owner, home, { name: 'X', quantity: -1 }), INVALID);
  await assert.rejects(as(owner, `select public.adjust_stock($1, 0, 'consommation')`, [milk]), INVALID);
  await assert.rejects(as(owner, `select public.adjust_stock($1, 1, 'creation')`, [milk]), INVALID);
});

test('modifier un produit ne change pas sa quantité', async () => {
  const before = await qty(milk);
  await saveItem(owner, home, { id: milk, name: 'Lait entier', quantity: 50, minQuantity: 2 });
  assert.equal(await qty(milk), before);
  const { rows } = await pool.query(`select name from public.items where id = $1`, [milk]);
  assert.equal(rows[0].name, 'Lait entier');
});

test('courses : ajout des produits sous le seuil, sans doublon', async () => {
  // Lait : 2 en stock pour un minimum de 2 → à racheter.
  const added = await one(owner, `select public.add_low_stock_to_shopping($1) as n`, [home]);
  assert.ok(Number(added.n) >= 1);
  const again = await one(owner, `select public.add_low_stock_to_shopping($1) as n`, [home]);
  assert.equal(Number(again.n), 0);
  await assert.rejects(as(owner, `select public.add_shopping_item($1, 'Lait', null, null, $2)`, [home, milk]), (e) => e.code === '23505');
});

test('courses : cocher un article lié ajoute la quantité achetée au stock', async () => {
  const row = await one(owner, `select id from public.shopping_items where item_id = $1 and not checked`, [milk]);
  const before = await qty(milk);
  await as(member, `select public.set_shopping_checked($1, true, 6, $2)`, [row.id, randomUUID()]);
  assert.equal(await qty(milk), before + 6);
  const mv = await one(owner, `select reason from public.stock_movements where item_id = $1 order by id desc limit 1`, [milk]);
  assert.equal(mv.reason, 'courses');
  const cleared = await one(owner, `select public.clear_checked_shopping($1) as n`, [home]);
  assert.ok(Number(cleared.n) >= 1);
});

test('courses : un autre foyer ne peut ni cocher ni supprimer', async () => {
  const id = (await one(owner, `select public.add_shopping_item($1, 'Pain') as id`, [home])).id;
  await assert.rejects(as(stranger, `select public.set_shopping_checked($1, true)`, [id]), DENIED);
  await assert.rejects(as(stranger, `select public.delete_shopping_item($1)`, [id]), DENIED);
  await assert.rejects(as(stranger, `select public.add_shopping_item($1, 'x', null, null, $2)`, [otherHome, milk]), /introuvable/);
});

test('supprimer un produit est journalisé et garde l’historique', async () => {
  const item = await saveItem(owner, home, { name: 'Riz', quantity: 1 });
  await as(owner, `select public.delete_item($1)`, [item]);
  const mv = await pool.query(`select item_id, item_name from public.stock_movements where item_name = 'Riz'`);
  assert.equal(mv.rows[0].item_id, null);
  const audit = await pool.query(`select 1 from public.audit_logs where action = 'item.deleted' and target_id = $1`, [item]);
  assert.equal(audit.rowCount, 1);
});

test('un anonyme ne peut rien lire ni appeler', async () => {
  await assert.rejects(as(null, `select * from public.items`), DENIED);
  await assert.rejects(as(null, `select public.add_low_stock_to_shopping($1)`, [home]), DENIED);
});
