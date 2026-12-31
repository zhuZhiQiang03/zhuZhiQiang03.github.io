(function () {
  'use strict';

  var DATA = window.SITE_DATA || {};
  var COURSE = window.COURSE_DATA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fmt = function (n) {
    if (n == null || !isFinite(Number(n))) return '';
    n = Number(n);
    return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(Math.round(n));
  };

  // ---------- 主题 ----------
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem('zhu-theme');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch (e) {}
  var themeBtn = $('#themeBtn');
  function syncThemeBtn() { if (themeBtn) themeBtn.setAttribute('aria-pressed', root.dataset.theme === 'dark' ? 'true' : 'false'); }
  syncThemeBtn();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = next;
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', next === 'dark' ? '#07111f' : '#f3f6fa');
      syncThemeBtn();
      try { localStorage.setItem('zhu-theme', next); } catch (e) {}
    });
  }

  // ---------- 复制 + 提示 ----------
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) {}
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
      return ok;
    } catch (e) { return false; }
  }
  var copyFeed = $('#copyFeed');
  if (copyFeed) copyFeed.addEventListener('click', async function () {
    var url = location.protocol === 'file:' ? 'https://zhuzhiqiang03.github.io/feed.xml' : new URL('feed.xml', location.href).href;
    var ok = await copyText(url);
    toast(ok ? '已复制订阅链接：' + url : '复制失败，请手动复制：' + url);
  });

  // ---------- 汇总动态 ----------
  var PLATFORM = {
    bilibili: { label: 'B站', cls: 'b-bili' },
    douyin: { label: '抖音', cls: 'b-dy' },
    xhs: { label: '小红书', cls: 'b-xhs' },
    wechat: { label: '公众号', cls: 'b-wx' }
  };
  var items = [];
  var courses = Array.isArray(COURSE.courses) ? COURSE.courses : [];
  if (courses.length) {
    courses.forEach(function (c) {
      var st = c.status === 'live' ? '已上线' : c.status === 'beta' ? '更新中' : '筹备中';
      items.push({
        kind: 'course', pinned: true, date: c.updatedAt || COURSE.updatedAt || '',
        badge: '课程', cls: 'b-course',
        title: '视频课程：' + (c.title || '新课程') + ' · ' + st,
        desc: c.subtitle || c.summary || '课程计划与章节大纲见课程页。',
        url: c.url || 'courses.html', external: /^https?:/.test(c.url || '')
      });
    });
  } else {
    items.push({
      kind: 'course', pinned: true, date: COURSE.updatedAt || '',
      badge: '课程', cls: 'b-course',
      title: '视频课程筹备中：' + (COURSE.plans || []).map(function (p) { return p.title; }).join(' / '),
      desc: COURSE.stageNote || '课程计划与章节大纲见课程页。',
      url: 'courses.html', external: false
    });
  }
  (DATA.videos || []).forEach(function (v) {
    var p = PLATFORM[v.platform] || { label: v.platform || '视频', cls: '' };
    items.push({
      kind: 'work', date: v.date || '', badge: p.label, cls: p.cls,
      title: v.title || '未命名视频', desc: v.views ? '播放 ' + fmt(v.views) + (v.likes ? ' · 赞 ' + fmt(v.likes) : '') : '',
      url: v.url || '', external: true
    });
  });
  (DATA.wechatArticles || []).forEach(function (a) {
    items.push({
      kind: 'work', date: a.date || '', badge: '公众号', cls: 'b-wx',
      title: a.title || '公众号图文', desc: '图文', url: a.url || '', external: true
    });
  });
  items.sort(function (a, b) {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0);
  });

  var workCount = (DATA.videos || []).length + (DATA.wechatArticles || []).length;
  var metaEl = $('#updatesMeta');
  if (metaEl) metaEl.textContent = '共 ' + fmt(workCount) + ' 条视频与图文 · 数据更新于 ' + (DATA.updatedAt || '—');

  // ---------- 筛选 ----------
  var filters = [
    { key: 'all', label: '全部' },
    { key: 'course', label: '课程' },
    { key: 'bilibili', label: 'B站' },
    { key: 'douyin', label: '抖音' },
    { key: 'xhs', label: '小红书' },
    { key: 'wechat', label: '公众号' }
  ];
  var initFilter = 'all';
  try {
    var fm = /[?&]f=([a-z]+)/.exec(location.search || '');
    if (fm) initFilter = fm[1];
  } catch (e) {}
  if (!filters.some(function (f) { return f.key === initFilter; })) initFilter = 'all';
  var state = { filter: initFilter, shown: 60 };
  function kindOf(it) {
    if (it.kind === 'course') return 'course';
    if (it.cls === 'b-bili') return 'bilibili';
    if (it.cls === 'b-dy') return 'douyin';
    if (it.cls === 'b-xhs') return 'xhs';
    return 'wechat';
  }
  function filtered() {
    if (state.filter === 'all') return items;
    return items.filter(function (it) { return kindOf(it) === state.filter; });
  }
  function renderFilters() {
    var counts = {};
    items.forEach(function (it) { var k = kindOf(it); counts[k] = (counts[k] || 0) + 1; });
    if (state.filter !== 'all' && !counts[state.filter]) state.filter = 'all';
    var host = $('#updateFilters');
    if (!host) return;
    host.innerHTML = filters.filter(function (f) { return f.key === 'all' || counts[f.key]; }).map(function (f) {
      var on = state.filter === f.key;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-filter="' + f.key + '" role="tab" aria-selected="' + on + '" aria-controls="updatesList" tabindex="' + (on ? '0' : '-1') + '">' +
        f.label + ' <span class="chip-n">' + (f.key === 'all' ? items.length : counts[f.key]) + '</span></button>';
    }).join('');
  }

  function monthLabel(iso) {
    var m = /^(\d{4})-(\d{2})/.exec(iso || '');
    return m ? m[1] + ' 年 ' + Number(m[2]) + ' 月' : '未标注日期';
  }
  function rowHTML(it) {
    var d = /^\d{4}-(\d{2})-(\d{2})/.exec(it.date || '');
    var dateText = it.date ? (d ? d[1] + '-' + d[2] : it.date) : '—';
    var inner =
      '<span class="u-date">' + esc(dateText) + '</span>' +
      '<span class="u-badge ' + esc(it.cls) + '">' + esc(it.badge) + '</span>' +
      '<span class="u-main"><span class="u-title">' + esc(it.title) + '</span>' +
      (it.desc ? '<span class="u-desc">' + esc(it.desc) + '</span>' : '') + '</span>' +
      '<span class="u-go" aria-hidden="true">' + (it.kind === 'course' ? '看课程 →' : '↗') + '</span>';
    if (!it.url) return '<div class="update-row is-static">' + inner + '</div>';
    return '<a class="update-row' + (it.kind === 'course' ? ' is-course' : '') + '" href="' + esc(it.url) + '"' + (it.external ? ' target="_blank" rel="noopener"' : '') + '>' + inner + '</a>';
  }
  function renderList() {
    var host = $('#updatesList');
    var more = $('#updatesMore');
    if (!host) return;
    var list = filtered();
    if (!list.length) {
      host.innerHTML = '<div class="empty-state">这里还没有内容。</div>';
      if (more) more.hidden = true;
      return;
    }
    var visible = list.slice(0, state.shown);
    var html = '';
    var lastMonth = null;
    visible.forEach(function (it) {
      if (it.pinned) { html += rowHTML(it); return; }
      var mk = monthLabel(it.date);
      if (mk !== lastMonth) {
        lastMonth = mk;
        html += '<div class="u-month"><span>' + esc(mk) + '</span></div>';
      }
      html += rowHTML(it);
    });
    host.innerHTML = html;
    if (more) {
      more.hidden = visible.length >= list.length;
      more.textContent = '加载更多（还有 ' + (list.length - visible.length) + ' 条）';
    }
  }
  var filterHost = $('#updateFilters');
  if (filterHost) {
    filterHost.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filter]');
      if (!b) return;
      state.filter = b.dataset.filter;
      state.shown = 60;
      try {
        if (history.replaceState) history.replaceState(null, '', b.dataset.filter === 'all' ? location.pathname : location.pathname + '?f=' + b.dataset.filter);
      } catch (err) {}
      renderFilters();
      renderList();
      var cur = filterHost.querySelector('[aria-selected="true"]');
      if (cur) cur.focus();
    });
    filterHost.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
      var tabs = Array.prototype.slice.call(filterHost.querySelectorAll('[data-filter]'));
      var idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      var next = idx;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else next = tabs.length - 1;
      tabs[next].click();
    });
  }
  var moreBtn = $('#updatesMore');
  if (moreBtn) moreBtn.addEventListener('click', function () {
    state.shown += 60;
    renderList();
  });

  var fu = $('#footerUpdated');
  if (fu) fu.textContent = '数据更新于 ' + (DATA.updatedAt || COURSE.updatedAt || '—');

  renderFilters();
  renderList();
})();
