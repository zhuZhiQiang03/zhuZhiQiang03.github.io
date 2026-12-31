/* 英语双语阅读页（english-reading.html）：新概念英语第二册 60 篇 · 逐句英汉对照
 * 依赖：page-common.js（window.ZHU）、english-reading-data.js（window.ENGLISH_READING） */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var data = window.ENGLISH_READING || { lessons: [] };
  var lessons = Array.isArray(data.lessons) ? data.lessons : [];
  var total = lessons.length;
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
    setTimeout(function () { el.classList.remove('show'); }, 1800);
  };
  var copyText = ZHU.copyText || function () { return Promise.resolve(false); };
  var fmt = ZHU.fmt || function (n) { return String(n); };
  var fmtInt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  var DONE_KEY = 'zhu-reading-done';
  var MASK_KEY = 'zhu-reading-mask';
  var VOICE_KEY = 'zhu-english-voice';
  var MAX_RES_LESSONS = 20;
  var MAX_RES_LINES = 80;

  var state = {
    cur: lessons.length ? lessons[0].n : 0,
    q: '',
    done: [],
    mask: false,
    onlyUndone: false,
    playing: false,
    playIdx: 0,
    playToken: 0,
    hitTimer: null
  };

  var ICON = '<svg class="er-spk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function byN(n) {
    for (var i = 0; i < lessons.length; i++) if (lessons[i].n === n) return lessons[i];
    return null;
  }
  function lessonIndex(n) {
    for (var i = 0; i < lessons.length; i++) if (lessons[i].n === n) return i;
    return -1;
  }

  /* ---------------- 学习进度（localStorage） ---------------- */
  function loadDone() {
    state.done = [];
    try {
      var a = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
      if (Array.isArray(a)) {
        a.forEach(function (x) { if (typeof x === 'number' && byN(x) && state.done.indexOf(x) < 0) state.done.push(x); });
      }
    } catch (e) { state.done = []; }
    state.done.sort(function (a, b) { return a - b; });
  }
  function saveDone() {
    try { localStorage.setItem(DONE_KEY, JSON.stringify(state.done)); } catch (e) {}
  }
  function isDone(n) { return state.done.indexOf(n) >= 0; }
  function setDone(n, on) {
    var i = state.done.indexOf(n);
    if (on && i < 0) state.done.push(n);
    if (!on && i >= 0) state.done.splice(i, 1);
    state.done.sort(function (a, b) { return a - b; });
    saveDone();
    renderProgress();
    renderIndex();
    syncDoneBtn();
  }
  function renderProgress() {
    var doneN = state.done.length;
    var pct = total ? Math.round(doneN / total * 100) : 0;
    if ($('erDone')) $('erDone').textContent = String(doneN);
    if ($('erTotal')) $('erTotal').textContent = String(total);
    if ($('erBar')) $('erBar').style.width = pct + '%';
    var track = $('erTrack');
    if (track) { track.setAttribute('aria-valuenow', String(pct)); track.setAttribute('aria-valuetext', '已学 ' + doneN + ' / ' + total + ' 篇'); }
  }

  /* ---------------- 目录 ---------------- */
  function renderIndex() {
    var box = $('erIndex');
    if (!box) return;
    var vis = lessons.filter(function (l) { return !state.onlyUndone || !isDone(l.n); });
    box.innerHTML = vis.map(function (l) {
      var cls = 'er-idx' + (l.n === state.cur ? ' is-active' : '') + (isDone(l.n) ? ' is-done' : '');
      return '<li><button class="' + cls + '" type="button" data-n="' + l.n + '"' + (l.n === state.cur ? ' aria-current="true"' : '') + '>' +
        '<span class="er-idx-no">' + pad2(l.n) + '</span>' +
        '<span class="er-idx-t"><b>' + esc(l.en) + '</b><i>' + esc(l.zh) + '</i></span>' +
        '<span class="er-idx-done" aria-label="已学完">✓</span>' +
        '</button></li>';
    }).join('');
    if ($('erSideCount')) $('erSideCount').textContent = state.onlyUndone ? ('未学 ' + vis.length + ' 篇') : ('共 ' + total + ' 篇');
    if ($('erSideEmpty')) $('erSideEmpty').hidden = vis.length > 0;
    // 让当前课文在目录里保持可见
    var act = box.querySelector('.er-idx.is-active');
    if (act && act.scrollIntoView) {
      var top = act.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 36) box.scrollTop = Math.max(0, top - box.clientHeight / 2);
    }
  }

  function fillPicker() {
    if (!$('erPick')) return;
    $('erPick').innerHTML = lessons.map(function (l) {
      return '<option value="' + l.n + '">第 ' + l.n + ' 课 · ' + esc(l.en) + '（' + esc(l.zh) + '）</option>';
    }).join('');
  }

  /* ---------------- 课文正文 ---------------- */
  function renderLesson() {
    var box = $('erLesson');
    if (!box) return;
    var l = byN(state.cur);
    if (!l) { box.hidden = true; return; }
    var idx = lessonIndex(l.n);
    var prev = idx > 0 ? lessons[idx - 1] : null;
    var next = idx >= 0 && idx < lessons.length - 1 ? lessons[idx + 1] : null;
    var rows = l.pairs.map(function (p, i) {
      return '<li class="er-item" data-i="' + i + '">' +
        '<span class="er-num" aria-hidden="true">' + (i + 1) + '</span>' +
        '<div class="er-body">' +
          '<button class="er-en" type="button" data-say="' + i + '" aria-label="朗读第 ' + (i + 1) + ' 句英文" title="点击听发音">' + ICON + esc(p[0]) + '</button>' +
          '<p class="er-zh" lang="zh-CN">' + esc(p[1]) + '</p>' +
        '</div></li>';
    }).join('');

    box.innerHTML =
      '<header class="er-head">' +
        '<div class="er-no">Lesson <b>' + pad2(l.n) + '</b> <span class="er-of">/ ' + total + '</span></div>' +
        '<h2 class="er-title" id="erTitle">' + esc(l.en) + '</h2>' +
        '<p class="er-title-zh">' + esc(l.zh) + '</p>' +
        '<div class="er-actions">' +
          '<button class="btn primary sm" id="erPlay" type="button" aria-pressed="false">朗读整篇</button>' +
          '<button class="btn sm" id="erDoneBtn" type="button" aria-pressed="false">标记已学完</button>' +
          '<button class="btn sm" id="erCopy" type="button" title="复制这一课全部英文与中文译文">复制英汉对照</button>' +
          '<button class="btn sm" id="erCopyEn" type="button" title="只复制这一课的英文课文">只复制英文</button>' +
          '<span class="er-hint">点英文句子听发音 · 共 ' + l.pairs.length + ' 句</span>' +
        '</div>' +
      '</header>' +
      '<ol class="er-lines" id="erLines">' + rows + '</ol>' +
      '<nav class="er-pager" aria-label="切换课文">' +
        '<button class="btn sm" id="erPrev" type="button"' + (prev ? '' : ' disabled') + '>← 上一课</button>' +
        '<span class="er-pos" id="erPos">第 ' + l.n + ' / ' + total + ' 课 · ' + l.pairs.length + ' 句</span>' +
        '<button class="btn sm" id="erNext" type="button"' + (next ? '' : ' disabled') + '>下一课 →</button>' +
      '</nav>';

    box.hidden = false;
    syncDoneBtn();
    updatePlayBtn();
    if ($('erPick')) $('erPick').value = String(l.n);
  }

  function syncDoneBtn() {
    var btn = $('erDoneBtn');
    if (!btn) return;
    var on = isDone(state.cur);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '已学完 ✓' : '标记已学完';
  }

  function clearHit() {
    var prev = $('erLesson') && $('erLesson').querySelector('.er-item.hit');
    if (prev) prev.classList.remove('hit');
    if (state.hitTimer) { clearTimeout(state.hitTimer); state.hitTimer = null; }
  }

  function showLessonView() {
    if ($('erResults')) $('erResults').hidden = true;
    if ($('erEmpty')) $('erEmpty').hidden = true;
    if ($('erLesson')) $('erLesson').hidden = false;
  }

  function scrollReaderToStart() {
    var top = $('reader');
    if (!top || !top.getBoundingClientRect) return;
    var y = top.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 84;
    try { window.scrollTo({ top: Math.max(0, y), behavior: 'auto' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
  }

  function openLesson(n, opts) {
    opts = opts || {};
    if (!byN(n)) return;
    stopPlay(true);
    state.cur = n;
    state.q = '';
    if ($('erSearch')) $('erSearch').value = '';
    if ($('erClear')) $('erClear').hidden = true;
    showLessonView();
    renderLesson();
    renderIndex();
    setHash(n);
    var focus = typeof opts.focus === 'number' ? opts.focus : -1;
    if (focus >= 0) {
      var item = $('erLesson').querySelector('.er-item[data-i="' + focus + '"]');
      if (item) {
        clearHit();
        item.classList.add('hit');
        state.hitTimer = setTimeout(function () { item.classList.remove('hit'); state.hitTimer = null; }, 2400);
        if (item.scrollIntoView) item.scrollIntoView({ block: 'center' });
      }
    } else if (opts.scroll) {
      scrollReaderToStart();
      var title = $('erTitle');
      if (title) { try { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  /* ---------------- 地址栏深链 #lesson-N ---------------- */
  function setHash(n) {
    var h = '#lesson-' + n;
    if (location.hash === h) return;
    try { history.replaceState(null, '', h); } catch (e) { try { location.hash = h; } catch (e2) {} }
  }
  function parseHash() {
    var m = /^#lesson-(\d+)$/.exec(location.hash || '');
    if (!m) return 0;
    var n = parseInt(m[1], 10);
    return byN(n) ? n : 0;
  }
  function syncFromHash() {
    var h = location.hash || '';
    if (!/^#lesson-\d+$/.test(h)) return;
    var n = parseHash();
    if (n && n !== state.cur) openLesson(n, {});
    else if (!n) setHash(state.cur);
  }

  /* ---------------- 搜索 ---------------- */
  function highlight(text, ql) {
    if (!ql) return esc(text);
    var lower = text.toLowerCase();
    var out = '', i = 0, idx;
    while ((idx = lower.indexOf(ql, i)) >= 0) {
      out += esc(text.slice(i, idx)) + '<mark>' + esc(text.slice(idx, idx + ql.length)) + '</mark>';
      i = idx + ql.length;
    }
    return out + esc(text.slice(i));
  }

  function renderSearch() {
    var q = state.q;
    var ql = q.toLowerCase();
    var box = $('erResults');
    var html = [];
    var lessonCount = 0, sentCount = 0, renderedLessons = 0, renderedLines = 0, truncated = false;

    for (var li = 0; li < lessons.length; li++) {
      var l = lessons[li];
      var titleHit = (l.en + ' ' + l.zh).toLowerCase().indexOf(ql) >= 0;
      var hits = [];
      for (var pi = 0; pi < l.pairs.length; pi++) {
        var p = l.pairs[pi];
        var enHit = p[0].toLowerCase().indexOf(ql) >= 0;
        var zhHit = p[1].toLowerCase().indexOf(ql) >= 0;
        if (enHit || zhHit) hits.push({ i: pi, p: p, enHit: enHit, zhHit: zhHit });
      }
      if (!titleHit && !hits.length) continue;
      lessonCount++;
      sentCount += hits.length;
      if (renderedLessons >= MAX_RES_LESSONS) { truncated = true; continue; }
      renderedLessons++;
      var lines = [];
      for (var hi = 0; hi < hits.length; hi++) {
        if (renderedLines >= MAX_RES_LINES) { truncated = true; break; }
        renderedLines++;
        var h = hits[hi];
        lines.push('<li><button class="er-res-line" type="button" data-open="' + l.n + '" data-i="' + h.i + '">' +
          '<b>' + (h.i + 1) + '</b>' +
          '<span class="er-res-body">' +
            '<span class="er-res-en">' + highlight(h.p[0], ql) + '</span>' +
            (h.zhHit ? '<span class="er-res-zh">' + highlight(h.p[1], ql) + '</span>' : '') +
          '</span>' +
          '</button></li>');
      }
      html.push('<div class="er-res">' +
        '<button class="er-res-head" type="button" data-open="' + l.n + '">' +
          '<span class="er-res-no">第 ' + l.n + ' 课' + (isDone(l.n) ? ' · 已学' : '') + '</span>' +
          '<span class="er-res-title">' + highlight(l.en, ql) + '</span>' +
          '<span class="er-res-zh">' + highlight(l.zh, ql) + '</span>' +
        '</button>' +
        (titleHit && !hits.length ? '<p class="er-res-more">标题命中，全文共 ' + l.pairs.length + ' 句，点开课文查看。</p>' : '') +
        (lines.length ? '<ul class="er-res-items">' + lines.join('') + '</ul>' : '') +
        '</div>');
    }

    if (!lessonCount) {
      if (box) { box.hidden = true; box.innerHTML = ''; }
      if ($('erLesson')) $('erLesson').hidden = true;
      if ($('erEmpty')) $('erEmpty').hidden = false;
      return;
    }
    if ($('erEmpty')) $('erEmpty').hidden = true;
    if ($('erLesson')) $('erLesson').hidden = true;
    html.push('<p class="er-res-more" id="erResMeta" aria-live="polite">在 ' + lessonCount + ' 篇课文里找到 ' + sentCount + ' 句匹配' + (truncated ? '，结果较多，只显示前 ' + renderedLines + ' 句，请输入更具体的关键词' : '') + '。</p>');
    if (box) { box.innerHTML = html.join(''); box.hidden = false; }
  }

  function onSearchInput() {
    var q = ($('erSearch') && $('erSearch').value) || '';
    state.q = q.trim();
    if ($('erClear')) $('erClear').hidden = !q;
    if (!state.q) {
      showLessonView();
      return;
    }
    stopPlay(true);
    renderSearch();
  }

  /* ---------------- 发音（Web Speech API） ---------------- */
  var speechSupported = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  var voiceState = { accent: 'en-US', rate: 0.95 };
  try {
    var savedVoice = JSON.parse(localStorage.getItem(VOICE_KEY) || '{}');
    if (savedVoice.accent === 'en-US' || savedVoice.accent === 'en-GB') voiceState.accent = savedVoice.accent;
    if (Number(savedVoice.rate) > 0) voiceState.rate = Number(savedVoice.rate);
  } catch (e) {}
  if ($('erAccent')) $('erAccent').value = voiceState.accent;
  if ($('erRate')) $('erRate').value = String(voiceState.rate);
  function saveVoice() {
    try { localStorage.setItem(VOICE_KEY, JSON.stringify(voiceState)); } catch (e) {}
  }
  if ($('erAccent')) {
    $('erAccent').addEventListener('change', function (e) {
      voiceState.accent = e.target.value === 'en-GB' ? 'en-GB' : 'en-US';
      saveVoice();
    });
  }
  if ($('erRate')) {
    $('erRate').addEventListener('change', function (e) {
      var r = Number(e.target.value);
      voiceState.rate = isFinite(r) && r > 0 ? r : 0.95;
      saveVoice();
    });
  }
  var voices = [];
  function loadVoices() {
    if (!speechSupported) return;
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
  }
  if (speechSupported) {
    loadVoices();
    if ('onvoiceschanged' in window.speechSynthesis) {
      try { window.speechSynthesis.addEventListener('voiceschanged', loadVoices); }
      catch (e) { window.speechSynthesis.onvoiceschanged = loadVoices; }
      if (!window.speechSynthesis.onvoiceschanged) window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  } else {
    if ($('erAccent')) $('erAccent').disabled = true;
    if ($('erRate')) $('erRate').disabled = true;
  }
  function chooseVoice(lang) {
    if (!voices.length) loadVoices();
    var exact = voices.find(function (v) { return String(v.lang || '').toLowerCase() === lang.toLowerCase(); });
    if (exact) return exact;
    var prefix = lang.slice(0, 2).toLowerCase();
    return voices.find(function (v) { return String(v.lang || '').toLowerCase().indexOf(prefix) === 0; }) ||
      voices.find(function (v) { return /^en/i.test(String(v.lang || '')); }) || null;
  }
  function makeUtt(text) {
    var u = new SpeechSynthesisUtterance(text);
    u.lang = voiceState.accent;
    u.rate = voiceState.rate;
    var v = chooseVoice(voiceState.accent);
    if (v) u.voice = v;
    return u;
  }
  function clearSpeaking() {
    var list = document.querySelectorAll('#erLesson .er-item.speaking');
    for (var i = 0; i < list.length; i++) list[i].classList.remove('speaking');
  }
  function updatePlayBtn() {
    var btn = $('erPlay');
    if (!btn) return;
    btn.textContent = state.playing ? '停止朗读' : '朗读整篇';
    btn.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
  }
  function stopPlay(silent) {
    state.playToken++;
    state.playing = false;
    if (speechSupported) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    clearSpeaking();
    updatePlayBtn();
    if (!silent) toast('已停止朗读');
  }
  function speakAt(i) {
    var l = byN(state.cur);
    if (!l || !l.pairs[i]) return;
    if (!speechSupported) { toast('当前浏览器不支持语音播放，可点句子跟着默读'); return; }
    stopPlay(true);
    if (!voices.length) loadVoices();
    clearSpeaking();
    var item = document.querySelector('#erLesson .er-item[data-i="' + i + '"]');
    if (item) item.classList.add('speaking');
    var u;
    try { u = makeUtt(l.pairs[i][0]); } catch (e) { toast('播放失败：浏览器不支持'); return; }
    u.onend = function () { if (item) item.classList.remove('speaking'); };
    u.onerror = function () { if (item) item.classList.remove('speaking'); toast('播放失败，请检查设备是否安装英文语音'); };
    try { window.speechSynthesis.speak(u); } catch (e) { toast('播放失败：' + (e && e.message ? e.message : '浏览器不支持')); }
  }
  function playAll() {
    if (state.playing) { stopPlay(); return; }
    var l = byN(state.cur);
    if (!l) return;
    if (!speechSupported) { toast('当前浏览器不支持语音播放，可点句子跟着默读'); return; }
    if (!voices.length) loadVoices();
    try { window.speechSynthesis.cancel(); } catch (e) {}
    state.playing = true;
    state.playIdx = 0;
    var token = ++state.playToken;
    updatePlayBtn();
    playNext(token);
  }
  function playNext(token) {
    if (!state.playing || token !== state.playToken) return;
    var l = byN(state.cur);
    if (!l) { stopPlay(true); return; }
    if (state.playIdx >= l.pairs.length) { stopPlay(true); return; }
    clearSpeaking();
    var i = state.playIdx;
    var item = document.querySelector('#erLesson .er-item[data-i="' + i + '"]');
    if (item) {
      item.classList.add('speaking');
      if (item.scrollIntoView) { try { item.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
    var u;
    try { u = makeUtt(l.pairs[i][0]); } catch (e) { stopPlay(true); toast('播放失败：浏览器不支持'); return; }
    u.onend = function () {
      if (item) item.classList.remove('speaking');
      if (token !== state.playToken) return;
      state.playIdx++;
      playNext(token);
    };
    u.onerror = function () {
      if (item) item.classList.remove('speaking');
      if (token === state.playToken) { stopPlay(true); toast('朗读中断，请检查设备是否安装英文语音'); }
    };
    try { window.speechSynthesis.speak(u); } catch (e) { stopPlay(true); toast('播放失败：' + (e && e.message ? e.message : '浏览器不支持')); }
  }

  /* ---------------- 复制 ---------------- */
  function lessonEn(l) {
    var lines = [l.en];
    l.pairs.forEach(function (p, i) { lines.push((i + 1) + '. ' + p[0]); });
    return lines.join('\n');
  }
  function lessonEnZh(l) {
    var lines = [l.n + '. ' + l.en, l.zh, ''];
    l.pairs.forEach(function (p, i) { lines.push((i + 1) + '. ' + p[0]); lines.push('   ' + p[1]); });
    return lines.join('\n');
  }
  function copyLesson(kind) {
    var l = byN(state.cur);
    if (!l) return;
    var text = kind === 'en' ? lessonEn(l) : lessonEnZh(l);
    copyText(text).then(function (ok) {
      if (ok) toast('已复制第 ' + l.n + ' 课' + (kind === 'en' ? '英文课文' : '英汉对照'));
      else toast('复制失败，请手动选择第 ' + l.n + ' 课的课文文字复制');
    });
  }

  /* ---------------- 事件 ---------------- */
  if ($('erIndex')) {
    $('erIndex').addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.er-idx') : null;
      if (!btn) return;
      var n = parseInt(btn.getAttribute('data-n'), 10);
      if (byN(n)) openLesson(n, { scroll: window.matchMedia('(max-width: 900px)').matches });
    });
  }
  if ($('erPick')) {
    $('erPick').addEventListener('change', function (e) {
      var n = parseInt(e.target.value, 10);
      if (byN(n)) openLesson(n, { scroll: true });
    });
  }
  if ($('erLesson')) {
    $('erLesson').addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var say = t.closest('.er-en');
      if (say) { speakAt(parseInt(say.getAttribute('data-say'), 10)); return; }
      var zh = t.closest('.er-zh');
      if (zh) {
        if (state.mask) {
          var item = zh.closest('.er-item');
          if (item) item.classList.toggle('reveal');
        }
        return;
      }
      if (t.closest('#erPlay')) { playAll(); return; }
      if (t.closest('#erDoneBtn')) {
        var on = !isDone(state.cur);
        setDone(state.cur, on);
        toast(on ? ('第 ' + state.cur + ' 课已标记为学完') : ('已取消第 ' + state.cur + ' 课的学完标记'));
        return;
      }
      if (t.closest('#erCopy')) { copyLesson('both'); return; }
      if (t.closest('#erCopyEn')) { copyLesson('en'); return; }
      if (t.closest('#erPrev')) {
        var idx = lessonIndex(state.cur);
        if (idx > 0) openLesson(lessons[idx - 1].n, { scroll: true });
        return;
      }
      if (t.closest('#erNext')) {
        var idx2 = lessonIndex(state.cur);
        if (idx2 >= 0 && idx2 < lessons.length - 1) openLesson(lessons[idx2 + 1].n, { scroll: true });
      }
    });
  }
  if ($('erResults')) {
    $('erResults').addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-open]') : null;
      if (!el) return;
      var n = parseInt(el.getAttribute('data-open'), 10);
      var iAttr = el.getAttribute('data-i');
      var focus = iAttr != null ? parseInt(iAttr, 10) : -1;
      if (byN(n)) openLesson(n, focus >= 0 ? { focus: focus } : { scroll: true });
    });
  }
  if ($('erSearch')) {
    $('erSearch').addEventListener('input', onSearchInput);
    $('erSearch').addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('erSearch').value) { $('erSearch').value = ''; onSearchInput(); }
    });
  }
  if ($('erClear')) {
    $('erClear').addEventListener('click', function () {
      if ($('erSearch')) { $('erSearch').value = ''; $('erSearch').focus(); }
      onSearchInput();
    });
  }
  if ($('erEmptyReset')) {
    $('erEmptyReset').addEventListener('click', function () {
      if ($('erSearch')) { $('erSearch').value = ''; $('erSearch').focus(); }
      onSearchInput();
    });
  }
  if ($('erMask')) {
    $('erMask').addEventListener('click', function () {
      state.mask = !state.mask;
      document.body.classList.toggle('er-mask', state.mask);
      $('erMask').setAttribute('aria-pressed', state.mask ? 'true' : 'false');
      try { localStorage.setItem(MASK_KEY, state.mask ? '1' : '0'); } catch (e) {}
      if (!state.mask) {
        var rev = document.querySelectorAll('#erLesson .er-item.reveal');
        for (var i = 0; i < rev.length; i++) rev[i].classList.remove('reveal');
      }
      toast(state.mask ? '已遮住中文译文，点中文句子可逐句显示' : '已显示中文译文');
    });
  }
  if ($('erOnlyUndone')) {
    $('erOnlyUndone').addEventListener('click', function () {
      state.onlyUndone = !state.onlyUndone;
      $('erOnlyUndone').setAttribute('aria-pressed', state.onlyUndone ? 'true' : 'false');
      renderIndex();
    });
  }
  window.addEventListener('hashchange', syncFromHash);

  // 回到顶部
  var toTop = $('toTop');
  if (toTop) {
    window.addEventListener('scroll', function () {
      toTop.classList.toggle('show', (window.pageYOffset || document.documentElement.scrollTop || 0) > 500);
    }, { passive: true });
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  /* ---------------- 首屏 ---------------- */
  function renderStats() {
    var sentences = 0, words = 0;
    lessons.forEach(function (l) {
      l.pairs.forEach(function (p) {
        sentences++;
        var m = p[0].match(/[A-Za-z][A-Za-z'’-]*/g);
        if (m) words += m.length;
      });
    });
    if ($('erStats')) {
      $('erStats').innerHTML =
        '<div class="qi-stat qi-stat-total"><b>' + total + '</b><span>篇课文</span></div>' +
        '<div class="qi-stat"><b>' + fmtInt(sentences) + '</b><span>句英汉逐句对照</span></div>' +
        '<div class="qi-stat"><b>' + fmtInt(words) + '</b><span>个英文词</span></div>';
    }
    if ($('footerUpdated')) {
      $('footerUpdated').textContent = total + ' 篇课文 · ' + sentences + ' 句对照 · 整理于 2026-12-31';
    }
  }

  loadDone();
  try { state.mask = localStorage.getItem(MASK_KEY) === '1'; } catch (e) { state.mask = false; }
  if (state.mask && $('erMask')) {
    document.body.classList.add('er-mask');
    $('erMask').setAttribute('aria-pressed', 'true');
  }
  fillPicker();
  renderStats();
  renderProgress();
  var hashN = parseHash();
  if (hashN) state.cur = hashN;
  renderLesson();
  renderIndex();
  if (hashN) setHash(hashN);
  else if (/^#lesson-/.test(location.hash || '')) setHash(state.cur);
})();
