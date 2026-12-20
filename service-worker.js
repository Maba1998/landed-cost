/* حاسبة التكلفة الواقعة — service worker
   الغرض: تشغيل الصفحة بلا إنترنت بعد أول تحميل، وتحديثها عند توفر نسخة جديدة. */
const VERSION = 'landed-cost-v1';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png',
  'apple-touch-icon-180.png'
];
const abs = (p) => new URL(p, self.location.href).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(SHELL.map(abs)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // التنقل بين الصفحات: من الشبكة أولاً حتى تصل التحديثات، ومن الذاكرة عند انقطاع الشبكة.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'reload' })
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(abs('index.html'), copy)).catch(() => {});
          return res;
        })
        .catch(() =>
          caches.match(abs('index.html'), { ignoreSearch: true })
            .then((hit) => hit || caches.match(abs('./'), { ignoreSearch: true }))
        )
    );
    return;
  }

  // بقية الملفات: من الذاكرة أولاً.
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
