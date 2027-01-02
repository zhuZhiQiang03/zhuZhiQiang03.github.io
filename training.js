/* 非标设备培训课件页：课程切换 / 章节跳转 / 逐页翻页 / 本页文字 / 全课程搜索 / 看课进度 / 放大查看 */
(function () {
  'use strict';

  var DATA = window.TRAINING_DATA;
  if (!DATA || !Array.isArray(DATA.courses) || !DATA.courses.length) return;

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var toast = Z.toast || function () {};
  function copyText(text) {
    if (Z.copyText) return Z.copyText(text);
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    return Promise.resolve(false);
  }

  var courses = DATA.courses;
  var byId = {};
  courses.forEach(function (c) { byId[c.id] = c; });

  var $ = function (id) { return document.getElementById(id); };
  var PAGE_CACHE = window.TRAINING_PAGES || (window.TRAINING_PAGES = {});
  var seen = readJSON('zhu-training-seen', {});
  var pos = readJSON('zhu-training-pos', {});
  var state = {
    cid: courses[0].id,
    page: 1,
    search: '',
    scopeAll: false,
    results: null,
    searching: false,
    lbOpen: false,
    lbZoom: false,
    loadError: false,
    reqSeq: 0
  };
  var loadPromises = {};
  var searchTimer = 0;
  var lastFocus = null;

  function readJSON(key, fb) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fb;
    } catch (e) { return fb; }
  }
  function writeJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function pad3(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }
  function imgUrl(cid, n) { return 'assets/training/' + cid + '/p' + pad3(n) + '.webp'; }
  /* 更新「看原图」链接：当前页高清原图，新标签页直接打开 */
  function syncOrig() {
    var c = byId[state.cid];
    if (!c) return;
    var href = imgUrl(state.cid, state.page);
    var label = c.short + ' 第 ' + state.page + ' 页高清原图（新标签页打开）';
    var ids = ['trOrig', 'trLbOrig'], i, a;
    for (i = 0; i < ids.length; i++) {
      a = $(ids[i]);
      if (a) { a.href = href; a.title = label; a.setAttribute('aria-label', label); }
    }
  }
  function pagesOf(cid) { return PAGE_CACHE[cid] || null; }
  function pageOf(cid, n) {
    var list = pagesOf(cid);
    return list && list[n - 1] ? list[n - 1] : null;
  }
  function chapterOf(c, n) {
    for (var i = 0; i < c.chapters.length; i++) {
      var ch = c.chapters[i];
      if (n >= ch.from && n <= ch.to) return ch;
    }
    return c.chapters[c.chapters.length - 1];
  }
  function seenCount(cid) {
    var c = byId[cid];
    var m = seen[cid];
    if (!c || !m) return 0;
    var n = 0;
    for (var k in m) {
      if (Object.prototype.hasOwnProperty.call(m, k)) {
        var v = parseInt(k, 10);
        if (v >= 1 && v <= c.pages) n++;
      }
    }
    return n;
  }
  function markSeen(cid, n) {
    if (!seen[cid] || typeof seen[cid] !== 'object') seen[cid] = {};
    if (seen[cid][n]) return false;
    seen[cid][n] = 1;
    writeJSON('zhu-training-seen', seen);
    return true;
  }

  /* ---------- 按需加载课程文字 ---------- */
  function loadCourse(cid) {
    if (pagesOf(cid)) return Promise.resolve(pagesOf(cid));
    if (loadPromises[cid]) return loadPromises[cid];
    var c = byId[cid];
    if (!c) return Promise.reject(new Error('unknown course'));
    loadPromises[cid] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = c.data;
      s.async = true;
      s.onload = function () {
        loadPromises[cid] = null;
        if (pagesOf(cid)) resolve(pagesOf(cid));
        else reject(new Error('empty data'));
      };
      s.onerror = function () {
        loadPromises[cid] = null;
        reject(new Error('load failed'));
      };
      document.head.appendChild(s);
    });
    return loadPromises[cid];
  }

  /* ---------- 顶部统计 ---------- */
  function renderStats() {
    var host = $('trStats');
    if (!host) return;
    var caseCourse = byId.cases;
    var stats = [
      { v: courses.length, l: '门培训课程' },
      { v: DATA.totalPages.toLocaleString('en-US'), l: '页课件' },
      { v: DATA.totalChapters, l: '个章节' },
      { v: caseCourse ? caseCourse.pages : 0, l: '页调试案例库' }
    ];
    host.innerHTML = stats.map(function (s) {
      return '<div class="tr-stat"><b>' + esc(s.v) + '</b><span>' + esc(s.l) + '</span></div>';
    }).join('');
    var meta = $('trMeta');
    if (meta) {
      meta.textContent = '课件整理于 ' + (DATA.updatedAt || '2027-01-02') + ' · 每页课件图首次打开时按需加载；看课进度只保存在你现在的浏览器里。';
    }
  }

  /* ---------- 课程卡片 ---------- */
  function renderCourses() {
    var host = $('trCourses');
    if (!host) return;
    host.innerHTML = courses.map(function (c, i) {
      var sc = seenCount(c.id);
      var pct = Math.round(sc / c.pages * 100);
      var active = c.id === state.cid;
      return '<button class="tr-course' + (active ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-course="' + esc(c.id) + '">' +
        '<span class="tr-course-top"><span class="tr-course-no">0' + (i + 1) + '</span><span class="tr-course-badge">' + esc(c.badge) + '</span></span>' +
        '<b class="tr-course-name">' + esc(c.name) + '</b>' +
        '<span class="tr-course-desc">' + esc(c.desc) + '</span>' +
        '<span class="tr-course-meta"><span>' + c.pages + ' 页</span><span>' + c.chapters.length + ' 个章节</span></span>' +
        '<span class="tr-course-prog"><i style="width:' + pct + '%"></i></span>' +
        '<span class="tr-course-foot"><span data-seen-txt>' + (sc ? '已看 ' + sc + ' / ' + c.pages + ' 页' : '还没开始看') + '</span><span class="tr-course-go">' + (active ? '正在看' : '进入课程 →') + '</span></span>' +
      '</button>';
    }).join('');
  }
  function updateCourseCardProgress(cid) {
    var card = document.querySelector('.tr-course[data-course="' + cid + '"]');
    if (!card) return;
    var c = byId[cid];
    var sc = seenCount(cid);
    var pct = Math.round(sc / c.pages * 100);
    var bar = card.querySelector('.tr-course-prog i');
    if (bar) bar.style.width = pct + '%';
    var txt = card.querySelector('[data-seen-txt]');
    if (txt) txt.textContent = sc ? '已看 ' + sc + ' / ' + c.pages + ' 页' : '还没开始看';
  }

  /* ---------- 侧栏：目录 / 进度 / 章节 ---------- */
  function renderSidebar() {
    var c = byId[state.cid];
    var title = $('trSideTitle');
    if (title) title.textContent = c.short + ' · 目录';
    var meta = $('trSideMeta');
    if (meta) meta.textContent = c.pages + ' 页 · ' + c.chapters.length + ' 章';
    var list = $('trChapters');
    if (list) {
      list.innerHTML = c.chapters.map(function (ch) {
        var active = state.page >= ch.from && state.page <= ch.to;
        var done = 0;
        var m = seen[c.id] || {};
        for (var p = ch.from; p <= ch.to; p++) { if (m[p]) done++; }
        var total = ch.to - ch.from + 1;
        return '<button class="tr-ch' + (active ? ' is-active' : '') + (done >= total ? ' is-done' : '') + '" type="button" data-ch="' + ch.no + '" data-from="' + ch.from + '" aria-current="' + (active ? 'true' : 'false') + '">' +
          '<span class="tr-ch-no">' + (ch.no < 10 ? '0' : '') + ch.no + '</span>' +
          '<span class="tr-ch-txt"><b>' + esc(ch.title) + '</b><span>P' + ch.from + (ch.to > ch.from ? '–' + ch.to : '') + ' · ' + total + ' 页' + (done ? ' · 已看 ' + done : '') + '</span></span>' +
        '</button>';
      }).join('');
    }
    renderProgress();
  }
  function renderProgress() {
    var c = byId[state.cid];
    var sc = seenCount(c.id);
    var pct = Math.round(sc / c.pages * 100);
    var fill = $('trProgFill');
    if (fill) fill.style.width = pct + '%';
    var txt = $('trProgText');
    if (txt) txt.textContent = '已看 ' + sc + ' / ' + c.pages + ' 页（' + pct + '%）';
    var totalEl = $('trTotal');
    if (totalEl) totalEl.textContent = String(c.pages);
    var jump = $('trJump');
    if (jump) jump.max = String(c.pages);
  }
  function updateActiveChapter() {
    var c = byId[state.cid];
    var ch = chapterOf(c, state.page);
    var nodes = document.querySelectorAll('#trChapters .tr-ch');
    for (var i = 0; i < nodes.length; i++) {
      var on = Number(nodes[i].getAttribute('data-ch')) === ch.no;
      nodes[i].classList.toggle('is-active', on);
      nodes[i].setAttribute('aria-current', on ? 'true' : 'false');
      if (on && window.innerWidth > 900 && nodes[i].scrollIntoView) {
        // 只在侧栏内部滚动，不带动整页
        var list = $('trChapters');
        if (list) {
          var top = nodes[i].offsetTop - list.offsetTop;
          if (top < list.scrollTop || top + nodes[i].offsetHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = Math.max(0, top - 8);
          }
        }
      }
    }
  }

  /* ---------- 翻页与展示 ---------- */
  function setHash(cid, n) {
    var h = '#' + cid + '-' + n;
    if (location.hash !== h) {
      try { history.replaceState(null, '', h); } catch (e) { location.hash = h; }
    }
  }
  function parseHash() {
    var m = /^#([a-z]+)-(\d+)$/.exec(location.hash || '');
    if (!m) return null;
    var c = byId[m[1]];
    if (!c) return null;
    var n = parseInt(m[2], 10);
    if (!(n >= 1 && n <= c.pages)) return null;
    return { cid: m[1], page: n };
  }

  var imgRetry = 0;
  function showImage(cid, n, force) {
    syncOrig();
    var img = $('trImg');
    var loading = $('trLoading');
    var c = byId[cid];
    var p = pageOf(cid, n);
    var url = imgUrl(cid, n) + (force ? '?r=' + Date.now() : '');
    state.loadError = false;
    if (loading) {
      loading.hidden = false;
      loading.classList.remove('is-error');
      loading.textContent = '课件加载中…';
    }
    if (!img) return;
    img.classList.remove('is-ready');
    img.onload = function () {
      if (loading) loading.hidden = true;
      img.classList.add('is-ready');
    };
    img.onerror = function () {
      state.loadError = true;
      if (loading) {
        loading.hidden = false;
        loading.classList.add('is-error');
        loading.textContent = '课件图加载失败，点这里重试';
      }
    };
    img.alt = c.short + ' 第 ' + n + ' 页' + (p ? '：' + p.t : '');
    img.src = url;
    if (state.lbOpen) syncLightbox();
  }

  function fillText(cid, n) {
    var pre = $('trText');
    var p = pageOf(cid, n);
    var c = byId[cid];
    var ch = chapterOf(c, n);
    var capTitle = $('trCapTitle');
    var capCh = $('trCapCh');
    if (capCh) capCh.textContent = '第 ' + ch.no + ' 章 · ' + ch.title + ' · P' + n;
    if (capTitle) capTitle.textContent = p ? p.t : (pagesOf(cid) ? '（第 ' + n + ' 页）' : ch.title);
    if (pre) {
      if (!pagesOf(cid)) pre.textContent = '正在加载本页文字…';
      else pre.textContent = (p && p.x && p.x.trim()) ? p.x : '（此页没有可提取的文字，请看上方课件图）';
    }
  }

  function openPage(cid, n, opts) {
    opts = opts || {};
    var c = byId[cid];
    if (!c) { c = courses[0]; cid = c.id; }
    n = parseInt(n, 10);
    if (!(n >= 1)) n = 1;
    if (n > c.pages) n = c.pages;
    var prevCid = state.cid;
    state.cid = cid;
    state.page = n;
    pos[cid] = n;
    pos._last = cid;
    writeJSON('zhu-training-pos', pos);

    if (prevCid !== cid) {
      renderCourses();
    }
    renderSidebar();
    if (!opts.fromHash) setHash(cid, n);

    var cur = $('trCur');
    if (cur) cur.textContent = String(n);
    var prev = $('trPrev');
    if (prev) prev.disabled = n <= 1;
    var next = $('trNext');
    if (next) next.disabled = n >= c.pages;
    var jump = $('trJump');
    if (jump) { jump.max = String(c.pages); jump.value = ''; }

    if (markSeen(cid, n)) {
      updateCourseCardProgress(cid);
      renderSidebar(); // 更新章节里的“已看 n”
    }
    updateActiveChapter();
    renderProgress();

    fillText(cid, n);
    showImage(cid, n, false);

    loadCourse(cid).then(function () {
      if (state.cid !== cid || state.page !== n) return;
      fillText(cid, n);
      if (state.lbOpen) syncLightbox();
    }).catch(function () {
      var pre = $('trText');
      if (pre && state.cid === cid && state.page === n) pre.textContent = '本页文字加载失败，可直接查看上方课件图；刷新页面后可重试。';
    });
  }

  function step(delta) {
    var c = byId[state.cid];
    var n = state.page + delta;
    if (n < 1) { toast('已经是第一页了'); return; }
    if (n > c.pages) { toast('已经是最后一页了'); return; }
    openPage(state.cid, n);
  }

  /* ---------- 搜索 ---------- */
  function matchPage(p, terms) {
    var hay = (p.t + '\n' + p.x).toLowerCase();
    var flat = null;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i];
      if (hay.indexOf(t) >= 0) continue;
      var tf = t.replace(/\s+/g, '');
      if (!tf) continue;
      if (flat === null) flat = hay.replace(/\s+/g, '');
      if (flat.indexOf(tf) < 0) return false;
    }
    return true;
  }
  function escReg(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function highlighted(text, terms) {
    var out = esc(text);
    var list = terms.map(function (t) { return esc(t); }).filter(Boolean).sort(function (a, b) { return b.length - a.length; });
    if (!list.length) return out;
    var re = new RegExp(list.map(escReg).join('|'), 'gi');
    return out.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
  }
  function snippet(x, terms) {
    var plain = x.replace(/\s+/g, ' ');
    var low = plain.toLowerCase();
    var pos = -1;
    for (var i = 0; i < terms.length; i++) {
      var k = low.indexOf(terms[i]);
      if (k >= 0 && (pos < 0 || k < pos)) pos = k;
    }
    if (pos < 0) pos = 0;
    var from = Math.max(0, pos - 38);
    var to = Math.min(plain.length, pos + 96);
    return (from > 0 ? '…' : '') + plain.slice(from, to) + (to < plain.length ? '…' : '');
  }

  function runSearch(raw) {
    var q = String(raw == null ? '' : raw).trim();
    state.search = q;
    var resultsEl = $('trResults');
    var stageWrap = $('trStageWrap');
    if (!q) {
      state.results = null;
      state.searching = false;
      if (resultsEl) { resultsEl.hidden = true; resultsEl.innerHTML = ''; }
      if (stageWrap) stageWrap.hidden = false;
      return;
    }
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var scopeIds = state.scopeAll ? courses.map(function (c) { return c.id; }) : [state.cid];
    var seq = ++state.reqSeq;
    var missing = scopeIds.filter(function (id) { return !pagesOf(id); });
    if (missing.length && resultsEl && stageWrap) {
      state.searching = true;
      stageWrap.hidden = true;
      resultsEl.hidden = false;
      resultsEl.innerHTML = '<div class="tr-res-head"><b>正在加载课程文字…</b><span>' + (state.scopeAll ? '正在载入全部 5 门课程的逐页文字' : '正在载入本课程逐页文字') + '</span></div>';
    }
    Promise.all(scopeIds.map(function (id) { return loadCourse(id).catch(function () { return null; }); })).then(function () {
      if (seq !== state.reqSeq) return;
      state.searching = false;
      if (state.search !== q) return;
      var hits = [];
      scopeIds.forEach(function (cid) {
        var list = pagesOf(cid);
        if (!list) return;
        for (var i = 0; i < list.length; i++) {
          if (matchPage(list[i], terms)) hits.push({ cid: cid, n: list[i].n, t: list[i].t, x: list[i].x });
        }
      });
      state.results = hits;
      renderResults(q, terms, hits, scopeIds);
    });
  }

  function renderResults(q, terms, hits, scopeIds) {
    var box = $('trResults');
    var stageWrap = $('trStageWrap');
    if (!box || !stageWrap) return;
    stageWrap.hidden = true;
    box.hidden = false;
    var scopeLabel = scopeIds.length > 1 ? '全部 ' + scopeIds.length + ' 门课程' : '《' + byId[scopeIds[0]].short + '》';
    var limit = 80;
    var listHtml = hits.slice(0, limit).map(function (h) {
      var c = byId[h.cid];
      return '<button class="tr-res" type="button" data-res-cid="' + esc(h.cid) + '" data-res-page="' + h.n + '">' +
        '<span class="tr-res-no">P' + h.n + '</span>' +
        '<span class="tr-res-main"><b>' + highlighted(h.t, terms) + '</b>' +
        '<span>' + highlighted(snippet(h.x, terms), terms) + '</span>' +
        '<em>' + esc(c.short) + ' · ' + esc(chapterOf(c, h.n).title) + '</em></span>' +
        '<span class="tr-res-go">跳到本页 →</span></button>';
    }).join('');
    box.innerHTML = '<div class="tr-res-head"><b>找到 ' + hits.length + ' 页' + (hits.length > limit ? '（显示前 ' + limit + ' 页）' : '') + '</b>' +
      '<span>搜索「' + esc(q) + '」 · ' + scopeLabel + '</span>' +
      '<button class="btn sm" id="trResClear" type="button">清空搜索</button></div>' +
      (hits.length ? '<div class="tr-res-list">' + listHtml + '</div>' : '<div class="tr-res-empty"><b>没有找到匹配的页面</b><p>试试更短或更通用的关键词，比如把「伺服选型计算」拆成「伺服 选型」；或者勾选「搜全部 5 门课程」跨课程查找。</p><button class="btn sm" id="trResClear2" type="button">清空搜索</button></div>');
  }

  function clearSearch(focus) {
    var input = $('trSearch');
    if (input) input.value = '';
    state.search = '';
    state.results = null;
    state.reqSeq++;
    var box = $('trResults');
    var stageWrap = $('trStageWrap');
    if (box) { box.hidden = true; box.innerHTML = ''; }
    if (stageWrap) stageWrap.hidden = false;
    if (focus && input) { try { input.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ---------- 放大查看 ---------- */
  function syncLightbox() {
    var img = $('trLbImg');
    var ind = $('trLbInd');
    var cap = $('trLbCap');
    var c = byId[state.cid];
    var n = state.page;
    var p = pageOf(state.cid, n);
    syncOrig();
    if (img) {
      img.src = imgUrl(state.cid, n);
      img.alt = c.short + ' 第 ' + n + ' 页' + (p ? '：' + p.t : '');
    }
    if (ind) ind.textContent = n + ' / ' + c.pages;
    if (cap) {
      var ch = chapterOf(c, n);
      cap.textContent = c.short + ' · 第 ' + ch.no + ' 章 ' + ch.title + ' · P' + n + (p ? ' · ' + p.t : '');
    }
    var prev = $('trLbPrev'), next = $('trLbNext');
    if (prev) prev.disabled = n <= 1;
    if (next) next.disabled = n >= c.pages;
  }
  function openLb() {
    var lb = $('trLb');
    if (!lb || state.lbOpen) return;
    state.lbOpen = true;
    state.lbZoom = false;
    lastFocus = document.activeElement;
    lb.hidden = false;
    document.body.classList.add('tr-lb-open');
    syncLightbox();
    var close = $('trLbClose');
    if (close) { try { close.focus({ preventScroll: true }); } catch (e) {} }
  }
  function closeLb() {
    var lb = $('trLb');
    if (!lb || !state.lbOpen) return;
    state.lbOpen = false;
    state.lbZoom = false;
    lb.hidden = true;
    document.body.classList.remove('tr-lb-open');
    var stage = $('trLbStage');
    if (stage) stage.classList.remove('is-zoom');
    var zb = $('trLbZoomBtn');
    if (zb) zb.textContent = '1:1 原大小';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    lastFocus = null;
  }

  /* ---------- 事件绑定 ---------- */
  function init() {
    renderStats();
    renderCourses();

    var coursesEl = $('trCourses');
    if (coursesEl) coursesEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-course]') : null;
      if (!b) return;
      var cid = b.getAttribute('data-course');
      if (!byId[cid]) return;
      if (state.search || !$('trResults').hidden) clearSearch(false);
      var last = parseInt(pos[cid], 10);
      openPage(cid, last >= 1 && last <= byId[cid].pages ? last : 1);
      var reader = $('reader');
      if (reader) {
        var top = reader.getBoundingClientRect().top + window.pageYOffset - 72;
        try { window.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, top); }
      }
    });

    var chaptersEl = $('trChapters');
    if (chaptersEl) chaptersEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-ch]') : null;
      if (!b) return;
      if (state.search || !$('trResults').hidden) clearSearch(false);
      openPage(state.cid, Number(b.getAttribute('data-from')) || 1);
    });

    var prev = $('trPrev'), next = $('trNext');
    if (prev) prev.addEventListener('click', function () { step(-1); });
    if (next) next.addEventListener('click', function () { step(1); });

    var jumpForm = $('trJumpForm');
    if (jumpForm) jumpForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('trJump');
      var c = byId[state.cid];
      var v = parseInt(input && input.value, 10);
      if (!(v >= 1 && v <= c.pages)) {
        toast('请输入 1–' + c.pages + ' 之间的页码');
        if (input) { try { input.focus(); } catch (err) {} }
        return;
      }
      if (state.search || !$('trResults').hidden) clearSearch(false);
      openPage(state.cid, v);
    });

    var copyBtn = $('trCopyText');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var c = byId[state.cid];
      var n = state.page;
      var p = pageOf(state.cid, n);
      var ch = chapterOf(c, n);
      var body = (p && p.x && p.x.trim()) ? p.x : '';
      if (!body) {
        toast(pagesOf(state.cid) ? '本页没有可复制的文字' : '本页文字还在加载，稍后再试');
        return;
      }
      var text = c.name + ' · 第 ' + ch.no + ' 章 ' + ch.title + ' · 第 ' + n + ' 页' + (p && p.t ? '：' + p.t : '') + '\n\n' + body;
      copyText(text).then(function (ok) { toast(ok ? '已复制本页文字' : '复制失败，请展开「本页文字」手动选择'); });
    });

    var zoomBtn = $('trZoom');
    if (zoomBtn) zoomBtn.addEventListener('click', openLb);
    var imgBox = $('trImgBox');
    if (imgBox) imgBox.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'trLoading' && state.loadError) {
        showImage(state.cid, state.page, true);
        return;
      }
      if (state.loadError) return;
      openLb();
    });
    var imgEl = $('trImg');
    if (imgEl) imgEl.addEventListener('click', openLb);

    var searchEl = $('trSearch');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        clearTimeout(searchTimer);
        var v = searchEl.value;
        if (!v.trim()) { runSearch(''); return; }
        searchTimer = setTimeout(function () { runSearch(v); }, 200);
      });
      searchEl.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          clearSearch(true);
        }
      });
    }
    var allEl = $('trAllCourses');
    if (allEl) allEl.addEventListener('change', function () {
      state.scopeAll = !!allEl.checked;
      if (searchEl && searchEl.value.trim()) runSearch(searchEl.value);
    });
    var resEl = $('trResults');
    if (resEl) resEl.addEventListener('click', function (e) {
      var clearBtn = e.target.closest ? e.target.closest('#trResClear,#trResClear2') : null;
      if (clearBtn) { clearSearch(true); return; }
      var item = e.target.closest ? e.target.closest('[data-res-page]') : null;
      if (!item) return;
      var cid = item.getAttribute('data-res-cid');
      var n = Number(item.getAttribute('data-res-page'));
      clearSearch(false);
      openPage(cid, n);
    });

    var resetBtn = $('trResetSeen');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (!seen[state.cid]) return;
      delete seen[state.cid];
      writeJSON('zhu-training-seen', seen);
      renderSidebar();
      updateCourseCardProgress(state.cid);
      toast('已清空本课程进度');
    });

    var lb = $('trLb');
    if (lb) lb.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('[data-lb-close]')) { closeLb(); return; }
      if (e.target && e.target.id === 'trLbClose') { closeLb(); }
    });
    var lbPrev = $('trLbPrev'), lbNext = $('trLbNext');
    if (lbPrev) lbPrev.addEventListener('click', function () { step(-1); });
    if (lbNext) lbNext.addEventListener('click', function () { step(1); });
    var lbZoom = $('trLbZoomBtn');
    if (lbZoom) lbZoom.addEventListener('click', function () {
      state.lbZoom = !state.lbZoom;
      var stage = $('trLbStage');
      if (stage) stage.classList.toggle('is-zoom', state.lbZoom);
      lbZoom.textContent = state.lbZoom ? '适应屏幕' : '1:1 原大小';
      if (state.lbZoom && stage) {
        try { stage.scrollLeft = 0; stage.scrollTop = 0; } catch (e) {}
      }
    });

    document.addEventListener('keydown', function (e) {
      if (state.lbOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closeLb(); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); step(1); return; }
        return;
      }
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/i.test(tag) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });

    window.addEventListener('hashchange', function () {
      var h = parseHash();
      if (h) {
        if (h.cid !== state.cid || h.page !== state.page) {
          if (state.search || !$('trResults').hidden) clearSearch(false);
          openPage(h.cid, h.page, { fromHash: true });
        }
      } else {
        setHash(state.cid, state.page);
      }
    });

    /* 初始定位：优先 hash，其次上次看到的位置，最后第一门课第 1 页 */
    var h0 = parseHash();
    var init = h0;
    if (!init) {
      var lastCid = pos._last && byId[pos._last] ? pos._last : null;
      var lastPage = lastCid ? parseInt(pos[lastCid], 10) : 1;
      if (!lastCid || !(lastPage >= 1 && lastPage <= byId[lastCid].pages)) {
        lastCid = courses[0].id;
        lastPage = 1;
      }
      init = { cid: lastCid, page: lastPage };
    }
    openPage(init.cid, init.page, { fromHash: !!h0 });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
