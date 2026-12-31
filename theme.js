/* 工作台通用主题切换：与主站共用 localStorage 的 zhu-theme（深色 / 浅色）
 * 页面需提供 #themeBtn，可选 .t-ico 与 .t-lbl 子节点用于同步图标文案。
 */
(function () {
  'use strict';
  var root = document.documentElement;
  try {
    var s = localStorage.getItem('zhu-theme');
    if (s === 'light' || s === 'dark') root.dataset.theme = s;
  } catch (e) {}
  var btn = document.getElementById('themeBtn');
  function meta() {
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) return;
    var dark = root.dataset.theme === 'dark';
    m.setAttribute('content', dark ? (m.getAttribute('data-dark') || '#0b1120') : (m.getAttribute('data-light') || m.getAttribute('content')));
  }
  function sync() {
    var dark = root.dataset.theme === 'dark';
    if (btn) {
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('title', dark ? '切换到浅色主题' : '切换到深色主题');
      var ico = btn.querySelector('.t-ico');
      if (ico) ico.textContent = dark ? '☀' : '☾';
      var lbl = btn.querySelector('.t-lbl');
      if (lbl) lbl.textContent = dark ? '浅色' : '深色';
    }
    meta();
  }
  document.addEventListener('zhu:themechange', sync);
  if (btn) {
    btn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('zhu-theme', next); } catch (e) {}
      sync();
    });
  }
  sync();
})();
