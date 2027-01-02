/* 站点 Service Worker：联网优先，断网时回退到本机缓存（看过的页面离线也能打开）
 * 版本号由 release.mjs 在每次发布时自动更新；CACHE 名随版本变化，旧缓存在激活时清理。 */
const VERSION = '20270102q';
const CACHE = 'zhu-site-' + VERSION;
const CORE = ['./', 'offline.html', 'site.webmanifest', 'favicon.ico', 'apple-touch-icon.png', 'assets/icons/icon-192.png', 'plc-interview.html', 'plc-interview-data.js?v=' + VERSION, 'plc-interview.js?v=' + VERSION, 'electrical-terms.html', 'electrical-terms-data.js?v=' + VERSION, 'electrical-terms.js?v=' + VERSION, 'plc-roadmap.html', 'plc-roadmap-data.js?v=' + VERSION, 'plc-roadmap.js?v=' + VERSION, 'commissioning.html', 'commissioning-data.js?v=' + VERSION, 'commissioning.js?v=' + VERSION, 'english-reading.html', 'english-reading.css?v=' + VERSION, 'english-reading-data.js?v=' + VERSION, 'english-reading.js?v=' + VERSION, 'course-route.html', 'course-route.css?v=' + VERSION, 'course-route-data.js?v=' + VERSION, 'course-route.js?v=' + VERSION, 'search.html', 'search.css?v=' + VERSION, 'search.js?v=' + VERSION, 'skills.html', 'skills.css?v=' + VERSION, 'skills-data.js?v=' + VERSION, 'skills.js?v=' + VERSION, 'training.html', 'training.css?v=' + VERSION, 'training-data.js?v=' + VERSION, 'training-data-tech.js?v=' + VERSION, 'training-data-parts.js?v=' + VERSION, 'training-data-scanner.js?v=' + VERSION, 'training-data-elec.js?v=' + VERSION, 'training-data-cases.js?v=' + VERSION, 'training.js?v=' + VERSION];
const OFFLINE_URL = new URL('offline.html', self.location).href;

function abs(u) {
  try { return new URL(u, self.location).href; } catch (e) { return u; }
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* 逐个预缓存：单个失败不影响其余（例如离线状态下更新） */
      return Promise.all(CORE.map(function (u) {
        return cache.add(new Request(abs(u), { cache: 'reload' })).catch(function () {});
      }));
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('zhu-site-') === 0 && k !== CACHE) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function cachePut(event, key, res) {
  if (!res || !res.ok || res.status !== 200) return;
  var copy = res.clone();
  event.waitUntil(caches.open(CACHE).then(function (c) { return c.put(key, copy); }).catch(function () {}));
}

function isStatic(url) {
  if (url.pathname.indexOf('/assets/') === 0) return true;
  if (/\/covers\//.test(url.pathname)) return true;
  return /\.(?:webp|png|jpe?g|gif|svg|ico|woff2?)$/i.test(url.pathname);
}

/* 静态图片：先用缓存，同时后台更新（stale-while-revalidate） */
function staleWhileRevalidate(event, req) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        cachePut(event, req, res);
        return res;
      }).catch(function () { return null; });
      if (cached) {
        event.waitUntil(network.then(function () {}));
        return cached;
      }
      return network.then(function (res) {
        return res || new Response('', { status: 504, statusText: 'offline' });
      });
    });
  });
}

/* 页面导航：始终先联网拿最新页；断网时用缓存，未缓存则给离线页 */
function handleNavigate(event, url) {
  var req = event.request;
  var key = url.origin + url.pathname; /* 去掉查询串，避免测试/追踪参数撑大缓存 */
  return fetch(req).then(function (res) {
    if (res && res.ok) cachePut(event, key, res);
    return res;
  }).catch(function () {
    return caches.open(CACHE).then(function (cache) {
      var tries = [key];
      if (url.pathname === '/' || url.pathname === '') tries.push(url.origin + '/index.html');
      if (/\/index\.html$/.test(url.pathname)) tries.push(url.origin + url.pathname.replace(/index\.html$/, ''));
      return nextMatch(cache, tries).then(function (hit) {
        if (hit) return hit;
        return cache.match(OFFLINE_URL).then(function (off) {
          if (off) return off;
          return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>离线</title><p style="font:16px/1.7 system-ui;padding:24px">当前没有网络，这个页面还没有缓存在本机。联网后再试。</p>', {
            status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        });
      });
    });
  });
}

function nextMatch(cache, keys) {
  if (!keys.length) return Promise.resolve(null);
  return cache.match(keys[0]).then(function (hit) {
    if (hit) return hit;
    return nextMatch(cache, keys.slice(1));
  });
}

/* 脚本 / 样式 / 数据：先联网（保证拿到新版本），断网才用缓存 */
function networkFirst(event, req) {
  return fetch(req).then(function (res) {
    if (res && res.ok) cachePut(event, req, res);
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) {
      return hit || caches.match(req, { ignoreSearch: true });
    }).then(function (hit) {
      return hit || new Response('', { status: 504, statusText: 'offline' });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  if (req.headers.has('range')) return;
  /* 音频交给浏览器直连：保证 Range 请求、进度条拖动与续播定位（服务端 206）始终可用 */
  if (/\.(?:mp3|m4a|ogg|wav|flac)$/i.test(url.pathname)) return;
  if (req.mode === 'navigate') { event.respondWith(handleNavigate(event, url)); return; }
  if (isStatic(url)) { event.respondWith(staleWhileRevalidate(event, req)); return; }
  event.respondWith(networkFirst(event, req));
});
