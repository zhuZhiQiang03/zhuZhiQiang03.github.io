/* 全站共用增强：离线缓存注册、站内链接预取、子页面「回到顶部」、更新提示
 * 各页面在 </body> 前引入；不需要页面本身做任何配合。 */
(function () {
  'use strict';

  var script = document.currentScript;
  var base;
  try { base = script && script.src ? new URL('.', script.src) : new URL('./', location.href); }
  catch (e) { base = null; }

  /* ---------- 1. 回到顶部（页面自己没有 #toTop、也没有底部快捷栏时自动注入） ---------- */
  function initToTop() {
    if (document.getElementById('toTop') || document.querySelector('.mobile-dock')) return;
    /* 只用带了站点样式表的页面（例如独立的 404 页不需要） */
    if (!document.querySelector('link[href*="styles.css"]')) return;
    var btn = document.createElement('button');
    btn.className = 'to-top solo';
    btn.id = 'toTop';
    btn.type = 'button';
    btn.setAttribute('aria-label', '回到顶部');
    btn.title = '回到顶部';
    btn.textContent = '↑';
    document.body.appendChild(btn);
    var ticking = false;
    function sync() {
      ticking = false;
      btn.classList.toggle('show', (window.scrollY || window.pageYOffset || 0) > 600);
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(sync);
    }, { passive: true });
    btn.addEventListener('click', function () {
      var reduce = false;
      try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }
      catch (e) { window.scrollTo(0, 0); }
    });
    sync();
  }

  /* ---------- 2. 站内链接预取：鼠标悬停或手指按下时提前拉取目标页 ---------- */
  function initPrefetch() {
    if (location.protocol === 'file:') return;
    try {
      var c = navigator.connection;
      if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    } catch (e) {}
    var seen = {};
    function prefetch(a) {
      if (!a || !a.href) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (e) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return;
      var isPage = /\.html?$/i.test(url.pathname) || url.pathname.charAt(url.pathname.length - 1) === '/';
      if (!isPage) return;
      var key = url.pathname + url.search;
      if (seen[key] || Object.keys(seen).length > 12) return;
      seen[key] = 1;
      var l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = key;
      document.head.appendChild(l);
    }
    function find(e) { return e.target && e.target.closest ? e.target.closest('a[href]') : null; }
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      prefetch(find(e));
    }, { passive: true });
    document.addEventListener('touchstart', function (e) {
      prefetch(find(e));
    }, { passive: true });
  }

  /* ---------- 3. 离线缓存 + 新版本提示 ---------- */
  function showUpdateBar(worker) {
    if (document.getElementById('swUpdate')) return;
    var bar = document.createElement('div');
    bar.id = 'swUpdate';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:300;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:7px 8px 7px 14px;border-radius:999px;background:#0f1c2e;color:#eaf2fc;font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.35);border:1px solid rgba(148,175,210,.28)';
    bar.innerHTML =
      '<span style="white-space:nowrap">站点有新版本</span>' +
      '<button type="button" data-sw="go" style="min-height:34px;padding:0 14px;border-radius:999px;border:0;background:#ffb454;color:#1a1204;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap">立即刷新</button>' +
      '<button type="button" data-sw="x" aria-label="关闭更新提示" style="width:34px;height:34px;border-radius:50%;border:0;background:transparent;color:#93a7bf;font-size:17px;line-height:1;cursor:pointer">×</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sw]') : null;
      if (!b) return;
      if (b.dataset.sw === 'x') { bar.remove(); return; }
      try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (err) {}
      /* 如果页面不是被 SW 接管（极少见），直接刷新 */
      if (!navigator.serviceWorker.controller) location.reload();
    });
  }

  function initSW() {
    if (!('serviceWorker' in navigator) || !base) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    var swUrl = new URL('sw.js', base).href;
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register(swUrl).then(function (reg) {
      function notify(worker) {
        if (!worker || !navigator.serviceWorker.controller) return;
        showUpdateBar(worker);
      }
      if (reg.waiting) notify(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed') notify(w);
        });
      });
      /* 手机端从后台切回前台时检查一次更新 */
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
      });
    }).catch(function () {});
  }

  /* ---------- 4. 未手动选过主题时，跟随系统深浅色实时切换 ---------- */
  function initSystemTheme() {
    var mq;
    try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) { return; }
    function onChange() {
      var stored = null;
      try { stored = localStorage.getItem('zhu-theme'); } catch (e) {}
      if (stored === 'light' || stored === 'dark') return;
      var t = mq.matches ? 'dark' : 'light';
      if (document.documentElement.dataset.theme === t) return;
      document.documentElement.dataset.theme = t;
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) { var c = m.getAttribute('data-' + t); if (c) m.setAttribute('content', c); }
      var btn = document.getElementById('themeBtn');
      if (btn) btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      try { document.dispatchEvent(new CustomEvent('zhu:themechange', { detail: { theme: t } })); } catch (e) {}
    }
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  function go() { initToTop(); initPrefetch(); initSW(); initSystemTheme(); }
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
})();
