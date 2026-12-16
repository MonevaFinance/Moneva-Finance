// Service worker Moneva: aplikasi tetap terbuka saat offline (cache-first untuk aset sendiri)
// dan klik notifikasi membuka aplikasi.
const VERSION = 'moneva-v5';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/db.js', 'js/schema.js', 'js/config.js', 'js/util.js', 'js/i18n.js', 'js/lang-en.js', 'js/icons.js', 'js/charts.js',
  'js/covers.js', 'js/scenes.js', 'js/biz.js', 'js/nota.js', 'js/story.js', 'js/share.js', 'share.html', 'js/ui.js', 'js/personas.js', 'js/analytics.js', 'js/seed.js', 'js/ai.js', 'js/ai-prompts.js', 'js/xlsx.js', 'js/export.js', 'js/export-acc.js', 'js/export-extra.js', 'js/accounting.js',
  'js/views/dashboard.js', 'js/views/transactions.js', 'js/views/input.js', 'js/views/split.js', 'js/views/wallets.js', 'js/views/journal.js',
  'js/views/goals.js', 'js/views/calendar.js', 'js/views/reports.js', 'js/views/products.js', 'js/views/budget.js', 'js/views/assistant.js',
  'js/views/settings.js', 'js/views/onboarding.js', 'js/views/cover.js', 'js/views/auth.js', 'js/views/accounting.js', 'js/views/dues.js', 'js/views/reimburse.js', 'js/views/credits.js', 'js/views/import.js',
  'assets/icons/icon-192.png', 'assets/brand/logo-mark.png', 'assets/brand/logo-mark-dark.png', 'assets/brand/logo-full.png', 'assets/brand/logo-full-dark.png', 'assets/brand/mobi.png', 'assets/brand/mobi-head.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== SHARE_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// "Bagikan ke Moneva": file dari galeri/aplikasi lain disimpan sementara, lalu aplikasi dibuka untuk memprosesnya
const SHARE_CACHE = 'moneva-share';
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData();
        const file = form.getAll('file').find(f => f && typeof f === 'object');
        if (file) {
          const c = await caches.open(SHARE_CACHE);
          await c.put('shared-file', new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream', 'x-name': encodeURIComponent(file.name || 'file') } }));
        }
      } catch { /* abaikan */ }
      return Response.redirect(new URL('./#/tx?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase, Gemini, font: langsung ke jaringan
  // jaringan dulu (agar pembaruan cepat terlihat), cache sebagai cadangan offline
  e.respondWith(fetch(e.request).then(res => {
    const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./#/calendar');
  }));
});
