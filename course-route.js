/* 六关学习路线页（course-route.html）：只保留课程大纲里的学习路线
 * 依赖：page-common.js（window.ZHU）、course-route-data.js（window.COURSE_ROUTE） */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var D = window.COURSE_ROUTE || { levels: [] };
  var LEVELS = Array.isArray(D.levels) ? D.levels : [];
  var ZHU = window.ZHU || {};
  var esc = ZHU.esc || function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var toast = ZHU.toast || function (msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); }, 1900);
  };
  var copyText = ZHU.copyText || function () { return Promise.resolve(false); };

  var DONE_KEY = 'zhu-course-done';
  var ALL = [];          // 扁平的课时列表
  var byNo = {};         // no -> { lv, s }
  var byLv = {};         // lv.no -> lv

  LEVELS.forEach(function (lv) {
    if (!lv || !Array.isArray(lv.lessons)) return;
    lv.lessons.forEach(function (s) {
      ALL.push(s);
      byNo[s.no] = { lv: lv, s: s };
    });
    byLv[lv.no] = lv;
  });

  // 元素 id 用短横线（lesson-2-1），地址栏深链仍用 lesson-2.1，避免 CSS 选择器里点号歧义
  function domId(no) { return String(no).replace('.', '-'); }
  function lesEl(no) { return $('lesson-' + domId(no)); }

  var state = {
    q: '',
    onlyUndone: false,
    openAll: true,
    open: {},
    done: [],
    lastHash: ''
  };

  /* ---------------- 进度（localStorage） ---------------- */
  function loadDone() {
    state.done = [];
    try {
      var a = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
      if (Array.isArray(a)) {
        a.forEach(function (x) { if (typeof x === 'string' && byNo[x] && state.done.indexOf(x) < 0) state.done.push(x); });
      }
    } catch (e) { state.done = []; }
  }
  function saveDone() {
    try { localStorage.setItem(DONE_KEY, JSON.stringify(state.done)); } catch (e) {}
  }
  function isDone(no) { return state.done.indexOf(no) >= 0; }
  function doneCount() {
    return ALL.filter(function (s) { return isDone(s.no); }).length;
  }

  /* ---------------- 工具 ---------------- */
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function tokens() {
    return String(state.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  }
  function hl(text) {
    var s = String(text == null ? '' : text);
    var toks = tokens();
    if (!toks.length) return esc(s);
    var re = new RegExp('(' + toks.map(escRe).join('|') + ')', 'gi');
    return s.split(re).map(function (p, i) { return i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p); }).join('');
  }
  function lessonHay(s) {
    var subs = (s.subs || []).map(function (u) { return u.no + ' ' + u.title + ' ' + (u.note || ''); }).join(' ');
    return [s.no, s.title, s.note || '', s.goal || '', s.summary || '', s.desc || '', subs].join(' ').toLowerCase();
  }
  // 关卡名整体命中（搜「系统集成」能列出第 4 关全部课时）；关卡导语与总结不参与，避免搜一个词就把整关都算命中
  function levelHay(lv) {
    return String(lv.name || '').toLowerCase();
  }
  function matchLesson(lv, s) {
    var toks = tokens();
    if (!toks.length) return true;
    var hay = lessonHay(s);
    if (toks.every(function (t) { return hay.indexOf(t) >= 0; })) return true;
    var lh = levelHay(lv);
    return toks.every(function (t) { return hay.indexOf(t) >= 0 || lh.indexOf(t) >= 0; });
  }
  function visibleLesson(lv, s) {
    if (state.onlyUndone && isDone(s.no)) return false;
    return matchLesson(lv, s);
  }
  function briefOf(s) {
    if (s.desc) return s.desc;
    if (s.goal) return s.goal;
    if (s.subs && s.subs.length) return s.subs.map(function (u) { return u.title; }).join('、');
    return s.summary || '';
  }
  function isOpen(no) {
    return typeof state.open[no] === 'boolean' ? state.open[no] : state.openAll;
  }

  /* ---------------- 渲染：头部统计 ---------------- */
  function renderStats() {
    var el = $('crStats');
    if (!el) return;
    var subs = ALL.reduce(function (n, s) { return n + (s.subs ? s.subs.length : 0); }, 0);
    var proj = (byLv[5] && byLv[5].lessons ? byLv[5].lessons.length : 0);
    el.innerHTML =
      '<div class="qi-stat qi-stat-total"><b>' + LEVELS.length + '</b><span>关</span></div>' +
      '<div class="qi-stat"><b>' + ALL.length + '</b><span>个课时</span></div>' +
      '<div class="qi-stat"><b>' + subs + '</b><span>个小节</span></div>' +
      (proj ? '<div class="qi-stat"><b>' + proj + '</b><span>个项目案例</span></div>' : '');
    var cnt = $('crCount');
    if (cnt) cnt.textContent = LEVELS.length + ' 关 · ' + ALL.length + ' 课时 · ' + subs + ' 小节';
  }

  /* ---------------- 渲染：关卡快捷导航 ---------------- */
  function navHTML() {
    return LEVELS.map(function (lv) {
      var n = lv.lessons.length;
      var d = lv.lessons.filter(function (s) { return isDone(s.no); }).length;
      return '<button class="cr-chip' + (n && d === n ? ' is-all' : '') + '" type="button" data-lv="' + lv.no + '" title="跳到第 ' + lv.no + ' 关">' +
        '<b>第 ' + lv.no + ' 关</b>' + esc(lv.name.length > 8 ? lv.name.slice(0, 8) + '…' : lv.name) +
        '<i>' + d + '/' + n + '</i></button>';
    }).join('');
  }

  /* ---------------- 渲染：课时 ---------------- */
  function subsHTML(s) {
    if (!s.subs || !s.subs.length) return '';
    return '<ol class="cr-subs" aria-label="小节">' + s.subs.map(function (u) {
      return '<li><i>' + esc(u.no) + '</i><span>' + hl(u.title) + (u.note ? ' <em>（' + hl(u.note) + '）</em>' : '') + '</span></li>';
    }).join('') + '</ol>';
  }
  function lessonHTML(lv, s) {
    var open = isOpen(s.no);
    var done = isDone(s.no);
    var cls = 'cr-les' + (open ? ' is-open' : '') + (done ? ' is-done' : '') + (state.q ? ' is-hit' : '');
    var h = '<li class="' + cls + '" id="lesson-' + esc(domId(s.no)) + '" data-no="' + esc(s.no) + '" data-lv="' + lv.no + '">';
    h += '<h3 class="cr-h"><button class="cr-toggle" type="button" data-t="' + esc(s.no) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="crb-' + esc(domId(s.no)) + '">';
    h += '<span class="cr-no">' + esc(s.no) + '</span>';
    h += '<span class="cr-t">' + hl(s.title);
    if (s.note) h += '<span class="cr-note">' + hl(s.note) + '</span>';
    if (s.stars) h += '<span class="cr-stars" title="案例难度 ' + s.stars + ' 星" aria-label="难度 ' + s.stars + ' 星">' + new Array(s.stars + 1).join('★') + '</span>';
    h += '</span>';
    h += '<span class="cr-meta"><span class="cr-state" aria-hidden="true">✓</span></span>';
    h += '<span class="cr-caret" aria-hidden="true"></span>';
    h += '<span class="cr-brief">' + hl(briefOf(s)) + '</span>';
    h += '</button></h3>';

    h += '<div class="cr-body" id="crb-' + esc(domId(s.no)) + '">';
    if (s.goal) h += '<p class="cr-goal"><b>教学目标</b>' + hl(s.goal) + '</p>';
    if (s.desc) h += '<p class="cr-desc"><b>案例要点</b>' + hl(s.desc) + '</p>';
    h += subsHTML(s);
    if (s.summary) h += '<blockquote class="cr-quote"><b>一句话总结</b>' + hl(s.summary) + '</blockquote>';
    h += '<div class="cr-foot"><button class="cr-done" type="button" data-done="' + esc(s.no) + '" aria-pressed="' + (done ? 'true' : 'false') + '">' + (done ? '✓ 已学完' : '标记已学完') + '</button></div>';
    h += '</div></li>';
    return h;
  }

  function levelHTML(lv) {
    var vis = lv.lessons.filter(function (s) { return visibleLesson(lv, s); });
    if (!vis.length) return '';
    var total = lv.lessons.length;
    var d = lv.lessons.filter(function (s) { return isDone(s.no); }).length;
    var pct = total ? Math.round(d / total * 100) : 0;
    var h = '<section class="cr-level" id="level-' + lv.no + '" data-lv="' + lv.no + '" aria-labelledby="lvname-' + lv.no + '">';
    h += '<header class="cr-lv">';
    h += '<div class="cr-lv-top"><span class="cr-lv-no">第 ' + lv.no + ' 关</span>' +
      '<h2 class="cr-lv-name" id="lvname-' + lv.no + '">' + hl(lv.name) + '</h2>' +
      '<span class="cr-lv-count' + (total && d === total ? ' is-all' : '') + '">已学 ' + d + ' / ' + total + '</span></div>';
    if (lv.intro) h += '<p class="cr-lv-intro">' + hl(lv.intro) + '</p>';
    if (lv.summary) h += '<p class="cr-lv-sum"><b>本关一句话总结</b>' + hl(lv.summary) + '</p>';
    h += '<div class="cr-lv-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>';
    h += '</header>';
    h += '<ol class="cr-list">' + vis.map(function (s) { return lessonHTML(lv, s); }).join('') + '</ol>';
    h += '</section>';
    return h;
  }

  function updateCounters() {
    var done = doneCount();
    var total = ALL.length;
    var pct = total ? Math.round(done / total * 100) : 0;
    if ($('crDone')) $('crDone').textContent = String(done);
    if ($('crTotal')) $('crTotal').textContent = String(total);
    if ($('crBar')) $('crBar').style.width = pct + '%';
    if ($('crTrack')) $('crTrack').setAttribute('aria-valuenow', String(pct));
  }

  function render() {
    var host = $('crLevels');
    if (!host) return;
    var html = LEVELS.map(levelHTML).filter(Boolean).join('');
    host.innerHTML = html;

    // 关卡导航
    if ($('crNav')) {
      $('crNav').innerHTML = navHTML();
      Array.prototype.forEach.call($('crNav').querySelectorAll('.cr-chip'), function (b) {
        var lv = byLv[b.getAttribute('data-lv')];
        if (lv) {
          var d = lv.lessons.filter(function (s) { return isDone(s.no); }).length;
          if (lv.lessons.length && d === lv.lessons.length) b.classList.add('is-all');
        }
      });
    }

    // 搜索命中提示
    var m = $('crMatch');
    if (m) {
      var toks = tokens();
      var shown = 0;
      LEVELS.forEach(function (lv) { lv.lessons.forEach(function (s) { if (visibleLesson(lv, s)) shown++; }); });
      if (toks.length) {
        m.hidden = false;
        m.innerHTML = '搜索「' + esc(state.q.trim()) + '」：找到 <b>' + shown + '</b> / ' + ALL.length + ' 个课时' +
          '<button type="button" data-clear-q="1">清空搜索</button>';
      } else {
        m.hidden = true;
        m.innerHTML = '';
      }
    }

    // 空状态
    var empty = $('crEmpty');
    var any = !!html;
    if (empty) {
      empty.hidden = any;
      if (!any) {
        var et = $('crEmptyText');
        if (et) {
          if (state.onlyUndone && doneCount() === ALL.length) et.textContent = '全部 ' + ALL.length + ' 个课时都已标记为学完，可以点下面的按钮恢复显示。';
          else if (state.q) et.textContent = '没有课时或小节包含「' + state.q.trim() + '」。换个更短的关键词试试，比如「模拟量」「Modbus」或「伺服」。';
          else et.textContent = '当前筛选条件下没有可显示的课时。';
        }
      }
    }

    // 全部展开 / 收起按钮
    var eb = $('crExpandAll');
    if (eb) {
      var allOpen = state.openAll && Object.keys(state.open).every(function (k) { return state.open[k] !== false; });
      eb.textContent = allOpen ? '全部收起' : '展开全部';
      eb.setAttribute('aria-pressed', allOpen ? 'true' : 'false');
    }

    updateCounters();
  }

  /* ---------------- 交互：打开 / 关闭课时 ---------------- */
  function setOpen(no, open, opts) {
    opts = opts || {};
    var li = lesEl(no);
    if (!li) return;
    state.open[no] = !!open;
    li.classList.toggle('is-open', !!open);
    var btn = li.querySelector('.cr-toggle');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!opts.silentHash && open) setHash('lesson-' + no);
  }

  function setHash(h) {
    state.lastHash = h || '';
    try {
      var base = location.pathname + location.search;
      var next = base + (h ? '#' + h : '');
      if (location.pathname + location.search + location.hash !== next) history.replaceState(null, '', next);
    } catch (e) {}
  }

  function flash(el) {
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
    clearTimeout(el._crTimer);
    el._crTimer = setTimeout(function () { el.classList.remove('is-flash'); }, 1900);
  }
  function goTo(el, smooth) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + (window.pageYOffset || 0) - 84;
    if (y < 0) y = 0;
    if (smooth) {
      try { window.scrollTo({ top: y, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, y); }
    } else {
      var root = document.documentElement;
      var old = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      root.style.scrollBehavior = old;
    }
  }

  /* ---------------- 深链：#lesson-2.1 / #level-3 ---------------- */
  function parseHash() {
    var h = String(location.hash || '');
    var m = /^#lesson-(\d+\.\d+)$/.exec(h);
    if (m && byNo[m[1]]) return { type: 'lesson', no: m[1] };
    m = /^#level-(\d+)$/.exec(h);
    if (m && byLv[m[1]]) return { type: 'level', lv: m[1] };
    return null;
  }

  function applyHash(initial) {
    var target = parseHash();
    if (!target) {
      if (location.hash) restoreHash();
      return;
    }
    if (target.type === 'lesson') {
      var no = target.no;
      // 被筛选条件挡住时先清掉筛选，保证目标可见
      if (!visibleLesson(byNo[no].lv, byNo[no].s)) {
        state.q = '';
        state.onlyUndone = false;
        syncToolbar();
      }
      state.open[no] = true;
      render();
      var el = lesEl(no);
      if (el) {
        goTo(el, !initial);
        flash(el);
      }
      setHash('lesson-' + no);
    } else {
      var lv = byLv[target.lv];
      if (!lv) return;
      state.openAll = true;
      state.open = {};
      state.q = '';
      state.onlyUndone = false;
      syncToolbar();
      render();
      var lvEl = $('level-' + lv.no);
      if (lvEl) {
        goTo(lvEl, !initial);
        flash(lvEl);
      }
    }
  }
  function restoreHash() {
    // 地址栏出现无效 hash：还原成最近一次有效的定位（没有就清空），不动滚动位置
    try { history.replaceState(null, '', location.pathname + location.search + (state.lastHash ? '#' + state.lastHash : '')); } catch (e) {}
  }

  /* ---------------- 事件 ---------------- */
  function syncToolbar() {
    if ($('crSearch')) $('crSearch').value = state.q;
    if ($('crClear')) $('crClear').hidden = !state.q;
    if ($('crOnlyUndone')) $('crOnlyUndone').setAttribute('aria-pressed', state.onlyUndone ? 'true' : 'false');
  }

  function bind() {
    var levels = $('crLevels');
    if (levels) {
      levels.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('.cr-toggle, .cr-done') : null;
        if (!t) return;
        if (t.classList.contains('cr-toggle')) {
          var no = t.getAttribute('data-t');
          var li = t.closest('.cr-les');
          if (!li) return;
          var open = !li.classList.contains('is-open');
          // 记住单课的展开状态；其余课时跟随“全部展开 / 收起”
          state.open[no] = open;
          setOpen(no, open);
          if (!open) {
            var cur = String(location.hash || '');
            if (cur === '#lesson-' + no) setHash('');
          }
          var eb = $('crExpandAll');
          if (eb) {
            var allOpen = Object.keys(ALL.reduce(function (m, s) { m[s.no] = 1; return m; }, {})).every(function (k) { return isOpen(k); });
            eb.textContent = allOpen ? '全部收起' : '展开全部';
            eb.setAttribute('aria-pressed', allOpen ? 'true' : 'false');
          }
        } else if (t.classList.contains('cr-done')) {
          var dno = t.getAttribute('data-done');
          var idx = state.done.indexOf(dno);
          if (idx >= 0) state.done.splice(idx, 1); else state.done.push(dno);
          saveDone();
          var li2 = lesEl(dno);
          var nowDone = isDone(dno);
          if (li2) {
            li2.classList.toggle('is-done', nowDone);
            var b = li2.querySelector('.cr-done');
            if (b) {
              b.setAttribute('aria-pressed', nowDone ? 'true' : 'false');
              b.textContent = nowDone ? '✓ 已学完' : '标记已学完';
            }
          }
          updateCounters();
          refreshLevelCounts();
          toast(nowDone ? '第 ' + dno + ' 课已标记为学完' : '已取消第 ' + dno + ' 课的学完标记');
          if (state.onlyUndone) render();
        }
      });
    }

    var nav = $('crNav');
    if (nav) {
      nav.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('.cr-chip') : null;
        if (!b) return;
        var lv = b.getAttribute('data-lv');
        var el = $('level-' + lv);
        if (!el) {
          state.q = '';
          state.onlyUndone = false;
          syncToolbar();
          render();
          el = $('level-' + lv);
        }
        if (el) {
          goTo(el, true);
          flash(el);
          setHash('level-' + lv);
          state.lastHash = 'level-' + lv;
        }
      });
    }

    var search = $('crSearch');
    var timer = null;
    if (search) {
      search.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.q = search.value;
          if ($('crClear')) $('crClear').hidden = !state.q;
          render();
        }, 140);
      });
      search.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && search.value) {
          search.value = '';
          state.q = '';
          if ($('crClear')) $('crClear').hidden = true;
          render();
        }
      });
    }
    if ($('crClear')) {
      $('crClear').addEventListener('click', function () {
        state.q = '';
        syncToolbar();
        render();
        if (search) search.focus();
      });
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-clear-q]') : null;
      if (!b) return;
      state.q = '';
      syncToolbar();
      render();
    });

    if ($('crOnlyUndone')) {
      $('crOnlyUndone').addEventListener('click', function () {
        state.onlyUndone = !state.onlyUndone;
        syncToolbar();
        render();
      });
    }
    if ($('crExpandAll')) {
      $('crExpandAll').addEventListener('click', function () {
        var btn = this;
        var allOpen = btn.getAttribute('aria-pressed') === 'true';
        state.openAll = !allOpen;
        state.open = {};
        render();
      });
    }
    if ($('crCopyLink')) {
      $('crCopyLink').addEventListener('click', function () {
        copyText(location.href).then(function (ok) {
          toast(ok ? '已复制当前链接' + (location.hash ? '（含 ' + location.hash + ' 定位）' : '') : '复制失败，请手动复制地址栏链接');
        });
      });
    }
    if ($('crReset')) {
      $('crReset').addEventListener('click', function () {
        state.done = [];
        saveDone();
        render();
        toast('已重置学习进度');
      });
    }
    if ($('crEmptyReset')) {
      $('crEmptyReset').addEventListener('click', function () {
        state.q = '';
        state.onlyUndone = false;
        syncToolbar();
        render();
      });
    }

    window.addEventListener('hashchange', function () {
      var t = parseHash();
      if (t) applyHash(false);
      else restoreHash();
    });
  }

  function refreshLevelCounts() {
    LEVELS.forEach(function (lv) {
      var total = lv.lessons.length;
      var d = lv.lessons.filter(function (s) { return isDone(s.no); }).length;
      var el = $('level-' + lv.no);
      if (el) {
        var c = el.querySelector('.cr-lv-count');
        if (c) {
          c.textContent = '已学 ' + d + ' / ' + total;
          c.classList.toggle('is-all', total > 0 && d === total);
        }
        var bar = el.querySelector('.cr-lv-bar i');
        if (bar) bar.style.width = (total ? Math.round(d / total * 100) : 0) + '%';
      }
    });
    var nav = $('crNav');
    if (nav) {
      Array.prototype.forEach.call(nav.querySelectorAll('.cr-chip'), function (b) {
        var lv = byLv[b.getAttribute('data-lv')];
        if (!lv) return;
        var d = lv.lessons.filter(function (s) { return isDone(s.no); }).length;
        var i = b.querySelector('i');
        if (i) i.textContent = d + '/' + lv.lessons.length;
        b.classList.toggle('is-all', lv.lessons.length > 0 && d === lv.lessons.length);
      });
    }
  }

  /* ---------------- 启动 ---------------- */
  loadDone();
  state.lastHash = parseHash() ? String(location.hash).slice(1) : '';
  renderStats();
  bind();
  render();

  // 首次进入：有合法深链就定位过去，否则什么也不动
  if (parseHash()) applyHash(true);
  else if (location.hash) restoreHash();
})();
