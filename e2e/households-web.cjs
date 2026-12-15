/**
 * Parcours « foyers » de la version web, serveur Supabase simulé (état en mémoire).
 * Prérequis : `npm run build:web` (avec les variables EXPO_PUBLIC_*) et Playwright installé.
 * Lancement : node e2e/households-web.cjs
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
  if (!fs.existsSync(f)) f = path.join(root, '+not-found.html');
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(8766);
const BASE = 'http://localhost:8766';
const CODE = 'ab'.repeat(24);

// --- Faux serveur ---------------------------------------------------------
const users = { 'proprio@example.fr': { id: 'u1', name: 'Lylia' }, 'deux@example.fr': { id: 'u2', name: 'Sam' } };
const db = { households: [], members: [], invitations: [] };
let current = null; // e-mail de la session simulée côté serveur
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const json = (route, body, status = 200, extra = {}) =>
  route.fulfill({ status, headers: { ...cors, ...extra }, contentType: 'application/json', body: JSON.stringify(body) });

async function fake(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const auth = req.headers()['authorization'] || '';
  const token = auth.replace('Bearer ', '');
  let tokenEmail = null;
  try { tokenEmail = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).email; } catch {}
  const me = users[tokenEmail || current];
  if (url.pathname === '/auth/v1/token') {
    const { email } = JSON.parse(req.postData());
    const u = users[email];
    current = email;
    const jwt = `${b64({ alg: 'HS256' })}.${b64({ sub: u.id, exp: now + 3600, role: 'authenticated', email })}.sig`;
    return json(route, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user: { id: u.id, aud: 'authenticated', email, app_metadata: {}, user_metadata: {} } });
  }
  if (url.pathname === '/auth/v1/logout') { current = null; return route.fulfill({ status: 204, headers: cors }); }
  const q = url.searchParams;
  if (url.pathname === '/rest/v1/profiles') {
    const all = Object.values(users).map((u) => ({ id: u.id, display_name: u.name }));
    if ((req.headers()['accept'] || '').includes('vnd.pgrst.object')) return json(route, all.find((p) => p.id === me.id));
    const ids = (q.get('id') || '').replace(/^in\.\(|\)$/g, '').split(',');
    return json(route, all.filter((p) => ids.includes(p.id)));
  }
  if (url.pathname === '/rest/v1/household_members') {
    if (q.get('select').includes('households')) {
      return json(route, db.members.filter((m) => m.user_id === me.id).map((m) => ({ role_key: m.role_key, households: db.households.find((h) => h.id === m.household_id) })));
    }
    const hid = q.get('household_id').slice(3);
    return json(route, db.members.filter((m) => m.household_id === hid));
  }
  if (url.pathname === '/rest/v1/household_invitations') {
    const hid = q.get('household_id').slice(3);
    return json(route, db.invitations.filter((i) => i.household_id === hid && !i.accepted).map(({ id, email, role_key, expires_at }) => ({ id, email, role_key, expires_at })));
  }
  if (['items', 'shopping_items', 'stock_movements', 'inventory_sessions', 'inventory_counts'].some((t) => url.pathname === `/rest/v1/${t}`)) return json(route, []);
  if (url.pathname === '/rest/v1/rpc/create_household') {
    const { p_name } = JSON.parse(req.postData());
    const id = 'h' + (db.households.length + 1);
    db.households.push({ id, name: p_name });
    db.members.push({ household_id: id, user_id: me.id, role_key: 'owner', joined_at: new Date().toISOString() });
    return json(route, id);
  }
  if (url.pathname === '/rest/v1/rpc/create_invitation') {
    const { p_household, p_email, p_role } = JSON.parse(req.postData());
    db.invitations.push({ id: 'i1', household_id: p_household, email: p_email, role_key: p_role, expires_at: new Date(Date.now() + 7 * 864e5).toISOString(), code: CODE });
    return json(route, CODE);
  }
  if (url.pathname === '/rest/v1/rpc/accept_invitation') {
    const { p_token } = JSON.parse(req.postData());
    const inv = db.invitations.find((i) => i.code === p_token && !i.accepted && i.email === tokenEmail);
    if (!inv) return json(route, { code: '42501', message: 'Invitation invalide ou expirée' }, 403);
    inv.accepted = true;
    db.members.push({ household_id: inv.household_id, user_id: me.id, role_key: inv.role_key, joined_at: new Date().toISOString() });
    return json(route, inv.household_id);
  }
  return json(route, { message: 'non simulé ' + url.pathname }, 404);
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 15'], permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/*.supabase.co/**', fake);
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`) });
  const login = async (email) => {
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse1');
    await page.getByRole('button', { name: 'Se connecter' }).click();
  };

  // 1. Le propriétaire crée son foyer et invite quelqu'un.
  await page.goto(BASE + '/');
  await login('proprio@example.fr');
  await page.getByText('Vous n’avez pas encore de foyer.', { exact: false }).waitFor();
  await shot('h1-accueil-vide');
  await page.getByRole('button', { name: 'Créer un foyer' }).click();
  await page.getByRole('button', { name: 'Créer le foyer' }).click();
  await page.getByText('Donnez un nom au foyer.').waitFor();
  await page.getByLabel('Nom du foyer').fill('Maison');
  await page.getByRole('button', { name: 'Créer le foyer' }).click();
  await page.getByText('Ajoutez vos produits pour suivre les dates et les quantités.').waitFor();
  await shot('h1b-stock');
  await page.getByRole('tab', { name: /Membres/ }).click();
  await page.getByText('Votre rôle : Propriétaire').waitFor();
  await page.getByText('Lylia (vous)').waitFor();
  console.log('foyer créé ->', page.url());
  await page.getByLabel('Adresse e-mail de la personne').fill('deux@example.fr');
  await page.getByRole('radio', { name: /Administrateur/ }).click();
  await shot('h2-foyer-invitation');
  await page.getByRole('button', { name: 'Créer le lien d’invitation' }).click();
  await page.getByText(`${BASE}/rejoindre#invitation=${CODE}`).waitFor();
  await page.getByRole('button', { name: 'Copier le lien' }).click();
  await page.getByText('Lien copié ✓').waitFor();
  await page.getByText('Invitations en attente').waitFor();
  await shot('h3-lien-pret');
  console.log('lien d’invitation affiché et copié');
  await page.getByRole('button', { name: '‹ Mes foyers' }).click();
  await page.getByRole('button', { name: /Maison, Propriétaire/ }).waitFor();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByText('Connexion', { exact: true }).waitFor();

  // 2. L'invité ouvre le lien sans être connecté, se connecte, rejoint.
  await page.goto(`${BASE}/rejoindre#invitation=${CODE}`);
  await page.getByText('Invitation à un foyer').waitFor();
  await page.waitForTimeout(300);
  console.log('code retiré de l’adresse :', !page.url().includes(CODE), page.url());
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await login('deux@example.fr');
  await page.getByRole('button', { name: 'Rejoindre le foyer' }).waitFor();
  await shot('h4-rejoindre');
  await page.getByRole('button', { name: 'Rejoindre le foyer' }).click();
  await page.getByText('Ajoutez vos produits pour suivre les dates et les quantités.').waitFor();
  await page.getByRole('tab', { name: /Membres/ }).click();
  await page.getByText('Votre rôle : Administrateur').waitFor();
  await page.getByText('Sam (vous)').waitFor();
  await page.getByText('Lylia').first().waitFor();
  await shot('h5-membre');
  console.log('invité membre ->', page.url());

  // 3. Un lien déjà utilisé est refusé proprement.
  await page.goto(`${BASE}/rejoindre#invitation=${CODE}`);
  await page.waitForURL(`${BASE}/rejoindre`);
  await page.getByRole('button', { name: 'Rejoindre le foyer' }).click();
  await page.getByText('Invitation invalide ou expirée.', { exact: false }).waitFor();
  console.log('lien réutilisé refusé');
  console.log('page errors:', errors);
  await browser.close(); server.close();
  if (errors.length) process.exit(1);
})().catch(async (e) => { console.error('FAIL', e.message); process.exit(1); });
