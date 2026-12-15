// Prépare le projet Xcode de l'app iPhone (à lancer sur un Mac) :
//   npm run ios:xcode
// 1. crée le fichier .env (adresse Supabase + clé publique) s'il manque ;
// 2. génère le dossier ios/ et installe les CocoaPods (expo prebuild) ;
// 3. ouvre HouseholdInventory.xcworkspace dans Xcode.
// Voir docs/IPHONE_XCODE.md pour la suite (signature avec un Apple ID gratuit).
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

if (process.platform !== 'darwin') {
  console.error('Ce script se lance sur un Mac (Xcode est nécessaire).');
  process.exit(1);
}

const envFile = `${root}.env`;
if (!existsSync(envFile)) {
  const { env } = JSON.parse(readFileSync(`${root}eas.json`, 'utf8')).build.preview;
  const lines = Object.entries(env).map(([k, v]) => `${k}=${v}`);
  writeFileSync(envFile, `${lines.join('\n')}\n`);
  console.log('✔ Fichier .env créé (Supabase de production).');
}

run('npx expo prebuild --platform ios --clean');
run('open ios/HouseholdInventory.xcworkspace');
