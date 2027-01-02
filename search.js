/* 全站搜索页：静态索引 + 关键词搜索 + 分类筛选 + 命中高亮 + 无结果提示 */
(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var CATS = [
    { k: 'all', label: '全部' },
    { k: 'video', label: '视频' },
    { k: 'article', label: '图文' },
    { k: 'tool', label: '电气工具' },
    { k: 'interview', label: '面试题库' },
    { k: 'terms', label: '电气名词' },
    { k: 'english', label: '英语词汇' },
    { k: 'reading', label: '双语阅读' },
    { k: 'route', label: '学习路线' },
    { k: 'course', label: '课程' },
    { k: 'resource', label: '学习资料' },
    { k: 'cnc', label: '数控专题' },
    { k: 'skill', label: '工控 Skill' },
    { k: 'training', label: '培训课件' },
    { k: 'page', label: '专栏与页面' }
  ];
  var LABEL = {};
  CATS.forEach(function (c) { LABEL[c.k] = c.label; });
  var SUGS = ['PLC', '变频器', '伺服', '数控', '电机', '4–20mA', '面试', '传感器', 'safety'];
  var PAGE = 60;

  var input = document.getElementById('srInput');
  var clearBtn = document.getElementById('srClear');
  var chipsEl = document.getElementById('srChips');
  var summaryEl = document.getElementById('srSummary');
  var listEl = document.getElementById('srList');
  var moreBtn = document.getElementById('srMore');
  var emptyEl = document.getElementById('srEmpty');
  var emptyTitle = document.getElementById('srEmptyTitle');
  var emptyText = document.getElementById('srEmptyText');
  var sugsEl = document.getElementById('srSugs');
  var resetBtn = document.getElementById('srReset');
  var errorEl = document.getElementById('srError');
  var retryBtn = document.getElementById('srRetry');
  var recentEl = document.getElementById('srRecent');
  var recentListEl = document.getElementById('srRecentList');
  var recentClearBtn = document.getElementById('srRecentClear');
  var RECENT_KEY = 'zhu-search-recent';
  var RECENT_MAX = 8;

  var state = { q: '', cat: 'all', shown: PAGE, records: null, loading: false, recent: [] };

  function readUrl() {
    try {
      var p = new URLSearchParams(location.search);
      state.q = p.get('q') || '';
      var c = p.get('cat') || 'all';
      state.cat = LABEL[c] ? c : 'all';
    } catch (e) {}
    input.value = state.q;
  }
  function writeUrl() {
    try {
      var p = new URLSearchParams();
      if (state.q.trim()) p.set('q', state.q.trim());
      if (state.cat !== 'all') p.set('cat', state.cat);
      var s = p.toString();
      history.replaceState(null, '', s ? '?' + s : location.pathname);
    } catch (e) {}
  }

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* 最近搜索：本机保存最多 8 条，输入框为空时展示，可点选或一键清除 */
  function loadRecent() {
    try {
      var raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, RECENT_MAX);
    } catch (e) { return []; }
  }
  function saveRecent() {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(state.recent)); } catch (e) {}
  }
  function recordRecent(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim();
    if (!q || q.length > 40) return;
    var low = q.toLowerCase();
    state.recent = [q].concat(state.recent.filter(function (x) { return x.toLowerCase() !== low; })).slice(0, RECENT_MAX);
    saveRecent();
    renderRecent();
  }
  function renderRecent() {
    if (!recentEl) return;
    var show = !input.value.trim() && state.recent.length > 0;
    recentEl.hidden = !show;
    if (!show) { recentListEl.innerHTML = ''; return; }
    recentListEl.innerHTML = state.recent.map(function (q) {
      return '<button class="sr-recent-chip" type="button" data-recent="' + esc(q) + '">' + esc(q) + '</button>';
    }).join('');
  }
  function focusResult(i) {
    var nodes = listEl.querySelectorAll('.sr-item');
    if (!nodes.length) return false;
    var idx = Math.max(0, Math.min(nodes.length - 1, i));
    try { nodes[idx].focus(); } catch (e) {}
    return true;
  }
  function terms() { return state.q.trim().toLowerCase().split(/\s+/).filter(Boolean); }
  function hl(text, ts) {
    text = String(text == null ? '' : text);
    if (!ts.length) return esc(text);
    var re = new RegExp('(' + ts.map(escRe).join('|') + ')', 'gi');
    return text.split(re).map(function (part, i) {
      return i % 2 === 1 ? '<mark>' + esc(part) + '</mark>' : esc(part);
    }).join('');
  }
  function snippet(text, ts) {
    text = String(text == null ? '' : text);
    if (!text) return '';
    var low = text.toLowerCase(), pos = -1;
    for (var i = 0; i < ts.length; i++) {
      var p = low.indexOf(ts[i]);
      if (p >= 0 && (pos < 0 || p < pos)) pos = p;
    }
    if (pos < 0) return text.length > 150 ? text.slice(0, 149) + '…' : text;
    var start = Math.max(0, pos - 42), end = Math.min(text.length, pos + 96);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }

  function prepIndex(raw) {
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var it = raw[i];
      if (!it || !it.t || !LABEL[it.c]) continue;
      out.push({
        c: it.c, t: String(it.t), s: String(it.s || ''), u: String(it.u || ''), x: String(it.x || ''),
        _t: String(it.t).toLowerCase(), _b: (LABEL[it.c] + ' ' + String(it.s || '') + ' ' + String(it.x || '')).toLowerCase()
      });
    }
    return out;
  }

  function score(it, ts) {
    if (!ts.length) return 1;
    var sc = 0;
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i], p = it._t.indexOf(t);
      if (p === 0) sc += 6;
      else if (p > 0) sc += 4;
      else if (it._b.indexOf(t) >= 0) sc += 1;
      else return 0;
    }
    return sc;
  }

  function search() {
    if (!state.records) return [];
    var ts = terms();
    var out = [];
    for (var i = 0; i < state.records.length; i++) {
      var it = state.records[i];
      var sc = score(it, ts);
      if (sc > 0) out.push({ it: it, sc: sc, i: i });
    }
    if (ts.length) out.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return out;
  }

  function renderChips(all) {
    var counts = { all: all.length };
    all.forEach(function (r) { counts[r.it.c] = (counts[r.it.c] || 0) + 1; });
    chipsEl.innerHTML = CATS.map(function (c) {
      var n = counts[c.k] || 0;
      return '<button class="sr-chip' + (n ? '' : ' is-zero') + '" type="button" role="tab" aria-selected="' + (state.cat === c.k) + '" data-cat="' + c.k + '">' +
        esc(c.label) + ' <em>' + n + '</em></button>';
    }).join('');
  }

  function itemHtml(it, ts) {
    var ext = /^https?:/i.test(it.u);
    return '<a class="sr-item" href="' + esc(it.u || '#') + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + ' data-cat="' + esc(it.c) + '">' +
      '<span class="sr-item-top"><span class="sr-cat">' + esc(LABEL[it.c] || '') + '</span>' +
      (it.x ? '<span class="sr-extra">' + hl(it.x, ts) + '</span>' : '') +
      (ext ? '<span class="sr-ext">外部平台 ↗</span>' : '<span class="sr-ext">站内页面</span>') +
      '</span>' +
      '<span class="sr-item-title">' + hl(it.t, ts) + '</span>' +
      (it.s ? '<span class="sr-item-sub">' + hl(snippet(it.s, ts), ts) + '</span>' : '') +
      '</a>';
  }

  function render() {
    if (!state.records) return;
    var ts = terms();
    var all = search();
    var list = state.cat === 'all' ? all : all.filter(function (r) { return r.it.c === state.cat; });
    var qLabel = state.q.trim();
    var browseNone = !qLabel && state.cat === 'all';
    if (browseNone) list = [];
    renderChips(all);

    var catLabel = state.cat === 'all' ? '' : LABEL[state.cat];
    if (!qLabel && state.cat === 'all') {
      summaryEl.innerHTML = '已收录 <b>' + state.records.length + '</b> 条内容。输入关键词开始搜索，或点上面的分类浏览。';
    } else {
      summaryEl.innerHTML = '找到 <b>' + list.length + '</b> 条' +
        (qLabel ? '与「' + esc(qLabel) + '」相关的内容' : '') +
        (catLabel ? '（分类：' + esc(catLabel) + '）' : '') +
        (list.length > state.shown ? '，当前先显示前 ' + state.shown + ' 条' : '') + '。';
    }

    var empty = list.length === 0 && !browseNone;
    emptyEl.hidden = !empty;
    listEl.hidden = empty || browseNone;
    moreBtn.hidden = empty || browseNone || list.length <= state.shown;
    if (empty) {
      listEl.innerHTML = '';
      if (qLabel) {
        emptyTitle.textContent = '没有找到「' + qLabel + '」相关的内容';
        emptyText.textContent = '可能是关键词太具体，或这部分内容还没收录。换个说法，或者点下面这些常见词试试。';
      } else {
        emptyTitle.textContent = '「' + (catLabel || '这个分类') + '」下暂时没有内容';
        emptyText.textContent = '切换到「全部」看看其他分类，或直接输入关键词搜索。';
      }
      return;
    }
    var shown = list.slice(0, state.shown);
    listEl.innerHTML = shown.map(function (r) { return itemHtml(r.it, ts); }).join('');
  }

  function syncClear() { clearBtn.hidden = !input.value; }

  function refresh(resetShown) {
    state.q = input.value;
    if (resetShown !== false) state.shown = PAGE;
    writeUrl();
    syncClear();
    renderRecent();
    render();
    if (state.cat !== 'all' && state.q.trim() && listEl.hidden) { /* empty handled inside render */ }
  }

  function bind() {
    input.addEventListener('input', function () { refresh(true); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); input.value = ''; refresh(true); return; }
      if (e.key === 'ArrowDown') {
        if (!listEl.hidden && listEl.querySelector('.sr-item')) { e.preventDefault(); focusResult(0); return; }
      }
      if (e.key === 'Enter' && state.q.trim()) {
        e.preventDefault();
        if (listEl.querySelector('.sr-item')) {
          recordRecent(state.q);
          if (Z.toast) Z.toast('已记入最近搜索');
        }
      }
    });
    listEl.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('.sr-item') : null;
      if (a && state.q.trim()) recordRecent(state.q);
    });
    listEl.addEventListener('keydown', function (e) {
      var a = e.target.closest ? e.target.closest('.sr-item') : null;
      if (!a) return;
      var nodes = Array.prototype.slice.call(listEl.querySelectorAll('.sr-item'));
      var idx = nodes.indexOf(a);
      if (e.key === 'ArrowDown') { e.preventDefault(); if (idx >= 0 && idx < nodes.length - 1) nodes[idx + 1].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (idx > 0) nodes[idx - 1].focus(); else input.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); if (nodes.length) nodes[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); if (nodes.length) nodes[nodes.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); input.focus(); }
    });
    clearBtn.addEventListener('click', function () { input.value = ''; refresh(true); input.focus(); });
    chipsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      refresh(true);
      var cur = chipsEl.querySelector('[aria-selected="true"]');
      if (cur && cur.focus) { try { cur.focus(); } catch (err) {} }
    });
    moreBtn.addEventListener('click', function () { state.shown += PAGE; render(); });
    resetBtn.addEventListener('click', function () {
      input.value = ''; state.cat = 'all'; refresh(true); input.focus();
    });
    sugsEl.innerHTML = SUGS.map(function (s) { return '<button class="sr-sug" type="button" data-sug="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
    sugsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sug]');
      if (!b) return;
      input.value = b.getAttribute('data-sug');
      state.cat = 'all';
      recordRecent(input.value);
      refresh(true);
      input.focus();
    });
    if (recentEl) {
      recentEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-recent]') : null;
        if (!b) return;
        input.value = b.getAttribute('data-recent');
        state.cat = 'all';
        refresh(true);
        input.focus();
      });
      recentClearBtn.addEventListener('click', function () {
        state.recent = [];
        saveRecent();
        renderRecent();
        input.focus();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        e.preventDefault(); input.focus(); input.select();
      }
    });
  }

  var INDEX_SRC = 'search-index.js?v=20270102o';
  function loadIndex(force) {
    if (state.loading) return;
    state.loading = true;
    errorEl.hidden = true;
    summaryEl.textContent = '正在加载搜索索引…';
    listEl.innerHTML = '';
    moreBtn.hidden = true;
    emptyEl.hidden = true;
    var old = document.getElementById('srIndexScript');
    if (old) old.remove();
    window.SEARCH_INDEX = undefined;
    var s = document.createElement('script');
    s.id = 'srIndexScript';
    s.src = INDEX_SRC + (force ? '&t=' + Date.now() : '');
    s.onload = function () {
      state.loading = false;
      if (!Array.isArray(window.SEARCH_INDEX) || !window.SEARCH_INDEX.length) { showError(); return; }
      state.records = prepIndex(window.SEARCH_INDEX);
      render();
    };
    s.onerror = function () { state.loading = false; showError(); };
    document.head.appendChild(s);
  }
  function showError() {
    errorEl.hidden = false;
    summaryEl.textContent = '搜索索引加载失败';
    chipsEl.innerHTML = '';
    listEl.innerHTML = '';
    moreBtn.hidden = true;
    emptyEl.hidden = true;
  }

  state.recent = loadRecent();
  readUrl();
  bind();
  syncClear();
  renderRecent();
  loadIndex(false);
  retryBtn.addEventListener('click', function () { loadIndex(true); });

  window.addEventListener('popstate', function () {
    readUrl(); state.cat = state.cat || 'all'; state.shown = PAGE;
    if (state.records) render();
  });
})();
