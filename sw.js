// オフラインでも起動できるように、アプリのファイルをスマホに保存しておく。
// 電波があるときは最新版を取りに行き（3秒で返事がなければ保存版を使う）、
// 機内モードなどで取れないときは保存しておいたものを使う。
const CACHE = 'daily-training-v31';
const FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './pt/',
  './pt/pt.js',
  './pt/manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('daily-training-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromNetwork(req) {
  return fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    const net = fromNetwork(req);
    if (!cached) {
      return net.catch(() => caches.match('./index.html'));
    }
    // サイトがエラー（404・500など）を返したときも、保存版で起動する
    const fresh = net.then((res) => (res.ok ? res : cached), () => cached);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), 3000));
    return Promise.race([fresh, timeout]);
  })());
});
