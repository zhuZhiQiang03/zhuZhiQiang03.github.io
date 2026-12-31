/* 电气名词解释：分类、搜索、标记已掌握、随机一条（数据在 electrical-terms-data.js） */
(function () {
  'use strict';
  var D = window.ELECTRICAL_TERMS;
  var listEl = document.getElementById('etList');
  if (!D || !D.groups || !listEl) return;

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var toast = Z.toast || function () {};
  var copyText = Z.copyText || function () { return Promise.resolve(false); };

  /* ---------- 数据摊平 ---------- */
  var all = [];
  var groups = {};
  D.groups.forEach(function (g) {
    groups[g.id] = g;
    g.items.forEach(function (it) {
      all.push({
        n: it.n,
        term: it.term || '',
        def: it.def || '',
        aka: it.aka || '',
        extra: it.extra || null,
        items: it.items || null,
        g: g.id,
        gtitle: g.title,
        hay: (it.term || '') + ' ' + (it.aka || '') + ' ' + (it.def || '') + ' ' + ((it.items || []).join(' ')) + ' ' + (it.extra ? it.extra.title + ' ' + it.extra.text : '')
      });
    });
  });
  all.forEach(function (it) { it.hay = it.hay.toLowerCase(); });
  var total = all.length;
  var byTerm = {};
  all.forEach(function (it) { (byTerm[it.term] = byTerm[it.term] || []).push(it); });

  /* ---------- 本地状态 ---------- */
  var KNOWN_KEY = 'zhu-et-known';
  var known = {};
  try {
    var raw = JSON.parse(localStorage.getItem(KNOWN_KEY) || '[]');
    if (Array.isArray(raw)) raw.forEach(function (n) { known[n] = 1; });
  } catch (e) {}
  function saveKnown() {
    try { localStorage.setItem(KNOWN_KEY, JSON.stringify(Object.keys(known).map(Number))); } catch (e) {}
  }

  var state = { g: 'all', q: '', unk: false };

  /* ---------- 搜索高亮 ---------- */
  function terms() {
    return state.q.toLowerCase().split(/\s+/).filter(Boolean).map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
  }
  function mark(text) {
    var s = String(text == null ? '' : text);
    var ts = terms();
    if (!ts.length) return esc(s);
    var re = new RegExp('(' + ts.join('|') + ')', 'gi');
    var out = '', last = 0, m;
    while ((m = re.exec(s))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(s.slice(last, m.index)) + '<mark class="et-hit">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  /* ---------- 头部统计与筛选 ---------- */
  var statsEl = document.getElementById('etStats');
  if (statsEl) {
    var statHtml = '';
    D.groups.forEach(function (g) {
      statHtml += '<div class="qi-stat"><b>' + g.items.length + '</b><span>' + esc(g.title) + '</span></div>';
    });
    statHtml += '<div class="qi-stat qi-stat-total"><b>' + total + '</b><span>名词总数</span></div>';
    statsEl.innerHTML = statHtml;
  }
  var totalEl = document.getElementById('etTotal');
  if (totalEl) totalEl.textContent = total;

  var chipsEl = document.getElementById('etChips');
  var chipBtns = {};
  function buildChips() {
    var html = '<button class="chip on" type="button" data-g="all" aria-pressed="true">全部<span class="chip-n">' + total + '</span></button>';
    D.groups.forEach(function (g) {
      html += '<button class="chip" type="button" data-g="' + g.id + '" aria-pressed="false">' + esc(g.title) + '<span class="chip-n">' + g.items.length + '</span></button>';
    });
    chipsEl.innerHTML = html;
    Array.prototype.forEach.call(chipsEl.querySelectorAll('.chip'), function (b) {
      chipBtns[b.getAttribute('data-g')] = b;
      b.addEventListener('click', function () {
        state.g = b.getAttribute('data-g');
        syncChips();
        render();
      });
    });
  }
  function syncChips() {
    Object.keys(chipBtns).forEach(function (k) {
      var on = k === state.g;
      chipBtns[k].classList.toggle('on', on);
      chipBtns[k].setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ---------- 进度 ---------- */
  var barEl = document.getElementById('etBar');
  var knownNEl = document.getElementById('etKnownN');
  function syncProgress() {
    var n = Object.keys(known).length;
    if (knownNEl) knownNEl.textContent = n;
    var pct = total ? Math.round(n / total * 100) : 0;
    if (barEl) barEl.style.width = pct + '%';
    var track = barEl && barEl.parentNode;
    if (track) track.setAttribute('aria-valuenow', pct);
  }

  /* ---------- 卡片 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function cardHtml(it) {
    var isKnown = !!known[it.n];
    var h = '<article class="et-card' + (isKnown ? ' known' : '') + '" id="term-' + it.n + '" data-n="' + it.n + '">';
    h += '<div class="et-top"><span class="et-no" title="原资料编号">' + pad(it.n) + '</span>' +
      '<h3 class="et-term">' + mark(it.term) + '</h3>';
    if (it.aka) h += '<span class="et-aka">又称「' + mark(it.aka) + '」</span>';
    h += '<span class="et-spacer"></span>' +
      '<button class="btn sm et-copy-btn" type="button" data-copy-term="' + it.n + '" aria-label="复制「' + esc(it.term) + '」的名词解释">复制</button>' +
      '<button class="btn sm et-known-btn" type="button" data-known="' + it.n + '" aria-pressed="' + (isKnown ? 'true' : 'false') + '">' + (isKnown ? '已掌握 ✓' : '标记已掌握') + '</button>' +
      '</div>';
    h += '<p class="et-def">' + mark(it.def) + '</p>';
    if (it.extra) {
      h += '<div class="et-extra"><b>' + mark(it.extra.title) + '</b><p>' + mark(it.extra.text) + '</p></div>';
    }
    if (it.items && it.items.length) {
      h += '<ol class="et-list-ol">' + it.items.map(function (x) { return '<li>' + mark(x) + '</li>'; }).join('') + '</ol>';
    }
    var same = (byTerm[it.term] || []).filter(function (x) { return x.n !== it.n; });
    if (same.length) {
      h += '<p class="et-same">同名词条：' + same.map(function (x) {
        return '<a href="#term-' + x.n + '" data-jump="' + x.n + '">第 ' + x.n + ' 条</a>';
      }).join('、') + '（分属「' + esc(it.gtitle) + '」里的不同条目，表述角度略有差异）</p>';
    }
    h += '</article>';
    return h;
  }

  var filtered = [];
  function matches(it) {
    if (state.g !== 'all' && it.g !== state.g) return false;
    if (state.unk && known[it.n]) return false;
    if (state.q) {
      var ts = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < ts.length; i++) {
        if (it.hay.indexOf(ts[i]) < 0) return false;
      }
    }
    return true;
  }

  var countEl = document.getElementById('etCount');
  var emptyEl = document.getElementById('etEmpty');
  function render() {
    filtered = all.filter(matches);
    var html = '';
    var lastG = '';
    filtered.forEach(function (it) {
      if (it.g !== lastG) {
        if (lastG) html += '</div>';
        var g = groups[it.g];
        var n = filtered.filter(function (x) { return x.g === it.g; }).length;
        html += '<h3 class="et-group-h" id="et-g-' + g.id + '"><span>' + esc(g.title) + '</span><small>' + esc(g.desc) + ' · ' + n + ' 条</small></h3><div class="et-group-list">';
        lastG = it.g;
      }
      html += cardHtml(it);
    });
    if (lastG) html += '</div>';
    listEl.innerHTML = html;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;
    listEl.hidden = filtered.length === 0;
    if (countEl) {
      countEl.textContent = filtered.length === total
        ? '共 ' + total + ' 条'
        : '筛选出 ' + filtered.length + ' / ' + total + ' 条';
    }
  }

  /* ---------- 交互 ---------- */
  var searchEl = document.getElementById('etSearch');
  var clearEl = document.getElementById('etClear');
  function syncClear() { if (clearEl) clearEl.hidden = !(searchEl && searchEl.value); }
  if (searchEl) {
    searchEl.addEventListener('input', function () {
      state.q = searchEl.value.trim();
      syncClear();
      render();
    });
    searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchEl.value) {
        searchEl.value = '';
        state.q = '';
        syncClear();
        render();
      }
    });
  }
  if (clearEl) clearEl.addEventListener('click', function () {
    if (searchEl) { searchEl.value = ''; searchEl.focus(); }
    state.q = '';
    syncClear();
    render();
  });

  var unkBtn = document.getElementById('etUnk');
  if (unkBtn) unkBtn.addEventListener('click', function () {
    state.unk = !state.unk;
    unkBtn.setAttribute('aria-pressed', state.unk ? 'true' : 'false');
    unkBtn.classList.toggle('on', state.unk);
    render();
  });

  var resetKnownBtn = document.getElementById('etResetKnown');
  if (resetKnownBtn) resetKnownBtn.addEventListener('click', function () {
    if (!Object.keys(known).length) { toast('还没有标记过名词'); return; }
    known = {};
    saveKnown();
    syncProgress();
    render();
    toast('已清空掌握记录');
  });

  var randomBtn = document.getElementById('etRandom');
  if (randomBtn) randomBtn.addEventListener('click', function () {
    var pool = filtered.length ? filtered : all;
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    var el = document.getElementById('term-' + pick.n);
    if (!el) return;
    el.classList.add('flash');
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(function () { el.classList.remove('flash'); }, 1800);
  });

  listEl.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var knownBtn = t.closest('[data-known]');
    if (knownBtn) {
      var n = Number(knownBtn.getAttribute('data-known'));
      if (known[n]) delete known[n]; else known[n] = 1;
      saveKnown();
      syncProgress();
      var card = knownBtn.closest('.et-card');
      var on = !!known[n];
      if (state.unk && on) {
        render();
      } else if (card) {
        card.classList.toggle('known', on);
        knownBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        knownBtn.textContent = on ? '已掌握 ✓' : '标记已掌握';
      }
      return;
    }
    var copyBtn = t.closest('[data-copy-term]');
    if (copyBtn) {
      var cn = Number(copyBtn.getAttribute('data-copy-term'));
      var it = all.filter(function (x) { return x.n === cn; })[0];
      if (!it) return;
      var text = it.term + '：' + it.def + (it.items && it.items.length ? '\n' + it.items.map(function (x, i) { return (i + 1) + '）' + x; }).join('\n') : '');
      copyText(text).then(function (ok) { toast(ok ? '已复制：' + it.term : '复制失败，请手动选择文字复制'); });
      return;
    }
    var jump = t.closest('[data-jump]');
    if (jump) {
      e.preventDefault();
      var jn = Number(jump.getAttribute('data-jump'));
      jumpTo(jn, true);
    }
  });

  var resetAllBtn = document.getElementById('etResetAll');
  if (resetAllBtn) resetAllBtn.addEventListener('click', function () {
    state.g = 'all';
    state.q = '';
    state.unk = false;
    if (searchEl) searchEl.value = '';
    syncClear();
    if (unkBtn) { unkBtn.setAttribute('aria-pressed', 'false'); unkBtn.classList.remove('on'); }
    syncChips();
    render();
  });

  /* ---------- 定位到某一条 ---------- */
  function jumpTo(n, push, instant) {
    if (!all.some(function (x) { return x.n === n; })) return false;
    if (state.g !== 'all' || state.q || state.unk) {
      state.g = 'all';
      state.q = '';
      state.unk = false;
      if (searchEl) searchEl.value = '';
      if (unkBtn) { unkBtn.setAttribute('aria-pressed', 'false'); unkBtn.classList.remove('on'); }
      syncClear();
      syncChips();
      render();
    }
    var el = document.getElementById('term-' + n);
    if (!el) return false;
    if (push && history.replaceState) {
      try { history.replaceState(null, '', '#term-' + n); } catch (e) {}
    }
    if (instant) {
      var y = el.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - 88;
      try { window.scrollTo({ top: Math.max(0, y), behavior: 'instant' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
    } else {
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 1800);
    return true;
  }

  function fromHash(instant) {
    var m = /^#term-(\d+)$/.exec(location.hash || '');
    if (m) jumpTo(Number(m[1]), false, instant);
  }
  window.addEventListener('hashchange', function () { fromHash(false); });

  /* ---------- 启动 ---------- */
  buildChips();
  render();
  syncProgress();
  if (location.hash) {
    fromHash(true);
    // 字体加载完成后行高会微调，再对齐一次，避免深链落点偏移
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (location.hash) fromHash(true); });
    window.addEventListener('load', function () { if (location.hash) fromHash(true); });
  }
})();
