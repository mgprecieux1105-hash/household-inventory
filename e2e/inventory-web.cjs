/**
 * Parcours stock + courses de la version web, serveur Supabase simulé (état en mémoire).
 * Prérequis : `npm run build:web` (avec les variables EXPO_PUBLIC_*) et Playwright installé.
 * Lancement : node e2e/inventory-web.cjs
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
}).listen(8767);
const BASE = 'http://localhost:8767';

// --- Faux serveur ---------------------------------------------------------
const me = { id: 'u1', email: 'proprio@example.fr', name: 'Lylia' };
const db = { items: [], movements: [], shopping: [], seq: 1 };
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
    case '/rest/v1/inventory_sessions':
    case '/rest/v1/inventory_counts':
      return json(route, []);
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
  await page.route('**/*.supabase.co/**', fake);
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`), fullPage: false });
  const qtyOf = async () => db.items.find((i) => i.name === 'Lait').quantity;

  await page.goto(BASE + '/');
  await page.getByLabel('Adresse e-mail').fill(me.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse1');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  // Un seul foyer : ouverture directe sur l'accueil du foyer.
  await page.getByText('Ajoutez vos produits pour suivre les dates et les quantités.').waitFor();
  console.log('ouverture directe du foyer ->', page.url());
  await page.getByRole('tab', { name: /Stock/ }).click();
  await page.getByText('Le stock est vide').waitFor();

  // Ajout d'un produit avec erreurs de saisie puis correction.
  await page.getByRole('button', { name: '+ Ajouter un produit' }).click();
  await page.getByLabel('Date de péremption (facultatif)').fill('31/02/2026');
  await page.getByRole('button', { name: 'Ajouter au stock' }).click();
  await page.getByText('Donnez un nom au produit.').waitFor();
  await page.getByText('Date au format JJ/MM/AAAA.').waitFor();
  await page.getByLabel('Nom du produit').fill('Lait');
  await page.getByLabel('Quantité en stock').fill('2');
  await page.getByRole('radio', { name: 'Bouteille' }).click();
  await page.getByRole('radio', { name: 'Frigo' }).click();
  const soon = new Date(Date.now() + 2 * 864e5);
  await page.getByLabel('Date de péremption (facultatif)').fill(soon.toLocaleDateString('fr-FR'));
  await page.getByLabel('Stock minimum (facultatif)').fill('2');
  await page.getByRole('radio', { name: 'Produits laitiers' }).click();
  await shot('i1-formulaire');
  await page.getByRole('button', { name: 'Ajouter au stock' }).click();
  await page.getByText('2 bouteilles', { exact: true }).waitFor();
  await page.getByText('1 produit à racheter · 1 bientôt périmé').waitFor();
  console.log('produit ajouté, alertes affichées');

  await page.getByRole('button', { name: 'Ajouter 1 bouteille de Lait' }).click();
  await page.getByText('3 bouteilles', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Retirer 1 bouteille de Lait' }).click();
  await page.getByRole('button', { name: 'Retirer 1 bouteille de Lait' }).click();
  await page.getByText('1 bouteille', { exact: true }).waitFor();
  await page.waitForTimeout(500);
  console.log('+/− : stock serveur =', await qtyOf());
  await shot('i2-stock');

  await page.getByLabel('Rechercher').fill('pain');
  await page.getByText('Aucun produit ne correspond.').waitFor();
  await page.getByLabel('Rechercher').fill('LAIT');
  await page.getByRole('button', { name: /^Lait, 1 bouteille/ }).click();
  await page.getByText('En stock : 1 bouteille').waitFor();
  await page.getByText('Consommé : −1 bouteille').first().waitFor();
  await page.getByText('Ajout initial : +2 bouteilles').waitFor();
  await page.getByLabel('Corriger le stock (quantité exacte)').fill('1,5');
  await page.getByRole('button', { name: 'Enregistrer la quantité' }).click();
  await page.getByText('En stock : 1,5 bouteille').waitFor();
  await shot('i3-fiche');
  console.log('fiche produit + correction OK');
  await page.getByRole('button', { name: '‹ Retour au stock' }).click();

  // Courses.
  await page.getByRole('tab', { name: /Courses/ }).click();
  await page.getByText('La liste est vide.').waitFor();
  await page.getByRole('button', { name: 'Ajouter ce qui manque dans le stock' }).click();
  await page.getByText('1 produit ajouté à la liste.').waitFor();
  await page.getByLabel('Ajouter un article').fill('Pain');
  await page.getByRole('button', { name: 'Ajouter à la liste' }).click();
  await page.getByRole('checkbox', { name: /^Pain/ }).waitFor();
  await shot('i4-courses');
  await page.getByRole('checkbox', { name: /^Lait/ }).click();
  await page.getByText('Ranger « Lait » dans le stock ?').waitFor();
  await page.getByLabel(/Quantité achetée/).fill('6');
  await page.getByRole('button', { name: 'Oui, ajouter au stock' }).click();
  await page.getByText('Dans le panier (1)').waitFor();
  await page.waitForTimeout(500);
  console.log('courses cochées, stock serveur =', await qtyOf());
  await page.getByRole('button', { name: 'Retirer les articles cochés' }).click();
  await page.getByText('À acheter (1)').waitFor();
  await page.getByRole('tab', { name: /Stock/ }).click();
  await page.getByText('7,5 bouteilles', { exact: true }).waitFor();
  console.log('retour au stock : 7,5 bouteilles');
  if (process.env.DEBUG_TABS) console.log(await page.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => d.textContent === 'Courses' && d.children.length === 0);
    const chain = []; let e = el;
    for (let k = 0; k < 6 && e; k++, e = e.parentElement) { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); chain.push([e.tagName, Math.round(r.height), cs.overflow, cs.lineHeight, cs.fontSize, cs.marginTop, cs.paddingBottom].join(' ')); }
    return chain.join('\n');
  }));
  console.log('page errors:', errors);
  await browser.close(); server.close();
  if (errors.length) process.exit(1);
})().catch(async (e) => { console.error('FAIL', e.message); process.exit(1); });
