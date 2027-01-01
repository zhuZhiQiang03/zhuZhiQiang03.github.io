(function () {
  'use strict';

  var DATA = window.COURSE_DATA || { courses: [], plans: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fmt = function (n) {
    return n == null || !isFinite(Number(n)) ? '' : Math.round(Number(n)).toLocaleString('en-US');
  };

  var STATUS = {
    live: { label: '已上线', cls: 'live' },
    beta: { label: '更新中', cls: 'beta' },
    preparing: { label: '筹备中', cls: 'preparing' }
  };
  var STAGE = {
    preparing: { label: '筹备中', text: '首门课程制作中，先看课程计划与章节安排。' },
    beta: { label: '陆续上线', text: '课程正在更新，可以先看已发布的课时。' },
    live: { label: '已上线', text: '课程已上线，点开即可学习。' }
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

  // ---------- 复制 ----------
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
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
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
  document.addEventListener('click', async function (e) {
    var el = e.target.closest('[data-copy]');
    if (!el) return;
    e.preventDefault();
    var ok = await copyText(el.getAttribute('data-copy') || '');
    toast(ok ? '已复制：' + el.getAttribute('data-copy') : '复制失败，请手动复制');
  });

  // ---------- 状态条（三阶段进度） ----------
  var stageKey = STAGE[DATA.stage] ? DATA.stage : 'preparing';
  var stage = STAGE[stageKey];
  var stageEl = $('#courseStage');
  if (stageEl) {
    var steps = [
      { key: 'preparing', label: '筹备中' },
      { key: 'beta', label: '录制与更新' },
      { key: 'live', label: '正式上线' }
    ];
    var curIdx = 0;
    steps.forEach(function (s, i) { if (s.key === stageKey) curIdx = i; });
    stageEl.innerHTML =
      '<div class="stage-steps" aria-label="课程进度">' +
      steps.map(function (s, i) {
        var state = i < curIdx ? 'done' : (i === curIdx ? 'on' : '');
        return '<span class="stage-step ' + state + '"><i aria-hidden="true"></i>' + esc(s.label) + '</span>';
      }).join('') +
      '</div>' +
      '<span class="stage-note">' + esc(DATA.stageNote || stage.text) + '</span>';
  }

  // ---------- 课程卡片 ----------
  function outlineHTML(outline) {
    if (!Array.isArray(outline) || !outline.length) return '';
    return '<details class="course-outline"><summary>查看章节大纲</summary><div class="outline-list">' +
      outline.map(function (ch, i) {
        var items = Array.isArray(ch.items) && ch.items.length
          ? '<ul>' + ch.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul>'
          : '';
        return '<div class="outline-chapter"><b>' + (ch.title ? esc(ch.title) : '第 ' + (i + 1) + ' 章') + '</b>' + items + '</div>';
      }).join('') +
      '</div></details>';
  }

  // ---------- 开课意向登记（只保存在本机浏览器，不上传） ----------
  var INTENT_KEY = 'zhu-course-intent';
  function loadIntents() {
    try {
      var raw = JSON.parse(localStorage.getItem(INTENT_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  }
  var intents = loadIntents();
  function intentNames() {
    var all = Array.isArray(DATA.courses) ? DATA.courses : [];
    return intents.map(function (id) {
      var c = all.find(function (x) { return x.id === id; });
      return c ? c.title : '';
    }).filter(Boolean);
  }
  function renderIntentNote() {
    var box = $('#intentBox'), note = $('#intentNote');
    if (!box || !note) return;
    var names = intentNames();
    if (!names.length) { box.hidden = true; return; }
    box.hidden = false;
    note.innerHTML = '已在本机登记 <b>' + names.length + '</b> 门课的意向：' + names.map(function (n) { return esc(n); }).join('、') +
      '。登记只保存在当前浏览器、不会上传；想让开课通知找到你，请同时关注公众号 / B站，或复制下面这段清单发到公众号后台。';
  }

  function courseCard(c) {
    var st = STATUS[c.status] || STATUS.preparing;
    var tags = Array.isArray(c.tags) && c.tags.length
      ? '<div class="course-tags">' + c.tags.slice(0, 4).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>'
      : '';
    var metaBits = [];
    if (c.lessons) metaBits.push(fmt(c.lessons) + ' 课时');
    if (c.duration) metaBits.push(c.duration);
    if (c.level) metaBits.push(c.level);
    var meta = metaBits.length ? '<div class="course-meta">' + metaBits.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</div>' : '';
    var price = '';
    if (c.price) {
      price = '<div class="course-price"><b>' + esc(c.price) + '</b>' +
        (c.originalPrice ? '<s>' + esc(c.originalPrice) + '</s>' : '') + '</div>';
    } else if (c.plan === 'free') {
      price = '<div class="course-price is-plan"><b>计划免费</b></div>';
    } else if (c.plan === 'paid') {
      price = '<div class="course-price is-plan"><b>计划收费</b><s>价格待定</s></div>';
    }
    var cover = c.cover
      ? '<img src="' + esc(c.cover) + '" alt="" loading="lazy" decoding="async">'
      : '<span class="course-cover-fallback">' + esc(c.category || '课程') + '</span>';
    var cta = '';
    if (c.url) {
      cta = '<a class="btn primary course-go" href="' + esc(c.url) + '"' + (/^https?:/.test(c.url) ? ' target="_blank" rel="noopener"' : '') + '>' + (c.status === 'live' ? '进入课程 →' : '查看课程 →') + '</a>';
    } else if (c.enroll) {
      var on = intents.indexOf(c.id || '') >= 0;
      cta = '<button class="btn primary course-go course-intent-btn" type="button" data-intent="' + esc(c.id || '') + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? '已登记意向 ✓' : '登记开课意向') + '</button>';
    } else {
      cta = '<span class="course-go is-disabled">' + esc(st.label) + ' · 可先看大纲</span>';
    }
    var audHTML = c.audience ? '<p class="course-aud"><b>适合人群</b>' + esc(c.audience) + '</p>' : '';
    var goalsHTML = Array.isArray(c.goals) && c.goals.length
      ? '<div class="course-goals"><b>学习目标</b><ul>' + c.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>'
      : '';
    return '<article class="course-card" id="' + esc(c.id || '') + '">' +
      '<div class="course-cover"><span class="course-status ' + st.cls + '">' + esc(st.label) + '</span>' + cover + '</div>' +
      '<div class="course-body">' +
      (c.category ? '<span class="course-cat">' + esc(c.category) + '</span>' : '') +
      '<h3>' + esc(c.title || '未命名课程') + '</h3>' +
      (c.subtitle ? '<p class="course-sub">' + esc(c.subtitle) + '</p>' : '') +
      (c.summary ? '<p class="course-summary">' + esc(c.summary) + '</p>' : '') +
      audHTML + goalsHTML +
      meta + tags +
      '<div class="course-foot">' + price + cta + '</div>' +
      outlineHTML(c.outline) +
      '</div></article>';
  }

  var courses = Array.isArray(DATA.courses) ? DATA.courses : [];
  var listEl = $('#courseList');
  if (listEl) {
    if (courses.length) {
      listEl.innerHTML = '<div class="course-grid">' + courses.map(courseCard).join('') + '</div>';
    } else {
      listEl.innerHTML =
        '<div class="course-empty">' +
          '<div class="course-empty-mark" aria-hidden="true">SOON</div>' +
          '<div class="course-empty-copy">' +
            '<h2>首门系统课程正在制作中</h2>' +
            '<p>课程会按「先跟着做一遍，再讲为什么」的方式来录：每节课都给出现场可复现的步骤，而不是只念说明书。上线后会在这里和全平台同步公告，现在可以先看下面的课程计划。</p>' +
            '<div class="course-empty-actions">' +
              '<a class="btn primary" href="https://space.bilibili.com/329544614/dynamic" target="_blank" rel="noopener">关注 B站 动态 ↗</a>' +
              '<button class="btn" type="button" data-copy="朱同学的工控笔记">复制账号名</button>' +
            '</div>' +
          '</div>' +
        '</div>';
    }
  }

  // ---------- 课程意向按钮事件 ----------
  if (listEl) listEl.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-intent]') : null;
    if (!b) return;
    var id = b.getAttribute('data-intent');
    if (!id) return;
    if (intents.indexOf(id) >= 0) intents = intents.filter(function (x) { return x !== id; });
    else intents = intents.concat([id]);
    try { localStorage.setItem(INTENT_KEY, JSON.stringify(intents)); } catch (err) {}
    var on = intents.indexOf(id) >= 0;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? '已登记意向 ✓' : '登记开课意向';
    renderIntentNote();
    toast(on ? '已在本机登记开课意向' : '已取消登记');
  });
  var intentCopy = $('#intentCopy');
  if (intentCopy) intentCopy.addEventListener('click', async function () {
    var names = intentNames();
    if (!names.length) { toast('还没有登记任何课程'); return; }
    var text = '我想学朱同学工控笔记的这些课程：' + names.join('、') + '（来自 zhuzhiqiang03.github.io）';
    toast(await copyText(text) ? '已复制意向清单，可发到公众号后台或群里' : '复制失败，请手动复制');
  });
  renderIntentNote();

  // ---------- 课程计划 ----------
  var plansEl = $('#coursePlans');
  if (plansEl) {
    var plans = Array.isArray(DATA.plans) ? DATA.plans : [];
    plansEl.innerHTML = plans.length
      ? '<div class="plan-grid">' + plans.map(function (p, i) {
          return '<div class="plan-card"><span class="plan-no">' + (i < 9 ? '0' : '') + (i + 1) + '</span><b>' + esc(p.title) + '</b><p>' + esc(p.desc) + '</p></div>';
        }).join('') + '</div>'
      : '';
  }

  // ---------- 更新时间 ----------
  var fu = $('#footerUpdated');
  if (fu && DATA.updatedAt) fu.textContent = '内容更新于 ' + DATA.updatedAt;
})();
