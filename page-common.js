/* 新页面共用：主题切换、提示、复制、格式化（learn / resources / about / stats） */
(function () {
  'use strict';
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem('zhu-theme');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch (e) {}
  var meta = document.querySelector('meta[name="theme-color"]');
  function paintMeta() {
    if (meta) meta.setAttribute('content', root.dataset.theme === 'dark' ? '#07111f' : '#f3f6fa');
  }
  paintMeta();
  var themeBtn = document.getElementById('themeBtn');
  function syncBtn() {
    if (themeBtn) themeBtn.setAttribute('aria-pressed', root.dataset.theme === 'dark' ? 'true' : 'false');
  }
  syncBtn();
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    syncBtn();
    paintMeta();
    try { localStorage.setItem('zhu-theme', next); } catch (e) {}
  });

  document.addEventListener('zhu:themechange', function (e) {
    var t = e && e.detail && e.detail.theme;
    if (t === 'dark' || t === 'light') { paintMeta(); syncBtn(); }
  });

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  function copyFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyFallback(text); });
    }
    return Promise.resolve(copyFallback(text));
  }
  function fmt(n) {
    if (n == null || !isFinite(Number(n))) return '—';
    n = Number(n);
    return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(Math.round(n));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!el) return;
    var val = el.getAttribute('data-copy') || '';
    copyText(val).then(function (ok) {
      toast(ok ? '已复制：' + val : '复制失败，请手动选择文字复制');
    });
  });

  window.ZHU = { toast: toast, copyText: copyText, fmt: fmt, esc: esc };
})();
