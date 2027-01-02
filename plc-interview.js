/* PLC 面试题库：筛选、搜索、答案折叠、已掌握进度（数据在 plc-interview-data.js） */
(function () {
  'use strict';
  var D = window.PLC_INTERVIEW;
  var listEl = document.getElementById('qiList');
  if (!D || !D.groups || !listEl) return;

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var toast = Z.toast || function () {};
  var copyText = Z.copyText || function () { return Promise.resolve(false); };

  /* ---------- 数据摊平 ---------- */
  // 搜索范围：题干、答案与「出处」信息（来源、篇章、分组、难度、题号），支持不带空格的写法
  function buildHay(it, g, seq) {
    var part = (g.book || '') + ' ' + (g.title || '') + ' ' + (g.short || g.title || '');
    var meta = '出处 网络整理 ' + part + ' 第 ' + seq + ' 题 第' + seq + '题 ' + it.n + ' ' + g.id + '-' + seq;
    var all = (it.q || '') + ' ' + (it.a || '') + ' ' + meta + ' ' + meta.replace(/\s+/g, '') + ' ' + part.replace(/\s+/g, '');
    return all.toLowerCase();
  }
  var all = [];
  var groups = {};
  D.groups.forEach(function (g) {
    groups[g.id] = g;
    g.items.forEach(function (it, i) {
      all.push({
        id: g.id + '-' + (i + 1),
        g: g.id,
        book: g.book,
        gtitle: g.title,
        gshort: g.short || g.title,
        n: it.n,
        idx: i + 1,
        q: it.q || '',
        a: it.a || '',
        img: it.img || '',
        imgAlt: it.imgAlt || '题目配图',
        aimg: it.aimg || '',
        aimgAlt: it.aimgAlt || '答案配图',
        hay: buildHay(it, g, i + 1)
      });
    });
  });
  var total = all.length;

  /* ---------- 本地状态 ---------- */
  var KNOWN_KEY = 'zhu-plc-known';
  var known = {};
  try {
    var raw = JSON.parse(localStorage.getItem(KNOWN_KEY) || '[]');
    if (Array.isArray(raw)) raw.forEach(function (id) { known[id] = 1; });
  } catch (e) {}
  function saveKnown() {
    try { localStorage.setItem(KNOWN_KEY, JSON.stringify(Object.keys(known))); } catch (e) {}
  }

  var state = { g: 'all', q: '', unk: false, showAll: false };
  var openMap = {};   // id -> true 表示该题答案已展开

  /* ---------- 代码行判断与渲染 ---------- */
  var CODE_RE = /^(IF|ELSIF|ELSE|END_IF|FOR|END_FOR|WHILE|END_WHILE|CASE|END_CASE|EXIT|TON|DDIV|DIV|RST|SET|MOV|INC|DINC)\b/i;
  var TYPE_RE = /^[A-Za-z_\u4e00-\u9fff][^\s]*\s+(REAL|INT|DINT|BYTE(\[\d+\])?|WORD|DWORD|BOOL|结构体)$/;
  function looksCode(s) {
    s = s.trim();
    if (!s) return false;
    var cjk = s.match(/[\u4e00-\u9fff]/g);
    if (cjk && cjk.length >= 4 && s.charAt(s.length - 1) !== ';' && !CODE_RE.test(s) && s.indexOf('//') !== 0 && s.indexOf('(*') !== 0) return false;
    if (s.indexOf(':=') >= 0 || s.indexOf('=>') >= 0) return true;
    if (CODE_RE.test(s)) return true;
    if (/^\d+\s*:$/.test(s)) return true;
    if (s.indexOf('(*') === 0 || s.indexOf('//') === 0) return true;
    if (s.charAt(s.length - 1) === ';' && (s.indexOf('(') >= 0 || s.indexOf('=') >= 0)) return true;
    if (s.indexOf('//') >= 0) return true;
    if (TYPE_RE.test(s)) return true;
    return false;
  }
  function renderAnswer(text) {
    var lines = String(text).split('\n');
    var html = '';
    var code = [];
    function flush() {
      if (code.length) {
        html += '<pre class="qi-code">' + esc(code.join('\n')) + '</pre>';
        code = [];
      }
    }
    lines.forEach(function (ln) {
      if (looksCode(ln)) { code.push(ln); return; }
      flush();
      var t = ln.trim();
      if (!t) return;
      html += '<p>' + esc(t) + '</p>';
    });
    flush();
    return html;
  }

  /* ---------- 静态界面：统计与筛选按钮 ---------- */
  var statsEl = document.getElementById('qiStats');
  if (statsEl) {
    var statHtml = '';
    D.groups.forEach(function (g) {
      statHtml += '<div class="qi-stat"><b>' + g.items.length + '</b><span>' + esc(g.book) + ' · ' + esc(g.short || g.title) + '</span></div>';
    });
    statHtml += '<div class="qi-stat qi-stat-total"><b>' + total + '</b><span>题目总数</span></div>';
    statsEl.innerHTML = statHtml;
  }
  var totalEl = document.getElementById('qiTotal');
  if (totalEl) totalEl.textContent = total;

  var chipsEl = document.getElementById('qiChips');
  var chipBtns = {};
  function buildChips() {
    var html = '<button class="chip on" type="button" data-g="all" aria-pressed="true">全部<span class="chip-n">' + total + '</span></button>';
    D.groups.forEach(function (g) {
      html += '<button class="chip" type="button" data-g="' + g.id + '" aria-pressed="false">' + esc(g.short || g.title) + '<span class="chip-n">' + g.items.length + '</span></button>';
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
  var barEl = document.getElementById('qiBar');
  var knownNEl = document.getElementById('qiKnownN');
  function knownCount() { return Object.keys(known).length; }
  function syncProgress() {
    var n = knownCount();
    if (knownNEl) knownNEl.textContent = n;
    var pct = total ? Math.round(n / total * 100) : 0;
    if (barEl) barEl.style.width = pct + '%';
    var track = barEl && barEl.parentNode;
    if (track) track.setAttribute('aria-valuenow', pct);
  }

  /* ---------- 卡片渲染 ---------- */
  function figureHtml(src, alt, kind) {
    if (!src) return '';
    return '<figure class="qi-fig qi-fig-' + kind + '"><a href="assets/plc-interview/' + src + '" target="_blank" rel="noopener" title="点开查看大图">' +
      '<img loading="lazy" decoding="async" src="assets/plc-interview/' + src + '" alt="' + esc(alt) + '"></a>' +
      '<figcaption>' + esc(alt) + ' · 点图看大图</figcaption></figure>';
  }

  function cardHtml(it, isOpen) {
    var isKnown = !!known[it.id];
    var hasA = !!it.a;
    var h = '<article class="qi-card' + (isKnown ? ' known' : '') + '" id="qi-' + it.id + '" data-id="' + it.id + '">';
    h += '<div class="qi-top"><span class="qi-meta" title="题目出处">出处：网络整理 · ' + esc(it.book) + ' · ' + esc(it.g === 'v2' ? it.gtitle : it.gshort) + ' · 第 ' + it.n + ' 题</span>' +
      '<span class="qi-spacer"></span>' +
      (hasA ? '' : '<span class="qi-tag">暂无答案</span>') +
      '<button class="btn sm qi-known-btn" type="button" data-known aria-pressed="' + (isKnown ? 'true' : 'false') + '">' + (isKnown ? '已掌握 ✓' : '标记已掌握') + '</button></div>';
    h += '<div class="qi-q">' + esc(it.q) + '</div>';
    h += figureHtml(it.img, it.imgAlt, 'q');
    if (hasA) {
      h += '<div class="qi-acts"><button class="btn sm qi-toggle" type="button" data-toggle aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="qi-a-' + it.id + '">' + (isOpen ? '收起答案' : '查看答案') + '</button>' +
        '<button class="btn sm" type="button" data-copy>复制这道题</button></div>';
      h += '<div class="qi-ans" id="qi-a-' + it.id + '"' + (isOpen ? '' : ' hidden') + '>' +
        (isOpen ? renderAnswer(it.a) : '') +
        figureHtml(it.aimg, it.aimgAlt, 'a') + '</div>';
    } else {
      h += '<p class="qi-note">这部分目前只有题目、没有附答案，建议先自己写一遍思路，再对照进阶篇编程题里的同类问法。</p>';
    }
    h += '</article>';
    return h;
  }

  var filtered = [];
  function matches(it) {
    if (state.g !== 'all' && it.g !== state.g) return false;
    if (state.unk && known[it.id]) return false;
    if (state.q) {
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) {
        if (it.hay.indexOf(terms[i]) < 0) return false;
      }
    }
    return true;
  }

  function render() {
    filtered = all.filter(matches);
    var html = '';
    var lastG = '';
    filtered.forEach(function (it) {
      if (state.g === 'all' && it.g !== lastG) {
        if (lastG) html += '</div>';
        var g = groups[it.g];
        html += '<h3 class="qi-group-h" id="qi-g-' + it.g + '"><span>' + esc(g.book) + ' · ' + esc(g.title) + '</span><em>' + g.items.length + ' 题</em></h3><div class="qi-group-list">';
        lastG = it.g;
      }
      html += cardHtml(it, state.showAll || !!openMap[it.id]);
    });
    if (lastG) html += '</div>';
    listEl.innerHTML = html;

    var emptyEl = document.getElementById('qiEmpty');
    if (!filtered.length) {
      var hasFilter = state.g !== 'all' || state.q || state.unk;
      if (hasFilter) {
        if (emptyEl) emptyEl.hidden = false;
      }
    } else if (emptyEl) {
      emptyEl.hidden = true;
    }

    var countEl = document.getElementById('qiCount');
    if (countEl) {
      var label = state.g === 'all' ? '全部' : (groups[state.g] ? (groups[state.g].book + ' · ' + groups[state.g].title) : '');
      countEl.textContent = filtered.length === total && !state.q && !state.unk
        ? '共 ' + total + ' 题'
        : label + '：显示 ' + filtered.length + ' / ' + total + ' 题' + (state.q ? '（搜索「' + state.q + '」）' : '');
    }
    syncProgress();
  }

  /* ---------- 事件（委托） ---------- */
  listEl.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var card = t.closest('.qi-card');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var it = null;
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) { it = all[i]; break; } }
    if (!it) return;

    var kb = t.closest('[data-known]');
    if (kb) {
      if (known[id]) delete known[id]; else known[id] = 1;
      saveKnown();
      var on = !!known[id];
      card.classList.toggle('known', on);
      kb.setAttribute('aria-pressed', on ? 'true' : 'false');
      kb.textContent = on ? '已掌握 ✓' : '标记已掌握';
      syncProgress();
      if (state.unk && on) {
        render();
        toast('已标记为掌握，并移出「只看未掌握」');
      }
      return;
    }

    var tg = t.closest('[data-toggle]');
    if (tg) {
      var ans = document.getElementById('qi-a-' + id);
      if (!ans) return;
      var nowOpen = ans.hidden;
      ans.hidden = !nowOpen;
      if (nowOpen) {
        ans.innerHTML = renderAnswer(it.a) + figureHtml(it.aimg, it.aimgAlt, 'a');
        openMap[id] = true;
      } else {
        delete openMap[id];
      }
      tg.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      tg.textContent = nowOpen ? '收起答案' : '查看答案';
      return;
    }

    var cp = t.closest('[data-copy]');
    if (cp) {
      var text = '【' + it.book + ' · ' + it.gshort + ' · 第 ' + it.n + ' 题】\n' + it.q + (it.a ? '\n\n答：\n' + it.a : '');
      copyText(text).then(function (ok) { toast(ok ? '已复制题目与答案' : '复制失败，请手动选择文字复制'); });
    }
  });

  /* ---------- 搜索 ---------- */
  var searchEl = document.getElementById('qiSearch');
  var clearEl = document.getElementById('qiClear');
  var timer = null;
  function syncClear() { if (clearEl) clearEl.hidden = !searchEl.value; }
  if (searchEl) {
    searchEl.addEventListener('input', function () {
      syncClear();
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.q = searchEl.value.trim();
        render();
      }, 120);
    });
  }
  if (clearEl) clearEl.addEventListener('click', function () {
    searchEl.value = '';
    syncClear();
    state.q = '';
    render();
    searchEl.focus();
  });

  /* ---------- 只看未掌握 / 展开全部 / 清空 ---------- */
  var unkBtn = document.getElementById('qiUnk');
  if (unkBtn) unkBtn.addEventListener('click', function () {
    state.unk = !state.unk;
    unkBtn.setAttribute('aria-pressed', state.unk ? 'true' : 'false');
    unkBtn.classList.toggle('on', state.unk);
    render();
  });
  var ansAllBtn = document.getElementById('qiAnsAll');
  if (ansAllBtn) ansAllBtn.addEventListener('click', function () {
    state.showAll = !state.showAll;
    ansAllBtn.setAttribute('aria-pressed', state.showAll ? 'true' : 'false');
    ansAllBtn.classList.toggle('on', state.showAll);
    ansAllBtn.textContent = state.showAll ? '收起全部答案' : '展开全部答案';
    openMap = {};
    render();
  });
  var resetBtn = document.getElementById('qiResetKnown');
  if (resetBtn) resetBtn.addEventListener('click', function () {
    if (!knownCount()) { toast('还没有标记过已掌握的题目'); return; }
    known = {};
    saveKnown();
    render();
    toast('已清空掌握记录');
  });

  /* ---------- 重置筛选 ---------- */
  var resetAllBtn = document.getElementById('qiResetAll');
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

  /* ---------- 启动 ---------- */
  buildChips();
  render();

  // 深链：#qi-v2-10 之类直接展开对应题目答案并滚动到位
  function openFromHash() {
    var m = /^#qi-([a-z0-9]+-\d+)$/i.exec(location.hash || '');
    if (!m) return;
    var id = m[1];
    if (state.g !== 'all') { state.g = 'all'; syncChips(); }
    if (state.q) { state.q = ''; if (searchEl) searchEl.value = ''; syncClear(); }
    openMap[id] = true;
    render();
    var el = document.getElementById('qi-' + id);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', openFromHash);
  if (location.hash) openFromHash();
})();
