/* YMBike 서비스 워커 — 오프라인에서도 앱이 열립니다. */
const CACHE = 'ymbike-v58';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=57',
  './config.js?v=57',
  './data.js?v=57',
  './manual-data.js?v=57',
  './app.js?v=57',
  './manifest.json?v=57',
  './assets/icon-192.png?v=57',
  './assets/icon-512.png?v=57',
  './assets/icon-maskable-512.png?v=57',
  './assets/apple-touch-icon.png?v=57',
  './assets/favicon-32.png?v=57'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 외부 API(날씨 등)는 항상 네트워크 우선
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // config.js 는 설정 파일이라 항상 네트워크 우선 (수정 즉시 반영)
  if (/\/config\.js$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        // 백그라운드에서 최신본으로 갱신
        fetch(req).then((res) => {
          if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res));
        }).catch(() => {});
        return hit;
      }
      return fetch(req).then((res) => {
        if (res && res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow('./#/f/check');
    })
  );
});
