const SHELL_CACHE = 'pokedex-shell-v2';
const RUNTIME_CACHE = 'pokedex-runtime-v2';

const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/fonts/Orbitron.ttf',
  './assets/audio/boot.wav',
  './assets/audio/select.wav',
  './assets/audio/favorite.wav',
  './assets/images/pokemon_logo_large.png',
  './assets/images/pokemon_logo_small.png',
  './assets/images/pokeball.png',
  './assets/images/trainer.png',
  './assets/images/battery.png',
  './assets/images/bookmark.png',
  './assets/images/icons/1_bulbasaur.png',
  './assets/images/icons/4_charmander.png',
  './assets/images/icons/7_squirtle.png',
  './assets/images/icons/25_pikachu.png',
  './assets/images/icons/39_jigglypuff.png',
  './assets/images/icons/41_zubat.png',
  './assets/images/icons/52_meowth.png',
  './assets/images/icons/54_psyduck.png',
  './assets/images/icons/133_eevee.png',
  './assets/images/icons/143_snorlax.png',
  './assets/images/icons/144_articuno.png',
  './assets/images/icons/145_zapdos.png',
  './assets/images/icons/146_moltres.png',
  './assets/images/icons/147_dratini.png',
  './assets/images/icons/151_mew.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache-First con actualización para sprites, ilustraciones oficiales y PokéAPI
  if (url.hostname.includes('pokeapi.co') || url.hostname.includes('githubusercontent.com')) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.status === 200) {
            cache.put(request, response.clone());
          }
          return response;
        } catch (err) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // App Shell local: Cache-First con fallback a red
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
