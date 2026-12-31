/* 设备架线调试流程页：11 个步骤渲染、搜索过滤高亮、完成勾选（zhu-cm-done）、配图与流程跳转（数据在 commissioning-data.js） */
(function () {
  'use strict';

  var D = window.COMMISSIONING;
  var listEl = document.getElementById('cmList');
  if (!D || !D.steps || !listEl) return;

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var toast = Z.toast || function () {};

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function reduceMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  var STEPS = D.steps;
  var INPUT = $('cmSearch'), CLEAR = $('cmClear'), COUNT = $('cmCount'), EMPTY = $('cmEmpty');
  var DONE_N = $('cmDone'), TOTAL_N = $('cmTotal'), BAR = $('cmBar');
  var UNDONE_BTN = $('cmUndone'), RESET_BTN = $('cmResetDone'), RESET_ALL = $('cmResetAll');
  var FLOW = $('cmFlow'), INTRO = $('cmIntro'), INTRO_FIGS = $('cmIntroFigs'), STATS = $('cmStats');

  var state = { q: '', onlyUndone: false };

  /* ============ 统计与索引 ============ */
  var POINTS = 0, FIG_COUNT = 0, INSTR = 0;
  STEPS.forEach(function (s) {
    (s.sections || []).forEach(function (sec) {
      POINTS += (sec.points || []).length;
      FIG_COUNT += (sec.figs || []).length;
      if (sec.table && sec.table.rows) INSTR += sec.table.rows.length;
    });
  });
  if (D.intro && D.intro.figs) FIG_COUNT += D.intro.figs.length;

  function stepHay(s) {
    var parts = [s.title || '', s.short || '', s.lead || '', (s.tools || []).join(' ')];
    (s.sections || []).forEach(function (sec) {
      parts.push(sec.h || '', sec.lead || '', sec.note || '', sec.formula || '');
      (sec.points || []).forEach(function (p) { parts.push(p); });
      if (sec.table) {
        parts.push(sec.table.caption || '');
        (sec.table.head || []).forEach(function (h) { parts.push(h); });
        (sec.table.rows || []).forEach(function (r) { parts.push(r.join(' ')); });
      }
      (sec.figs || []).forEach(function (f) { parts.push(f.cap || '', f.alt || ''); });
    });
    return parts.join(' ').toLowerCase();
  }
  STEPS.forEach(function (s) { s._hay = stepHay(s); });

  if (STATS) {
    STATS.innerHTML =
      '<div class="qi-stat"><b>' + STEPS.length + '</b><span>个调试步骤</span></div>' +
      '<div class="qi-stat"><b>' + (D.slides || 33) + '</b><span>页原课件</span></div>' +
      '<div class="qi-stat"><b>' + INSTR + '</b><span>种常用仪器仪表</span></div>' +
      '<div class="qi-stat"><b>' + POINTS + '</b><span>条操作要点</span></div>' +
      '<div class="qi-stat qi-stat-total"><b>' + FIG_COUNT + '</b><span>张现场配图</span></div>';
  }

  /* ============ 完成记录 ============ */
  var DONE_KEY = 'zhu-cm-done';
  var done = {};
  try {
    var rawDone = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
    if (Array.isArray(rawDone)) rawDone.forEach(function (n) { n = Number(n); if (n >= 1 && n <= STEPS.length) done[n] = 1; });
  } catch (e) {}
  function saveDone() {
    var arr = [];
    STEPS.forEach(function (s) { if (done[s.n]) arr.push(s.n); });
    try { localStorage.setItem(DONE_KEY, JSON.stringify(arr)); } catch (e) {}
  }
  function doneCount() {
    var n = 0;
    STEPS.forEach(function (s) { if (done[s.n]) n++; });
    return n;
  }
  function updateProgress() {
    var n = doneCount();
    if (DONE_N) DONE_N.textContent = n;
    if (TOTAL_N) TOTAL_N.textContent = STEPS.length;
    var pct = Math.round(n / STEPS.length * 100);
    if (BAR) BAR.style.width = pct + '%';
    var track = BAR && BAR.parentNode;
    if (track && track.setAttribute) track.setAttribute('aria-valuenow', String(pct));
  }

  /* ============ 搜索高亮 ============ */
  function tokens() {
    return state.q.toLowerCase().split(/\s+/).filter(Boolean);
  }
  function reEsc(t) {
    return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function hl(text) {
    var s = String(text == null ? '' : text);
    var ts = tokens().map(reEsc);
    if (!ts.length) return esc(s);
    var re = new RegExp('(' + ts.join('|') + ')', 'gi');
    var out = '', last = 0, m;
    while ((m = re.exec(s))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(s.slice(last, m.index)) + '<mark class="cm-hit">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  /* ============ 渲染 ============ */
  function figHtml(f) {
    var wide = !!f.wide || f.w >= 900 || (f.w >= 600 && f.w / f.h >= 1.55);
    return '<figure class="qi-fig cm-fig' + (wide ? ' is-wide' : '') + '">' +
      '<a href="assets/commissioning/' + f.src + '" target="_blank" rel="noopener" title="点开查看大图">' +
      '<img loading="lazy" decoding="async" src="assets/commissioning/' + f.src + '" width="' + f.w + '" height="' + f.h + '" style="aspect-ratio:' + f.w + '/' + f.h + ';--w:' + f.w + 'px" alt="' + esc(f.alt || f.cap || '') + '"></a>' +
      '<figcaption>' + hl(f.cap || '') + '</figcaption></figure>';
  }

  function tableHtml(t) {
    var h = '';
    if (t.caption) h += '<p class="cm-table-cap">' + hl(t.caption) + '</p>';
    h += '<div class="cm-tablewrap"><table class="cm-table">';
    if (t.head && t.head.length) {
      h += '<thead><tr>' + t.head.map(function (c) { return '<th scope="col">' + hl(c) + '</th>'; }).join('') + '</tr></thead>';
    }
    h += '<tbody>' + (t.rows || []).map(function (r) {
      return '<tr>' + r.map(function (c, i) { return i === 0 ? '<td class="cm-td-no">' + hl(c) + '</td>' : '<td>' + hl(c) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
    return h;
  }

  function sectionHtml(sec) {
    var h = '<section class="cm-sec">';
    if (sec.h) h += '<h3 class="cm-sub">' + hl(sec.h) + '</h3>';
    if (sec.lead) h += '<p class="cm-sec-lead">' + hl(sec.lead) + '</p>';
    if (sec.formula) h += '<p class="cm-formula"><span class="cm-formula-k">公式</span><code>' + hl(sec.formula) + '</code></p>';
    if (sec.points && sec.points.length) h += '<ol class="cm-pts">' + sec.points.map(function (p) { return '<li>' + hl(p) + '</li>'; }).join('') + '</ol>';
    if (sec.table) h += tableHtml(sec.table);
    if (sec.note) h += '<p class="cm-note">' + hl(sec.note) + '</p>';
    if (sec.figs && sec.figs.length) h += '<div class="cm-figs">' + sec.figs.map(figHtml).join('') + '</div>';
    h += '</section>';
    return h;
  }

  function stepHtml(s) {
    var isDone = !!done[s.n];
    var h = '<article class="cm-step' + (isDone ? ' is-done' : '') + '" id="step-' + s.n + '" data-step="' + s.n + '" style="--sc:' + (s.color || '#3b82f6') + '">';
    h += '<header class="cm-head"><div class="cm-head-main"><span class="cm-no" aria-hidden="true">' + pad(s.n) + '</span>' +
      '<div class="cm-titles"><h2 class="cm-title">' + hl(s.title) + '</h2><p class="cm-lead">' + hl(s.lead) + '</p></div></div>' +
      '<button type="button" class="btn sm cm-done-btn" data-step="' + s.n + '" aria-pressed="' + (isDone ? 'true' : 'false') + '">' + (isDone ? '✓ 已完成' : '标记已完成') + '</button></header>';
    h += '<div class="cm-body">';
    if (s.tools && s.tools.length) {
      h += '<p class="cm-tools"><span class="cm-tools-k">所需工具</span>' + s.tools.map(function (t) { return '<span class="cm-tool">' + esc(t) + '</span>'; }).join('') + '</p>';
    }
    (s.sections || []).forEach(function (sec) { h += sectionHtml(sec); });
    h += '</div></article>';
    return h;
  }

  function renderFlow() {
    if (!FLOW) return;
    FLOW.innerHTML = STEPS.map(function (s) {
      var isDone = !!done[s.n];
      return '<a class="cm-flow-item' + (isDone ? ' is-done' : '') + '" href="#step-' + s.n + '" data-step="' + s.n + '" style="--c:' + (s.color || '#3b82f6') + '">' +
        '<span class="cm-flow-no">步骤 ' + pad(s.n) + '</span>' +
        '<b>' + esc(s.title) + '</b>' +
        '<span class="cm-flow-lead">' + esc(s.lead || '') + '</span>' +
        (isDone ? '<span class="cm-flow-tick" aria-label="已完成">✓</span>' : '') +
        '</a>';
    }).join('');
  }

  function renderIntro() {
    if (INTRO && D.intro && D.intro.cards) {
      INTRO.innerHTML = D.intro.cards.map(function (c) {
        return '<div class="cm-ic"><b>' + esc(c.k) + '</b><span>' + esc(c.v) + '</span></div>';
      }).join('');
    }
    if (INTRO_FIGS && D.intro && D.intro.figs) {
      INTRO_FIGS.innerHTML = D.intro.figs.map(figHtml).join('');
    }
  }

  function applyFilter() {
    var q = INPUT ? INPUT.value.trim() : '';
    state.q = q;
    var ts = tokens();
    var vis = STEPS.filter(function (s) {
      if (state.onlyUndone && done[s.n]) return false;
      if (!ts.length) return true;
      return ts.every(function (t) { return s._hay.indexOf(t) >= 0; });
    });
    listEl.innerHTML = vis.map(stepHtml).join('');
    listEl.hidden = vis.length === 0;
    if (EMPTY) EMPTY.hidden = vis.length > 0;
    if (CLEAR) CLEAR.hidden = !q;
    if (UNDONE_BTN) UNDONE_BTN.setAttribute('aria-pressed', state.onlyUndone ? 'true' : 'false');
    if (COUNT) {
      COUNT.textContent = (q || state.onlyUndone)
        ? ('显示 ' + vis.length + ' / ' + STEPS.length + ' 步')
        : ('共 ' + STEPS.length + ' 步 · ' + POINTS + ' 条操作要点');
    }
  }

  function resetFilters() {
    if (INPUT) INPUT.value = '';
    state.q = '';
    state.onlyUndone = false;
    applyFilter();
  }

  /* ============ 交互 ============ */
  function toggleDone(n, btn) {
    if (done[n]) delete done[n]; else done[n] = 1;
    saveDone();
    updateProgress();
    toast(done[n] ? ('第 ' + n + ' 步已标记完成') : ('已取消第 ' + n + ' 步的完成标记'));
    if (state.onlyUndone) {
      applyFilter();
      renderFlow();
      return;
    }
    var card = document.getElementById('step-' + n);
    if (card) card.classList.toggle('is-done', !!done[n]);
    if (btn) {
      btn.textContent = done[n] ? '✓ 已完成' : '标记已完成';
      btn.setAttribute('aria-pressed', done[n] ? 'true' : 'false');
    }
    renderFlow();
  }

  listEl.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.cm-done-btn') : null;
    if (!b) return;
    toggleDone(Number(b.getAttribute('data-step')), b);
  });

  if (UNDONE_BTN) {
    UNDONE_BTN.addEventListener('click', function () {
      state.onlyUndone = !state.onlyUndone;
      if (state.onlyUndone && doneCount() === 0) toast('还没有标记完成的步骤，先点「标记已完成」');
      applyFilter();
    });
  }
  if (RESET_BTN) {
    RESET_BTN.addEventListener('click', function () {
      done = {};
      saveDone();
      updateProgress();
      renderFlow();
      applyFilter();
      toast('完成记录已清空');
    });
  }
  if (RESET_ALL) {
    RESET_ALL.addEventListener('click', function () {
      resetFilters();
      if (INPUT) INPUT.focus();
    });
  }

  var searchTimer = 0;
  if (INPUT) {
    INPUT.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilter, 140);
    });
    INPUT.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (INPUT.value) {
          e.preventDefault();
          INPUT.value = '';
          clearTimeout(searchTimer);
          applyFilter();
        }
      }
    });
  }
  if (CLEAR) {
    CLEAR.addEventListener('click', function () {
      if (INPUT) { INPUT.value = ''; INPUT.focus(); }
      clearTimeout(searchTimer);
      applyFilter();
    });
  }

  function scrollToStep(el, smooth) {
    if (!el) return;
    var y = Math.max(0, el.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - 76);
    if (smooth && !reduceMotion()) {
      try { window.scrollTo({ top: y, behavior: 'smooth' }); return; } catch (e) {}
    }
    /* 全局 html 设了 scroll-behavior:smooth，瞬时定位时先临时关掉，避免被拖成平滑滚动 */
    var root = document.documentElement, prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    root.style.scrollBehavior = prev;
  }
  function flashStep(el) {
    if (!el) return;
    clearTimeout(el._flashTimer);
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    el._flashTimer = setTimeout(function () { el.classList.remove('flash'); }, 2000);
  }

  if (FLOW) {
    FLOW.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('.cm-flow-item') : null;
      if (!a) return;
      var n = a.getAttribute('data-step');
      var target = document.getElementById('step-' + n);
      if (!target) return;
      e.preventDefault();
      if (state.q || state.onlyUndone) {
        resetFilters();
        target = document.getElementById('step-' + n);
      }
      try { history.replaceState(null, '', '#step-' + n); } catch (err) {}
      scrollToStep(target, true);
      flashStep(target);
    });
  }

  window.addEventListener('hashchange', function () {
    var m = /^#step-(\d+)$/.exec(location.hash || '');
    if (!m) return;
    var target = document.getElementById('step-' + m[1]);
    if (!target) {
      if (state.q || state.onlyUndone) { resetFilters(); target = document.getElementById('step-' + m[1]); }
    }
    if (target) { scrollToStep(target, false); flashStep(target); }
  });

  /* ============ 启动 ============ */
  renderIntro();
  renderFlow();
  updateProgress();
  applyFilter();

  var m0 = /^#step-(\d+)$/.exec(location.hash || '');
  if (m0) {
    setTimeout(function () {
      var el = document.getElementById('step-' + m0[1]);
      if (el) { scrollToStep(el, false); flashStep(el); }
    }, 80);
  }
})();
