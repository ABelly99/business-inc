// Made by vite.config.ts. Keeps the whole game on the phone.
const V = "bi-6f9da8214420";
const CORE = ["./","assets/index-LZnfAMts.js","assets/bi-grotesk-CZBtEmR8.woff2","assets/index-B3PUT_1X.css","assets/newsreader-latin-wght-normal-B3hqqhV5.woff2","assets/schibsted-grotesk-latin-ext-wght-normal-CL5Yooja.woff2"];
const PICTURES = ["icon-180.png","icon-192.png","licences.txt","manifest.webmanifest","art/car-ev.webp","art/car-exec.webp","art/car-hybrid.webp","art/car-robo.webp","art/car-used.webp","art/car-van.webp","art/gift-court.webp","art/gift-ferry.webp","art/gift-garden.webp","art/gift-hospital.webp","art/gift-library.webp","art/gift-music.webp","art/gift-stadium.webp","art/item-aquarium.webp","art/item-bike.webp","art/item-capsule.webp","art/item-chess.webp","art/item-dino.webp","art/item-dog.webp","art/item-jet.webp","art/item-machine.webp","art/item-painting.webp","art/item-piano.webp","art/item-plant.webp","art/item-record.webp","art/item-roadster.webp","art/item-scope.webp","art/item-statue.webp","art/item-yacht.webp","art/plane-jet.webp","art/plane-long.webp","art/plane-prop.webp","art/plane-wide.webp","art/style-corner.webp","art/style-express.webp","art/style-grand.webp","art/style-green.webp","art/style-loft.webp"];
const fresh = (f) => new Request(f, { cache: 'reload' });
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then(async (c) => {
  await c.addAll(CORE.map(fresh));
  await Promise.all(PICTURES.map((f) => c.add(fresh(f)).catch(() => {})));
  await self.skipWaiting();
})));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('bi-') && n !== V).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // the newest version when there is internet, otherwise the one on the phone
    const late = new Promise((_, no) => setTimeout(no, 3500));
    e.respondWith(Promise.race([fetch(r).then((a) => (a.ok ? a : Promise.reject())), late]).catch(() => caches.match(r, { ignoreSearch: true, ignoreVary: true }).then((m) => m || caches.match('./', { ignoreVary: true })).then((m) => m || fetch(r))));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true, ignoreVary: true }).then((m) => m || fetch(r)));
});
