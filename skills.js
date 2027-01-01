/* 工控 Skill 列表页：数据渲染 / 筛选搜索 / 提示词复制 / 安装清单与勾选进度 / 深链 */
(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var toast = Z.toast || function () {};
  var copyText = Z.copyText || function () { return Promise.resolve(false); };
  var D = window.SKILLS_DATA || { tools: [], install: [], env: {} };
  var TOOLS = Array.isArray(D.tools) ? D.tools : [];
  var INSTALL = Array.isArray(D.install) ? D.install : [];
  var INST_KEY = 'zhu-skills-installed';
  var TOTAL_INSTALLABLE = INSTALL.filter(function (x) { return x.kind !== 'dead'; }).length;

  var STATUS = {
    ok: { label: '已装可跑', cls: 'ok' },
    exists: { label: '早已装好', cls: 'ok' },
    warn: { label: '缺件待补', cls: 'warn' },
    todo: { label: '待配置', cls: 'todo' },
    dead: { label: '不可用', cls: 'dead' }
  };
  var KIND = { skill: '技能', tool: '工具与服务', dead: '不可用' };
  var STATUS_FILTERS = [
    { k: 'all', label: '全部状态', test: function () { return true; } },
    { k: 'run', label: '现在能跑', test: function (t) { return t.status === 'ok' || t.status === 'exists'; } },
    { k: 'warn', label: '缺件待补', test: function (t) { return t.status === 'warn'; } },
    { k: 'todo', label: '待配置', test: function (t) { return t.status === 'todo'; } },
    { k: 'dead', label: '不可用', test: function (t) { return t.status === 'dead'; } }
  ];

  var state = { q: '', stage: 'all', status: 'all', insKind: 'all' };
  var installed = loadInstalled();
  var toolById = {};
  TOOLS.forEach(function (t) { toolById[String(t.id)] = t; });
  var instById = {};
  INSTALL.forEach(function (x) { instById[String(x.id)] = x; });
  var sceneTexts = {};
  TOOLS.forEach(function (t) {
    if (Array.isArray(t.prompts)) t.prompts.forEach(function (p, i) { sceneTexts[t.id + ':' + i] = (p && p.text) || ''; });
  });

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function loadInstalled() {
    try {
      var raw = JSON.parse(localStorage.getItem(INST_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(String) : [];
    } catch (e) { return []; }
  }
  function saveInstalled() { try { localStorage.setItem(INST_KEY, JSON.stringify(installed)); } catch (e) {} }
  function isInstalled(id) { return installed.indexOf(String(id)) >= 0; }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function terms() { return state.q.trim().toLowerCase().split(/\s+/).filter(Boolean); }
  function hl(text, ts) {
    text = String(text == null ? '' : text);
    if (!ts.length) return esc(text);
    var re = new RegExp('(' + ts.map(escRe).join('|') + ')', 'gi');
    return text.split(re).map(function (part, i) { return i % 2 === 1 ? '<mark>' + esc(part) + '</mark>' : esc(part); }).join('');
  }
  function hay(t) {
    return [t.name, t.repo, t.author, t.form, t.stage, t.statusText, t.ver, t.desc, t.input, t.output, t.kw, t.local, t.where, t.prereq, t.prompt, t.note,
      t.install ? [t.install.tag, t.install.needs, t.install.note].join(' ') : ''].join(' ').toLowerCase();
  }
  TOOLS.forEach(function (t) { t._hay = hay(t); });

  /* ---------- 顶部统计 / 元信息 ---------- */
  function renderTop() {
    var n = { all: TOOLS.length, run: 0, warn: 0, todo: 0, dead: 0 };
    TOOLS.forEach(function (t) {
      if (t.status === 'ok' || t.status === 'exists') n.run++;
      else if (t.status === 'warn') n.warn++;
      else if (t.status === 'todo') n.todo++;
      else if (t.status === 'dead') n.dead++;
    });
    var box = $('skStats');
    if (box) {
      box.innerHTML =
        '<div class="sk-stat"><b>' + n.all + '</b><span>Skill 条目</span></div>' +
        '<div class="sk-stat st-run"><b>' + n.run + '</b><span>现在能跑</span></div>' +
        '<div class="sk-stat st-warn"><b>' + n.warn + '</b><span>缺件待补</span></div>' +
        '<div class="sk-stat st-warn"><b>' + n.todo + '</b><span>待配置</span></div>' +
        '<div class="sk-stat st-dead"><b>' + n.dead + '</b><span>不可用</span></div>';
    }
    var meta = $('skMeta');
    if (meta) meta.textContent = '核对日期 ' + (D.updated || '2027-01-01') + ' · ' + n.all + ' 条工具与技能 · ' + TOTAL_INSTALLABLE + ' 个可安装仓库 · ' + STATUS_FILTERS.filter(function (s) { return s.k !== 'all'; }).length + ' 类状态';
  }

  /* ---------- 本机环境 ---------- */
  function renderEnv() {
    var env = D.env || {};
    var has = $('skEnvHas'), miss = $('skEnvMiss'), note = $('skEnvNote');
    if (has) has.innerHTML = (env.tested || []).map(function (x) { return '<span class="sk-env-chip">' + esc(x) + '</span>'; }).join('');
    if (miss) miss.innerHTML = (env.missing || []).map(function (x) { return '<span class="sk-env-chip">' + esc(x) + '</span>'; }).join('');
    if (note) note.textContent = env.note || '';
  }

  /* ---------- Skill 列表 ---------- */
  function stageList() {
    var out = [];
    TOOLS.forEach(function (t) { if (out.indexOf(t.stage) < 0) out.push(t.stage); });
    return out;
  }
  function statusCount(key) {
    var f = STATUS_FILTERS.filter(function (s) { return s.k === key; })[0];
    return TOOLS.filter(function (t) { return f.test(t); }).length;
  }
  function renderFilterChips() {
    var sBox = $('skStages');
    if (sBox) {
      sBox.innerHTML = '<button class="sk-chip" type="button" role="tab" aria-selected="' + (state.stage === 'all') + '" data-stage="all">全部环节 <em>' + TOOLS.length + '</em></button>' +
        stageList().map(function (st) {
          var n = TOOLS.filter(function (t) { return t.stage === st; }).length;
          return '<button class="sk-chip" type="button" role="tab" aria-selected="' + (state.stage === st) + '" data-stage="' + esc(st) + '">' + esc(st) + ' <em>' + n + '</em></button>';
        }).join('');
    }
    var tBox = $('skStatus');
    if (tBox) {
      tBox.innerHTML = STATUS_FILTERS.map(function (s) {
        return '<button class="sk-chip" type="button" role="tab" aria-selected="' + (state.status === s.k) + '" data-status="' + s.k + '">' + esc(s.label) + ' <em>' + statusCount(s.k) + '</em></button>';
      }).join('');
    }
  }
  function matchTool(t, ts) {
    if (state.stage !== 'all' && t.stage !== state.stage) return false;
    if (state.status !== 'all') {
      var f = STATUS_FILTERS.filter(function (s) { return s.k === state.status; })[0];
      if (f && !f.test(t)) return false;
    }
    for (var i = 0; i < ts.length; i++) { if (t._hay.indexOf(ts[i]) < 0) return false; }
    return true;
  }
  function cardHtml(t, ts) {
    var st = STATUS[t.status] || STATUS.todo;
    var ins = t.install;
    var facts =
      '<dl class="sk-facts">' +
        '<div><dt>适用版本</dt><dd>' + esc(t.ver || '—') + '</dd></div>' +
        '<div><dt>本机情况</dt><dd>' + esc(t.local || '—') + '</dd></div>' +
        '<div><dt>本机落位</dt><dd>' + esc(t.where || '—') + '</dd></div>' +
        '<div><dt>前置条件</dt><dd>' + esc(t.prereq || '—') + '</dd></div>' +
        '<div><dt>备注</dt><dd' + (t.status === 'dead' ? ' class="sk-note-warn"' : '') + '>' + esc(t.note || '—') + '</dd></div>' +
      '</dl>';
    var installLine = '';
    if (ins && t.installId) {
      installLine = '<a class="btn sm" href="#install-' + esc(t.installId) + '" data-open-install="' + esc(t.installId) + '">看安装步骤 ↓</a>';
    }
    var repo = t.repoUrl
      ? '<a class="sk-repo" href="' + esc(t.repoUrl) + '" target="_blank" rel="noopener">' + esc(t.repo) + ' ↗</a>'
      : '<span class="sk-repo">' + esc(t.repo) + '</span>';
    var scenes = Array.isArray(t.prompts) ? t.prompts : [];
    var mainPrompt = t.prompt || (scenes[0] && scenes[0].text) || '';
    var promptHtml = '';
    if (t.prompt) {
      promptHtml += '<div class="sk-prompt">' +
        '<div class="sk-block-head"><b>提示词模板（直接复制给 AI）</b><button class="btn sm" type="button" data-copy-prompt="' + esc(t.id) + '">复制</button></div>' +
        '<pre>' + esc(t.prompt) + '</pre></div>';
    }
    if (scenes.length) {
      var scenesHtml = scenes.map(function (p, i) {
        return '<div class="sk-scene">' +
          '<div class="sk-block-head"><b>' + esc(p.label || ('场景 ' + (i + 1))) + '</b><button class="btn sm" type="button" data-copy-scene="' + esc(t.id) + ':' + i + '">复制</button></div>' +
          (p.when ? '<p class="sk-when">' + esc(p.when) + '</p>' : '') +
          '<pre>' + esc(p.text || '') + '</pre></div>';
      }).join('');
      promptHtml += t.prompt
        ? '<details class="sk-scenes"><summary>更多场景提示词（' + scenes.length + ' 个场景）</summary>' + scenesHtml + '</details>'
        : '<div class="sk-scenes is-open"><div class="sk-scenes-title">场景提示词（' + scenes.length + ' 个场景，可分别复制）</div>' + scenesHtml + '</div>';
    }
    return '<article class="sk-card st-' + esc(t.status) + '" id="skill-' + esc(t.id) + '" data-stage="' + esc(t.stage) + '" data-status="' + esc(t.status) + '">' +
      '<div class="sk-card-head">' +
        '<span class="sk-idx" aria-hidden="true">' + pad(t.id) + '</span>' +
        '<div class="sk-title-wrap">' +
          '<h3>' + hl(t.name, ts) + '</h3>' +
          '<div class="sk-meta">' +
            '<span class="sk-stage-tag">' + esc(t.stage) + '</span>' +
            '<span class="sk-pill ' + st.cls + '">' + esc(t.statusText || st.label) + '</span>' +
            '<span>作者：' + esc(t.author || '—') + '</span>' +
            '<span>形态：' + esc(t.form || '—') + '</span>' +
          '</div>' +
        '</div>' +
        repo +
      '</div>' +
      '<p class="sk-desc">' + hl(t.desc, ts) + '</p>' +
      '<div class="sk-io">' +
        '<div><b>要给它什么</b><p>' + esc(t.input || '—') + '</p></div>' +
        '<div><b>能得到什么</b><p>' + esc(t.output || '—') + '</p></div>' +
      '</div>' +
      '<div class="sk-card-actions">' +
        '<button class="btn sm" type="button" data-copy-prompt="' + esc(t.id) + '">复制提示词</button>' +
        installLine +
        '<span class="sk-ver">适用：' + esc(t.ver || '以仓库说明为准') + '</span>' +
      '</div>' +
      '<details class="sk-more">' +
        '<summary>提示词模板 · 本机情况 · 前置条件 · 备注</summary>' +
        '<div class="sk-more-body">' +
          (promptHtml || '<p class="sk-small">这条没有单独的提示词模板，按仓库 README 与安装步骤使用。</p>') +
          facts +
        '</div>' +
      '</details>' +
    '</article>';
  }
  function renderTools() {
    var ts = terms();
    var list = TOOLS.filter(function (t) { return matchTool(t, ts); });
    var host = $('skList'), countEl = $('skCount'), emptyEl = $('skEmpty');
    if (host) host.innerHTML = list.map(function (t) { return cardHtml(t, ts); }).join('');
    if (countEl) {
      countEl.innerHTML = '显示 <b>' + list.length + '</b> / ' + TOOLS.length + ' 条' +
        (state.stage !== 'all' ? ' · 环节：' + esc(state.stage) : '') +
        (state.status !== 'all' ? ' · 状态：' + esc((STATUS_FILTERS.filter(function (s) { return s.k === state.status; })[0] || {}).label || '') : '') +
        (state.q.trim() ? ' · 关键词：' + esc(state.q.trim()) : '');
    }
    if (emptyEl) emptyEl.hidden = list.length > 0;
    if (host) host.hidden = list.length === 0;
  }

  /* ---------- 换机安装清单 ---------- */
  function renderInstallChips() {
    var box = $('skInstallChips');
    if (!box) return;
    var defs = [['all', '全部', INSTALL.length], ['skill', '技能', 0], ['tool', '工具与服务', 0], ['dead', '不可用', 0]];
    INSTALL.forEach(function (x) { for (var i = 1; i < defs.length; i++) if (defs[i][0] === x.kind) defs[i][2]++; });
    box.innerHTML = defs.map(function (d) {
      return '<button class="sk-chip" type="button" role="tab" aria-selected="' + (state.insKind === d[0]) + '" data-inkind="' + d[0] + '">' + esc(d[1]) + ' <em>' + d[2] + '</em></button>';
    }).join('');
  }
  function syncInsProgress() {
    var el = $('skInsProgress');
    if (!el) return;
    var n = INSTALL.filter(function (x) { return x.kind !== 'dead' && isInstalled(x.id); }).length;
    el.innerHTML = '已装 <b>' + n + '</b> / ' + TOTAL_INSTALLABLE;
  }
  function installHtml(it) {
    var dead = it.kind === 'dead';
    var steps = Array.isArray(it.steps) ? it.steps : [];
    var body =
      '<p><b>落位：</b>' + esc(it.dest || '—') + '</p>' +
      (steps.length ? '<ol class="sk-ins-steps">' + steps.map(function (st) {
        return '<li><b>' + esc(st[0] || '') + '</b><pre>' + esc(st[1] || '') + '</pre></li>';
      }).join('') + '</ol>' : '') +
      (it.verify && it.verify.cmd ? '<div class="sk-verify"><b>' + esc(it.verify.label || '自检') + '</b><pre>' + esc(it.verify.cmd) + '</pre></div>' : '') +
      (it.note ? '<p><b>备注：</b>' + esc(it.note) + '</p>' : '') +
      (it.clone ? '<div><button class="btn sm" type="button" data-copy-clone="' + esc(it.id) + '">复制克隆命令</button></div>' : '');
    return '<article class="sk-ins' + (isInstalled(it.id) ? ' is-done' : '') + '" id="install-' + esc(it.id) + '" data-kind="' + esc(it.kind) + '">' +
      '<div class="sk-ins-check">' +
        (dead ? '' : '<input type="checkbox" id="insk-' + esc(it.id) + '" data-install-id="' + esc(it.id) + '" aria-label="标记 ' + esc(it.name) + ' 已安装"' + (isInstalled(it.id) ? ' checked' : '') + '>') +
      '</div>' +
      '<div class="sk-ins-main">' +
        '<div class="sk-ins-head">' +
          '<span class="sk-ins-no">' + pad(it.id) + '</span>' +
          '<h3>' + esc(it.name) + '</h3>' +
          '<span class="sk-kind ' + esc(it.kind) + '">' + esc(KIND[it.kind] || it.kind) + '</span>' +
          (it.tag ? '<span class="sk-ins-tag">' + esc(it.tag) + '</span>' : '') +
          (it.size ? '<span class="sk-ins-size">' + esc(it.size) + '</span>' : '') +
        '</div>' +
        '<div class="sk-ins-sub">' +
          (it.url ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.repo) + ' ↗</a>' : '<span>' + esc(it.repo) + '</span>') +
          (it.sha ? '<code>@' + esc(it.sha) + '</code>' : '') +
          (dead ? '' : '<span>可安装</span>') +
        '</div>' +
        '<p class="sk-ins-needs">' + (dead ? esc(it.note || '不可用') : '需要：' + esc(it.needs || '—')) + '</p>' +
        (dead ? '' : '<details class="sk-ins-more"><summary>安装步骤与自检</summary><div class="sk-ins-body">' + body + '</div></details>') +
      '</div>' +
    '</article>';
  }
  function renderInstall() {
    var list = INSTALL.filter(function (x) { return state.insKind === 'all' || x.kind === state.insKind; });
    var host = $('skInstallList');
    if (host) host.innerHTML = list.map(installHtml).join('');
    syncInsProgress();
    renderInstallChips();
  }

  /* ---------- MCP 片段 / 总装提示词 ---------- */
  function renderBlocks() {
    var mcp = $('skMcp'), master = $('skMaster');
    if (mcp) mcp.textContent = D.mcpSnippet || '';
    if (master) master.textContent = D.masterPrompt || '';
  }

  /* ---------- 事件 ---------- */
  function readHash() {
    var h = location.hash || '';
    var ms = /^#skill-(\d+)$/.exec(h);
    if (ms) {
      var id = ms[1];
      var el = $('skill-' + id);
      if (!el) {
        resetAll(false);
        el = $('skill-' + id);
      }
      if (!el) return;
      var d = el.querySelector('details.sk-more'); if (d) d.open = true;
      flash(el);
      return;
    }
    var mi = /^#install-(\d+)$/.exec(h);
    if (mi) {
      var iid = mi[1];
      if (state.insKind !== 'all') { state.insKind = 'all'; renderInstall(); }
      var ie = $('install-' + iid);
      if (!ie) return;
      var di = ie.querySelector('details'); if (di) di.open = true;
      flash(ie);
    }
  }
  function flash(el) {
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    el.classList.add('sk-flash');
    setTimeout(function () { el.classList.remove('sk-flash'); }, 1800);
  }
  function resetAll(rerender) {
    state.q = ''; state.stage = 'all'; state.status = 'all';
    var input = $('skSearch'); if (input) input.value = '';
    if (rerender !== false) { renderAllTools(); }
  }
  function renderAllTools() {
    renderFilterChips();
    renderTools();
  }
  function copyAndToast(text, msg) {
    if (!text) return;
    copyText(text).then(function (ok) { toast(ok ? msg : '复制失败，请手动选择文字复制'); });
  }

  function bind() {
    var input = $('skSearch');
    if (input) input.addEventListener('input', function () { state.q = input.value; renderTools(); });
    var stages = $('skStages');
    if (stages) stages.addEventListener('click', function (e) {
      var b = e.target.closest('[data-stage]'); if (!b) return;
      state.stage = b.getAttribute('data-stage');
      renderAllTools();
    });
    var st = $('skStatus');
    if (st) st.addEventListener('click', function (e) {
      var b = e.target.closest('[data-status]'); if (!b) return;
      state.status = b.getAttribute('data-status');
      renderAllTools();
    });
    function doReset() { resetAll(true); }
    var r1 = $('skReset'), r2 = $('skEmptyReset');
    if (r1) r1.addEventListener('click', doReset);
    if (r2) r2.addEventListener('click', doReset);

    document.addEventListener('click', function (e) {
      var p = e.target.closest && e.target.closest('[data-copy-prompt]');
      if (p) {
        var t = toolById[String(p.getAttribute('data-copy-prompt'))];
        var pt = t ? (t.prompt || (Array.isArray(t.prompts) && t.prompts[0] && t.prompts[0].text) || '') : '';
        if (pt) copyAndToast(pt, '已复制提示词模板');
        return;
      }
      var sc = e.target.closest && e.target.closest('[data-copy-scene]');
      if (sc) {
        var key = sc.getAttribute('data-copy-scene');
        if (sceneTexts[key]) copyAndToast(sceneTexts[key], '已复制场景提示词');
        return;
      }
      var c = e.target.closest && e.target.closest('[data-copy-clone]');
      if (c) {
        var it = instById[String(c.getAttribute('data-copy-clone'))];
        if (it) copyAndToast(it.clone || '', '已复制克隆命令');
        return;
      }
      var a = e.target.closest && e.target.closest('[data-open-install]');
      if (a) {
        var iid = String(a.getAttribute('data-open-install'));
        setTimeout(function () {
          if (state.insKind !== 'all') { state.insKind = 'all'; renderInstall(); }
          var ie = $('install-' + iid);
          if (ie) { var d = ie.querySelector('details'); if (d) d.open = true; flash(ie); }
        }, 30);
      }
    });

    var insList = $('skInstallList');
    if (insList) insList.addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb || !cb.getAttribute || !cb.getAttribute('data-install-id')) return;
      var id = String(cb.getAttribute('data-install-id'));
      if (cb.checked) { if (!isInstalled(id)) installed.push(id); }
      else installed = installed.filter(function (x) { return x !== id; });
      saveInstalled();
      var art = $('install-' + id); if (art) art.classList.toggle('is-done', cb.checked);
      syncInsProgress();
      if (cb.checked) toast('已标记安装：共 ' + installed.filter(function (x) { return x !== '9'; }).length + ' / ' + TOTAL_INSTALLABLE);
    });
    var insChips = $('skInstallChips');
    if (insChips) insChips.addEventListener('click', function (e) {
      var b = e.target.closest('[data-inkind]'); if (!b) return;
      state.insKind = b.getAttribute('data-inkind');
      renderInstall();
    });
    var reset = $('skInsReset');
    if (reset) reset.addEventListener('click', function () {
      if (!installed.length) { toast('还没有勾选任何安装条目'); return; }
      installed = []; saveInstalled(); renderInstall(); toast('已清空勾选');
    });
    var mcpBtn = $('skCopyMcp');
    if (mcpBtn) mcpBtn.addEventListener('click', function () { copyAndToast(D.mcpSnippet || '', '已复制 MCP 片段'); });
    var masterBtn = $('skCopyMaster');
    if (masterBtn) masterBtn.addEventListener('click', function () { copyAndToast(D.masterPrompt || '', '已复制总装提示词'); });

    window.addEventListener('hashchange', readHash);
  }

  /* ---------- 启动 ---------- */
  renderTop();
  renderEnv();
  renderBlocks();
  renderFilterChips();
  renderInstallChips();
  renderTools();
  renderInstall();
  bind();
  var fu = $('footerUpdated');
  if (fu && D.updated) fu.textContent = '内容更新于 ' + D.updated;
  if (location.hash) readHash();
})();
