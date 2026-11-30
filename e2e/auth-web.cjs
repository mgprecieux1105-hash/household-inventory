/**
 * Parcours d’authentification de la version web, serveur Supabase simulé.
 * Prérequis : `npm run build:web` (avec les variables EXPO_PUBLIC_*) et Playwright installé.
 * Lancement : node e2e/auth-web.cjs
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const root = path.resolve(__dirname, '..', 'dist');
const out = path.resolve(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  let f = path.join(root, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f = f + '.html';
  if (!fs.existsSync(f)) f = path.join(root, '+not-found.html');
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(8765);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 15'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp: now + 3600, role: 'authenticated', email: 'lylia@example.fr' })}.sig`;
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'lylia@example.fr', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  let wrongPassword = true;
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.includes('/auth/v1/token')) {
      if (wrongPassword) { wrongPassword = false; return route.fulfill({ status: 400, headers: cors, contentType: 'application/json', body: JSON.stringify({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) }); }
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user }) });
    }
    if (url.includes('/rest/v1/profiles')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/vnd.pgrst.object+json', body: JSON.stringify({ id: 'u1', display_name: 'Lylia' }) });
    if (url.includes('/rest/v1/household_members')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '[]' });
    if (url.includes('/rest/v1/households')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '[]' });
    if (url.includes('/auth/v1/logout')) return route.fulfill({ status: 204, headers: cors });
    return route.fulfill({ status: 404, headers: cors, body: '{}' });
  });
  const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`) });
  await page.goto('http://localhost:8765/');
  await page.getByText('Connexion', { exact: true }).waitFor();
  console.log('anon / ->', page.url());
  await shot('1-connexion');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByText('Saisissez votre adresse e-mail.').waitFor();
  await shot('2-erreurs');
  await page.getByLabel('Adresse e-mail').fill('lylia@example.fr');
  await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByText('E-mail ou mot de passe incorrect.').waitFor();
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByText('Bonjour, Lylia').waitFor();
  await page.getByText('Vos foyers').waitFor();
  console.log('after login ->', page.url());
  await shot('3-accueil');
  await page.goto('http://localhost:8765/connexion');
  await page.getByText('Bonjour, Lylia').waitFor();
  console.log('logged-in visiting /connexion ->', page.url());
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.getByText('Connexion', { exact: true }).waitFor();
  console.log('after logout ->', page.url());
  await page.getByRole('button', { name: 'Créer un compte' }).click();
  await page.getByText('Créer un compte', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await page.waitForTimeout(300);
  await shot('4-inscription');
  await page.goto('http://localhost:8765/reinitialiser');
  await page.getByText('Lien invalide ou expiré').waitFor();
  console.log('reset without session OK');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('http://localhost:8765/connexion');
  await page.getByText('Connexion', { exact: true }).waitFor();
  await shot('5-sombre');
  console.log('page errors:', errors);
  await browser.close(); server.close();
})().catch(async (e) => { console.error('FAIL', e.message); process.exit(1); });
