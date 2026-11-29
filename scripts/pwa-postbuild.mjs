// Ajoute les balises PWA (installation sur l'écran d'accueil de l'iPhone)
// à chaque page HTML produite par `expo export --platform web`.
// Exécuté automatiquement par `npm run build:web`.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const TAGS = [
  '<meta name="theme-color" content="#FAFAF8"/>',
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default"/>',
  '<meta name="apple-mobile-web-app-title" content="Inventaire"/>',
  '<link rel="manifest" href="/manifest.webmanifest"/>',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>',
].join('');

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === '_expo' || name === 'assets' ? [] : htmlFiles(p);
    return name.endsWith('.html') ? [p] : [];
  });
}

let count = 0;
for (const file of htmlFiles(DIST)) {
  let html = readFileSync(file, 'utf8');
  if (html.includes('rel="manifest"')) continue;
  if (!html.includes('</head>')) throw new Error(`Pas de </head> dans ${file}`);
  html = html
    .replace(/<html lang="[^"]*"/, '<html lang="fr"')
    .replace('content="width=device-width, initial-scale=1, shrink-to-fit=no"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"')
    .replace('</head>', `${TAGS}</head>`);
  writeFileSync(file, html);
  count++;
}
console.log(`PWA : balises ajoutées à ${count} page(s).`);

// Vérifie que chaque script inline est autorisé par la CSP de vercel.json.
// Sans ce contrôle, une mise à jour d'Expo pourrait casser l'app en silence.
import { createHash } from 'node:crypto';
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
for (const file of htmlFiles(DIST)) {
  const html = readFileSync(file, 'utf8');
  for (const [, body] of html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    if (!csp.includes(hash)) {
      throw new Error(`Script inline non autorisé par la CSP dans ${file} : ajouter ${hash} à vercel.json`);
    }
  }
}
console.log('CSP : tous les scripts inline sont autorisés.');
