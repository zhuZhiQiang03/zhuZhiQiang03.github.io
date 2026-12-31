(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s); };
  var fmt = Z.fmt || function (n) { return String(n == null ? '' : n); };
  var toast = Z.toast || function () {};
  var D = window.SITE_DATA || {};

  var LIFE_RE = /(黄霄雲|演唱会|唱歌|桌搭|林俊杰|书籍推荐|克里希那穆提|与神对话|哲学|听音乐|我的桌面|电竞房|自习室|宇宙无敌号)/;
  var PLAT = {
    bilibili: { label: 'B站', cls: 'b-bili' },
    douyin: { label: '抖音', cls: 'b-dy' },
    xhs: { label: '小红书', cls: 'b-xhs' },
    wechat: { label: '公众号', cls: 'b-wx' }
  };
  var STORE = 'zhu-learn-progress';

  var works = (D.videos || []).map(function (v) {
    return { title: v.title || '', url: v.url || '', date: v.date || '', views: v.views || 0, platform: v.platform || 'douyin', isArticle: false };
  }).concat((D.wechatArticles || []).map(function (a) {
    return { title: a.title || '', url: a.url || '', date: a.date || '', views: 0, platform: 'wechat', isArticle: true };
  }));

  var PATHS = [
    {
      id: 'a', no: 'ROUTE 01', name: '电工入门', sub: '先能上手接线',
      desc: '从认工具、认元件开始，到能照着图把一台设备接起来，再用仿真软件在电脑上反复练。适合零基础、刚转行或者还在读书的同学。',
      steps: [
        { id: 'a1', title: '工具与仪表', desc: '先把吃饭的家伙认全：万用表、钳形表、电笔、压线钳、电动螺丝刀，知道每样在什么场合用、怎么用。', re: /工具|万用表|钳形|电笔|仪表/, exclude: /电脑重启/ },
        { id: 'a2', title: '接线与元件', desc: '认识接触器、继电器、步进驱动器、编码器，能照着图把电路接出来。', re: /接线|步进|驱动器|接触器|继电器|回路|编码器/, tools: [{ label: '英语专栏：看懂元件与图纸代号', href: 'english.html' }] },
        { id: 'a3', title: '电路仿真与虚拟机', desc: '没有实物也能练：先在电脑上把电路和 PLC 跑起来，弄坏了也不心疼。', re: /仿真|虚拟机/, exclude: /数控/ },
        { id: 'a4', title: '选型与添置设备', desc: '预算有限怎么买、买什么不踩坑。设备不用一步到位，够练手就行。', re: /购买设备|选型|调试板|二手|分拣/, tools: [{ label: '资源中心：软件、清单与资料', href: 'resources.html' }] },
        { id: 'a5', title: '现场习惯与出差', desc: '真实现场是什么样：值班、出差、装配电工的日常，以及安全这根底线。', re: /第一次出差|出差|装配电工|值班|安全/, exclude: /工具/ }
      ],
      more: [
        { label: '资源中心：把仿真软件装上', href: 'resources.html' },
        { label: '英语专栏：图纸和手册里的英文', href: 'english.html' }
      ]
    },
    {
      id: 'b', no: 'ROUTE 02', name: 'PLC 实战', sub: '从接线到通讯',
      desc: '以西门子 200SMART 和 1200 为主线：入门、接线、组态分布式 IO、通讯与远程，最后用仿真和 mini 项目练手。',
      steps: [
        { id: 'b1', title: '入门与软件环境', desc: '先弄清楚 PLC 能干什么、软件装什么、没有实物怎么开始。', re: /200smart|200SMART|博途|TIA|SCL|STEP7|PLC指令|PLSY|模块兼容|最新款软件/ },
        { id: 'b2', title: '接线与调试', desc: '把 PLC 的电源、输入输出点接对，接完能连上电脑把程序下进去。', re: /plc.{0,10}接线|接线.{0,10}plc|接线调试板|调试板|练习板|接线概览/ },
        { id: 'b3', title: '组态与分布式 IO', desc: '1200 加 ET200SP 是现场很常见的组合，学会在博途里组态并跑通。', re: /ET200SP|分布式IO|组态/ },
        { id: 'b4', title: '通讯与远程', desc: '触摸屏、远程下载和监控——少跑现场、把程序调明白的实用招。', re: /通讯|通信|Modbus|Profinet|远程下载|远程监控|远程调试/, exclude: /组态/ },
        { id: 'b5', title: '仿真与虚拟机', desc: '在虚拟机里装博途、跑仿真，把软件环境和练习成本降到最低。', re: /仿真|虚拟机/, exclude: /数控/ }
      ],
      more: [
        { label: '资源中心：博途 / 虚拟机 / 200SMART 软件', href: 'resources.html' },
        { label: '视频课程：PLC 入门与实战（筹备中）', href: 'courses.html' }
      ]
    },
    {
      id: 'c', no: 'ROUTE 03', name: '数控与现场排故', sub: '能查会修',
      desc: '围绕西门子 840D / 828D、发那科和常用仿真器，从认识系统到查报警、看梯形图，再到变频器、伺服和真实故障案例。',
      steps: [
        { id: 'c1', title: '认识数控系统', desc: '先知道一台数控设备由什么组成，西门子、发那科各自长什么样。', re: /数控.{0,8}(认识|入门|介绍|系统)|SINUMERIK|发那科|FANUC|840D|828D/ },
        { id: 'c2', title: '操作与参数', desc: '原点、软限位、梯形图、报警号——维修最常打交道的几件事。', re: /原点|软限位|梯形图|1451|DB2|M代码|数控.{0,6}报警/, tools: [{ label: '数控专栏：报警号 / M 代码 / DB 地址查询', href: 'cnc.html' }] },
        { id: 'c3', title: '数控仿真练习', desc: 'SinuTrain 等仿真器，没机床也能把操作和换刀练熟。', re: /数控仿真|SinuTrain|数控模拟|西门子数控.{0,6}模拟|828d.{0,6}仿真|840d.{0,6}仿真|3款数控/ },
        { id: 'c4', title: '变频器与伺服', desc: '变频器、步进和伺服驱动，调速与定位的现场基础。', re: /变频器|伺服|步进|驱动器/ },
        { id: 'c5', title: '故障案例', desc: '看真实案例怎么排查，比看十遍说明书管用：接触器跳舞、设备抖动、报警查不到原因。', re: /故障|排故|接触器|设备维修|维修日常|异常|不转|抖动|跳舞|坏了/, exclude: /工具/ }
      ],
      more: [
        { label: '数控维修调试小工具（840D / 828D / ONE）', href: 'cnc.html' },
        { label: '视频课程：数控维修与调试（筹备中）', href: 'courses.html' }
      ]
    }
  ];

  function loadDone() {
    try {
      var o = JSON.parse(localStorage.getItem(STORE) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  var done = loadDone();
  function saveDone() { try { localStorage.setItem(STORE, JSON.stringify(done)); } catch (e) {} }

  /* 给每一步挑出匹配的原视频（按播放量取前 4 条，同一路线内不重复） */
  var picked = {};
  PATHS.forEach(function (path) {
    var used = {};
    path.steps.forEach(function (step) {
      var list = works.filter(function (w) {
        if (LIFE_RE.test(w.title)) return false;
        if (step.exclude && step.exclude.test(w.title)) return false;
        if (!step.re.test(w.title)) return false;
        if (used[w.url]) return false;
        return true;
      }).sort(function (a, b) { return (b.views - a.views) || (a.date < b.date ? 1 : -1); });
      picked[step.id] = list.slice(0, 4);
      picked[step.id].forEach(function (w) { used[w.url] = true; });
    });
  });

  function totalSteps() {
    var n = 0;
    PATHS.forEach(function (p) { n += p.steps.length; });
    return n;
  }

  function videoHTML(w) {
    var title = String(w.title || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim() || w.title;
    var p = PLAT[w.platform] || PLAT.douyin;
    var meta = w.isArticle ? ('公众号图文' + (w.date ? ' · ' + w.date : '')) : (fmt(w.views) + ' 播放');
    return '<a class="lp-video" href="' + esc(w.url) + '" target="_blank" rel="noopener">' +
      '<span class="u-badge ' + p.cls + '">' + p.label + '</span>' +
      '<span class="lp-video-t">' + esc(title) + '</span>' +
      '<span class="lp-video-v">' + esc(meta) + '</span></a>';
  }

  var contBtn = document.getElementById('lpContinue');
  function nextStep() {
    for (var pi = 0; pi < PATHS.length; pi++) {
      var p = PATHS[pi];
      for (var si = 0; si < p.steps.length; si++) {
        if (!done[p.steps[si].id]) return { path: p, step: p.steps[si], index: si };
      }
    }
    return null;
  }
  function syncContinue() {
    if (!contBtn) return;
    var nx = nextStep();
    if (!nx) {
      contBtn.disabled = true;
      contBtn.textContent = '全部完成 ✓';
      contBtn.title = '三条路线的步骤都已勾完';
      return;
    }
    contBtn.disabled = false;
    contBtn.textContent = '继续学习：' + nx.step.title;
    contBtn.title = '跳到「' + nx.path.name + '」第 ' + (nx.index + 1) + ' 步';
  }
  if (contBtn) contBtn.addEventListener('click', function () {
    var nx = nextStep();
    if (!nx) { toast('三条路线都勾完了，去课程页看看系统课'); return; }
    var target = document.querySelector('#lpPaths [data-step="' + nx.step.id + '"]');
    if (!target) return;
    var li = target.closest('.lp-step');
    if (li) {
      li.classList.add('lp-focus');
      setTimeout(function () { li.classList.remove('lp-focus'); }, 2400);
    }
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (li) li.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    try { target.focus({ preventScroll: true }); } catch (e) {}
  });

  function renderProgress() {
    var total = totalSteps(), n = 0;
    PATHS.forEach(function (p) { p.steps.forEach(function (s) { if (done[s.id]) n++; }); });
    var d = document.getElementById('lpDone');
    var t = document.getElementById('lpTotal');
    var bar = document.getElementById('lpBar');
    var msg = document.getElementById('lpMsg');
    if (d) d.textContent = String(n);
    if (t) t.textContent = String(total);
    if (bar) { var p = total ? Math.round(n / total * 100) : 0; bar.style.width = p + '%'; if (bar.parentNode) bar.parentNode.setAttribute('aria-valuenow', String(p)); }
    if (msg) {
      if (n === 0) msg.textContent = '点每一步左边的圆圈标记完成，进度只保存在这台设备的浏览器里。';
      else if (n >= total) msg.textContent = '全部 ' + total + ' 步都勾完了。接下来去课程页看系统课，或到资源中心把软件装上练。';
      else msg.textContent = '已勾选 ' + n + ' / ' + total + ' 步，照着顺序往下走就行。';
    }
    var pathLeft = document.getElementById('lpPathCount');
    if (pathLeft) {
      var full = 0;
      PATHS.forEach(function (p) {
        var all = true;
        p.steps.forEach(function (s) { if (!done[s.id]) all = false; });
        if (all) full++;
      });
      pathLeft.textContent = full ? '已走完 ' + full + ' / ' + PATHS.length + ' 条路线' : '三条路线 · 每条 5 步';
    }
    syncContinue();
  }

  function renderPaths() {
    var host = document.getElementById('lpPaths');
    if (!host) return;
    host.innerHTML = PATHS.map(function (path) {
      var count = 0;
      path.steps.forEach(function (s) { if (done[s.id]) count++; });
      var allDone = count === path.steps.length;
      var stepsHTML = path.steps.map(function (step, i) {
        var isDone = !!done[step.id];
        var vids = picked[step.id] || [];
        var vidsHTML = vids.length
          ? '<div class="lp-videos">' + vids.map(videoHTML).join('') + '</div>'
          : '<p class="lp-empty">这一步的视频还在整理，可以先到 <a href="resources.html">资源中心</a> 找对应软件练手。</p>';
        var toolsHTML = (step.tools && step.tools.length)
          ? '<div class="lp-tools">' + step.tools.map(function (t) { return '<a class="lp-tool" href="' + esc(t.href) + '">' + esc(t.label) + ' →</a>'; }).join('') + '</div>'
          : '';
        return '<li class="lp-step' + (isDone ? ' is-done' : '') + '">' +
          '<button class="lp-check" type="button" role="checkbox" aria-checked="' + (isDone ? 'true' : 'false') + '" data-step="' + step.id + '" aria-label="' + (isDone ? '取消完成：' : '标记完成：') + esc(step.title) + '" title="' + (isDone ? '点一下取消完成' : '点一下标记完成') + '">' + (isDone ? '✓' : String(i + 1)) + '</button>' +
          '<div class="lp-step-main">' +
            '<div class="lp-step-title">' + esc(step.title) + '<small>STEP ' + (i + 1) + ' · ' + vids.length + ' 条视频</small></div>' +
            '<p class="lp-step-desc">' + esc(step.desc) + '</p>' +
            vidsHTML + toolsHTML +
          '</div>' +
        '</li>';
      }).join('');
      var moreHTML = (path.more && path.more.length)
        ? '<div class="lp-path-more">' + path.more.map(function (t) { return '<a class="lp-tool" href="' + esc(t.href) + '">' + esc(t.label) + ' →</a>'; }).join('') + '</div>'
        : '';
      return '<article class="lp-path" id="path-' + path.id + '">' +
        '<div class="lp-path-head">' +
          '<div><span class="lp-path-no">' + path.no + '</span><h3>' + esc(path.name) + ' <em>' + esc(path.sub) + '</em></h3>' +
          '<p class="lp-path-desc">' + esc(path.desc) + '</p></div>' +
          '<span class="lp-path-state' + (allDone ? ' done' : '') + '">' + (allDone ? '已走完 ' : '') + count + ' / ' + path.steps.length + ' 步</span>' +
        '</div>' +
        '<ol class="lp-steps">' + stepsHTML + '</ol>' +
        moreHTML +
      '</article>';
    }).join('');
  }

  var host = document.getElementById('lpPaths');
  if (host) host.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('[data-step]') : null;
    if (!btn) return;
    var id = btn.getAttribute('data-step');
    if (done[id]) delete done[id]; else done[id] = 1;
    saveDone();
    renderPaths();
    renderProgress();
    var again = host.querySelector('[data-step="' + id + '"]');
    if (again) again.focus();
    var all = true;
    PATHS.forEach(function (p) { p.steps.forEach(function (s) { if (!done[s.id]) all = false; }); });
    if (all) toast('三条路线的 ' + totalSteps() + ' 步全部走完了，去课程页看看系统课');
  });

  var reset = document.getElementById('lpReset');
  if (reset) reset.addEventListener('click', function () {
    if (!Object.keys(done).length) { toast('还没有勾选任何步骤'); return; }
    done = {};
    saveDone();
    renderPaths();
    renderProgress();
    toast('已清空学习进度');
  });

  renderPaths();
  renderProgress();
})();
