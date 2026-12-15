/**
 * Parcours accueil du foyer, mode hors ligne, inventaire, statistiques, compte
 * (version web, serveur Supabase simulé en mémoire).
 * Prérequis : `npm run build:web` (avec les variables EXPO_PUBLIC_*) et Playwright installé.
 * Lancement : node e2e/features-web.cjs
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const root = path.resolve(__dirname, '..', 'dist');
const out = path.resolve(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  let f = path.join(root, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
  if (!fs.existsSync(f)) {
    // Routes dynamiques de l'export statique : /foyer/h1/... → /foyer/[id]/...
    const dyn = path.join(root, p.replace(/^\/foyer\/[^/]+/, '/foyer/[id]').replace(/\/produit\/(?!nouveau)[^/]+$/, '/produit/[itemId]'));
    f = fs.existsSync(dyn + '.html') ? dyn + '.html' : fs.existsSync(path.join(dyn, 'index.html')) ? path.join(dyn, 'index.html') : path.join(root, '+not-found.html');
  }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(8768);
const BASE = 'http://localhost:8768';

// --- Faux serveur ---------------------------------------------------------
const me = { id: 'u1', email: 'proprio@example.fr', name: 'Lylia' };
const db = { items: [], movements: [], shopping: [], sessions: [], counts: [], seq: 1, deleted: false };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
for (const [name, unit, quantity, min, expires] of [['Lait', 'bouteille', 1, 2, day(1)], ['Pâtes', 'paquet', 4, 1, null], ['Yaourts', 'piece', 2, null, day(-2)]]) {
  db.items.push({ id: 'i' + db.seq++, name, category: 'epicerie', location: 'placard', unit, quantity, min_quantity: min, expires_on: expires, notes: null, updated_at: new Date().toISOString() });
}
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const json = (route, body, status = 200) =>
  route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
const move = (item, delta, reason, clientId) => {
  if (clientId && db.movements.some((m) => m.client_id === clientId)) return item.quantity;
  const next = Math.max(item.quantity + delta, 0);
  if (next === item.quantity) return next;
  db.movements.push({ id: db.seq++, item_id: item.id, delta: next - item.quantity, quantity_after: next, reason, actor_id: me.id, client_id: clientId, created_at: new Date().toISOString() });
  item.quantity = next;
  return next;
};

async function fake(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const q = url.searchParams;
  const body = req.postData() ? JSON.parse(req.postData()) : {};
  switch (url.pathname) {
    case '/auth/v1/token': {
      const jwt = `${b64({ alg: 'HS256' })}.${b64({ sub: me.id, exp: now + 3600, role: 'authenticated', email: me.email })}.sig`;
      return json(route, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user: { id: me.id, aud: 'authenticated', email: me.email, app_metadata: {}, user_metadata: {} } });
    }
    case '/rest/v1/profiles':
      return (req.headers()['accept'] || '').includes('vnd.pgrst.object')
        ? json(route, { id: me.id, display_name: me.name })
        : json(route, [{ id: me.id, display_name: me.name }]);
    case '/rest/v1/household_members':
      return q.get('select').includes('households')
        ? json(route, [{ role_key: 'owner', households: { id: 'h1', name: 'Maison' } }])
        : json(route, [{ user_id: me.id, role_key: 'owner', joined_at: new Date().toISOString() }]);
    case '/rest/v1/household_invitations':
      return json(route, []);
    case '/rest/v1/items':
      return json(route, [...db.items].sort((a, b) => a.name.localeCompare(b.name)));
    case '/rest/v1/stock_movements':
      return q.get('item_id')
        ? json(route, db.movements.filter((m) => m.item_id === q.get('item_id').slice(3)).reverse())
        : json(route, db.movements.map((m) => ({ ...m, item_name: db.items.find((i) => i.id === m.item_id)?.name ?? '?' })).reverse());
    case '/rest/v1/shopping_items':
      return json(route, db.shopping);
    case '/rest/v1/rpc/save_item': {
      if (body.p_id) {
        const it = db.items.find((i) => i.id === body.p_id);
        Object.assign(it, { name: body.p_name, category: body.p_category, location: body.p_location, unit: body.p_unit, min_quantity: body.p_min_quantity, expires_on: body.p_expires_on, notes: body.p_notes });
        return json(route, it.id);
      }
      const it = { id: 'i' + db.seq++, name: body.p_name, category: body.p_category, location: body.p_location, unit: body.p_unit, quantity: 0, min_quantity: body.p_min_quantity, expires_on: body.p_expires_on, notes: body.p_notes, updated_at: new Date().toISOString() };
      db.items.push(it);
      if (body.p_quantity > 0) move(it, body.p_quantity, 'creation');
      return json(route, it.id);
    }
    case '/rest/v1/rpc/adjust_stock': {
      const it = db.items.find((i) => i.id === body.p_item);
      return json(route, move(it, body.p_delta, body.p_reason, body.p_client_id));
    }
    case '/rest/v1/rpc/add_low_stock_to_shopping': {
      let n = 0;
      for (const it of db.items) {
        if (it.min_quantity != null && it.quantity <= it.min_quantity && !db.shopping.some((s) => s.item_id === it.id && !s.checked)) {
          db.shopping.push({ id: 's' + db.seq++, name: it.name, quantity: it.min_quantity - it.quantity || null, unit: it.min_quantity - it.quantity ? it.unit : null, item_id: it.id, checked: false, created_at: new Date().toISOString() });
          n++;
        }
      }
      return json(route, n);
    }
    case '/rest/v1/rpc/add_shopping_item':
      db.shopping.push({ id: 's' + db.seq++, name: body.p_name, quantity: body.p_quantity, unit: body.p_unit, item_id: body.p_item, checked: false, created_at: new Date().toISOString() });
      return json(route, 'ok');
    case '/rest/v1/rpc/set_shopping_checked': {
      const s = db.shopping.find((x) => x.id === body.p_id);
      s.checked = body.p_checked;
      if (body.p_checked && body.p_add_to_stock && s.item_id) move(db.items.find((i) => i.id === s.item_id), body.p_add_to_stock, 'courses', body.p_client_id);
      return json(route, null);
    }
    case '/rest/v1/inventory_sessions':
      return json(route, [...db.sessions].reverse());
    case '/rest/v1/inventory_counts':
      return json(route, db.counts.filter((c) => c.session_id === q.get('session_id').slice(3)));
    case '/rest/v1/rpc/start_inventory': {
      const s = { id: 's' + db.seq++, status: 'open', started_at: new Date().toISOString(), closed_at: null, corrections: null };
      db.sessions.push(s);
      for (const it of db.items) db.counts.push({ session_id: s.id, item_id: it.id, expected: it.quantity, counted: null });
      return json(route, s.id);
    }
    case '/rest/v1/rpc/set_inventory_count': {
      db.counts.find((c) => c.session_id === body.p_session && c.item_id === body.p_item).counted = body.p_counted;
      return json(route, null);
    }
    case '/rest/v1/rpc/validate_inventory': {
      const s = db.sessions.find((x) => x.id === body.p_session);
      let n = 0;
      for (const c of db.counts.filter((c) => c.session_id === s.id && c.counted != null)) {
        const it = db.items.find((i) => i.id === c.item_id);
        if (it.quantity !== c.counted) { move(it, c.counted - it.quantity, 'inventaire'); n++; }
      }
      Object.assign(s, { status: 'validated', closed_at: new Date().toISOString(), corrections: n });
      return json(route, n);
    }
    case '/rest/v1/rpc/household_stats':
      return json(route, {
        days: body.p_days,
        by_reason: { consommation: 3, ajout: 1, perte: 1 },
        top_consumed: [{ key: 'i1', name: 'Lait', unit: 'bouteille', gestures: 2, quantity: 2 }, { key: 'i2', name: 'Pâtes', unit: 'paquet', gestures: 1, quantity: 1 }],
        losses: [{ name: 'Yaourts', unit: 'piece', quantity: 1 }],
        by_category: { produits_laitiers: 2, epicerie: 1 },
        weekly: [{ week: day(-7), consumed: 1, added: 1 }, { week: day(0), consumed: 2, added: 0 }],
        shopping_bought: 4,
        stock: { items: 3, low: 1, empty: 0, expired: 1 },
      });
    case '/rest/v1/rpc/delete_my_account':
      db.deleted = true;
      return json(route, null);
    case '/auth/v1/logout':
      return route.fulfill({ status: 204, headers: cors });
    case '/rest/v1/rpc/clear_checked_shopping': {
      const n = db.shopping.filter((s) => s.checked).length;
      db.shopping = db.shopping.filter((s) => !s.checked);
      return json(route, n);
    }
  }
  return json(route, { message: 'non simulé ' + url.pathname }, 404);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 15'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.route('**/*.supabase.co/**', fake);
  if (process.env.DEBUG_NET) page.on('request', (r) => r.url().includes('supabase') && console.log('>>', r.method(), r.url().split('.co')[1]));
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`), fullPage: true });
  const qty = (name) => db.items.find((i) => i.name === name).quantity;

  await page.goto(BASE + '/');
  await page.getByLabel('Adresse e-mail').fill(me.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse1');
  await page.getByRole('button', { name: 'Se connecter' }).click();

  // Accueil du foyer : alertes.
  await page.getByText('Périmés (1)').waitFor();
  await page.getByText('À consommer vite (1)').waitFor();
  await page.getByText('À racheter (1)').waitFor();
  await page.getByText('3 produits', { exact: false }).count();
  await shot('f1-accueil');
  console.log('accueil : alertes affichées');

  // Mode hors ligne : le geste attend puis part au retour du réseau.
  await page.getByRole('tab', { name: /Stock/ }).click();
  await page.getByRole('button', { name: 'Retirer 1 paquet de Pâtes' }).waitFor();
  await ctx.setOffline(true);
  await page.getByRole('button', { name: 'Retirer 1 paquet de Pâtes' }).click();
  await page.getByText('3 paquets', { exact: true }).waitFor();
  await page.getByText(/Hors ligne : .*1 modification en attente/).filter({ visible: true }).first().waitFor();
  await shot('f2-hors-ligne');
  if (qty('Pâtes') !== 4) throw new Error('le geste est parti hors ligne');
  await ctx.setOffline(false);
  for (let k = 0; k < 50 && qty('Pâtes') !== 3; k++) await page.waitForTimeout(100);
  if (qty('Pâtes') !== 3) throw new Error('le geste n’est pas reparti au retour du réseau');
  console.log('hors ligne : geste mis en attente puis envoyé, stock serveur =', qty('Pâtes'));

  // Inventaire périodique.
  await page.getByRole('tab', { name: /Accueil/ }).click();
  await page.getByRole('button', { name: 'Faire l’inventaire' }).click();
  await page.getByRole('button', { name: 'Commencer l’inventaire' }).click();
  await page.getByText('0 / 3 produits comptés').waitFor();
  await page.getByRole('button', { name: 'C’est juste' }).first().click();
  await page.getByText('1 / 3 produits comptés').waitFor();
  await page.getByRole('button', { name: 'Autre quantité' }).first().click();
  await page.getByLabel(/Quantité comptée/).fill('1');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByText('2 / 3 produits comptés').waitFor();
  await page.getByRole('radio', { name: 'Écarts' }).click().catch(() => page.getByText('Écarts', { exact: true }).click());
  await shot('f3-inventaire');
  await page.getByRole('button', { name: 'Valider l’inventaire' }).click();
  await page.getByText('1 produit sera corrigé dans le stock.').waitFor();
  await page.getByRole('button', { name: 'Confirmer la validation' }).click();
  await page.getByText('Inventaire validé : 1 correction appliquée.').waitFor();
  console.log('inventaire validé, Pâtes =', qty('Pâtes'), ', Lait =', qty('Lait'), ', Yaourts =', qty('Yaourts'));
  await page.getByRole('button', { name: '‹ Retour' }).click();

  // Statistiques.
  await page.getByRole('tab', { name: /Stats/ }).click();
  await page.getByText('Les plus consommés').waitFor();
  await page.getByText('Consommation par catégorie').waitFor();
  await page.getByText('1 produit périmé encore en stock.').waitFor();
  await shot('f4-stats');
  console.log('statistiques affichées');

  // Hors ligne complet (PWA) : l'app se rouvre sans réseau.
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(500);
  await ctx.setOffline(true);
  const failed = [];
  page.on('requestfailed', (r) => !r.url().includes('supabase') && failed.push(r.url()));
  await page.reload().catch((e) => console.log('reload:', e.message));
  await page.getByText('Hors ligne', { exact: false }).filter({ visible: true }).first().waitFor();
  await page.getByText('Les plus consommés').waitFor();
  if (failed.length) throw new Error('fichiers non servis hors ligne : ' + failed.join(', '));
  await shot('f5-pwa-hors-ligne');
  console.log('PWA rouverte hors ligne ->', await page.title());
  await ctx.setOffline(false);

  // Compte : suppression.
  await page.getByRole('tab', { name: /Accueil/ }).click();
  await page.getByRole('button', { name: 'Mes foyers' }).filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'Rappels et compte' }).click();
  await page.getByText('Sur iPhone (version web)', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Supprimer mon compte…' }).click();
  const del = page.getByRole('button', { name: 'Supprimer définitivement' });
  if (!(await del.isDisabled())) throw new Error('suppression possible sans confirmation');
  await page.getByLabel('Tapez SUPPRIMER pour confirmer').fill('supprimer');
  await shot('f6-suppression');
  await del.click();
  await page.getByText('Connexion', { exact: true }).waitFor();
  if (!db.deleted) throw new Error('RPC delete_my_account non appelée');
  const leftovers = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('household-inventory')));
  console.log('compte supprimé, cache restant :', leftovers);
  if (leftovers.length) throw new Error('cache local non effacé');

  console.log('page errors:', errors);
  await browser.close(); server.close();
  if (errors.length) process.exit(1);
})().catch(async (e) => { console.error('FAIL', e.message); process.exit(1); });
