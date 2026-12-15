/*
 * Service worker de la PWA : l'app s'ouvre même sans réseau.
 * - Pages : réseau d'abord, copie en cache en secours (dernière version vue).
 * - Fichiers de l'app (_expo/static, assets, icônes) : cache d'abord (noms
 *   versionnés, ils ne changent jamais).
 * - Les données (Supabase, autre domaine) ne passent jamais par ici : c'est le
 *   cache de l'app (localStorage) qui les garde pour le mode hors ligne.
 * L'identifiant de build et la liste des fichiers de l'app sont insérés à
 * chaque build par scripts/pwa-postbuild.mjs.
 */
const CACHE = 'inventaire-__BUILD_ID__';
const SHELL = ['/', '/manifest.webmanifest', '/sw-register.js', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
const PRECACHE = __PRECACHE__;

const isAsset = (url) =>
  url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/') || /\.(png|ico|ttf|woff2?)$/.test(url.pathname);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Tous les fichiers de l'app (chaque écran a son propre script) : environ
      // 2 Mo, téléchargés une fois par version.
      await cache.addAll([...SHELL, ...PRECACHE]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('inventaire-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const response = await fetch(request);
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          return (
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match('/')) ||
            new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          );
        }
      })(),
    );
    return;
  }

  if (isAsset(url) || (url.pathname !== '/' && SHELL.includes(url.pathname))) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      })(),
    );
  }
});
