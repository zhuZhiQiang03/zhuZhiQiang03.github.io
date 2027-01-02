/* PLC 学习路线概览图：学习阶段时间线 + 可交互思维导图 + 大纲列表（数据在 plc-roadmap-data.js） */
(function () {
  'use strict';

  var D = window.PLC_ROADMAP;
  var mapSec = document.getElementById('map');
  if (!D || !D.modules || !mapSec) return;

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var toast = Z.toast || function () {};
  var copyText = Z.copyText || function () { return Promise.resolve(false); };

  function reduceMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ============================================================
   * 1. 数据规范化
   * ============================================================ */
  var STAGES = D.stages || [];
  var MODS = [];
  var modById = {};

  (D.modules || []).forEach(function (raw) {
    var m = {
      id: raw.id, no: raw.no, title: raw.title, short: raw.short || raw.title,
      tag: raw.tag || '', color: raw.color || '#f59e0b', desc: raw.desc || '',
      source: raw.source || ''
    };
    function build(node, id, depth, parent) {
      if (typeof node === 'string') node = { t: node };
      node = node || {};
      var n = {
        t: node.t || '', d: node.d || '', m: !!node.m, c: [],
        id: id, depth: depth, parent: parent || null, mod: m,
        roof: depth === 0, count: 1, hay: ''
      };
      (node.c || []).forEach(function (ch, i) {
        var kid = build(ch, id + '.' + i, depth + 1, n);
        n.c.push(kid);
      });
      n.hay = ((parent ? parent.t + ' ' : '') + n.t + ' ' + n.d).toLowerCase();
      n.c.forEach(function (k) { n.count += k.count; });
      return n;
    }
    m.root = build(raw.root, m.id, 0, null);
    MODS.push(m);
    modById[m.id] = m;
  });

  var TOTAL_NODES = 0;
  MODS.forEach(function (m) { TOTAL_NODES += m.root.count; });

  var overviewRoot = {
    t: D.title || 'PLC 学习路线', d: '6 个阶段 · ' + MODS.length + ' 个学习模块 · ' + TOTAL_NODES + ' 个知识点',
    m: false, c: MODS.map(function (m) { return m.root; }),
    id: '__root', depth: -1, parent: null, mod: null, roof: false,
    overview: true, count: TOTAL_NODES + 1, hay: ''
  };

  /* ============================================================
   * 2. 状态
   * ============================================================ */
  var state = {
    view: 'map',          // map | list
    focus: null,          // null = 总览；否则为模块 id
    exp: {},              // 已展开节点 id
    q: '',                // 搜索词
    matches: [],          // [{id, mod, node}]
    matchSet: {},
    below: {},            // 子树内是否含匹配
    mi: 0,
    sel: null             // 最近选中的节点（用于复制深链）
  };
  var searchSnap = null;  // 搜索前的 {focus, exp}
  var pendingNode = null; // 初始深链要定位的节点 id

  var nodesEl = $('rmNodes'), linksEl = $('rmLinks'), canvasEl = $('rmCanvas');
  var sizerEl = $('rmSizer'), vpEl = $('rmViewport'), mapWrap = $('rmMapWrap');
  var mapBar = mapSec.querySelector('.rm-mapbar');
  var listEl = $('rmList'), emptyEl = $('rmEmpty'), countEl = $('rmCount');
  var crumbEl = $('rmCrumb'), matchEl = $('rmMatch'), prevBtn = $('rmPrev'), nextBtn = $('rmNext');
  var focusEl = $('rmFocus'), statsEl = $('rmStats');
  var inputEl = $('rmSearch'), clearEl = $('rmClear');
  var tabMap = $('rmTabMap'), tabList = $('rmTabList');
  var zoomPctEl = $('rmZoomPct');
  var timelineEl = $('rmTimeline'), stageTotalEl = $('rmStageTotal');

  /* ============================================================
   * 3. 头部统计
   * ============================================================ */
  if (statsEl) {
    statsEl.innerHTML =
      '<div class="qi-stat"><b>' + STAGES.length + '</b><span>个学习阶段</span></div>' +
      '<div class="qi-stat"><b>' + MODS.length + '</b><span>个学习模块</span></div>' +
      '<div class="qi-stat qi-stat-total"><b>' + TOTAL_NODES + '</b><span>个知识节点</span></div>';
 }

  /* ============================================================
   * 4. 学习阶段时间线 + 已学进度
   * ============================================================ */
  var STAGE_KEY = 'zhu-rm-stage';
  var stageDone = {};
  try {
    var rawDone = JSON.parse(localStorage.getItem(STAGE_KEY) || '[]');
    if (Array.isArray(rawDone)) rawDone.forEach(function (id) { stageDone[id] = 1; });
  } catch (e) {}

  function saveStages() {
    try { localStorage.setItem(STAGE_KEY, JSON.stringify(Object.keys(stageDone))); } catch (e) {}
  }

  function updateStageProgress() {
    var done = 0;
    STAGES.forEach(function (s) { if (stageDone[s.id]) done++; });
    var doneEl = $('rmDone'), barEl = $('rmBar');
    if (doneEl) doneEl.textContent = done;
    if (stageTotalEl) stageTotalEl.textContent = STAGES.length;
    if (barEl) barEl.style.width = (STAGES.length ? Math.round(done / STAGES.length * 100) : 0) + '%';
    var track = barEl && barEl.parentNode;
    if (track && track.setAttribute) track.setAttribute('aria-valuenow', String(done ? Math.round(done / STAGES.length * 100) : 0));
  }

  function renderStages() {
    if (!timelineEl) return;
    timelineEl.innerHTML = STAGES.map(function (s) {
      var isDone = !!stageDone[s.id];
      var pts = (s.points || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
      var mods = (s.mods || []).map(function (id) {
        var m = modById[id];
        if (!m) return '';
        return '<button type="button" class="rm-modlink" data-mod="' + m.id + '" style="--c:' + m.color + '"><i></i>' + esc(m.no + ' ' + m.short) + '</button>';
      }).join('');
      return '<li class="rm-stage' + (isDone ? ' is-done' : '') + '" style="--sc:' + s.color + '" data-id="' + s.id + '">' +
        '<div class="rm-rail"><span class="rm-stage-no" aria-hidden="true">' + (isDone ? '✓' : s.no) + '</span></div>' +
        '<div class="rm-card">' +
          '<div class="rm-card-h"><span class="rm-stage-k">阶段 ' + s.no + '</span><h3>' + esc(s.name) + '</h3></div>' +
          '<p class="rm-card-lead">' + esc(s.tagline) + '</p>' +
          '<ul class="rm-pts">' + pts + '</ul>' +
          '<div class="rm-card-foot">' +
            '<div class="rm-mods"><span class="rm-mods-k">对应模块</span>' + mods + '</div>' +
            '<button type="button" class="btn sm rm-done-btn" data-stage="' + s.id + '" aria-pressed="' + (isDone ? 'true' : 'false') + '">' + (isDone ? '✓ 已学完' : '标记已学完') + '</button>' +
          '</div>' +
        '</div>' +
      '</li>';
    }).join('');
    updateStageProgress();
  }

  if (timelineEl) {
    timelineEl.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.rm-done-btn, .rm-modlink') : null;
      if (!t) return;
      if (t.classList.contains('rm-done-btn')) {
        var id = t.getAttribute('data-stage');
        if (stageDone[id]) delete stageDone[id]; else stageDone[id] = 1;
        saveStages();
        renderStages();
        toast(stageDone[id] ? '已标记为学完' : '已取消标记');
        return;
      }
      var mid = t.getAttribute('data-mod');
      if (mid) goToModule(mid);
    });
  }
  var resetStagesBtn = $('rmResetStages');
  if (resetStagesBtn) {
    resetStagesBtn.addEventListener('click', function () {
      stageDone = {};
      saveStages();
      renderStages();
      toast('阶段进度已重置');
    });
  }

  /* ============================================================
   * 5. 搜索高亮
   * ============================================================ */
  function queryTokens() {
    return state.q.toLowerCase().split(/\s+/).filter(Boolean).map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
  }
  function hl(text) {
    var s = String(text == null ? '' : text);
    var ts = queryTokens();
    if (!ts.length) return esc(s);
    var re = new RegExp('(' + ts.join('|') + ')', 'gi');
    var out = '', last = 0, m;
    while ((m = re.exec(s))) {
      if (!m[0]) { re.lastIndex++; continue; }
      out += esc(s.slice(last, m.index)) + '<mark class="rm-hit">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  function computeMatches() {
    var ts = queryTokens();
    var out = [];
    if (!ts.length) return out;
    MODS.forEach(function (m) {
      (function walk(n) {
        var ok = ts.every(function (t) { return n.hay.indexOf(t) >= 0; });
        if (ok) out.push({ id: n.id, mod: m, node: n });
        n.c.forEach(walk);
      })(m.root);
    });
    return out;
  }

  function buildMatchFlags() {
    var set = {};
    state.matches.forEach(function (m) { set[m.id] = 1; });
    var below = {};
    MODS.forEach(function (m) {
      (function walk(n) {
        var b = !!set[n.id];
        n.c.forEach(function (k) { if (walk(k)) b = true; });
        below[n.id] = b;
        return b;
      })(m.root);
    });
    state.matchSet = set;
    state.below = below;
  }

  /* ============================================================
   * 6. 思维导图布局与渲染
   * ============================================================ */
  var VGAP = 12, HGAP = 56, PAD = 28;
  var MIN_S = 0.16, MAX_S = 1.6;
  var scale = 1, layout = { w: 0, h: 0 };
  var nodeEls = {}, posMap = {};
  var autoFit = true;
  var mapDirty = true;

  /* ---------- 标题与说明 ---------- */
  function nodeInfo(src) {
    if (src.overview) return { t: src.t, d: src.d };
    if (src.roof && !state.focus) return { t: src.mod.title, d: src.mod.desc, badge: src.mod.no };
    return { t: src.t, d: src.d };
  }

  /* ---------- 是否展开 ---------- */
  function isAlwaysOpen(src) {
    if (src.overview) return true;
    if (src.roof && state.focus === src.mod.id) return true;
    return false;
  }
  function isOpen(src) {
    if (isAlwaysOpen(src)) return true;
    return !!state.exp[src.id] && src.c.length > 0;
  }
  function visibleRoot() {
    return state.focus ? modById[state.focus].root : overviewRoot;
  }

  function buildVisible(src) {
    var v = { src: src, kids: [] };
    if (isOpen(src)) {
      src.c.forEach(function (k) { v.kids.push(buildVisible(k)); });
    }
    return v;
  }

  function makeNodeEl(src) {
    var info = nodeInfo(src);
    var rootLike = src.overview || (src.roof && state.focus === src.mod.id);
    var hasKids = (src.c && src.c.length > 0) || src.overview;
    var open = isOpen(src);
    var color = src.mod ? src.mod.color : 'var(--accent)';
    var el = document.createElement('div');
    var cls = 'rm-node';
    if (rootLike) cls += (src.overview ? ' is-root' : ' is-root is-modroot');
    else if (src.roof) cls += ' is-mod';
    else if (src.depth === 1) cls += ' is-branch';
    else cls += ' is-leaf';
    if (!rootLike && hasKids) cls += ' has-c';
    if (open) cls += ' open';
    if (state.q) {
      if (state.matchSet[src.id]) cls += ' hit'; else cls += ' dim';
    }
    el.className = cls;
    el.setAttribute('data-id', src.id);
    el.setAttribute('role', 'treeitem');
    el.setAttribute('tabindex', '0');
    if (hasKids && !rootLike) el.setAttribute('aria-expanded', open ? 'true' : 'false');
    el.style.setProperty('--c', color);

    var inner = '';
    if (info.badge) inner += '<span class="rm-badge">' + esc(info.badge) + '</span>';
    inner += '<span class="rm-node-t">' + hl(info.t) + '</span>';
    if (info.d) inner += '<span class="rm-node-d' + (src.m ? ' mono' : '') + '">' + hl(info.d) + '</span>';
    var html = '<span class="rm-node-main">' + inner + '</span>';
    if (!rootLike && hasKids) {
      html += '<button type="button" tabindex="-1" class="rm-tg" aria-label="' + (open ? '收起' : '展开 ' + src.c.length + ' 项') + '" title="' + (open ? '收起' : '展开 ' + src.c.length + ' 项') + '">' + (open ? '−' : '+' + src.c.length) + '</button>';
    }
    el.innerHTML = html;
    return el;
  }

  function svgEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }

  function layoutTree() {
    nodesEl.innerHTML = '';
    nodeEls = {};
    posMap = {};

    var rootV = buildVisible(visibleRoot());
    var flat = [];

    (function measure(v) {
      var el = makeNodeEl(v.src);
      v.el = el;
      nodesEl.appendChild(el);
      v.w = el.offsetWidth;
      v.h = el.offsetHeight;
      flat.push(v);
      v.kids.forEach(measure);
    })(rootV);

    function sub(v) {
      v.th = v.h;
      if (v.kids.length) {
        var t = 0;
        v.kids.forEach(function (k, i) { t += sub(k) + (i ? VGAP : 0); });
        if (t > v.th) v.th = t;
      }
      return v.th;
    }
    sub(rootV);

    function place(v, x, top) {
      v.x = x;
      if (!v.kids.length) {
        v.y = top;
        return;
      }
      var childrenH = 0;
      v.kids.forEach(function (k, i) { childrenH += k.th + (i ? VGAP : 0); });
      var cur = top + (v.th - childrenH) / 2;
      v.kids.forEach(function (k) {
        place(k, x + v.w + HGAP, cur);
        cur += k.th + VGAP;
      });
      var first = v.kids[0], last = v.kids[v.kids.length - 1];
      var mid = ((first.y + first.h / 2) + (last.y + last.h / 2)) / 2;
      v.y = clamp(mid - v.h / 2, top, top + Math.max(0, v.th - v.h));
    }
    place(rootV, PAD, PAD);

    var maxX = 0, maxY = 0;
    flat.forEach(function (v) {
      maxX = Math.max(maxX, v.x + v.w);
      maxY = Math.max(maxY, v.y + v.h);
      v.el.style.transform = 'translate(' + Math.round(v.x) + 'px,' + Math.round(v.y) + 'px)';
      nodeEls[v.src.id] = v.el;
      posMap[v.src.id] = { x: v.x, y: v.y, w: v.w, h: v.h };
    });
    layout.w = Math.ceil(maxX + PAD);
    layout.h = Math.ceil(maxY + PAD);

    /* 连线 */
    var paths = '';
    (function draw(v) {
      v.kids.forEach(function (k) {
        var x1 = v.x + v.w, y1 = v.y + v.h / 2;
        var x2 = k.x, y2 = k.y + k.h / 2;
        var mx = (x1 + x2) / 2;
        var col = k.src.mod ? k.src.mod.color : (v.src.mod ? v.src.mod.color : '#f59e0b');
        paths += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" stroke="' + svgEsc(col) + '" fill="none" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>';
        draw(k);
      });
    })(rootV);

    linksEl.setAttribute('width', layout.w);
    linksEl.setAttribute('height', layout.h);
    linksEl.setAttribute('viewBox', '0 0 ' + layout.w + ' ' + layout.h);
    linksEl.innerHTML = paths;
    canvasEl.style.width = layout.w + 'px';
    canvasEl.style.height = layout.h + 'px';
    mapDirty = false;
  }

  function applyScale(s) {
    scale = clamp(s, MIN_S, MAX_S);
    var vw = vpEl.clientWidth, vh = vpEl.clientHeight;
    var cw = layout.w * scale, ch = layout.h * scale;
    sizerEl.style.width = Math.max(cw, vw) + 'px';
    sizerEl.style.height = Math.max(ch, vh) + 'px';
    canvasEl.style.transform = 'scale(' + scale + ')';
    canvasEl.style.left = Math.max(0, (vw - cw) / 2) + 'px';
    canvasEl.style.top = Math.max(0, (vh - ch) / 2) + 'px';
    if (zoomPctEl) zoomPctEl.textContent = Math.round(scale * 100) + '%';
  }

  function nodeCenterInDoc(src) {
    var p = posMap[src.id];
    if (!p) return null;
    var ox = parseFloat(canvasEl.style.left) || 0, oy = parseFloat(canvasEl.style.top) || 0;
    return { x: ox + (p.x + p.w / 2) * scale, y: oy + (p.y + p.h / 2) * scale };
  }

  function scrollToNode(src, smooth) {
    var c = nodeCenterInDoc(src);
    if (!c) return;
    var left = Math.max(0, Math.min(c.x - vpEl.clientWidth / 2, vpEl.scrollWidth - vpEl.clientWidth));
    var top = Math.max(0, Math.min(c.y - vpEl.clientHeight / 2, vpEl.scrollHeight - vpEl.clientHeight));
    try { vpEl.scrollTo({ left: left, top: top, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' }); }
    catch (e) { vpEl.scrollLeft = left; vpEl.scrollTop = top; }
  }

  var autoFitMin = 0;
  function fit(opts) {
    opts = opts || {};
    if (!layout.w || mapWrap.hidden) return;
    var vw = vpEl.clientWidth, vh = vpEl.clientHeight;
    if (!vw || !vh) return;
    var floor = Math.max(0, opts.min || 0);
    var s = Math.min((vw - 20) / layout.w, (vh - 20) / layout.h, 1);
    s = clamp(s, MIN_S, 1);
    if (s < floor) s = Math.min(floor, 1);
    autoFitMin = floor;
    applyScale(s);
    if (opts.top) { vpEl.scrollLeft = 0; vpEl.scrollTop = 0; }
    else scrollToNode(visibleRoot(), false);
    autoFit = true;
  }

  function zoomTo(next, noAutoFlag) {
    var vw = vpEl.clientWidth, vh = vpEl.clientHeight;
    var cx = vpEl.scrollLeft + vw / 2, cy = vpEl.scrollTop + vh / 2;
    var old = scale;
    applyScale(next);
    var ratio = scale / old;
    vpEl.scrollLeft = cx * ratio - vw / 2;
    vpEl.scrollTop = cy * ratio - vh / 2;
    if (!noAutoFlag) autoFit = false;
  }

  /* 重新渲染并保持某节点的屏幕位置（展开/收起时不乱跳） */
  function render(anchorId) {
    if (mapWrap.hidden) { mapDirty = true; return; }
    var prev = null;
    if (anchorId && nodeEls[anchorId]) {
      var r = nodeEls[anchorId].getBoundingClientRect(), vr = vpEl.getBoundingClientRect();
      prev = { dx: r.left - vr.left, dy: r.top - vr.top };
    }
    layoutTree();
    applyScale(scale);
    if (prev && nodeEls[anchorId]) {
      var r2 = nodeEls[anchorId].getBoundingClientRect(), vr2 = vpEl.getBoundingClientRect();
      vpEl.scrollLeft += (r2.left - vr2.left) - prev.dx;
      vpEl.scrollTop += (r2.top - vr2.top) - prev.dy;
    }
  }

  /* ============================================================
   * 7. 错的？不。节点交互（展开/收起、进入资料）
   * ============================================================ */
  function toggleExp(src, el) {
    if (isAlwaysOpen(src) || !src.c.length) return;
    if (state.exp[src.id]) delete state.exp[src.id]; else state.exp[src.id] = 1;
    state.sel = src;
    render(src.id);
  }

  function enterModule(id) {
    setFocus(id, { fit: true });
    writeHash();
  }

  function activate(src) {
    if (src.overview) return;
    if (src.roof && !state.focus) { enterModule(src.mod.id); return; }
    toggleExp(src);
  }

  nodesEl.addEventListener('click', function (e) {
    var tg = e.target.closest ? e.target.closest('.rm-tg') : null;
    var nodeEl = e.target.closest ? e.target.closest('.rm-node') : null;
    if (!nodeEl) return;
    var src = findNode(nodeEl.getAttribute('data-id'));
    if (!src) return;
    e.stopPropagation();
    if (tg) { toggleExp(src, nodeEl); return; }
    activate(src);
  });
  nodesEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var nodeEl = e.target.closest ? e.target.closest('.rm-node') : null;
    if (!nodeEl) return;
    var src = findNode(nodeEl.getAttribute('data-id'));
    if (!src) return;
    if (e.target.classList && e.target.classList.contains('rm-tg')) return;
    e.preventDefault();
    activate(src);
  });

  function findNode(id) {
    if (!id) return null;
    var res = null;
    for (var i = 0; i < MODS.length && !res; i++) {
      (function walk(n) {
        if (res) return;
        if (n.id === id) { res = n; return; }
        for (var j = 0; j < n.c.length && !res; j++) walk(n.c[j]);
      })(MODS[i].root);
    }
    if (!res && id === '__root') res = overviewRoot;
    return res;
  }

  function flashNode(id) {
    var el = nodeEls[id];
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(function () { if (el) el.classList.remove('flash'); }, 1500);
  }

  /* ============================================================
   * 8. 聚焦、面包屑、深链
   * ============================================================ */
  function buildFocusChips() {
    if (!focusEl) return;
    var html = '<button type="button" class="chip rm-chip on" data-focus="" aria-pressed="true">总览<span class="chip-n">' + MODS.length + '</span></button>';
    MODS.forEach(function (m) {
      html += '<button type="button" class="chip rm-chip" data-focus="' + m.id + '" aria-pressed="false" style="--c:' + m.color + '"><i class="rm-dot"></i>' + esc(m.no + ' ' + m.short) + '<span class="chip-n">' + m.root.count + '</span></button>';
    });
    focusEl.innerHTML = html;
  }

  function syncScopeUI() {
    if (focusEl) {
      Array.prototype.forEach.call(focusEl.querySelectorAll('.rm-chip'), function (b) {
        var on = (b.getAttribute('data-focus') || '') === (state.focus || '');
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    if (crumbEl) {
      crumbEl.textContent = state.focus
        ? ('模块 ' + modById[state.focus].no + ' · ' + modById[state.focus].title)
        : ('总览 · ' + MODS.length + ' 个学习模块');
    }
  }

  function setFocus(id, opts) {
    opts = opts || {};
    if (id && !modById[id]) id = null;
    state.focus = id || null;
    state.sel = null;
    syncScopeUI();
    if (state.view === 'map') {
      render();
      if (opts.fit !== false) fit({ min: state.focus ? 0.8 : 0, top: !!state.focus });
    }
    writeHash();
  }

  function writeHash() {
    try {
      var base = location.pathname + location.search;
      var h = state.focus ? '#map-' + state.focus : '';
      history.replaceState(null, '', base + h);
    } catch (e) {}
  }

  function parseHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return null;
    if (h.indexOf('node=') === 0) {
      var nid = '';
      try { nid = decodeURIComponent(h.slice(5)); } catch (e) { nid = h.slice(5); }
      return { kind: 'node', id: nid };
    }
    if (h.indexOf('map-') === 0) {
      var mid = h.slice(4);
      if (modById[mid]) return { kind: 'mod', id: mid };
    }
    return null;
  }

  function openNode(id, doScroll) {
    var n = findNode(id);
    if (!n || n.overview || !n.mod) return false;
    if (state.view !== 'map') setView('map', { noRender: true });
    state.focus = n.mod.id;
    state.sel = n;
    var p = n.parent;
    while (p) { state.exp[p.id] = 1; p = p.parent; }
    syncScopeUI();
    render();
    fit({ min: state.focus ? 0.8 : 0 });
    scrollToNode(n, doScroll && !reduceMotion());
    flashNode(n.id);
    return true;
  }

  if (focusEl) {
    focusEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.rm-chip') : null;
      if (!b) return;
      if (b.getAttribute('data-focus')) enterModule(b.getAttribute('data-focus'));
      else setFocus(null, { fit: true });
    });
  }

  /* ============================================================
   * 9. 搜索流程
   * ============================================================ */
  function captureSnapshot() {
    if (searchSnap) return;
    var copy = {};
    Object.keys(state.exp).forEach(function (k) { copy[k] = 1; });
    searchSnap = { focus: state.focus, exp: copy, sel: state.sel };
  }
  function restoreSnapshot() {
    if (!searchSnap) return;
    state.focus = searchSnap.focus;
    state.exp = searchSnap.exp;
    state.sel = searchSnap.sel;
    searchSnap = null;
    syncScopeUI();
  }

  function refreshMatchUI() {
    if (!matchEl || !prevBtn || !nextBtn) return;
    if (!state.q) {
      matchEl.textContent = '';
      prevBtn.hidden = nextBtn.hidden = true;
      return;
    }
    var n = state.matches.length;
    if (!n) {
      matchEl.textContent = '没有匹配的节点';
      prevBtn.hidden = nextBtn.hidden = true;
      return;
    }
    matchEl.textContent = '匹配 ' + n + ' 个节点 · 第 ' + (Math.min(state.mi, n - 1) + 1) + ' / ' + n + ' 个';
    prevBtn.hidden = nextBtn.hidden = n < 2;
  }

  function updateCountText() {
    if (!countEl) return;
    countEl.textContent = state.q
      ? ('匹配 ' + state.matches.length + ' 个节点')
      : ('共 ' + MODS.length + ' 个学习模块 · ' + TOTAL_NODES + ' 个知识点');
  }

  function jumpMatch(i) {
    var n = state.matches.length;
    if (!n) { refreshMatchUI(); return; }
    state.mi = ((i % n) + n) % n;
    var m = state.matches[state.mi];
    var changed = false;
    if (state.focus !== m.mod.id) { state.focus = m.mod.id; changed = true; syncScopeUI(); }
    var p = m.node.parent;
    while (p) {
      if (!isAlwaysOpen(p) && !state.exp[p.id]) { state.exp[p.id] = 1; changed = true; }
      p = p.parent;
    }
    if (changed || !nodeEls[m.node.id]) { render(); }
    refreshMatchUI();
    scrollToNode(m.node, false);
    flashNode(m.node.id);
  }

  function applySearch() {
    state.q = inputEl.value.trim();
    if (clearEl) clearEl.hidden = !state.q;
    state.matches = state.q ? computeMatches() : [];
    buildMatchFlags();
    updateCountText();
    if (state.q) {
      captureSnapshot();
      var inCurrent = state.focus && state.matches.some(function (m) { return m.mod.id === state.focus; });
      if (state.matches.length) {
        if (!inCurrent) state.focus = state.matches[0].mod.id;
        state.sel = null;
        syncScopeUI();
      }
      state.mi = 0;
    } else {
      restoreSnapshot();
    }
    if (state.view === 'map') {
      if (!state.q && state.focus === null) { /* restored */ }
      render();
      if (state.q) {
        if (state.matches.length) { jumpMatch(0); }
        else { refreshMatchUI(); }
      } else {
        fit({ min: state.focus ? 0.8 : 0 });
        refreshMatchUI();
      }
    } else {
      renderList();
      if (state.view === 'list') { refreshMatchUI(); }
    }
  }

  function clearSearch() {
    if (inputEl) inputEl.value = '';
    applySearch();
    if (inputEl) inputEl.focus();
  }

  var searchTimer = 0;
  if (inputEl) {
    inputEl.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applySearch, 140);
    });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(searchTimer);
        if (inputEl.value.trim() !== state.q) applySearch();
        if (state.matches.length > 1) jumpMatch(state.mi + (e.shiftKey ? -1 : 1));
      } else if (e.key === 'Escape') {
        if (state.q || inputEl.value) { e.preventDefault(); clearSearch(); }
      }
    });
  }
  if (clearEl) clearEl.addEventListener('click', clearSearch);
  if (prevBtn) prevBtn.addEventListener('click', function () { jumpMatch(state.mi - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { jumpMatch(state.mi + 1); });

  /* ============================================================
   * 10. 大纲列表
   * ============================================================ */
  function renderList() {
    if (!listEl) return;
    var q = state.q;
    var html = '';
    var any = false;
    MODS.forEach(function (m) {
      if (q && !state.below[m.root.id]) return;
      var cnt = (q && state.matchSet[m.root.id]) ? 1 : 0;
      function walk(n) {
        if (q && !state.below[n.id]) return '';
        var isHit = !q || !!state.matchSet[n.id];
        if (q && isHit) cnt++;
        var kids = '';
        n.c.forEach(function (k) { kids += walk(k); });
        var dd = n.d ? '<span class="rm-row-d' + (n.m ? ' mono' : '') + '">' + hl(n.d) + '</span>' : '';
        return '<li><div class="rm-row' + (q && !isHit ? ' is-ctx' : '') + '" id="n-' + n.id + '"><span class="rm-row-t">' + hl(n.t) + '</span>' + dd + '</div>' + (kids ? '<ul>' + kids + '</ul>' : '') + '</li>';
      }
      var body = '';
      if (m.root.d) body += '<li class="rm-lead">' + hl(m.root.d) + '</li>';
      m.root.c.forEach(function (k) { body += walk(k); });
      any = true;
      var meta = q ? ('匹配 ' + cnt + ' 个') : ((m.root.count - 1) + ' 个知识点');
      var rootHit = q && state.matchSet[m.root.id];
      html += '<details class="rm-mod' + (rootHit ? ' is-hit' : '') + '" style="--c:' + m.color + '" data-mod="' + m.id + '" open>' +
        '<summary><span class="rm-modno">' + esc(m.no) + '</span><span class="rm-modtitle">' + (rootHit ? hl(m.title) : esc(m.title)) + '</span><span class="rm-modmeta">' + meta + '</span><span class="rm-moddesc">' + hl(m.desc) + '</span></summary>' +
        '<ul class="rm-tree">' + body + '</ul>' +
        '<p class="rm-modsrc">来源：网络整理' + (m.tag ? ' · ' + esc(m.tag) : '') + '</p>' +
      '</details>';
    });
    listEl.innerHTML = html;
    if (emptyEl) emptyEl.hidden = !(q && !any);
    listEl.hidden = !!(q && !any);
  }

  /* ============================================================
   * 11. 视图切换
   * ============================================================ */
  var VIEW_KEY = 'zhu-rm-view';
  function setView(v, opts) {
    opts = opts || {};
    v = v === 'list' ? 'list' : 'map';
    state.view = v;
    mapSec.setAttribute('data-view', v);
    if (tabMap) { tabMap.classList.toggle('on', v === 'map'); tabMap.setAttribute('aria-pressed', v === 'map' ? 'true' : 'false'); }
    if (tabList) { tabList.classList.toggle('on', v === 'list'); tabList.setAttribute('aria-pressed', v === 'list' ? 'true' : 'false'); }
    mapWrap.hidden = v !== 'map';
    if (mapBar) mapBar.style.display = v === 'map' ? '' : 'none';
    if (focusEl) focusEl.style.display = v === 'map' ? '' : 'none';
    listEl.hidden = v !== 'list';
    if (v === 'map') {
      if (emptyEl) emptyEl.hidden = true;
      if (!opts.noRender) {
        if (mapDirty || !layout.w) { render(); autoFit = true; fit(); }
        else { applyScale(scale); }
      }
    } else {
      renderList();
    }
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) {}
  }

  if (tabMap) tabMap.addEventListener('click', function () { setView('map'); });
  if (tabList) tabList.addEventListener('click', function () { setView('list'); });

  /* ============================================================
   * 12. 缩放、拖动、双指
   * ============================================================ */
  var zoomIn = $('rmZoomIn'), zoomOut = $('rmZoomOut'), zoomFit = $('rmZoomFit');
  if (zoomIn) zoomIn.addEventListener('click', function () { zoomTo(scale * 1.2); });
  if (zoomOut) zoomOut.addEventListener('click', function () { zoomTo(scale / 1.2); });
  if (zoomFit) zoomFit.addEventListener('click', function () { fit(); });

  vpEl.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomTo(scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
  }, { passive: false });

  var pointers = {}, panStart = null, pinchRef = null, moved = false, suppressClick = false, suppressTimer = 0;
  function pointerCount() { return Object.keys(pointers).length; }
  vpEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pointerCount() === 1) {
      panStart = { x: e.clientX, y: e.clientY, sl: vpEl.scrollLeft, st: vpEl.scrollTop };
      moved = false;
      pinchRef = null;
    } else if (pointerCount() === 2) {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      pinchRef = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      panStart = null;
    }
  });
  vpEl.addEventListener('pointermove', function (e) {
    if (!pointers[e.pointerId]) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length >= 2 && pinchRef) {
      var a = pointers[ids[0]], b = pointers[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      var ratio = d / pinchRef.d;
      if (Math.abs(ratio - 1) > 0.002) {
        var rect = vpEl.getBoundingClientRect();
        var mx = (a.x + b.x) / 2 - rect.left, my = (a.y + b.y) / 2 - rect.top;
        var sx = vpEl.scrollLeft + mx, sy = vpEl.scrollTop + my;
        zoomTo(scale * ratio, true);
        vpEl.scrollLeft = sx * ratio - mx;
        vpEl.scrollTop = sy * ratio - my;
        pinchRef.d = d;
      }
      moved = true;
      return;
    }
    if (ids.length === 1 && panStart) {
      var dx = e.clientX - panStart.x, dy = e.clientY - panStart.y;
      if (!moved) {
        if (Math.hypot(dx, dy) < 7) return;
        moved = true;
        autoFit = false;
        vpEl.classList.add('dragging');
        try { vpEl.setPointerCapture(e.pointerId); } catch (err) {}
      }
      vpEl.scrollLeft = panStart.sl - dx;
      vpEl.scrollTop = panStart.st - dy;
      if (e.cancelable) e.preventDefault();
    }
  });
  function endPointer(e) {
    if (pointers[e.pointerId]) delete pointers[e.pointerId];
    if (pointerCount() < 2) pinchRef = null;
    if (pointerCount() === 0) {
      panStart = null;
      vpEl.classList.remove('dragging');
      if (moved) {
        suppressClick = true;
        clearTimeout(suppressTimer);
        suppressTimer = setTimeout(function () { suppressClick = false; }, 80);
      }
    }
  }
  vpEl.addEventListener('pointerup', endPointer);
  vpEl.addEventListener('pointercancel', endPointer);
  vpEl.addEventListener('click', function (e) {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; }
  }, true);

  /* 键盘：方向键平移，+ / - 缩放 */
  vpEl.addEventListener('keydown', function (e) {
    if (e.target !== vpEl) return;
    var step = 80;
    if (e.key === 'ArrowLeft') { vpEl.scrollLeft -= step; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { vpEl.scrollLeft += step; e.preventDefault(); }
    else if (e.key === 'ArrowUp') { vpEl.scrollTop -= step; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { vpEl.scrollTop += step; e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') { zoomTo(scale * 1.2); e.preventDefault(); }
    else if (e.key === '-') { zoomTo(scale / 1.2); e.preventDefault(); }
    else if (e.key === '0') { fit(); e.preventDefault(); }
  });

  /* 窗口尺寸变化：未手动缩放时保持适应屏幕 */
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    if (state.view !== 'map') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!layout.w) return;
      if (autoFit) fit({ min: autoFitMin }); else applyScale(scale);
    }, 140);
  });

  /* ============================================================
   * 13. 工具栏按钮：展开下一级 / 收起 / 复制链接
   * ============================================================ */
  var expandBtn = $('rmExpandNext'), expandAllBtn = $('rmExpandAll'), collapseBtn = $('rmCollapseAll'), copyBtn = $('rmCopyLink');
  if (expandAllBtn) {
    expandAllBtn.addEventListener('click', function () {
      if (state.view !== 'map') return;
      var root = visibleRoot();
      var changed = 0;
      (function visit(n) {
        if (!n.c || !n.c.length) return;
        if (!isAlwaysOpen(n) && !state.exp[n.id]) { state.exp[n.id] = 1; changed++; }
        n.c.forEach(visit);
      })(root);
      if (!changed) { toast('已经全部展开了'); return; }
      state.sel = null;
      render(root.id);
      fit();
      toast('已全部展开，可继续拖动或缩放查看');
    });
  }
  if (expandBtn) {
    expandBtn.addEventListener('click', function () {
      if (state.view !== 'map') return;
      var changed = 0;
      (function visit(n, alwaysOpen) {
        if (!n.c.length) return;
        if (!alwaysOpen && !state.exp[n.id]) {
          state.exp[n.id] = 1;
          changed++;
          return;
        }
        n.c.forEach(function (k) { visit(k, isAlwaysOpen(k)); });
      })(visibleRoot(), true);
      if (!changed) { toast('已经全部展开了'); return; }
      state.sel = null;
      render(visibleRoot().id);
    });
  }
  if (collapseBtn) {
    collapseBtn.addEventListener('click', function () {
      if (state.view !== 'map') return;
      state.exp = {};
      state.sel = null;
      render();
      fit({ min: state.focus ? 0.8 : 0, top: !!state.focus });
    });
  }
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var base = location.href.split('#')[0];
      var url = base;
      if (state.sel) url = base + '#node=' + state.sel.id;
      else if (state.focus) url = base + '#map-' + state.focus;
      copyText(url).then(function (ok) { toast(ok ? '链接已复制，可直接分享当前视图' : '复制失败，请手动复制地址栏链接'); });
    });
  }

  /* ============================================================
   * 14. 滚动到模块（阶段卡片里的「对应模块」）
   * ============================================================ */
  function goToModule(id) {
    if (!modById[id]) return;
    if (state.q) { clearSearch(); }
    if (state.view !== 'map') setView('map');
    setFocus(id, { fit: true });
    var top = mapSec.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0) - 74;
    try { window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, Math.max(0, top)); }
  }

  /* ============================================================
   * 15. 启动
   * ============================================================ */
  buildFocusChips();
  renderStages();

  var initView = 'map';
  try {
    var savedView = localStorage.getItem(VIEW_KEY);
    if (savedView === 'map' || savedView === 'list') initView = savedView;
    else if (window.innerWidth < 760) initView = 'list';
  } catch (e) {
    if (window.innerWidth < 760) initView = 'list';
  }

  var initial = parseHash();
  var forceMap = false;
  if (initial) {
    if (initial.kind === 'mod') { state.focus = initial.id; state.exp[initial.id] = 1; forceMap = true; }
    else if (initial.kind === 'node') {
      var nn = findNode(initial.id);
      if (nn && nn.mod) {
        state.focus = nn.mod.id;
        var pp = nn.parent;
        while (pp) { state.exp[pp.id] = 1; pp = pp.parent; }
        pendingNode = initial.id;
        state.sel = nn;
        forceMap = true;
      }
    }
  }
  syncScopeUI();
  updateCountText();
  setView(forceMap ? 'map' : initView, { noRender: true });
  mapSec.setAttribute('data-view', state.view);

  if (state.view === 'map') {
    requestAnimationFrame(function () {
      render();
      fit({ min: state.focus ? 0.8 : 0, top: !!state.focus && !pendingNode });
      if (pendingNode) {
        var pn = findNode(pendingNode);
        if (pn) {
          scrollToNode(pn, false);
          flashNode(pn.id);
        }
        pendingNode = null;
      }
    });
  } else {
    renderList();
  }

  window.addEventListener('hashchange', function () {
    var p = parseHash();
    if (!p) return;
    if (state.q) { if (inputEl) inputEl.value = ''; state.q = ''; clearEl && (clearEl.hidden = true); state.matches = []; buildMatchFlags(); updateCountText(); restoreSnapshot(); }
    if (p.kind === 'mod') {
      if (state.view !== 'map') setView('map');
      setFocus(p.id, { fit: true });
    } else {
      var n = findNode(p.id);
      if (n && n.mod) openNode(p.id, true);
    }
  });
})();
