/* Groove Vault - service worker de la version mobile.
   Page (index.html) : réseau d'abord, mais pas plus de 2,5 s d'attente, sinon la copie en cache (lancement rapide en 4G faible).
   Fichiers de l'appli (app.js, app.css... ) : copie en cache servie tout de suite, et rafraîchie en arrière-plan
   pour le lancement suivant. Un changement de version change l'adresse (?v=) : la nouvelle version vient du réseau.
   Seuls les fichiers de l'appli sont mis en cache : jamais les appels à Discogs ou à Supabase. */
const VERSION = '2.0.16';
const CACHE = 'gv-app-' + VERSION;
const SHELL = ['./', 'index.html', 'app.css', 'theme.js', 'vault.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
const PAGE_TIMEOUT = 2500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('gv-app-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchAndStore(req) {
  return fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  });
}

const fallback = req => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Réseau d'abord, plafonné : au-delà, la page en cache (le réseau finit quand même de la mettre à jour)
    const net = fetchAndStore(req);
    const timeout = new Promise(res => setTimeout(res, PAGE_TIMEOUT));
    e.respondWith(
      Promise.race([net.catch(() => null), timeout.then(() => caches.match(req, { ignoreSearch: true }))])
        .then(r => r || net)
        .catch(() => fallback(req))
    );
    e.waitUntil(net.catch(() => {}));
    return;
  }

  // Fichiers de l'appli : cache tout de suite, mise à jour en arrière-plan
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetchAndStore(req);
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => fallback(req));
    })
  );
});
