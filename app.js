(function () {
  'use strict';

  function showDataError() {
    if (document.getElementById('dataError')) return;
    var main = document.getElementById('top') || document.body;
    var box = document.createElement('div');
    box.id = 'dataError';
    box.className = 'data-error';
    box.setAttribute('role', 'alert');
    box.innerHTML = '<b>站点数据没有加载成功</b><span>视频、粉丝与工具数据暂时读不到，可能是网络波动或缓存过期。</span><button type="button" class="btn primary sm">重新加载</button>';
    box.querySelector('button').addEventListener('click', function () { location.reload(); });
    main.insertBefore(box, main.firstChild);
  }
  if (!window.SITE_DATA) showDataError();
  const DATA = window.SITE_DATA || { accounts: [], videos: [], profile: {}, updatedAt: '' };
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => n == null || !Number.isFinite(Number(n)) ? '—' : Math.round(Number(n)).toLocaleString('en-US');
  const kfmt = n => Number(n) >= 10000 ? (Number(n) / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : fmt(n);
  const mobileMq = window.matchMedia('(max-width: 760px)');
  const pageSize = () => mobileMq.matches ? 24 : 48;
  const pageLimit = (perPage) => {
    if (perPage === 'all') return Infinity;
    if (!perPage || perPage === 'auto') return pageSize();
    const n = parseInt(perPage, 10);
    return Number.isFinite(n) && n > 0 ? n : pageSize();
  };

  // ---------- 主题 ----------
  const root = document.documentElement;
  const themeBtn = $('#themeBtn');
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const saved = localStorage.getItem('zhu-theme');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch (e) {}
  function syncThemeBtn() {
    if (themeBtn) themeBtn.setAttribute('aria-pressed', root.dataset.theme === 'dark' ? 'true' : 'false');
  }
  syncThemeBtn();
  if (themeBtn) themeBtn.addEventListener('click', function () {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', next === 'dark' ? '#12110f' : '#f4efe5');
    syncThemeBtn();
    try { localStorage.setItem('zhu-theme', next); } catch (e) {}
  });

  // ---------- 复制 / 提示 ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await Promise.race([
          navigator.clipboard.writeText(text),
          new Promise(function (_, reject) { setTimeout(function () { reject(new Error('clipboard timeout')); }, 700); }),
        ]);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  document.addEventListener('click', async function (e) {
    const el = e.target.closest('[data-copy]');
    if (!el) return;
    e.preventDefault();
    const text = el.getAttribute('data-copy') || '';
    const ok = await copyText(text);
    toast(ok ? '已复制：' + text : '复制失败，请手动复制');
  });

  async function sharePage() {
    if (location.protocol === 'file:') {
      toast('当前是本地预览；部署到网上后，分享按钮可复制 / 分享公网链接');
      return;
    }
    const data = { title: document.title, text: '朱同学的工控笔记 · 个人主页：账号、视频与电气工具库', url: location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const ok = await copyText(location.href);
    toast(ok ? '已复制主页链接，去微信里粘贴发送' : '复制失败，请手动复制地址栏链接');
  }
  $('#shareBtn').addEventListener('click', sharePage);
  const dockShare = $('#dockShare');
  if (dockShare) dockShare.addEventListener('click', sharePage);

  // ---------- 基础数据 ----------
  const profile = DATA.profile || {};
  const accounts = Array.isArray(DATA.accounts) ? DATA.accounts : [];
  const videos = Array.isArray(DATA.videos) ? DATA.videos : [];
  const totalFollowers = accounts.reduce(function (n, a) { return n + (Number(a.followers) || 0); }, 0);
  const wechatCount = Array.isArray(DATA.wechatArticles) ? DATA.wechatArticles.length : 0;
  const totalWorks = videos.length + wechatCount;
  const totalViews = videos.reduce(function (n, v) { return n + (Number(v.views) || 0); }, 0);

  $('#heroStats').innerHTML =
    '<div class="stat"><b data-count="' + totalFollowers + '">' + fmt(totalFollowers) + '</b><span>全平台粉丝</span></div>' +
    '<div class="stat"><b data-count="' + totalWorks + '">' + fmt(totalWorks) + '</b><span>视频与图文</span></div>' +
    '<div class="stat"><b data-count="' + totalViews + '" data-format="k">' + kfmt(totalViews) + '</b><span>视频累计播放</span></div>' +
    '<div class="stat"><b data-count="' + accounts.length + '">' + accounts.length + '</b><span>账号 / 平台</span></div>';
  if (!prefersReduced) {
    document.querySelectorAll('#heroStats [data-count]').forEach(function (el) {
      const target = Number(el.dataset.count) || 0;
      if (!target) return;
      const fmtCount = el.dataset.format === 'k' ? kfmt : fmt;
      const start = performance.now();
      const duration = 900;
      el.textContent = fmtCount(0);
      function tick(now) {
        const t = Math.min(1, (now - start) / duration);
        el.textContent = fmtCount(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) requestAnimationFrame(tick);
        else el.textContent = fmtCount(target);
      }
      requestAnimationFrame(tick);
    });
  }
  $('#aboutBio').textContent = profile.bio || '';
  const footerUpdated = $('#footerUpdated');
  if (footerUpdated && DATA.updatedAt) footerUpdated.textContent = '内容更新于 ' + DATA.updatedAt;

  // ---------- 自媒体矩阵 ----------
  const PLATFORM_ICONS = {
    bilibili: 'assets/icons/bilibili.svg',
    douyin: 'assets/icons/douyin.svg',
    xhs: 'assets/icons/xiaohongshu.svg',
    channels: 'assets/icons/channels.svg',
    wechat: 'assets/icons/wechat.svg',
  };
  const PLATFORM_QR = {
    bilibili: 'assets/qr/bilibili.png',
    douyin: 'assets/qr/douyin.png',
    xhs: 'assets/qr/xiaohongshu.png',
    wechat: 'assets/wechat-qr.jpg',
    channels: 'assets/qr/channels.jpg',
  };
  $('#accountGrid').innerHTML = accounts.map(function (a) {
    const icon = PLATFORM_ICONS[a.id];
    const qr = PLATFORM_QR[a.id];
    const followers = a.followers == null ? '' : '<span class="acct-followers"><b>' + kfmt(a.followers) + '</b>' + esc(a.label || '粉丝') + '</span>';
    const sub = a.desc || (a.url ? (a.handle || '') : '微信扫码关注');
    const head = '<div class="account-top"><div class="account-mark">' + (icon ? '<img src="' + icon + '" alt="" width="24" height="24">' : '') + '</div>' +
      '<div class="account-titles"><div class="account-name">' + esc(a.name) + '</div>' +
      (sub ? '<div class="account-handle">' + esc(sub) + '</div>' : '') + '</div></div>';
    const qrBlock = qr
      ? '<div class="account-qrbox"><img src="' + qr + '" alt="' + esc(a.name) + '二维码" width="180" height="180" loading="lazy" decoding="async"></div>'
      : '<div class="account-qrbox account-qrbox-empty"><img src="' + (icon || '') + '" alt=""><span>微信搜一搜</span><small>复制名称去微信搜索</small></div>';
    let footRight;
    if (a.url) footRight = '<span class="account-go">点击直达 ↗</span>';
    else if (qr) footRight = '<span class="account-go">扫码 / 大图</span>';
    else footRight = '<button class="account-mini" type="button" data-copy="' + esc(a.copy || '朱同学的工控笔记') + '">复制名称</button>';
    const foot = '<div class="account-foot">' + (followers || '<span class="acct-followers acct-followers-empty">微信内搜索</span>') + footRight + '</div>';
    const style = ' style="--ac:' + esc(a.accent || '#ffb02e') + '"';
    if (a.url) return '<a class="account-card" href="' + esc(a.url) + '" target="_blank" rel="noopener"' + style + '>' + head + qrBlock + foot + '</a>';
    if (qr) return '<button type="button" class="account-card account-card-btn" data-qr="' + qr + '" data-qr-name="' + esc(a.name) + '" data-qr-copy="' + esc(a.copy || '朱同学的工控笔记') + '"' + style + '>' + head + qrBlock + foot + '</button>';
    return '<div class="account-card"' + style + '>' + head + qrBlock + foot + '</div>';
  }).join('');

  // 粉丝构成条
  const shareAccounts = accounts.filter(function (a) { return Number(a.followers) > 0; });
  if (shareAccounts.length) {
    const shareTotal = shareAccounts.reduce(function (n, a) { return n + Number(a.followers); }, 0);
    $('#shareBar').innerHTML =
      '<div class="share-head"><span>粉丝构成</span><span>合计 <b>' + fmt(shareTotal) + '</b></span></div>' +
      '<div class="share-track">' + shareAccounts.map(function (a) {
        return '<i style="width:' + (Number(a.followers) / shareTotal * 100).toFixed(2) + '%;background:' + esc(a.accent || '#ffb02e') + '"></i>';
      }).join('') + '</div>' +
      '<div class="share-legend">' + shareAccounts.map(function (a) {
        return '<span><i style="background:' + esc(a.accent || '#ffb02e') + '"></i>' + esc(a.name) + ' <b>' + kfmt(a.followers) + '</b></span>';
      }).join('') + '</div>';
  }

  // ---------- 视频与图文合集 ----------
  const PF = {
    bilibili: { label: 'B站', color: '#00a1d6', icon: PLATFORM_ICONS.bilibili },
    douyin: { label: '抖音', color: '#fe2c55', icon: PLATFORM_ICONS.douyin },
    xhs: { label: '小红书', color: '#ff2442', icon: PLATFORM_ICONS.xhs },
    wechat: { label: '公众号', color: '#07c160', icon: PLATFORM_ICONS.wechat },
  };
  const articles = Array.isArray(DATA.wechatArticles) ? DATA.wechatArticles : [];
  const allVideos = videos.map(function (v) {
    const p = PF[v.platform] || { label: v.platform, color: '#ffb02e', icon: '' };
    return Object.assign({}, v, { pLabel: p.label, pColor: p.color, pIcon: p.icon, ts: Date.parse(v.date || '') || 0 });
  });
  const allWorks = allVideos.concat(articles.map(function (a, i) {
    const p = PF.wechat;
    return {
      id: 'wx-' + i,
      platform: 'wechat',
      title: a.title || '公众号文章',
      url: a.url || '',
      cover: a.cover || '',
      date: a.date || '',
      views: 0,
      likes: 0,
      isArticle: true,
      pLabel: p.label,
      pColor: p.color,
      pIcon: p.icon,
      ts: Date.parse(a.date || '') || 0,
    };
  }));
  const vState = { platform: 'all', q: '', sort: 'views', shown: pageLimit('auto'), perPage: 'auto', view: 'grid' };
  $('#videoCount').textContent = fmt(allWorks.length);

  // 收藏 / 稍后看（存本机）
  const FAV_KEY = 'zhu-favs';
  const favSet = new Set();
  try {
    const rawFav = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (Array.isArray(rawFav)) rawFav.forEach(function (id) { if (typeof id === 'string') favSet.add(id); });
  } catch (e) {}
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(favSet))); } catch (e) {}
  }
  const STAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';

  // 精选视频：桌面端看最受欢迎，手机端看最新发布
  function renderFeatured() {
    const byNew = mobileMq.matches;
    const list = allVideos.slice().sort(function (a, b) {
      if (byNew) return (b.ts || 0) - (a.ts || 0) || (b.views || 0) - (a.views || 0);
      return (b.views || 0) - (a.views || 0) || (b.likes || 0) - (a.likes || 0);
    });
    const featured = list[0];
    if (!featured) { $('#featuredVideo').innerHTML = ''; return; }
    const kind = byNew ? '最新发布' : '最受欢迎';
    $('#featuredVideo').innerHTML =
      '<a class="featured" href="' + esc(featured.url) + '" target="_blank" rel="noopener" style="--ac:' + featured.pColor + '">' +
      '<div class="featured-cover">' +
      (featured.cover ? '<img src="' + esc(featured.cover) + '" alt="" width="480" height="270" loading="lazy" decoding="async">' : '<span class="v-thumb-fallback">' + esc(featured.pLabel) + '</span>') +
      '<span class="v-platform">' + (featured.pIcon ? '<img src="' + featured.pIcon + '" alt="" width="15" height="15">' : '') + esc(featured.pLabel) + ' · ' + (byNew ? '最新发布' : '播放最多') + '</span></div>' +
      '<div class="featured-info"><span class="sec-no">精选 · ' + kind + '</span><h3>' + esc(featured.title) + '</h3>' +
      '<div class="featured-meta"><span><b>' + esc(kfmt(featured.views)) + '</b> 播放</span><span><b>' + esc(fmt(featured.likes)) + '</b> 赞</span>' +
      (featured.date ? '<span>' + esc(featured.date) + '</span>' : '') + '</div>' +
      '<span class="featured-cta">去' + esc(featured.pLabel) + '看这个视频 ↗</span></div></a>';
  }
  renderFeatured();
  function onBreakpointChange() {
    vState.shown = pageLimit(vState.perPage);
    renderVideos();
    renderFeatured();
  }
  if (mobileMq.addEventListener) mobileMq.addEventListener('change', onBreakpointChange);
  else if (mobileMq.addListener) mobileMq.addListener(onBreakpointChange);

  // 新手学习入口：三大核心学习路线（进度与 learn.html 共用 zhu-learn-progress）
  const LEARN_STORE = 'zhu-learn-progress';
  const ROUTES = [
    { id: 'a', icon: '01', tag: '零基础 / 刚转行', title: '电工基础入门', content: '工具与仪表 · 接线与元件 · 电路仿真 · 选型购机 · 现场安全习惯', audience: '适合零基础、刚转行或准备入行的朋友', steps: ['a1', 'a2', 'a3', 'a4', 'a5'] },
    { id: 'b', icon: '02', tag: '想动手做项目', title: 'PLC 编程与自动化实战', content: '200SMART / 1200 入门 · 接线与调试 · 分布式 IO 组态 · 通讯与远程 · 仿真练习', audience: '适合有电工基础、想上手做项目的同学', steps: ['b1', 'b2', 'b3', 'b4', 'b5'] },
    { id: 'c', icon: '03', tag: '设备维护 / 排故', title: '数控维修与现场故障排查', content: '认识数控系统 · 操作与参数 · 数控仿真 · 变频器与伺服 · 真实故障案例', audience: '适合设备维护、维修电工与调试岗位', steps: ['c1', 'c2', 'c3', 'c4', 'c5'] },
  ];
  function renderRoutes() {
    const host = $('#routeGrid');
    if (!host) return;
    let doneMap = {};
    try {
      const raw = JSON.parse(localStorage.getItem(LEARN_STORE) || '{}');
      if (raw && typeof raw === 'object') doneMap = raw;
    } catch (e) {}
    host.innerHTML = ROUTES.map(function (r) {
      const n = r.steps.filter(function (id) { return !!doneMap[id]; }).length;
      const pct = Math.round(n / r.steps.length * 100);
      const state = n === r.steps.length ? '已学完' : (n ? '进行中' : '未开始');
      return '<a class="route-card" href="learn.html#path-' + r.id + '" data-route="' + r.id + '">' +
        '<span class="route-top"><span class="route-ico" aria-hidden="true">' + r.icon + '</span><span class="route-tag">' + esc(r.tag) + '</span></span>' +
        '<b>' + esc(r.title) + '</b>' +
        '<span class="route-content">' + esc(r.content) + '</span>' +
        '<span class="route-aud">' + esc(r.audience) + '</span>' +
        '<span class="route-prog"><span class="route-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<em>' + n + ' / ' + r.steps.length + ' 步 · ' + state + '</em></span>' +
        '</a>';
    }).join('');
  }
  renderRoutes();
  window.addEventListener('pageshow', renderRoutes);
  window.addEventListener('storage', function (e) { if (e.key === LEARN_STORE) renderRoutes(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) renderRoutes(); });

  // 学习路径：点一下直接筛出对应内容
  const PATHS = [
    { icon: '选型', title: 'PLC 入门与选型', tag: '刚入门', desc: '不知道从哪学、买什么设备？从 PLC 选型、接线到入门项目。', q: 'PLC' },
    { icon: '排故', title: '维修电工与现场排故', tag: '现场维修', desc: '工具使用、配电与电气故障排查，把现场经验讲清楚。', q: '电工' },
    { icon: '数控', title: '数控机床与发那科', tag: '设备调试', desc: '数控参数、中文菜单、软限位、原点设置等实操。', q: '数控' },
    { icon: '驱动', title: '变频器与伺服', tag: '驱动控制', desc: '变频器参数、频率给定、伺服调试与常见问题。', q: '变频' },
    { icon: '制图', title: 'EPLAN 与电气制图', tag: '电气设计', desc: 'EPLAN 入门、图纸打印、CAD 等电气设计技巧。', q: 'EPLAN' },
    { icon: '资料', title: '免费资料与软件', tag: '资料工具', desc: '仿真软件推荐、免费资料领取方式与现场工具。', q: '软件' },
  ];
  function pathCount(q) {
    const key = String(q || '').toLowerCase();
    return allWorks.filter(function (v) { return String(v.title || '').toLowerCase().includes(key); }).length;
  }
  $('#pathGrid').innerHTML = PATHS.map(function (p) {
    return '<button class="path-card" type="button" data-search="' + esc(p.q) + '">' +
      '<span class="path-top"><span class="path-icon">' + p.icon + '</span><span class="path-tag">' + esc(p.tag) + '</span></span>' +
      '<b>' + esc(p.title) + '</b><span class="path-desc">' + esc(p.desc) + '</span>' +
      '<span class="path-cta">筛出 ' + pathCount(p.q) + ' 条 →</span></button>';
  }).join('');
  $('#pathGrid').addEventListener('click', function (e) {
    const b = e.target.closest('[data-search]');
    if (!b) return;
    vState.platform = 'all';
    vState.q = b.dataset.search || '';
    vState.shown = pageLimit(vState.perPage);
    const input = $('#videoSearch');
    if (input) input.value = vState.q;
    syncSearchClear();
    renderFilters();
    renderVideos();
    const target = document.getElementById('videos');
    if (target) { revealNow(target); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  function renderFilters() {
    const hadFocus = document.activeElement && document.activeElement.closest && document.activeElement.closest('#videoFilters');
    const counts = {};
    allWorks.forEach(function (v) { counts[v.platform] = (counts[v.platform] || 0) + 1; });
    const order = ['bilibili', 'douyin', 'xhs', 'wechat'];
    const items = [['all', '全部']].concat(order.filter(function (k) { return counts[k]; }).map(function (k) { return [k, PF[k].label, PF[k].icon]; }));
    items.push(['fav', '已收藏', '', 'star']);
    $('#videoFilters').innerHTML = items.map(function (it) {
      const key = it[0], label = it[1], icon = it[2], special = it[3], on = vState.platform === key;
      const iconHtml = special === 'star'
        ? '<span class="chip-star" aria-hidden="true">★</span>'
        : (icon ? '<img class="chip-icon" src="' + icon + '" alt="" width="15" height="15">' : '');
      return '<button type="button" class="chip' + (special ? ' chip-fav' : '') + (on ? ' on' : '') + '" data-platform="' + key + '" role="tab" aria-selected="' + on + '" aria-controls="videoGrid" tabindex="' + (on ? '0' : '-1') + '">' +
        iconHtml + label +
        ' <span class="chip-n">' + (key === 'all' ? allWorks.length : key === 'fav' ? favSet.size : counts[key]) + '</span></button>';
    }).join('');
    if (hadFocus) {
      const cur = $('#videoFilters [aria-selected="true"]');
      if (cur) cur.focus();
    }
  }

  function listVideos() {
    const q = vState.q.trim().toLowerCase();
    const out = allWorks.filter(function (v) {
      if (vState.platform === 'fav') { if (!favSet.has(v.id)) return false; }
      else if (vState.platform !== 'all' && v.platform !== vState.platform) return false;
      return !q || String(v.title || '').toLowerCase().includes(q);
    });
    if (vState.sort === 'new') out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0) || (b.views || 0) - (a.views || 0); });
    else out.sort(function (a, b) { return (b.views || 0) - (a.views || 0) || (b.likes || 0) - (a.likes || 0); });
    return out;
  }

  function renderVideos() {
    const list = listVideos();
    const visible = list.slice(0, vState.shown);
    const grid = $('#videoGrid');
    grid.classList.toggle('is-list', vState.view === 'list');
    if (!visible.length) {
      grid.innerHTML = '<div class="empty-state">' +
        (vState.platform === 'fav' && !favSet.size
          ? '还没有收藏任何内容。点卡片右上角的 ★ 就能收藏，方便稍后再看。<br><button class="btn" type="button" data-reset-filters="1">去看全部视频与图文</button>'
          : (allWorks.length
            ? '没有匹配的视频或图文，换个关键词试试。<br><button class="btn" type="button" data-reset-filters="1">清空筛选条件</button>'
            : '暂无视频与图文数据，运行 update-data.mjs 可重新同步。')) + '</div>';
    } else {
      grid.innerHTML = visible.map(function (v) {
        const badge = v.isArticle
          ? '<span class="v-views">图文 ↗</span>'
          : '<span class="v-views">▶ ' + esc(kfmt(v.views)) + '</span>';
        const footRight = v.isArticle ? '阅读原文 ↗' : '赞 ' + esc(fmt(v.likes)) + ' ↗';
        const isFav = favSet.has(v.id);
        const favLabel = (isFav ? '取消收藏' : '收藏') + '：' + (v.title || '');
        return '<div class="work-item">' +
          '<a class="video-card" href="' + esc(v.url) + '" target="_blank" rel="noopener" style="--ac:' + v.pColor + '">' +
          '<div class="v-thumb">' +
          (v.cover ? '<img src="' + esc(v.cover) + '" alt="" width="480" height="270" loading="lazy" decoding="async">' : '<span class="v-thumb-fallback">' + esc(v.pLabel) + '</span>') +
          '<span class="v-platform">' + (v.pIcon ? '<img src="' + v.pIcon + '" alt="" width="15" height="15">' : '') + esc(v.pLabel) + '</span>' + badge + '</div>' +
          '<div class="v-body"><div class="v-title">' + esc(v.title) + '</div>' +
          '<div class="v-foot"><span>' + (v.date ? esc(v.date) : '发布信息见平台') + '</span><span>' + footRight + '</span></div></div></a>' +
          '<button class="work-fav' + (isFav ? ' on' : '') + '" type="button" data-fav="' + esc(v.id) + '" aria-pressed="' + (isFav ? 'true' : 'false') + '" aria-label="' + esc(favLabel) + '" title="' + (isFav ? '取消收藏' : '收藏，稍后再看') + '">' + STAR_SVG + '</button>' +
          '</div>';
      }).join('');
    }
    $('#videoMeta').textContent = '显示 ' + visible.length + ' / ' + list.length + ' 条' + (vState.q ? '（当前筛选）' : '');
    $('#loadMore').hidden = visible.length >= list.length;
  }

  $('#videoFilters').addEventListener('click', function (e) {
    const b = e.target.closest('[data-platform]');
    if (!b) return;
    vState.platform = b.dataset.platform;
    vState.shown = pageLimit(vState.perPage);
    renderFilters();
    renderVideos();
  });
  $('#videoFilters').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    const tabs = Array.prototype.slice.call($('#videoFilters').querySelectorAll('[data-platform]'));
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    let next = idx;
    if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else next = tabs.length - 1;
    tabs[next].focus();
    tabs[next].click();
  });
  let searchTimer = null;
  const searchInput = $('#videoSearch');
  const searchClear = $('#searchClear');
  function syncSearchClear() {
    if (searchClear && searchInput) searchClear.classList.toggle('show', !!searchInput.value);
  }
  function resetSearch() {
    if (!searchInput) return;
    searchInput.value = '';
    vState.q = '';
    vState.shown = pageLimit(vState.perPage);
    clearTimeout(searchTimer);
    renderVideos();
    syncSearchClear();
  }
  if (searchInput) {
    searchInput.addEventListener('input', function (e) {
      syncSearchClear();
      vState.q = e.target.value || '';
      vState.shown = pageLimit(vState.perPage);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderVideos, 150);
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !searchInput.value) return;
      e.preventDefault();
      resetSearch();
    });
  }
  if (searchClear) searchClear.addEventListener('click', function () {
    resetSearch();
    if (searchInput) searchInput.focus();
  });
  $('#videoGrid').addEventListener('click', function (e) {
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      e.preventDefault();
      const id = favBtn.getAttribute('data-fav');
      if (favSet.has(id)) { favSet.delete(id); toast('已取消收藏'); }
      else { favSet.add(id); toast('已收藏，可在「已收藏」里查看'); }
      saveFavs();
      renderFilters();
      renderVideos();
      const again = document.querySelector('#videoGrid [data-fav="' + id + '"]');
      if (again) { try { again.focus({ preventScroll: true }); } catch (err) { try { again.focus(); } catch (err2) {} } }
      else { const chip = $('#videoFilters [aria-selected="true"]'); if (chip) chip.focus(); }
      return;
    }
    if (!e.target.closest('[data-reset-filters]')) return;
    vState.platform = 'all';
    resetSearch();
    renderFilters();
    renderVideos();
  });
  $('#videoSort').addEventListener('change', function (e) {
    vState.sort = e.target.value || 'views';
    vState.shown = pageLimit(vState.perPage);
    renderVideos();
  });
  $('#loadMore').addEventListener('click', function () {
    const chunk = vState.perPage === 'auto' ? pageSize() : (vState.perPage === 'all' ? pageSize() : (parseInt(vState.perPage, 10) || pageSize()));
    vState.shown += chunk;
    renderVideos();
  });
  function syncViewButtons() {
    document.querySelectorAll('.view-btn').forEach(function (b) {
      const on = b.dataset.view === vState.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  const perPageSelect = $('#videoPerPage');
  if (perPageSelect) {
    perPageSelect.addEventListener('change', function (e) {
      vState.perPage = e.target.value || 'auto';
      vState.shown = pageLimit(vState.perPage);
      renderVideos();
    });
  }
  document.querySelectorAll('.view-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      vState.view = b.dataset.view === 'list' ? 'list' : 'grid';
      syncViewButtons();
      renderVideos();
    });
  });

  // ---------- 弹窗焦点管理 ----------
  let modalReturnFocus = null;
  function rememberFocus() { modalReturnFocus = document.activeElement; }
  function restoreFocus() {
    if (modalReturnFocus && document.contains(modalReturnFocus) && typeof modalReturnFocus.focus === 'function') {
      try { modalReturnFocus.focus(); } catch (e) {}
    }
    modalReturnFocus = null;
  }
  let openMottoModal = null;
  let closeMottoModal = null;
  function anyModalOpen() {
    return !$('#qrModal').hidden || !$('#toolModal').hidden || !$('#deskModal').hidden || (!!$('#archiveModal') && !$('#archiveModal').hidden) || (!!$('#cmdk') && !$('#cmdk').hidden);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    let container = null;
    if (!$('#qrModal').hidden) container = $('#qrModal').querySelector('.modal-panel');
    else if (!$('#toolModal').hidden) container = $('#toolModal').querySelector('.modal-panel');
    else if (!$('#deskModal').hidden) container = $('#deskModal').querySelector('.modal-panel');
    else if ($('#archiveModal') && !$('#archiveModal').hidden) container = $('#archiveModal').querySelector('.modal-panel');
    else if ($('#cmdk') && !$('#cmdk').hidden) container = $('#cmdk').querySelector('.cmdk-panel');
    if (!container) return;
    const focusables = Array.prototype.slice.call(
      container.querySelectorAll('a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
    if (!focusables.length) { e.preventDefault(); return; }
    const idx = focusables.indexOf(document.activeElement);
    e.preventDefault();
    if (idx < 0) focusables[0].focus();
    else if (e.shiftKey) focusables[(idx - 1 + focusables.length) % focusables.length].focus();
    else focusables[(idx + 1) % focusables.length].focus();
  });

  // ---------- 电气工具库 ----------
  const COPPER_OPEN = [[1.5, 18], [2.5, 26], [4, 36], [6, 47], [10, 65], [16, 88], [25, 115], [35, 145], [50, 175], [70, 225], [95, 280]];

  const TOOLS = [
    {
      id: 'motor-current', icon: 'I', name: '三相电机额定电流', desc: '输入功率、电压、功率因数、效率，估算额定电流与视在功率。',
      note: '公式：I = P × 1000 / (√3 × U × cosφ × η)。直接启动电流约为额定的 6–7 倍；星三角、软启、变频启动需另行校核。',
      fields: [
        { key: 'p', label: '额定功率 P', unit: 'kW', value: 7.5, step: 0.1, min: 0 },
        { key: 'u', label: '额定电压 U', unit: 'V', value: 380, step: 10, min: 0 },
        { key: 'cos', label: '功率因数 cosφ', unit: '', value: 0.85, step: 0.01, min: 0, max: 1 },
        { key: 'eff', label: '效率 η', unit: '%', value: 90, step: 1, min: 0, max: 100 },
      ],
      calc: function (v) {
        if (!(v.p > 0 && v.u > 0 && v.cos > 0 && v.cos <= 1 && v.eff > 0 && v.eff <= 100)) return null;
        const eff = v.eff / 100;
        const i = v.p * 1000 / (Math.sqrt(3) * v.u * v.cos * eff);
        const s = v.p / (v.cos * eff);
        return { rows: [
          { label: '额定电流 I', value: i.toFixed(1), unit: 'A' },
          { label: '输入视在功率 S', value: s.toFixed(1), unit: 'kVA' },
          { label: '直接启动电流（估算）', value: (i * 6).toFixed(0) + '–' + (i * 7).toFixed(0), unit: 'A' },
        ] };
      },
    },
    {
      id: 'cable', icon: 'S', name: '导线载流量估算', desc: '按电流、材质与敷设方式，从常用载流量表估算建议铜/铝线截面。',
      note: '参考常用铜芯明敷载流量表：1.5–95 mm² 约 18–280 A。穿管/暗敷按 ×0.8、铝芯按 ×0.78 折算；实际需按环境温度、并列敷设、压降与保护整定校核。',
      fields: [
        { key: 'i', label: '负载电流', unit: 'A', value: 32, step: 1, min: 0 },
        { key: 'material', label: '导体材质', type: 'select', value: 'cu', options: [{ value: 'cu', label: '铜芯' }, { value: 'al', label: '铝芯' }] },
        { key: 'method', label: '敷设方式', type: 'select', value: 'pipe', options: [{ value: 'open', label: '明敷 / 桥架（参考）' }, { value: 'pipe', label: '穿管 / 暗敷（参考）' }] },
      ],
      calc: function (v) {
        if (!(v.i > 0)) return null;
        const factor = (v.material === 'al' ? 0.78 : 1) * (v.method === 'pipe' ? 0.8 : 1);
        const need = v.i / factor;
        const row = COPPER_OPEN.find(function (r) { return r[1] >= need; });
        if (!row) return { rows: [{ label: '估算结果', value: '超过 95 mm² 表范围', unit: '' }], warning: '电流较大，请按现行规范用并联电缆、载流量校正与压降校核选型。' };
        return { rows: [
          { label: '建议截面积', value: String(row[0]), unit: 'mm²' },
          { label: '参考载流量', value: String(Math.round(row[1] * factor)), unit: 'A' },
          { label: '折算系数', value: factor.toFixed(2), unit: '×' },
        ] };
      },
    },
    {
      id: 'voltage-drop', icon: 'ΔU', name: '线路压降估算', desc: '按电流、线长、截面积、材质与单/三相，估算末端压降与电压。',
      note: '公式：ΔU = k × ρ × L × I / S；k = 2（单相）/ √3（三相），ρ 铜 0.0175、铝 0.0282 Ω·mm²/m，L 为单程长度。',
      fields: [
        { key: 'i', label: '工作电流', unit: 'A', value: 32, step: 1, min: 0 },
        { key: 'l', label: '单程线长', unit: 'm', value: 100, step: 1, min: 0 },
        { key: 's', label: '导线截面积', unit: 'mm²', value: 10, step: 0.5, min: 0 },
        { key: 'material', label: '导体材质', type: 'select', value: 'cu', options: [{ value: 'cu', label: '铜' }, { value: 'al', label: '铝' }] },
        { key: 'phase', label: '供电方式', type: 'select', value: 'three', options: [{ value: 'three', label: '三相 380V' }, { value: 'single', label: '单相 220V' }] },
      ],
      calc: function (v) {
        if (!(v.i > 0 && v.l > 0 && v.s > 0)) return null;
        const rho = v.material === 'al' ? 0.0282 : 0.0175;
        const single = v.phase === 'single';
        const base = single ? 220 : 380;
        const du = (single ? 2 : Math.sqrt(3)) * rho * v.l * v.i / v.s;
        const pct = du / base * 100;
        const out = { rows: [
          { label: '线路压降 ΔU', value: du.toFixed(1), unit: 'V' },
          { label: '压降比例', value: pct.toFixed(2), unit: '%' },
          { label: '末端电压（估算）', value: (base - du).toFixed(1), unit: 'V' },
        ] };
        if (pct > 5) out.warning = '压降超过 5%，建议加大线径、缩短距离或提高供电电压后再校核。';
        return out;
      },
    },
    {
      id: 'pf-comp', icon: 'Q', name: '无功补偿容量', desc: '按当前功率因数和目标功率因数，估算需要补偿的电容容量。',
      note: '公式：Qc = P × (tanφ1 − tanφ2)。适用于中低压并联电容补偿的初步估算；分组投切、谐波与串联电抗需另行设计。',
      fields: [
        { key: 'p', label: '有功功率 P', unit: 'kW', value: 100, step: 1, min: 0 },
        { key: 'cos1', label: '当前功率因数', unit: '', value: 0.8, step: 0.01, min: 0, max: 1 },
        { key: 'cos2', label: '目标功率因数', unit: '', value: 0.95, step: 0.01, min: 0, max: 1 },
      ],
      calc: function (v) {
        if (!(v.p > 0 && v.cos1 > 0 && v.cos1 <= 1 && v.cos2 > 0 && v.cos2 <= 1)) return null;
        if (v.cos2 <= v.cos1) return { rows: [{ label: '提示', value: '目标功率因数应高于当前功率因数', unit: '' }], warning: '请把目标功率因数设为大于当前值，例如当前 0.8、目标 0.95。' };
        const t1 = Math.tan(Math.acos(v.cos1)), t2 = Math.tan(Math.acos(v.cos2));
        const q = v.p * (t1 - t2);
        const out = { rows: [
          { label: '需补偿容量 Qc', value: Math.max(0, q).toFixed(1), unit: 'kvar' },
          { label: '补偿前视在功率', value: (v.p / v.cos1).toFixed(1), unit: 'kVA' },
          { label: '补偿后视在功率', value: (v.p / v.cos2).toFixed(1), unit: 'kVA' },
        ] };
        if (v.cos2 <= v.cos1) out.warning = '目标功率因数不高于当前值，不需要补偿。';
        return out;
      },
    },
    {
      id: 'motor-speed', icon: 'n', name: '电机转速 / 极数', desc: '按频率和极数计算同步转速，并按滑差估算实际转速。',
      note: '同步转速 n = 60f / p（p 为极对数，极数 = 2p）；实际转速按滑差估算，变频器输出频率变化时同步变化。',
      fields: [
        { key: 'f', label: '频率 f', unit: 'Hz', value: 50, step: 1, min: 0 },
        { key: 'poles', label: '极数', type: 'select', value: '4', options: [{ value: '2', label: '2 极' }, { value: '4', label: '4 极' }, { value: '6', label: '6 极' }, { value: '8', label: '8 极' }, { value: '10', label: '10 极' }] },
        { key: 'slip', label: '额定滑差', unit: '%', value: 2, step: 0.1, min: 0, max: 20 },
      ],
      calc: function (v) {
        const poles = Number(v.poles);
        if (!(v.f > 0 && poles > 0)) return null;
        const sync = 60 * v.f / (poles / 2);
        const actual = sync * (1 - (v.slip || 0) / 100);
        return { rows: [
          { label: '同步转速', value: sync.toFixed(0), unit: 'r/min' },
          { label: '实际转速（估算）', value: actual.toFixed(0), unit: 'r/min' },
        ] };
      },
    },
    {
      id: 'analog', icon: 'mA', name: '4–20mA 模拟量换算', desc: '把 4–20mA 信号换算成 PLC 原始值和工程量，支持常见模块的原始值范围。',
      note: '工程量按 4–20mA 线性换算：工程量 = 下限 + (I−4)/16 × (上限−下限)。PLC 原始值按所选范围线性换算：raw = 原始下限 + (I−4)/16 × (原始上限−原始下限)。不同模块 4mA 对应的原始值不同，请以模块手册 / 组态为准（S7-200 SMART 常见 5530–27648）。',
      fields: [
        { key: 'ma', label: '电流信号', unit: 'mA', value: 12, step: 0.1, min: 0 },
        { key: 'rawRange', label: '原始值范围（4mA–20mA）', type: 'select', value: '5530-27648', options: [{ value: '5530-27648', label: '5530–27648（S7-200 SMART 常见）' }, { value: '0-27648', label: '0–27648（部分模块 4mA→0）' }, { value: '6553-32767', label: '6553–32767（16 位）' }, { value: '819-4095', label: '819–4095（12 位）' }] },
        { key: 'low', label: '工程量下限', unit: '', value: 0, step: 1 },
        { key: 'high', label: '工程量上限', unit: '', value: 100, step: 1 },
        { key: 'unit', label: '工程量单位', type: 'text', value: '', placeholder: '如 ℃ / bar' },
      ],
      calc: function (v) {
        if (!Number.isFinite(v.ma) || v.ma < 0 || v.ma > 24) return null;
        const parts = String(v.rawRange || '').split('-').map(Number);
        const rawMin = parts[0], rawMax = parts[1];
        if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax) || rawMax <= rawMin) return null;
        const raw = rawMin + (v.ma - 4) / 16 * (rawMax - rawMin);
        const low = Number(v.low), high = Number(v.high);
        const eng = low + (v.ma - 4) / 16 * (high - low);
        const unit = v.unit ? String(v.unit) : '';
        const out = { rows: [
          { label: 'PLC 原始值', value: String(Math.round(raw)), unit: '' },
          { label: '对应工程量', value: Number.isFinite(eng) ? eng.toFixed(2) : '—', unit: unit },
          { label: '量程占比', value: (((v.ma - 4) / 16) * 100).toFixed(1), unit: '%' },
        ] };
        if (v.ma < 4 || v.ma > 20) out.warning = '输入超出 4–20mA 正常范围；实际模块通常会报断线 / 超量程诊断，请检查接线与量程。';
        return out;
      },
    },
    {
      id: 'pulse', icon: 'P', name: '脉冲当量 / 定位', desc: '按丝杆导程、每转脉冲数和减速比，计算脉冲当量及目标距离脉冲数。',
      note: '脉冲当量 = 导程 / (每转脉冲数 × 减速比)；减速比 = 电机转数 : 负载转数。伺服按电子齿轮折算后的每转脉冲数填写。',
      fields: [
        { key: 'lead', label: '丝杆导程', unit: 'mm/r', value: 5, step: 0.1, min: 0 },
        { key: 'ppr', label: '每转脉冲数', unit: 'P/r', value: 10000, step: 100, min: 0 },
        { key: 'ratio', label: '减速比（电机:负载）', unit: ':1', value: 1, step: 0.1, min: 0 },
        { key: 'dist', label: '目标距离', unit: 'mm', value: 100, step: 1, min: 0 },
      ],
      calc: function (v) {
        if (!(v.lead > 0 && v.ppr > 0 && v.ratio > 0)) return null;
        const ppu = v.lead / (v.ppr * v.ratio);
        const pulses = (v.dist || 0) / ppu;
        return { rows: [
          { label: '脉冲当量', value: String(Number(ppu.toFixed(6))), unit: 'mm/P' },
          { label: '每毫米脉冲数', value: Math.round(1 / ppu).toLocaleString('en-US'), unit: 'P/mm' },
          { label: '目标距离脉冲数', value: Math.round(pulses).toLocaleString('en-US'), unit: 'P' },
        ] };
      },
    },
    {
      id: 'ohm', icon: 'Ω', name: '欧姆定律 / 功率', desc: '已知电压与电阻，计算电流与功率。',
      note: 'I = U / R，P = U × I = U² / R；只适用于纯电阻或直流估算，交流感性负载按阻抗计算。',
      fields: [
        { key: 'u', label: '电压 U', unit: 'V', value: 24, step: 1, min: 0 },
        { key: 'r', label: '电阻 R', unit: 'Ω', value: 100, step: 1, min: 0 },
      ],
      calc: function (v) {
        if (!(v.u >= 0 && v.r > 0)) return null;
        const i = v.u / v.r, p = v.u * i;
        return { rows: [
          { label: '电流 I', value: i.toFixed(3), unit: 'A' },
          { label: '功率 P', value: p.toFixed(2), unit: 'W' },
          { label: '功率（kW）', value: (p / 1000).toFixed(4), unit: 'kW' },
        ] };
      },
    },
    {
      id: 'transformer', icon: 'kVA', name: '变压器负载率', desc: '按变压器容量、实际有功负载和功率因数，估算负载率。',
      note: '视在功率 S = P / cosφ；负载率 = S / 变压器容量 × 100%。长期运行建议结合温升、环境温度与扩容余量评估。',
      fields: [
        { key: 's', label: '变压器容量', unit: 'kVA', value: 400, step: 10, min: 0 },
        { key: 'p', label: '实际有功负载', unit: 'kW', value: 280, step: 1, min: 0 },
        { key: 'cos', label: '功率因数', unit: '', value: 0.85, step: 0.01, min: 0, max: 1 },
      ],
      calc: function (v) {
        if (!(v.s > 0 && v.p >= 0 && v.cos > 0 && v.cos <= 1)) return null;
        const s2 = v.p / v.cos;
        const rate = s2 / v.s * 100;
        const out = { rows: [
          { label: '当前视在功率', value: s2.toFixed(1), unit: 'kVA' },
          { label: '负载率', value: rate.toFixed(1), unit: '%' },
          { label: '剩余容量', value: (v.s - s2).toFixed(1), unit: 'kVA' },
        ] };
        if (rate > 80) out.warning = '负载率超过 80%，注意温升、谐波和扩容余量。';
        return out;
      },
    },
    {
      id: 'motor-torque', icon: 'T', name: '电机转矩估算', desc: '按功率与转速，估算电机额定转矩（T = 9550 × P / n）。',
      note: '公式：T(N·m) = 9550 × P(kW) / n(r/min)。可配合「电机转速 / 极数」工具使用。',
      fields: [
        { key: 'p', label: '额定功率 P', unit: 'kW', value: 7.5, step: 0.1, min: 0 },
        { key: 'n', label: '额定转速 n', unit: 'r/min', value: 1440, step: 10, min: 0 },
      ],
      calc: function (v) {
        if (!(v.p > 0 && v.n > 0)) return null;
        const t = 9550 * v.p / v.n;
        return { rows: [
          { label: '额定转矩 T', value: t.toFixed(2), unit: 'N·m' },
          { label: '转速', value: (v.n / 60).toFixed(2), unit: 'r/s' },
        ] };
      },
    },
    {
      id: 'electricity', icon: '¥', name: '电费估算', desc: '按设备功率、每天运行时间和电价，估算用电量与电费。',
      note: '用电量(kWh) = 功率(kW) × 每天小时 × 天数；电费 = 用电量 × 电价。未计负载率、功率因数与阶梯电价。',
      fields: [
        { key: 'p', label: '设备功率', unit: 'kW', value: 10, step: 0.1, min: 0 },
        { key: 'h', label: '每天运行', unit: 'h/天', value: 8, step: 0.5, min: 0 },
        { key: 'd', label: '运行天数', unit: '天', value: 30, step: 1, min: 0 },
        { key: 'price', label: '电价', unit: '元/kWh', value: 0.7, step: 0.01, min: 0 },
      ],
      calc: function (v) {
        if (!(v.p >= 0 && v.h >= 0 && v.d >= 0 && v.price >= 0)) return null;
        const kwh = v.p * v.h * v.d;
        const cost = kwh * v.price;
        return { rows: [
          { label: '用电量', value: kwh.toFixed(1), unit: 'kWh' },
          { label: '电费（估算）', value: '¥' + cost.toFixed(2), unit: '' },
          { label: '平均每天', value: (v.p * v.h).toFixed(1), unit: 'kWh/天' },
        ] };
      },
    },
    {
      id: 'breaker', icon: 'QF', name: '电机配电选型速查', desc: '按电机功率、电压与启动方式，估算额定电流并给出断路器、接触器、热继电器与铜芯线建议。',
      note: '按 Ie = P×1000/(√3×U×cosφ×η) 估算额定电流。断路器按 1.25×Ie 向上取标准档初选，建议 D 型脱扣或电机保护型断路器（MPCB，按厂家范围整定到 Ie）；接触器按 AC-3 类别，直接启动 ≥ Ie，星三角主接触器 ≥ Ie、角接触器 ≥ 0.58×Ie、星接触器 ≥ 0.34×Ie；热继电器按整定电流（直接启动约 Ie，星三角接在角内约 0.58×Ie、接在线路约 Ie）。导线按 1.25×Ie 从常用铜芯载流量表粗选，实际必须按厂家样本、启动方式、环境温度、敷设方式与短路保护校验。',
      fields: [
        { key: 'p', label: '电机额定功率 P', unit: 'kW', value: 7.5, step: 0.1, min: 0 },
        { key: 'u', label: '额定电压 U', unit: 'V', value: 380, step: 10, min: 0 },
        { key: 'cos', label: '功率因数 cosφ', unit: '', value: 0.85, step: 0.01, min: 0, max: 1 },
        { key: 'eff', label: '效率 η', unit: '%', value: 90, step: 1, min: 0, max: 100 },
        { key: 'start', label: '启动方式', type: 'select', value: 'direct', options: [{ value: 'direct', label: '直接启动' }, { value: 'star-delta', label: '星三角启动' }, { value: 'vfd', label: '变频器启动' }] },
      ],
      calc: function (v) {
        if (!(v.p > 0 && v.u > 0 && v.cos > 0 && v.cos <= 1 && v.eff > 0 && v.eff <= 100)) return null;
        var STD = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 630];
        function pick(x) { for (var i = 0; i < STD.length; i++) if (STD[i] >= x) return STD[i]; return Math.ceil(x); }
        var Ie = v.p * 1000 / (Math.sqrt(3) * v.u * v.cos * (v.eff / 100));
        var brk, cont, relay, startI, designI, warn = '';
        if (v.start === 'star-delta') {
          brk = pick(1.25 * Ie);
          cont = '主接触器 ≥ ' + Ie.toFixed(1) + ' A，角接触器 ≥ ' + (0.58 * Ie).toFixed(1) + ' A，星接触器 ≥ ' + (0.34 * Ie).toFixed(1) + ' A';
          relay = '约 ' + (0.58 * Ie).toFixed(1) + ' A（接在角内；接在线路时按 ' + Ie.toFixed(1) + ' A）';
          startI = '约 ' + (2.3 * Ie).toFixed(1) + ' A（星三角降压启动）';
          designI = Ie;
        } else if (v.start === 'vfd') {
          brk = pick(1.25 * Ie);
          cont = '输入侧接触器 ≥ ' + Ie.toFixed(1) + ' A（按变频器输入电流校验）';
          relay = '变频器内置电子过载保护，一般不再加热继电器';
          startI = '约 ' + (1.1 * Ie).toFixed(1) + ' A（变频软启，按变频器额定电流核对）';
          designI = 1.1 * Ie;
        } else {
          brk = pick(1.25 * Ie);
          cont = '≥ ' + Ie.toFixed(1) + ' A（AC-3，按电机额定电流选）';
          relay = '整定约 ' + Ie.toFixed(1) + ' A（范围 0.95–1.05×Ie）';
          startI = '约 ' + (6.5 * Ie).toFixed(0) + ' A（直接启动按 6–7×Ie 估算）';
          designI = 1.25 * Ie;
          warn = '直接启动冲击电流大，需按电机保护型断路器 / D 型脱扣与接触器 AC-3 容量校验。';
        }
        var row = COPPER_OPEN.find(function (r) { return r[1] >= designI; });
        var wire = row ? row[0] + ' mm²（参考明敷载流量 ' + row[1] + ' A）' : '超出 95 mm² 表范围，请按并联电缆或母线设计';
        return { rows: [
          { label: '电机额定电流 Ie', value: Ie.toFixed(1), unit: 'A' },
          { label: '启动电流（估算）', value: startI, unit: '' },
          { label: '断路器建议', value: '≥ ' + brk + ' A（D 型 / 电机保护型）', unit: '' },
          { label: '接触器建议', value: cont, unit: '' },
          { label: '热继电器', value: relay, unit: '' },
          { label: '建议铜芯导线', value: wire, unit: '' },
        ], warning: warn || undefined };
      },
    },
    {
      id: 'cylinder', icon: '缸', name: '气缸理论出力与耗气量', desc: '按缸径、杆径、气源压力、效率与行程，估算推出 / 拉回出力以及每次、每分钟耗气量。',
      note: '推出力 F = P × π/4 × D² × η，拉回力按环形面积 π/4 × (D²−d²) 计算；耗气量按自由空气量估算：V = (A推 + A拉) × 行程 × (P + 0.1013)/0.1013。未计余隙容积、接管与阀内泄漏；选型还需按负载率 50–70%、速度、缓冲与缸体强度校核。',
      fields: [
        { key: 'd', label: '缸径 D', unit: 'mm', value: 40, step: 1, min: 1 },
        { key: 'r', label: '活塞杆径 d', unit: 'mm', value: 16, step: 1, min: 0 },
        { key: 'p', label: '气源压力', unit: 'MPa', value: 0.5, step: 0.05, min: 0 },
        { key: 'eta', label: '效率 η', unit: '%', value: 85, step: 1, min: 10, max: 100 },
        { key: 's', label: '行程', unit: 'mm', value: 100, step: 1, min: 1 },
        { key: 'n', label: '动作频率', unit: '次/min', value: 10, step: 1, min: 0 },
      ],
      calc: function (v) {
        if (!(v.d > 0 && v.r >= 0 && v.r < v.d && v.p > 0 && v.p <= 1.6 && v.eta > 0 && v.eta <= 100 && v.s > 0 && v.n >= 0)) return null;
        var D = v.d / 1000, R = v.r / 1000, A1 = Math.PI / 4 * D * D, A2 = Math.PI / 4 * (D * D - R * R);
        var P = v.p * 1e6, eta = v.eta / 100;
        var fPush = P * A1 * eta, fPull = P * A2 * eta;
        var freeAir = (A1 + A2) * (v.s / 1000) * ((P + 101325) / 101325) * 1000; // L/cycle
        var out = { rows: [
          { label: '推出理论出力', value: Math.round(fPush) + ' N（约 ' + (fPush / 9.81).toFixed(1) + ' kgf）', unit: '' },
          { label: '拉回理论出力', value: Math.round(fPull) + ' N（约 ' + (fPull / 9.81).toFixed(1) + ' kgf）', unit: '' },
          { label: '每次循环耗气量', value: freeAir.toFixed(2), unit: 'L/次' },
          { label: '每分钟耗气量', value: (freeAir * v.n).toFixed(1), unit: 'L/min（自由空气）' },
        ] };
        if (v.p > 0.8) out.warning = '常规工厂气源多为 0.4–0.7 MPa；超过 0.8 MPa 请先确认管路、阀与气缸的耐压等级。';
        return out;
      },
    },
    {
      id: 'modbus-crc', icon: 'CRC', name: 'Modbus RTU CRC16 校验', desc: '输入一串十六进制报文，计算 Modbus RTU 的 CRC16 校验码与带校验的完整帧。',
      note: 'Modbus RTU 使用 CRC-16/IBM：初始值 0xFFFF、多项式 0xA001（0x8005 反转），结果低字节先发、高字节后发。输入可带空格、逗号或 0x 前缀；本工具只计算校验码，不生成请求或响应功能码。',
      fields: [
        { key: 'hex', label: '报文（十六进制，不含 CRC）', type: 'text', value: '01 03 00 00 00 0A', placeholder: '例如：01 03 00 00 00 0A' },
      ],
      calc: function (v) {
        var raw = String(v.hex || '').trim();
        if (!raw) return { rows: [{ label: '状态', value: '请输入十六进制报文', unit: '' }], warning: '示例：01 03 00 00 00 0A（允许空格、逗号分隔）。' };
        var clean = raw.replace(/0x/gi, '').replace(/[\s,;:_-]+/g, '');
        if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0 || clean.length === 0) {
          return { rows: [{ label: '状态', value: '格式有误', unit: '' }], warning: '请输入有效的十六进制字节，每个字节两位，例如 01 03 00 00 00 0A。' };
        }
        var bytes = [];
        for (var i = 0; i < clean.length; i += 2) bytes.push(parseInt(clean.slice(i, i + 2), 16));
        var crc = 0xFFFF;
        for (var b = 0; b < bytes.length; b++) {
          crc ^= bytes[b];
          for (var k = 0; k < 8; k++) crc = (crc & 1) ? ((crc >> 1) ^ 0xA001) : (crc >> 1);
        }
        var lo = crc & 0xFF, hi = (crc >> 8) & 0xFF;
        function hx(n) { return ('0' + n.toString(16).toUpperCase()).slice(-2); }
        var body = bytes.map(hx).join(' ');
        return { rows: [
          { label: 'CRC16 校验值', value: '0x' + hx(hi) + hx(lo), unit: '' },
          { label: '校验字节（低 → 高）', value: hx(lo) + ' ' + hx(hi), unit: '' },
          { label: '带校验完整帧', value: body + ' ' + hx(lo) + ' ' + hx(hi), unit: '' },
          { label: '总字节数', value: String(bytes.length + 2), unit: '字节' },
        ] };
      },
    },
    {
      id: 'pt100', icon: 'RTD', name: 'PT100 温度 / 电阻换算', desc: '按 IEC 60751 公式在 PT100 温度与电阻之间互算，方便核对模块采样与现场测温。',
      note: 'IEC 60751：R0 = 100 Ω，A = 3.9083×10⁻³、B = −5.775×10⁻⁷、C = −4.183×10⁻¹²；t ≥ 0 用 R = R0(1 + At + Bt²)，t < 0 加 C(t−100)t³。常见核对点：0℃ = 100 Ω，100℃ = 138.51 Ω。实际接线需扣除引线电阻（两线制误差更大，优先三线制 / 四线制）。',
      fields: [
        { key: 'mode', label: '换算方向', type: 'select', value: 't2r', options: [{ value: 't2r', label: '温度 ℃ → 电阻 Ω' }, { value: 'r2t', label: '电阻 Ω → 温度 ℃' }] },
        { key: 't', label: '温度', unit: '℃', value: 100, step: 0.1, min: -200, max: 850, showIf: function (v) { return v.mode === 't2r'; } },
        { key: 'r', label: '电阻', unit: 'Ω', value: 138.51, step: 0.01, min: 18, max: 391, showIf: function (v) { return v.mode === 'r2t'; } },
      ],
      calc: function (v) {
        var R0 = 100, A = 3.9083e-3, B = -5.775e-7, C = -4.183e-12;
        if (v.mode === 't2r') {
          var t = v.t;
          if (!(t >= -200 && t <= 850)) return null;
          var R = R0 * (1 + A * t + B * t * t + (t < 0 ? C * (t - 100) * t * t * t : 0));
          return { rows: [
            { label: '对应电阻值', value: R.toFixed(2), unit: 'Ω' },
            { label: '相对 0℃ 变化', value: (R - 100 >= 0 ? '+' : '') + (R - 100).toFixed(2), unit: 'Ω' },
            { label: '平均灵敏度', value: (t !== 0 ? ((R - 100) / t).toFixed(3) : '0.385'), unit: 'Ω/℃' },
          ] };
        }
        var Rv = v.r;
        if (!(Rv >= 18.52 && Rv <= 390.48)) return null;
        var tOut;
        if (Rv >= 100) {
          var disc = A * A - 4 * B * (1 - Rv / R0);
          tOut = (-A + Math.sqrt(disc)) / (2 * B);
        } else {
          var x = Rv / R0;
          tOut = (x - 1) / A;
          for (var i = 0; i < 20; i++) {
            var f = R0 * (1 + A * tOut + B * tOut * tOut + C * (tOut - 100) * tOut * tOut * tOut) - Rv;
            var df = R0 * (A + 2 * B * tOut + C * (4 * tOut * tOut * tOut - 300 * tOut * tOut));
            tOut -= f / df;
          }
        }
        return { rows: [
          { label: '对应温度', value: tOut.toFixed(2), unit: '℃' },
          { label: '相对 0℃ 电阻变化', value: (Rv - 100 >= 0 ? '+' : '') + (Rv - 100).toFixed(2), unit: 'Ω' },
        ] };
      },
    },
    {
      id: 'encoder', icon: 'ENC', name: '伺服电子齿轮比 / 指令脉冲', desc: '按编码器分辨率、每转指令脉冲与减速比，计算电子齿轮比、负载轴每转脉冲与指令单位。',
      note: '电子齿轮比 = 编码器分辨率 ÷ 每转指令脉冲数；不同品牌（如安川、三菱、汇川）分子 / 分母的写法可能相反，设置前以驱动器手册为准。减速比按「电机转 n 圈 = 负载转 1 圈」填写；指令单位 = 360° ÷ 负载每转指令脉冲数。',
      fields: [
        { key: 'enc', label: '编码器分辨率', unit: 'pulse/r', value: 131072, step: 1, min: 1 },
        { key: 'cmd', label: '每转指令脉冲', unit: 'pulse/r', value: 10000, step: 1, min: 1 },
        { key: 'ratio', label: '减速比（电机 / 负载）', unit: ':1', value: 1, step: 0.1, min: 0.01 },
      ],
      calc: function (v) {
        if (!(v.enc > 0 && v.cmd > 0 && v.ratio > 0)) return null;
        function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
        var enc = Math.round(v.enc), cmd = Math.round(v.cmd), g = gcd(enc, cmd);
        var loadPulse = v.cmd * v.ratio;
        return { rows: [
          { label: '电子齿轮比（编码器 : 指令）', value: (enc / g) + ' : ' + (cmd / g), unit: '' },
          { label: '未约分比', value: enc + ' : ' + cmd, unit: '' },
          { label: '负载轴每转指令脉冲', value: loadPulse.toFixed(0), unit: 'pulse/r' },
          { label: '指令单位', value: (360 / loadPulse).toFixed(4), unit: '°/脉冲' },
        ] };
      },
    },
    {
      id: 'heater', icon: 'kW', name: '电加热功率估算', desc: '按介质质量、比热容、温升、加热时间与效率，估算所需加热功率、建议配置功率与工作电流。',
      note: 'P = m×c×ΔT / (t×60×η)；c 为比热容（水约 4.186、油约 2.0、空气约 1.005 kJ/(kg·℃)），功率单位 kW；电流按电阻性负载估算（三相 I = P×1000/(√3×U)，单相 I = P×1000/U）。未计容器散热、温度变化与安全裕量，工程选型请按散热、防爆与厂家样本复核。',
      fields: [
        { key: 'm', label: '介质质量', unit: 'kg', value: 100, step: 1, min: 0 },
        { key: 'c', label: '比热容 c', unit: 'kJ/(kg·℃)', value: 4.186, step: 0.001, min: 0 },
        { key: 'dt', label: '温升 ΔT', unit: '℃', value: 40, step: 1, min: 0 },
        { key: 't', label: '加热时间', unit: 'min', value: 60, step: 1, min: 0 },
        { key: 'eff', label: '热效率 η', unit: '%', value: 85, step: 1, min: 1, max: 100 },
        { key: 'u', label: '电压', unit: 'V', value: 380, step: 10, min: 1 },
        { key: 'phase', label: '供电方式', type: 'select', value: 'three', options: [{ value: 'three', label: '三相 380V' }, { value: 'single', label: '单相 220V' }] },
      ],
      calc: function (v) {
        if (!(v.m > 0 && v.c > 0 && v.dt > 0 && v.t > 0 && v.eff > 0 && v.eff <= 100 && v.u > 0)) return null;
        var p = v.m * v.c * v.dt / (v.t * 60 * (v.eff / 100));
        var i = v.phase === 'three' ? p * 1000 / (Math.sqrt(3) * v.u) : p * 1000 / v.u;
        return { rows: [
          { label: '所需热量 m×c×ΔT', value: (v.m * v.c * v.dt).toFixed(0), unit: 'kJ' },
          { label: '所需有效功率', value: p.toFixed(2), unit: 'kW' },
          { label: '建议配置功率（×1.1）', value: (p * 1.1).toFixed(2), unit: 'kW' },
          { label: '工作电流（估算）', value: i.toFixed(1), unit: 'A' },
        ] };
      },
    },
  ];

  const TOOL_META = {
    'motor-current': { hot: true, caseText: '7.5 kW 三相异步电机、380 V、cosφ 0.85、效率 90%，估算额定电流约 15 A，可用来校核接触器、热继电器与导线截面。' },
    'cable': { hot: true, caseText: '负载 32 A、穿管敷设的铜芯线，按 0.8 折算需要约 40 A 载流量，表中最接近的是 6 mm²（约 38 A）→ 不够则升一档选 10 mm²，再核算压降。' },
    'voltage-drop': { hot: true, caseText: '三相 380 V、32 A、100 m、10 mm² 铜芯线：压降约 9.7 V（约 2.6%），末端约 370 V，可作为加大线径或调整配电位置的依据。' },
    'pf-comp': { hot: true, caseText: '有功 100 kW、功率因数从 0.8 提高到 0.95，估算需补偿约 42 kvar，可作为选择电容柜容量的初步参考。' },
    'analog': { hot: true, caseText: 'S7-1200 模拟量输入 12 mA、量程 0–100 ℃：原始值约 16589，对应工程量约 50 ℃，可用于校核程序里的量程换算。' },
    'motor-speed': { caseText: '50 Hz、4 极电机同步转速 1500 r/min；滑差 2% 时实际约 1470 r/min，变频后转速按频率近似成比例变化。' },
    'pulse': { caseText: '丝杆导程 5 mm、每转 10000 脉冲、减速比 1:1：脉冲当量 0.0005 mm/脉冲，走 100 mm 需要 200000 个脉冲。' },
    'ohm': { caseText: '24 V 直流回路、电阻 48 Ω：电流 0.5 A、功率 12 W，可选 24 V / 1 A 以上电源并留余量。' },
    'transformer': { caseText: '315 kVA 变压器带 200 kW、cosφ 0.85 的负载：视在功率约 235 kVA，负载率约 75%，接近长期运行的合理上限，需评估扩容。' },
    'motor-torque': { caseText: '4 kW 电机、额定转速 1440 r/min：额定转矩约 26.5 N·m，可用于校核减速机与联轴器的选型。' },
    'electricity': { caseText: '7.5 kW 设备每天运行 8 小时、电价 0.8 元/kWh：日耗电约 60 kWh，日电费约 48 元，可用于估算产线能耗成本。' },
    'breaker': { hot: true, caseText: '7.5 kW、380 V、cosφ 0.85、效率 90% 的电机：额定电流约 15 A；直接启动时断路器按 1.25×Ie 选 20 A 左右（D 型 / 电机保护型），接触器 AC-3 ≥ 15 A，热继电器整定约 15 A，铜芯线从 2.5 mm² 起算并复核压降。' },
    'cylinder': { hot: true, caseText: '缸径 40 mm、杆径 16 mm、气源 0.5 MPa、效率 85%：推出力约 534 N、拉回约 448 N；行程 100 mm、每分钟 10 次时耗气约 13.7 L/min（自由空气），可用来初选电磁阀与气管。' },
    'modbus-crc': { hot: true, caseText: '读取保持寄存器报文 01 03 00 00 00 0A：CRC16 为 0xCDC5，低字节在前得到 C5 CD，完整帧 01 03 00 00 00 0A C5 CD；串口调试或写 PLC 通讯程序时可用来核对校验结果。' },
    'pt100': { caseText: 'PT100 在 0℃ 为 100 Ω、100℃ 为 138.51 Ω；现场测得 138.5 Ω 时约为 100℃，可用来快速判断传感器、延伸线或模拟量模块采样是否正常。' },
    'encoder': { caseText: '17 位编码器（131072 pulse/r）、上位机每转 10000 脉冲、减速比 1:1：电子齿轮比为 131072:10000 = 8192:625，1 个指令脉冲对应负载轴 0.036°。' },
    'heater': { caseText: '100 kg 水从 20℃ 升到 60℃、60 分钟、效率 85%：所需有效功率约 5.5 kW，建议配置 6 kW 左右加热管，三相 380 V 电流约 8.3 A。' }
  };
  const TOOL_GUIDE = {
    'motor-current': {
      steps: [
        '看电机铭牌：找到额定功率 P（kW）、额定电压 U（V）、功率因数 cosφ（没标时先用 0.85）；效率 η 没标时先用 90%。',
        '把数值填进左侧输入框，单位保持 kW、V、%，不用自己换算（默认示例是一台 7.5 kW、380 V 电机）。',
        '看结果里的额定电流 I，拿它去核对接触器、热继电器和导线的额定电流。',
      ],
      tip: '结果只是额定工况估算，铭牌上有额定电流时以铭牌为准。直接启动电流约为额定的 6–7 倍；星三角、软启、变频启动需另外校核启动电流和保护整定。',
    },
    cable: {
      steps: [
        '先填负载电流（A）；不知道电流时，可以先用「三相电机额定电流」工具算出来。',
        '选导体材质（铜芯 / 铝芯）和敷设方式（明敷桥架 / 穿管暗敷）。',
        '看建议截面积与参考载流量；如果穿管、环境温度高或多根并列，应按现场情况再放大一档并核对压降。',
      ],
      tip: '表内是常用参考载流量，不是规范选型结果。实际工程要按现行规范、电缆厂家载流量表以及环境温度、敷设根数、压降和保护配合综合确定。',
    },
    'voltage-drop': {
      steps: [
        '填工作电流（A）和单程线长（m）：线长是配电箱到设备之间的一根线长度，不是来回两根线的总长。',
        '填导线截面积（mm²），选择铜 / 铝导体和单相 220V / 三相 380V。',
        '看压降比例：一般照明 / 控制回路建议不超过约 3%，动力线路可参考 5% 以内；超了就加大线径、缩短距离或调整供电位置。',
      ],
      tip: '公式按集中负载、忽略导线电抗来估算，适合快速判断。长距离、大电流、变频器或谐波较多时，应按设计手册或专业软件复核。',
    },
    'pf-comp': {
      steps: [
        '填有功功率 P（kW），看设备铭牌或电表的有功功率，不是变压器容量。',
        '填当前功率因数和目标功率因数（例如从 0.8 提高到 0.95），目标必须大于当前值。',
        '看估算的补偿容量 Qc（kvar），可用来初步选电容柜容量和分组。',
      ],
      tip: '只算总补偿容量，未考虑谐波、串联电抗率、分组投切与过补偿。现场有变频器、中频炉等谐波源时，电容柜要串联电抗器并由电气设计确定。',
    },
    'motor-speed': {
      steps: [
        '填电源频率：国内工频填 50 Hz；用变频器时填实际运行频率。',
        '选电机极数：看铭牌上的 2 极 / 4 极 / 6 极…；50 Hz 时 2 极同步约 3000、4 极约 1500 r/min。',
        '填额定滑差（异步电机常见 1–5%，不知道先用 2%），得到估算实际转速。',
      ],
      tip: '同步转速是理想值，实际转速总是略低。变频器改变频率时，同步转速和实际转速近似按频率成比例变化；极数由电机绕组决定，不能靠变频改变。',
    },
    analog: {
      steps: [
        '填变送器当前输出的电流值（4–20mA 之间的任意值，如 12mA）。',
        '选模块对应的原始值范围：S7-200 SMART 常见 5530–27648；如果模块手册写 4mA 对应 0，就选 0–27648；16 位 / 12 位模块按对应档选。',
        '填工程量下限和上限（如 0–100，对应 0–100℃ 或 0–10bar），再填单位（可留空）。',
        '看 PLC 原始值和对应工程量；如果电流小于 4mA 或大于 20mA，会提示超出正常范围。',
      ],
      tip: '工程量按 4–20mA 线性换算。实际编程时，TIA / STEP7 的 SCALE 指令量程要按模块手册填；模块断线或超量程时会进入诊断区，不一定等于 0。',
    },
    pulse: {
      steps: [
        '填丝杆导程（mm/r）：丝杆转一圈，滑台走多少毫米。',
        '填每转脉冲数：伺服按电子齿轮折算后的指令脉冲/转，步进按驱动器细分后的脉冲/转。',
        '填减速比（电机转几圈负载转 1 圈，直连填 1）和目标距离（mm），结果给出脉冲当量、每毫米脉冲数和需要发的脉冲总数。',
      ],
      tip: '脉冲数取整会带来很小误差；实际定位还要注意反向间隙、伺服刚性、加减速时间与原点回归方式。',
    },
    ohm: {
      steps: [
        '填电压 U（V）和电阻 R（Ω），例如 24V 电源带一个 48Ω 负载。',
        '看电流 I（A）与功率 P（W）；选择电阻功率或电源容量时建议留 1.5–2 倍余量。',
      ],
      tip: '公式 I=U/R、P=U×I=U²/R 只适合纯电阻或直流估算。交流电机、变压器等感性负载的电流不能用电阻直接算，要按阻抗和功率因数计算。',
    },
    transformer: {
      steps: [
        '在变压器铭牌上找额定容量（kVA），填到第一个输入框。',
        '填实际有功负载 P（kW）和负载的功率因数 cosφ（没有就用 0.85）。',
        '看当前视在功率、负载率和剩余容量；长期运行一般建议负载率控制在 80% 以内并留扩容余量。',
      ],
      tip: '视在功率 S = P / cosφ，负载率 = S / 容量 × 100%。未计谐波、冲击负载、环境温度与散热条件；接近或超过 80% 时应结合温升和扩容计划详细评估。',
    },
    'motor-torque': {
      steps: [
        '填电机额定功率（kW）和额定转速（r/min，铭牌上找；4 极电机约 1440 r/min）。',
        '看额定转矩 T（N·m），再和减速机、联轴器、丝杆或负载需要的转矩比较，通常留 1.5–2 倍安全系数。',
      ],
      tip: '公式 T = 9550 × P / n；同样功率下转速越低转矩越大。启动转矩、堵转转矩和冲击负载要另按电机特性与工况校核。',
    },
    electricity: {
      steps: [
        '填设备功率（kW）、每天运行小时数、每月或这批运行天数和电价（元/kWh）。',
        '看用电量和电费；多台设备可逐台算完再加总。',
      ],
      tip: '未计负载率、待机功耗、功率因数罚款和阶梯电价。设备不是一直满负荷时，建议按实际平均功率估算，或用功率表 / 智能插座实测。',
    },
    breaker: {
      steps: [
        '填电机铭牌上的额定功率、电压、功率因数和效率（没标时先用默认值）。',
        '选启动方式：直接启动、星三角启动或变频器启动，要按现场实际接线来选。',
        '看额定电流、启动电流，以及断路器、接触器、热继电器和铜芯线的建议值。',
      ],
      tip: '这是初选估算，不代替厂家选型：断路器优先选电机保护型（MPCB）或 D 型脱扣并按厂家范围整定；星三角只适用于额定运行为三角形接法的电机；导线还要按穿管、环境温度和压降复核。',
    },
    cylinder: {
      steps: [
        '填气缸缸径 D 和活塞杆径 d（mm，样本上标），再填气源压力（MPa，工厂常见 0.5MPa）、效率（一般 80–90%）、行程和每分钟动作次数。',
        '看推出 / 拉回理论出力（1 kgf ≈ 9.81 N），按负载率 50–70% 选缸径，不要按 100% 理论出力硬撑。',
        '看每次和每分钟耗气量（自由空气），用它初选电磁阀、气管和估算空压机余量。',
      ],
      tip: '出力 = 气压 × 活塞有效面积 × 效率；耗气量是自由空气估算，未计余隙、接管和泄漏。高速、重载或垂直安装还要考虑缓冲、速度控制与断气防坠。',
    },
    'modbus-crc': {
      steps: [
        '按「从站地址 + 功能码 + 数据…」填十六进制字节，不要填最后 2 个 CRC 字节。例如读保持寄存器填：01 03 00 00 00 0A。',
        '输入允许带空格、逗号、0x 前缀；点「带校验完整帧」结果即可看到最后追加的 2 个 CRC 字节。',
        '如果提示格式有误，检查是否每个字节都是两位十六进制、是否混入了非 0–9 / A–F 的字符。',
      ],
      tip: 'Modbus RTU 的 CRC 低字节先发送。CRC 只能验证数据是否传输正确，从站地址、功能码、寄存器地址和数量是否正确还要对照设备寄存器表核对。',
    },
    pt100: {
      steps: [
        '先选换算方向：知道温度选「温度 → 电阻」，现场量到电阻选「电阻 → 温度」。',
        '选择方向后只显示对应输入框：温度填 −200～850℃，电阻填约 18.52～390.48Ω。',
        '看换算结果；常用核对点：0℃ = 100Ω，100℃ = 138.51Ω，可用来判断传感器、延伸线或模拟量模块是否正常。',
      ],
      tip: '按 IEC 60751 标准公式计算。现场两线制会引入导线电阻误差（导线越长误差越大），优先用三线制 / 四线制；同时检查模块量程和接线组态是否匹配。',
    },
    encoder: {
      steps: [
        '填伺服编码器分辨率（如 17 位 = 131072 pulse/r，查电机 / 驱动器手册）。',
        '填上位机希望电机每转一圈发送多少指令脉冲（如 10000），以及电机到负载的减速比（直连填 1）。',
        '看电子齿轮比、负载轴每转所需指令脉冲和 1 个脉冲对应的角度；再按驱动器手册把分子 / 分母写入对应参数。',
      ],
      tip: '不同品牌对电子齿轮比的分子分母定义可能相反（有的写编码器/指令，有的写指令/编码器），设置前一定以驱动器手册为准。减速比按「电机转数 : 负载转数」填。',
    },
    heater: {
      steps: [
        '填被加热介质质量（kg）和比热容 c（水约 4.186、油约 2.0、空气约 1.005）、需要升高的温度 ΔT、加热时间和热效率（一般 80–90%）。',
        '填电压并选三相 / 单相；看所需热量、有效功率、建议配置功率和工作电流。',
        '按建议配置功率选电热管总功率，并按工作电流选接触器、断路器和导线。',
      ],
      tip: '未计容器散热、介质挥发和升温过程中的散热变化。水加热还要考虑承压、结垢、低水位保护；大功率电热管应分组控制并配漏电、超温保护。',
    },
  };

  TOOLS.forEach(function (t) {
    const m = TOOL_META[t.id];
    if (m) { t.hot = !!m.hot; t.caseText = m.caseText || ''; }
  });

  const TOOL_FAV_KEY = 'zhu-tool-favs';
  const TOOL_RECENT_KEY = 'zhu-tool-recent';
  function loadToolList(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(raw) ? raw.filter(function (x) { return typeof x === 'string' && TOOLS.some(function (t) { return t.id === x; }); }) : [];
    } catch (e) { return []; }
  }
  function saveToolList(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {} }
  let toolFavs = loadToolList(TOOL_FAV_KEY);
  let toolRecent = loadToolList(TOOL_RECENT_KEY);
  const toolView = { mode: 'all', q: '' };

  function renderToolBar() {
    const bar = $('#toolBar');
    if (!bar) return;
    const defs = [['all', '全部工具', TOOLS.length], ['fav', '我的收藏', toolFavs.length], ['recent', '最近使用', toolRecent.length]];
    bar.innerHTML = defs.map(function (d) {
      const disabled = d[0] !== 'all' && d[2] === 0;
      return '<button class="tool-tab' + (toolView.mode === d[0] ? ' is-on' : '') + '" type="button" role="tab" aria-selected="' + (toolView.mode === d[0]) + '" data-tool-mode="' + d[0] + '"' + (disabled ? ' disabled' : '') + '>' +
        esc(d[1]) + ' <em>' + d[2] + '</em></button>';
    }).join('');
  }
  function renderToolGrid() {
    const grid = $('#toolGrid');
    if (!grid) return;
    let list = TOOLS.slice();
    if (toolView.mode === 'fav') list = toolFavs.map(function (id) { return TOOLS.find(function (t) { return t.id === id; }); }).filter(Boolean);
    else if (toolView.mode === 'recent') list = toolRecent.map(function (id) { return TOOLS.find(function (t) { return t.id === id; }); }).filter(Boolean);
    const q = String(toolView.q || '').trim().toLowerCase();
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      list = list.filter(function (t) {
        const hay = (t.name + ' ' + t.desc + ' ' + (t.kw || '') + ' ' + t.id).toLowerCase();
        return terms.every(function (term) { return hay.indexOf(term) >= 0; });
      });
    }
    if (!list.length) {
      let msg;
      if (q) msg = '没有找到匹配「' + esc(toolView.q.trim()) + '」的工具，换个关键词，或切回「全部工具」。';
      else if (toolView.mode === 'fav') msg = '还没有收藏工具。打开任意工具后点「收藏工具」，常用工具就会排在这里。';
      else msg = '还没有最近使用记录，打开任意工具后会自动记在这里。';
      grid.innerHTML = '<p class="tool-empty">' + msg + '</p>';
      return;
    }
    grid.innerHTML = list.map(function (t) {
      return '<button class="tool-card' + (t.hot ? ' is-hot' : '') + '" type="button" data-tool="' + t.id + '">' +
        (t.hot ? '<span class="tool-hot">热门</span>' : '') +
        (toolFavs.indexOf(t.id) >= 0 ? '<span class="tool-star" aria-label="已收藏">★</span>' : '') +
        '<span class="tool-icon" aria-hidden="true">' + t.icon + '</span><b>' + esc(t.name) + '</b>' +
        '<span>' + esc(t.desc) + '</span><em>打开工具 →</em></button>';
    }).join('');
  }
  const toolBar = $('#toolBar');
  if (toolBar) toolBar.addEventListener('click', function (e) {
    const b = e.target.closest('[data-tool-mode]');
    if (!b || b.disabled) return;
    toolView.mode = b.getAttribute('data-tool-mode');
    renderToolBar();
    renderToolGrid();
  });
  const toolSearchEl = $('#toolSearch');
  const toolSearchClear = $('#toolSearchClear');
  function syncToolSearchClear() { if (toolSearchClear) toolSearchClear.hidden = !(toolSearchEl && toolSearchEl.value); }
  if (toolSearchEl) {
    toolSearchEl.addEventListener('input', function () {
      syncToolSearchClear();
      toolView.q = toolSearchEl.value;
      renderToolGrid();
    });
  }
  if (toolSearchClear) toolSearchClear.addEventListener('click', function () {
    if (!toolSearchEl) return;
    toolSearchEl.value = '';
    toolView.q = '';
    syncToolSearchClear();
    renderToolGrid();
    toolSearchEl.focus();
  });
  renderToolBar();
  renderToolGrid();

  let currentTool = null;
  let currentResultText = '';
  function fieldHTML(f) {
    const id = 'tf-' + f.key;
    const unitLabel = f.unit ? ' <span style="color:var(--dim)">(' + esc(f.unit) + ')</span>' : '';
    let input;
    if (f.type === 'select') {
      input = '<select id="' + id + '" data-key="' + f.key + '">' + f.options.map(function (o) {
        return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(f.value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
      }).join('') + '</select>';
    } else {
      const type = f.type === 'text' ? 'text' : 'number';
      input = '<input id="' + id + '" data-key="' + f.key + '" type="' + type + '" value="' + esc(f.value) + '"' +
        (type === 'number' ? ' inputmode="decimal"' : '') +
        (f.step != null ? ' step="' + esc(f.step) + '"' : '') +
        (f.min != null ? ' min="' + esc(f.min) + '"' : '') +
        (f.max != null ? ' max="' + esc(f.max) + '"' : '') +
        (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + '>';
    }
    return '<div class="field" data-field="' + esc(f.key) + '"><label for="' + id + '">' + esc(f.label) + unitLabel + '</label>' +
      '<div class="inp-wrap">' + input + (f.unit && f.type !== 'select' ? '<span class="unit">' + esc(f.unit) + '</span>' : '') + '</div></div>';
  }

  function readField(f) {
    const el = document.getElementById('tf-' + f.key);
    if (!el) return f.value;
    if (f.type === 'select' || f.type === 'text') return el.value;
    return el.value === '' ? NaN : Number(el.value);
  }

  function updateTool() {
    if (!currentTool) return;
    const vals = {};
    currentTool.fields.forEach(function (f) { vals[f.key] = readField(f); });
    // 按条件显示 / 隐藏输入项（例如 PT100 选择温度→电阻时只显示温度输入）
    currentTool.fields.forEach(function (f) {
      if (!f.showIf) return;
      const wrap = document.querySelector('#toolFields .field[data-field="' + f.key + '"]');
      if (wrap) wrap.hidden = !f.showIf(vals);
    });
    let out = null;
    try { out = currentTool.calc(vals); } catch (e) { out = null; }
    const box = $('#toolResult');
    if (!out) {
      currentResultText = '';
      box.innerHTML = '<div class="result-empty">请输入有效的数值</div>';
      return;
    }
    currentResultText = out.rows.map(function (r) {
      return r.label + '：' + r.value + (r.unit ? ' ' + r.unit : '');
    }).join('\n') + (out.warning ? '\n注意：' + out.warning : '');
    box.innerHTML = out.rows.map(function (r) {
      return '<div class="result-row"><span class="label">' + esc(r.label) + '</span>' +
        '<span class="value">' + esc(r.value) + (r.unit ? ' <small>' + esc(r.unit) + '</small>' : '') + '</span></div>';
    }).join('') + (out.warning ? '<div class="result-warning">' + esc(out.warning) + '</div>' : '');
  }

  function renderToolExplain(t) {
    const box = $('#toolExplain');
    if (!box) return;
    const g = (TOOL_GUIDE && TOOL_GUIDE[t.id]) || {};
    const steps = Array.isArray(g.steps) ? g.steps : [];
    const paramText = t.fields.map(function (f) {
      if (f.type === 'select') return esc(f.label) + '：可选 ' + f.options.map(function (o) { return esc(o.label); }).join(' / ') + '（默认 ' + esc(f.value) + '）';
      const range = (f.min != null ? '，范围 ≥ ' + f.min : '') + (f.max != null ? '，≤ ' + f.max : '');
      return esc(f.label) + (f.unit ? '（' + esc(f.unit) + '）' : '') + '：数值' + range + (f.placeholder ? '，' + esc(f.placeholder) : '');
    }).join('；');
    box.innerHTML =
      (steps.length ? '<div class="te-block te-how"><b>怎么用（照着填就能算）</b><ol class="te-steps">' + steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' : '') +
      (g.tip ? '<div class="te-block"><b>结果怎么理解 · 注意事项</b><p>' + esc(g.tip) + '</p></div>' : '') +
      (t.caseText ? '<div class="te-block"><b>实际应用案例</b><p>' + esc(t.caseText) + '</p></div>' : '') +
      '<div class="te-block"><b>参数说明（每个输入框怎么填）</b><p>' + paramText + '。不知道填什么时先用默认示例算一遍，再替换成铭牌 / 图纸 / 手册上的数。</p></div>';
  }
  function syncToolFavBtn() {
    const btn = $('#toolFav');
    if (!btn || !currentTool) return;
    const on = toolFavs.indexOf(currentTool.id) >= 0;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '★ 已收藏' : '☆ 收藏工具';
  }
  function openTool(id) {
    const t = TOOLS.find(function (x) { return x.id === id; });
    if (!t) return;
    currentTool = t;
    toolRecent = [t.id].concat(toolRecent.filter(function (x) { return x !== t.id; })).slice(0, 6);
    saveToolList(TOOL_RECENT_KEY, toolRecent);
    if (toolView.mode === 'recent' || toolView.mode === 'fav') { /* keep current view, refresh counts */ }
    renderToolBar();
    renderToolGrid();
    $('#toolIcon').textContent = t.icon;
    $('#toolTitle').textContent = t.name;
    $('#toolDesc').textContent = t.desc;
    $('#toolNote').textContent = t.note ? ('公式与适用条件：' + t.note) : '';
    renderToolExplain(t);
    syncToolFavBtn();
    $('#toolFields').innerHTML = t.fields.map(fieldHTML).join('');
    updateTool();
    rememberFocus();
    const modal = $('#toolModal');
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    $('#toolClose').focus();
  }
  const toolFavBtn = $('#toolFav');
  if (toolFavBtn) toolFavBtn.addEventListener('click', function () {
    if (!currentTool) return;
    const id = currentTool.id;
    if (toolFavs.indexOf(id) >= 0) toolFavs = toolFavs.filter(function (x) { return x !== id; });
    else toolFavs = [id].concat(toolFavs).slice(0, 12);
    saveToolList(TOOL_FAV_KEY, toolFavs);
    syncToolFavBtn();
    renderToolBar();
    renderToolGrid();
    toast(toolFavs.indexOf(id) >= 0 ? '已收藏：' + currentTool.name : '已取消收藏');
  });
  function closeTool() {
    $('#toolModal').hidden = true;
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
    currentTool = null;
    if (!anyModalOpen()) restoreFocus();
  }
  $('#toolGrid').addEventListener('click', function (e) {
    const b = e.target.closest('[data-tool]');
    if (b) openTool(b.dataset.tool);
  });
  $('#toolFields').addEventListener('input', updateTool);
  $('#toolFields').addEventListener('change', updateTool);
  $('#toolClose').addEventListener('click', closeTool);
  $('#toolReset').addEventListener('click', function () {
    if (!currentTool) return;
    $('#toolFields').innerHTML = currentTool.fields.map(fieldHTML).join('');
    updateTool();
  });
  $('#toolCopy').addEventListener('click', async function () {
    if (!currentTool) return;
    const ok = await copyText(currentTool.name + '\n' + (currentResultText || '（暂无结果）'));
    toast(ok ? '已复制计算结果' : '复制失败，请手动复制');
  });
  $('#toolModal').addEventListener('click', function (e) { if (e.target === $('#toolModal')) closeTool(); });

  // ---------- 手机底部「工作台」入口弹窗 ----------
  function openDeskModal() {
    const modal = $('#deskModal');
    if (!modal) return;
    rememberFocus();
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    $('#deskClose').focus();
  }
  function closeDeskModal() {
    const modal = $('#deskModal');
    if (!modal) return;
    modal.hidden = true;
    if (!anyModalOpen()) {
      document.body.classList.remove('no-scroll');
      restoreFocus();
    }
  }
  const dockDesks = $('#dockDesks');
  if (dockDesks) dockDesks.addEventListener('click', openDeskModal);
  if ($('#deskClose')) $('#deskClose').addEventListener('click', closeDeskModal);
  if ($('#deskModal')) $('#deskModal').addEventListener('click', function (e) { if (e.target === $('#deskModal')) closeDeskModal(); });

  // ---------- 我的学习档案（把本机各模块进度汇总到一处；为后续视频课程预留） ----------
  const ARCHIVE_TRAINING = [
    { id: 'tech', name: '非标设备电气技术培训', pages: 54 },
    { id: 'parts', name: '标准配件精讲', pages: 109 },
    { id: 'scanner', name: '自动扫码枪教程', pages: 29 },
    { id: 'elec', name: '电气技术培训', pages: 62 },
    { id: 'cases', name: '28 款调试案例', pages: 894 }
  ];
  function readLS(key, fb) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fb : v; } catch (e) { return fb; }
  }
  function lsCount(key) {
    const v = readLS(key, []);
    return Array.isArray(v) ? v.filter(function (x) { return x !== null && x !== undefined && x !== '' && x !== false; }).length : 0;
  }
  function pctOf(n, total) { if (!(total > 0) || !(n > 0)) return 0; return Math.max(1, Math.min(100, Math.round(n / total * 100))); }
  function archiveItems() {
    const out = [];
    /* 培训课件 */
    const seen = readLS('zhu-training-seen', {});
    const pos = readLS('zhu-training-pos', {});
    let seenTotal = 0, seenCourses = 0;
    ARCHIVE_TRAINING.forEach(function (c) {
      const m = seen && seen[c.id];
      let n = 0;
      if (m && typeof m === 'object') Object.keys(m).forEach(function (k) { const v = parseInt(k, 10); if (v >= 1 && v <= c.pages && m[k]) n++; });
      seenTotal += n;
      if (n > 0) seenCourses++;
    });
    const last = ARCHIVE_TRAINING.filter(function (c) { return c.id === pos._last; })[0] || null;
    let lastPage = last ? parseInt(pos[last.id], 10) || 1 : 1;
    if (last && lastPage > last.pages) lastPage = last.pages;
    out.push({
      kicker: '培训课件 · 5 门 1,148 页',
      title: last ? last.name + ' · 第 ' + lastPage + ' 页' : '还没开始看课件',
      pct: pctOf(seenTotal, 1148), href: last ? 'training.html#' + last.id + '-' + lastPage : 'training.html',
      meta: seenTotal ? '已看 ' + seenCourses + ' 门 · ' + seenTotal + ' 页' : '共 5 门课，可逐页看', action: seenTotal ? '继续看 →' : '去翻课件 →'
    });
    /* 学习路线（与 learn.html 共用 zhu-learn-progress） */
    const doneMap = readLS(LEARN_STORE, {});
    const stepTotal = ROUTES.reduce(function (a, r) { return a + r.steps.length; }, 0);
    let learnDone = 0;
    ROUTES.forEach(function (r) { r.steps.forEach(function (id) { if (doneMap && doneMap[id]) learnDone++; }); });
    out.push({
      kicker: '学习路线 · 3 条', title: learnDone ? '已完成 ' + learnDone + ' / ' + stepTotal + ' 步' : '三条路线还没开始',
      pct: pctOf(learnDone, stepTotal), href: 'learn.html', meta: learnDone ? '按顺序继续走' : '电工 / PLC / 数控排故', action: learnDone ? '继续学 →' : '去看路线 →'
    });
    /* 面试题库 / 电气名词 */
    const qi = lsCount('zhu-plc-known');
    out.push({ kicker: 'PLC 面试题库 · 300 题', title: qi ? '已掌握 ' + qi + ' 题' : '还没标记已掌握', pct: pctOf(qi, 300), href: 'plc-interview.html', meta: '共 300 题，含答案与解析', action: qi ? '继续刷题 →' : '去刷题 →' });
    const et = lsCount('zhu-et-known');
    out.push({ kicker: '电气名词 · 105 条', title: et ? '已掌握 ' + et + ' 条' : '还没标记已掌握', pct: pctOf(et, 105), href: 'electrical-terms.html', meta: '六类常用电气名词', action: et ? '继续看 →' : '去查名词 →' });
    /* 双语阅读 / 六关路线 / 架线调试 */
    const rd = lsCount('zhu-reading-done');
    out.push({ kicker: '英语双语阅读 · 60 篇', title: rd ? '已读完 ' + rd + ' 篇' : '还没读课文', pct: pctOf(rd, 60), href: 'english-reading.html', meta: '逐句对照，可点句朗读', action: rd ? '接着读 →' : '去读一篇 →' });
    const cr = lsCount('zhu-course-done');
    out.push({ kicker: '六关学习路线 · 146 小节', title: cr ? '已完成 ' + cr + ' 小节' : '还没开始', pct: pctOf(cr, 146), href: 'course-route.html', meta: '6 关 · 34 课时', action: cr ? '继续学 →' : '看路线 →' });
    const cm = lsCount('zhu-cm-done');
    out.push({ kicker: '设备架线调试 · 11 步', title: cm ? '已完成 ' + cm + ' / 11 步' : '还没开始', pct: pctOf(cm, 11), href: 'commissioning.html', meta: '现场调试可逐项打勾', action: cm ? '继续看 →' : '看流程 →' });
    /* 视频课程（筹备中）：先记录意向登记，上线后接课程进度 */
    const intent = lsCount('zhu-course-intent');
    out.push({ kicker: '视频课程 · 筹备中', title: intent ? '已登记 ' + intent + ' 门课的开课提醒' : '6 门课正在筹备', pct: pctOf(intent, 6), href: 'courses.html', meta: intent ? '开课后进度记在这里' : '先看课程计划与大纲', action: '看课程计划 →' });
    /* 工具收藏 */
    const tf = lsCount('zhu-tool-favs');
    out.push({ kicker: '电气工具箱 · 17 个', title: tf ? '收藏了 ' + tf + ' 个常用工具' : '还没收藏工具', pct: pctOf(tf, 17), href: 'index.html#tools', meta: '收藏的工具会排在前面', action: tf ? '去工具箱 →' : '去挑工具 →' });
    return out;
  }
  function renderArchive() {
    const grid = $('#archiveGrid');
    if (!grid) return;
    grid.innerHTML = archiveItems().map(function (it) {
      return '<a class="ar-item" href="' + it.href + '">' +
        '<span class="ar-kicker">' + esc(it.kicker) + '</span>' +
        '<b>' + esc(it.title) + '</b>' +
        '<span class="ar-bar" aria-hidden="true"><i style="width:' + it.pct + '%"></i></span>' +
        '<span class="ar-meta"><span>' + esc(it.meta) + '</span><em>' + esc(it.action) + '</em></span>' +
        '</a>';
    }).join('');
  }
  function openArchive() {
    const modal = $('#archiveModal');
    if (!modal) return;
    renderArchive();
    rememberFocus();
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    const c = $('#archiveClose');
    if (c) { try { c.focus(); } catch (e) {} }
  }
  function closeArchive() {
    const modal = $('#archiveModal');
    if (!modal) return;
    modal.hidden = true;
    if (!anyModalOpen()) {
      document.body.classList.remove('no-scroll');
      restoreFocus();
    }
  }
  const PROGRESS_KEYS = ['zhu-learn-progress', 'zhu-training-seen', 'zhu-training-pos', 'zhu-plc-known', 'zhu-et-known', 'zhu-reading-done', 'zhu-course-done', 'zhu-cm-done', 'zhu-course-intent', 'zhu-tool-favs', 'zhu-favs', 'zhu-tool-recent', 'zhu-skills-installed'];
  function exportArchive() {
    const data = {};
    PROGRESS_KEYS.forEach(function (k) {
      const v = readLS(k, null);
      if (v !== null && typeof v === 'object') data[k] = v;
    });
    const payload = { app: 'zhutongxue-gongkong-note', version: 1, exportedAt: new Date().toISOString(), data: data };
    try {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date();
      const stamp = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
      a.href = url;
      a.download = '工控笔记-学习进度-' + stamp + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      toast('已导出进度备份，换设备时导入即可');
    } catch (e) {
      toast('当前浏览器不支持导出，请换用 Chrome / Edge 再试');
    }
  }
  function importArchiveFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const obj = JSON.parse(String(reader.result || ''));
        if (!obj || obj.app !== 'zhutongxue-gongkong-note' || !obj.data || typeof obj.data !== 'object') throw new Error('bad');
        let n = 0;
        PROGRESS_KEYS.forEach(function (k) {
          if (!Object.prototype.hasOwnProperty.call(obj.data, k)) return;
          const v = obj.data[k];
          if (v === null || typeof v !== 'object') return;
          localStorage.setItem(k, JSON.stringify(v));
          n++;
        });
        if (!n) throw new Error('empty');
        renderArchive();
        renderRoutes();
        toast('已导入进度备份（' + n + ' 项）');
      } catch (e) {
        toast('备份文件格式不对，没有导入');
      }
    };
    reader.onerror = function () { toast('读取备份文件失败，请再试一次'); };
    reader.readAsText(file);
  }
  if ($('#archiveBtn')) $('#archiveBtn').addEventListener('click', openArchive);
  if ($('#archiveClose')) $('#archiveClose').addEventListener('click', closeArchive);
  if ($('#archiveExport')) $('#archiveExport').addEventListener('click', exportArchive);
  if ($('#archiveImport') && $('#archiveImportFile')) {
    $('#archiveImport').addEventListener('click', function () { $('#archiveImportFile').click(); });
    $('#archiveImportFile').addEventListener('change', function () {
      const f = this.files && this.files[0];
      importArchiveFile(f);
      this.value = '';
    });
  }
  if ($('#archiveModal')) $('#archiveModal').addEventListener('click', function (e) { if (e.target === $('#archiveModal')) closeArchive(); });
  window.addEventListener('pageshow', function () { if ($('#archiveModal') && !$('#archiveModal').hidden) renderArchive(); });
  window.addEventListener('storage', function () { if ($('#archiveModal') && !$('#archiveModal').hidden) renderArchive(); });

  // ---------- 二维码大图弹窗 ----------
  function openQrModal(src, name, copy) {
    if (!src) return;
    $('#qrImg').src = src;
    $('#qrImg').alt = (name || '微信公众号') + '二维码';
    const isWechat = name === '微信公众号';
    const isChannels = name === '微信视频号';
    $('#qrTitle').textContent = (name || '微信公众号') + ' · 二维码';
    $('#qrDesc').textContent = isWechat ? '微信扫一扫，或长按识别二维码关注公众号' : isChannels ? '用微信扫一扫二维码，关注视频号' : '用手机或微信扫一扫，点击下方卡片可直接打开主页';
    $('#qrCopy').textContent = isWechat ? '复制公众号名称' : '复制账号名称';
    $('#qrCopy').dataset.copy = copy || '朱同学的工控笔记';
    rememberFocus();
    $('#qrModal').hidden = false;
    document.body.classList.add('no-scroll');
    $('#qrClose').focus();
  }
  function closeQrModal() {
    $('#qrModal').hidden = true;
    if (!anyModalOpen()) {
      document.body.classList.remove('no-scroll');
      restoreFocus();
    }
  }
  document.addEventListener('click', function (e) {
    const b = e.target.closest('[data-qr]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    openQrModal(b.dataset.qr, b.dataset.qrName || '微信公众号', b.dataset.qrCopy);
  });
  $('#qrClose').addEventListener('click', closeQrModal);
  $('#qrModal').addEventListener('click', function (e) { if (e.target === $('#qrModal')) closeQrModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#cmdk') && !$('#cmdk').hidden) { closePalette(); return; }
    if (!$('#qrModal').hidden) { closeQrModal(); return; }
    if (!$('#toolModal').hidden) { closeTool(); return; }
    if (!$('#deskModal').hidden) { closeDeskModal(); return; }
    if ($('#archiveModal') && !$('#archiveModal').hidden) { closeArchive(); return; }
    if ($('#mottoModal') && !$('#mottoModal').hidden && closeMottoModal) closeMottoModal();
  });

  // ---------- 公众号 ----------
  const wechat = accounts.find(function (a) { return a.id === 'wechat'; }) || { name: '微信公众号', copy: '朱同学的工控笔记' };
  $('#wechatCard').innerHTML =
    '<div class="wechat-mark"><img src="' + PLATFORM_ICONS.wechat + '" alt="" width="34" height="34"></div>' +
    '<div class="wechat-copy"><h3>微信公众号 · ' + esc(profile.name || '朱同学的工控笔记') + '</h3>' +
    '<p>微信扫一扫二维码，或在微信里搜索「' + esc(wechat.copy || '朱同学的工控笔记') + '」关注公众号。视频里讲过的内容会整理成能反复查阅的图文，已汇总在下方「视频与图文」板块，可按「公众号」筛选查看。</p>' +
    '<div class="wechat-actions"><button class="btn" type="button" data-copy="' + esc(wechat.copy || '朱同学的工控笔记') + '">复制公众号名称</button>' +
    '<span class="muted">微信扫一扫 / 搜索同名公众号</span></div></div>' +
    '<button type="button" class="wechat-qr" data-qr="assets/wechat-qr.jpg" data-qr-name="微信公众号" data-qr-copy="朱同学的工控笔记" aria-label="查看公众号二维码大图"><img src="assets/wechat-qr.jpg" alt="朱同学的工控笔记微信公众号二维码" width="258" height="258" loading="lazy" decoding="async"><span>微信扫一扫关注</span></button>';

  // ---------- 今日名言：每天首次打开主页弹出一条轻提示（不阻断浏览，自动收起） ----------
  (function initDailyMotto() {
    const modal = $('#mottoModal');
    const textEl = $('#mottoText');
    const srcEl = $('#mottoSrc');
    const dateEl = $('#mottoDate');
    const QD = window.DAILY_QUOTES || {};
    const list = Array.isArray(QD.quotes) ? QD.quotes.filter(function (q) { return q && q.t; }) : [];
    if (!modal || !textEl || !list.length) return;
    const names = QD.books || {};
    const SEEN_KEY = 'zhu-motto-seen';
    const SHOW_MS = 9000;
    let hideTimer = null;
    let lastFocus = null;
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function todayKey() {
      const d = new Date();
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }
    function dayIndex() {
      const d = new Date();
      return (d.getFullYear() * 400 + (d.getMonth() + 1) * 31 + d.getDate()) % list.length;
    }
    let cur = dayIndex();
    function renderMotto() {
      const q = list[cur];
      if (!q) return;
      const d = new Date();
      const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
      dateEl.textContent = d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' · 周' + week;
      textEl.textContent = q.t;
      const book = names[q.b] || '';
      srcEl.textContent = book ? '—— 《' + book + '》' : '';
    }
    function markSeen() {
      try { localStorage.setItem(SEEN_KEY, todayKey()); } catch (e) {}
    }
    function clearHideTimer() { if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; } }
    function scheduleHide(ms) {
      clearHideTimer();
      hideTimer = setTimeout(function () { closeMotto(); }, ms || SHOW_MS);
    }
    function openMotto(opts) {
      opts = opts || {};
      if (!opts.keepQuote) cur = dayIndex();
      renderMotto();
      if (opts.remember) lastFocus = document.activeElement;
      modal.hidden = false;
      markSeen();
      scheduleHide(opts.duration || SHOW_MS);
    }
    function closeMotto() {
      if (modal.hidden) return;
      modal.hidden = true;
      clearHideTimer();
      markSeen();
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      lastFocus = null;
    }
    openMottoModal = function () { openMotto({ remember: true }); };
    closeMottoModal = closeMotto;
    $('#mottoClose').addEventListener('click', closeMotto);
    $('#mottoNext').addEventListener('click', function () {
      cur = (cur + 1) % list.length;
      renderMotto();
      scheduleHide(SHOW_MS);
    });
    $('#mottoCopy').addEventListener('click', async function () {
      const q = list[cur];
      if (!q) return;
      const book = names[q.b] || '';
      const ok = await copyText(q.t + (book ? ' ——《' + book + '》' : ''));
      toast(ok ? '已复制这句名言' : '复制失败，请手动选择文字');
    });
    // 鼠标移入或键盘焦点进入时暂停倒计时，移出后 3.5 秒收起
    modal.addEventListener('mouseenter', clearHideTimer);
    modal.addEventListener('mouseleave', function () { if (!modal.hidden) scheduleHide(3500); });
    modal.addEventListener('focusin', clearHideTimer);
    modal.addEventListener('focusout', function () { if (!modal.hidden) scheduleHide(3500); });
    let seen = '';
    try { seen = localStorage.getItem(SEEN_KEY) || ''; } catch (e) {}
    if (seen !== todayKey()) setTimeout(function () { if (modal.hidden) openMotto(); }, 550);
  })();

  // ---------- 每日一摘（数据来自 books/content.js 的 quotes，见 quotes.js） ----------
  (function initDailyQuote() {
    const host = $('#dailyQuote');
    const QD = window.DAILY_QUOTES || {};
    const list = Array.isArray(QD.quotes) ? QD.quotes.filter(function (q) { return q && q.t; }) : [];
    if (!host || !list.length) return;
    const names = QD.books || {};
    function dayIndex() {
      const d = new Date();
      return (d.getFullYear() * 400 + (d.getMonth() + 1) * 31 + d.getDate()) % list.length;
    }
    let cur = dayIndex();
    function render() {
      const q = list[cur];
      if (!q) return;
      const book = names[q.b] || '';
      host.innerHTML =
        '<div class="dq-main">' +
        '<div class="dq-head"><span class="dq-tag">今日一摘</span><span class="dq-en">每天一句</span></div>' +
        '<blockquote class="dq-text">' + esc(q.t) + '</blockquote>' +
        '<div class="dq-src">— 《' + esc(book) + '》</div>' +
        '</div>' +
        '<div class="dq-actions">' +
        '<a class="btn primary" href="books/index.html#/books/' + encodeURIComponent(q.b) + '">去读这本书 →</a>' +
        '<button class="btn" type="button" data-dq="motto">今日名言</button>' +
        '<button class="btn" type="button" data-dq="next">换一句</button>' +
        '<button class="btn" type="button" data-dq="copy">复制</button>' +
        '</div>';
    }
    host.addEventListener('click', async function (e) {
      const b = e.target.closest('[data-dq]');
      if (!b) return;
      const q = list[cur];
      if (b.dataset.dq === 'next') {
        let next = cur;
        while (next === cur && list.length > 1) next = Math.floor(Math.random() * list.length);
        cur = next;
        render();
        const btn = host.querySelector('[data-dq="next"]');
        if (btn) { try { btn.focus({ preventScroll: true }); } catch (err) {} }
        return;
      }
      if (b.dataset.dq === 'motto') {
        if (openMottoModal) openMottoModal();
        return;
      }
      if (b.dataset.dq === 'copy') {
        const ok = await copyText(q.t + ' ——《' + (names[q.b] || '') + '》');
        toast(ok ? '已复制这句摘录' : '复制失败，请手动选择文字');
      }
    });
    render();
  })();

  // ---------- 命令面板（全站搜索 / 快速跳转） ----------
  const cmdk = $('#cmdk');
  const cmdkInput = $('#cmdkInput');
  const cmdkList = $('#cmdkList');
  const cmdkState = { items: [], active: 0 };
  let cmdkReturnFocus = null;

  const PALETTE_PAGES = [
    { type: 'section', id: 'accounts', icon: '◎', title: '全平台直达', sub: 'B站 / 抖音 / 小红书 / 公众号 / 视频号二维码与入口', kind: '板块', hay: '账号 二维码 关注 平台 b站 抖音 小红书 公众号 视频号 粉丝 social'.toLowerCase() },
    { type: 'section', id: 'start', icon: '▸', title: '从哪里开始看', sub: '按问题筛选：PLC、电工、数控、变频器、EPLAN、资料', kind: '板块', hay: '学习路径 入门 开始 新手 方向'.toLowerCase() },
    { type: 'section', id: 'videos', icon: '▶', title: '视频与图文', sub: '全部视频与公众号图文，可按平台筛选和搜索', kind: '板块', hay: '视频 图文 作品 合集 b站 抖音 小红书 公众号'.toLowerCase() },
    { type: 'section', id: 'tools', icon: '⚡', title: '电气工具库', sub: '电机选型、载流量、压降、无功补偿、4–20mA、气缸、CRC、PT100 等 17 个工具', kind: '板块', hay: '工具 计算 电气 电机 电缆 载流量 压降 补偿 模拟量 脉冲 欧姆 变压器 转矩 电费 断路器 接触器 热继电器 气缸 耗气量 modbus crc pt100 温度 电阻 电子齿轮比 伺服 加热 功率'.toLowerCase() },
    { type: 'section', id: 'columns', icon: '▤', title: '专题专栏', sub: '英语词汇库、数控维修工具与视频课程', kind: '板块', hay: '专栏 英语 数控 课程'.toLowerCase() },
    { type: 'section', id: 'garden', icon: '❖', title: '个人园地', sub: '书籍分享、高性价比人生、戒色资料库', kind: '板块', hay: '园地 书籍 人生 资料 工作台'.toLowerCase() },
    { type: 'section', id: 'about', icon: '☺', title: '关于 & 常见问题', sub: '作者简介、合作方式与常见疑问', kind: '板块', hay: '关于 简介 合作 faq 常见问题 联系'.toLowerCase() },
    { type: 'link', href: 'training.html', icon: '🎓', title: '非标设备培训课件', sub: '5 门课 1,148 页：电气技术 / 标准配件选型 / 扫码枪调试 / 低压电器 / 28 款调试案例 · 逐页翻、可搜索、记进度', kind: '页面', hay: '培训 课件 非标设备 电气技术 标准件 配件 选型 扫码枪 扫码器 传感器 气缸 丝杆 线轨 伺服 减速机 分割器 调试 案例 电气控制 plc 低压电器 接触器 继电器 熔断器'.toLowerCase() },
    { type: 'link', href: 'skills.html', icon: '⚙', title: '工控自动化 Skill 列表', sub: '17 条工具与技能：EPLAN / TIA / 威纶通 / 昆仑通态 / 三菱 / AutoCAD · 输入输出、提示词、安装自检与换机清单', kind: '页面', hay: 'skill 技能 工具链 eplan tia 博途 威纶通 昆仑通态 三菱 gxworks autocad 安装 换机 提示词 mcp opensource 仓库'.toLowerCase() },
    { type: 'link', href: 'search.html', icon: '⌕', title: '全站搜索', sub: '按分类搜视频、图文、工具、面试题库、电气名词、英语词汇、学习路线与专栏', kind: '页面', hay: '搜索 全站 查找 search 找 题库 词汇 资料'.toLowerCase() },
    { type: 'link', href: 'courses.html', icon: '▷', title: '视频课程', sub: '6 门规划课程：电工基础、西门子 PLC 基础、PLC 实战、变频器伺服、故障排查、数控维修 · 筹备中', kind: '页面', hay: '课程 视频课 系统课 plc 数控 排故 开课 学习 意向 登记'.toLowerCase() },
    { type: 'link', href: 'english.html', icon: 'EN', title: '工控电气英语词汇库', sub: '14 个分类、1,238 个词条，支持发音与导出', kind: '页面', hay: '英语 词汇 单词 english 翻译'.toLowerCase() },
    { type: 'link', href: 'english-reading.html', icon: '读', title: '英语双语阅读 · 60 篇课文', sub: '60 篇课文、607 句英汉逐句对照：点句发音、遮中文自测、搜句子、记进度', kind: '页面', hay: '英语 阅读 课文 双语 课文精读 朗读 翻译 english reading'.toLowerCase() },
    { type: 'link', href: 'cnc.html', icon: 'CN', title: '数控维修调试小工具', sub: '840D / 828D / ONE 报警、M 代码与资料入口', kind: '页面', hay: '数控 840d 828d one 报警 m代码 维修 调试 cnc'.toLowerCase() },
    { type: 'link', href: 'garden.html', icon: '❖', title: '个人园地（完整页）', sub: '三个离线工作台的完整入口', kind: '页面', hay: '园地 书籍 人生 资料 工作台'.toLowerCase() },
    { type: 'link', href: 'updates.html', icon: '↻', title: '更新动态', sub: '最新视频、图文与课程进展，支持 RSS 订阅', kind: '页面', hay: '更新 动态 rss 订阅 feed 最近 发布'.toLowerCase() },
    { type: 'link', href: 'learn.html', icon: '⇢', title: '学习路线', sub: '电工入门 / PLC 实战 / 数控排故三条路线，每步配原视频，可勾进度', kind: '页面', hay: '学习 路线 入门 新手 路径 plc 电工 数控 learn'.toLowerCase() },
    { type: 'link', href: 'resources.html', icon: '⇩', title: '资源中心', sub: '仿真软件、博途、EPLAN、数控仿真、选型清单与资料领取', kind: '页面', hay: '资源 资料 软件 仿真 博途 eplan 网盘 下载 领取 群'.toLowerCase() },
    { type: 'link', href: 'about.html', icon: '☺', title: '关于我', sub: '我的经历时间线、现在在做什么、合作方式与联系方式', kind: '页面', hay: '关于 我 简介 经历 时间线 合作 联系 反馈 现在'.toLowerCase() },
    { type: 'link', href: 'stats.html', icon: '▦', title: '数据看板', sub: '380 条作品：平台对比、更新节奏、播放 Top 10、内容结构', kind: '页面', hay: '数据 看板 统计 播放 粉丝 排行 节奏 平台'.toLowerCase() },
    { type: 'link', href: 'plc-interview.html', icon: '✎', title: 'PLC 面试题库', sub: '电气元件 / 编程 / 现场排查 300 题，含答案与解析，可搜索与折叠答案', kind: '页面', hay: '面试 题库 刷题 面试题 电气 编程 排查 答案 求职 跳槽'.toLowerCase() },
    { type: 'link', href: 'electrical-terms.html', icon: '❖', title: '电气名词解释', sub: '105 个电气名词：电工基础 / 电力系统 / 电机 / 开关 / 接地 / 继电保护，可搜索', kind: '页面', hay: '名词 术语 解释 词典 电气名词 电工 电力系统 继电保护 接地 电动机 变压器 速查'.toLowerCase() },
    { type: 'link', href: 'plc-roadmap.html', icon: '◈', title: 'PLC 学习路线导图', sub: '6 个阶段 × 7 个学习模块：思维导图可展开搜索，含元器件选型、电气绘图、Modbus、BOM 与开发流程', kind: '页面', hay: '学习路线 导图 思维导图 路线图 大纲 自学 元器件 选型 bom 图纸 modbus 开发流程 概览 新手 入门'.toLowerCase() },
    { type: 'link', href: 'course-route.html', icon: '关', title: '六关学习路线 · 电气自动化入门', sub: '6 关、34 课时、146 小节：只提取课程里的学习路线，每课带教学目标与一句话总结', kind: '页面', hay: '六关 课程 大纲 路线 学习路线 入门 电气自动化 关卡 课时 教学目标 总结 course route'.toLowerCase() },
    { type: 'link', href: 'commissioning.html', icon: '⚙', title: '设备架线调试流程', sub: '11 步：定点定位 / 通电通气 / IO 与轴点位 / 仪表 / 视觉 / 数据 / 通讯 / 跑料 / 联机 / CT / 外观', kind: '页面', hay: '架线 架设 调试 流程 定点定位 脚杯 水平 通电 通气 通气压 io 点位 轴 示教 回原 千分表 视觉 数据收集 通讯 跑料 联机 ct 优化 外观 标签 走线 非标'.toLowerCase() },
  ].map(function (it) { return Object.assign({}, it, { hay: ((it.title || '') + ' ' + (it.sub || '') + ' ' + (it.hay || '')).toLowerCase() }); });

  const PALETTE_ACTIONS = [
    { type: 'action', id: 'archive', icon: '▤', title: '我的学习档案', sub: '汇总这台设备上的学习进度：课件、路线、题库、阅读与课程登记', kind: '功能', hay: '学习档案 我的学习 进度 记录 继续学习 课程 档案'.toLowerCase() }
  ];

  const PALETTE_TOOLS = TOOLS.map(function (t) {
    return { type: 'tool', toolId: t.id, icon: t.icon, title: t.name, sub: t.desc, kind: '工具', hay: ((t.name || '') + ' ' + (t.desc || '') + ' ' + (t.note || '')).toLowerCase() };
  });
  const PALETTE_WORKS = allWorks.map(function (v) {
    const kind = v.isArticle ? '图文' : v.pLabel;
    const sub = (v.isArticle ? '公众号图文' : v.pLabel + ' 视频') +
      (v.date ? ' · ' + v.date : '') +
      (!v.isArticle && v.views ? ' · ' + kfmt(v.views) + ' 播放' : '');
    return { type: 'work', icon: v.isArticle ? '文' : '▶', title: v.title || '未命名内容', sub: sub, kind: kind, url: v.url, hay: ((v.title || '') + ' ' + kind + ' 视频 图文').toLowerCase() };
  });

  function paletteFilter(list, terms) {
    const out = [];
    list.forEach(function (it) {
      const title = String(it.title || '').toLowerCase();
      let score = 0;
      for (let i = 0; i < terms.length; i++) {
        const t = terms[i];
        const inTitle = title.indexOf(t) >= 0;
        if (!inTitle && String(it.hay || '').indexOf(t) < 0) return;
        score += inTitle ? 2 : 1;
      }
      if (terms.length && title.indexOf(terms[0]) === 0) score += 2;
      if (terms.length && title.indexOf(terms[0]) === 0 && title.length <= terms[0].length + 4) score += 1;
      out.push({ it: it, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.map(function (x) { return x.it; });
  }

  function paletteHighlight(raw, key) {
    const text = String(raw == null ? '' : raw);
    if (!key) return esc(text);
    const i = text.toLowerCase().indexOf(key);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + key.length)) + '</mark>' + esc(text.slice(i + key.length));
  }

  function palettePaint(idx, scroll) {
    const nodes = cmdkList.querySelectorAll('.cmdk-item');
    if (!nodes.length) { cmdkInput.removeAttribute('aria-activedescendant'); return; }
    cmdkState.active = (idx + nodes.length) % nodes.length;
    nodes.forEach(function (n, i) {
      const on = i === cmdkState.active;
      n.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) {
        cmdkInput.setAttribute('aria-activedescendant', n.id);
        if (scroll) n.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  const HIST_KEY = 'zhu-search-history';
  const HOT_TERMS = ['PLC', '变频器', '数控', '维修电工', 'EPLAN', '工业机器人', '英语', '课程'];
  function loadHist() {
    try {
      const a = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 8) : [];
    } catch (e) { return []; }
  }
  function pushHist(term) {
    const t = String(term || '').trim();
    if (!t) return;
    const a = loadHist().filter(function (x) { return x !== t; });
    a.unshift(t);
    try { localStorage.setItem(HIST_KEY, JSON.stringify(a.slice(0, 8))); } catch (e) {}
  }

  function renderPalette(q) {
    const key = q.trim().toLowerCase();
    const terms = key ? key.split(/\s+/).filter(Boolean) : [];
    const items = [];
    let html = '';
    function pushGroup(label, list) {
      if (!list.length) return;
      html += '<div class="cmdk-group" role="presentation">' + esc(label) + '</div>';
      list.forEach(function (it) {
        const idx = items.length;
        items.push(it);
        html += '<button type="button" class="cmdk-item" role="option" id="cmdk-opt-' + idx + '" data-idx="' + idx + '" aria-selected="false" tabindex="-1">' +
          '<span class="ci-ico" aria-hidden="true">' + esc(it.icon || '·') + '</span>' +
          '<span class="ci-main"><span class="ci-title">' + paletteHighlight(it.title, terms[0] || '') + '</span>' +
          (it.sub ? '<span class="ci-sub">' + paletteHighlight(it.sub, terms[0] || '') + '</span>' : '') + '</span>' +
          '<span class="ci-kind">' + esc(it.kind || '') + '</span></button>';
      });
    }
    if (!key) {
      const hist = loadHist();
      if (hist.length) {
        const histItems = hist.map(function (t) {
          return { type: 'query', icon: '↺', title: t, sub: '按回车重新搜索', kind: '最近', q: t };
        });
        histItems.push({ type: 'clear-hist', icon: '×', title: '清空最近搜索', kind: '操作' });
        pushGroup('最近搜索', histItems);
      }
      /* 我的收藏（有收藏时才出现）：空搜索时直接在面板里打开 */
      if (favSet.size) {
        const favItems = [];
        allWorks.forEach(function (v) {
          if (!favSet.has(v.id)) return;
          favItems.push({
            type: 'work', icon: '★', title: v.title || '未命名内容',
            sub: (v.isArticle ? '公众号图文' : v.pLabel + ' 视频') + (v.date ? ' · ' + v.date : ''),
            kind: '收藏', url: v.url, hay: ''
          });
        });
        pushGroup('我的收藏 · ' + favSet.size, favItems.slice(0, 6));
      }
      pushGroup('热门搜索', HOT_TERMS.map(function (t) {
        return { type: 'query', icon: '⌕', title: t, sub: '查看相关内容', kind: '热词', q: t };
      }));
      pushGroup('常用功能', PALETTE_ACTIONS);
      pushGroup('快速跳转', PALETTE_PAGES.filter(function (it) { return it.type === 'section'; }));
      pushGroup('专栏与页面', PALETTE_PAGES.filter(function (it) { return it.type === 'link'; }));
      pushGroup('常用工具', PALETTE_TOOLS.slice(0, 6));
    } else {
      pushGroup('板块与页面', paletteFilter(PALETTE_PAGES, terms).slice(0, 5));
      pushGroup('电气工具', paletteFilter(PALETTE_TOOLS, terms).slice(0, 6));
      pushGroup('常用功能', paletteFilter(PALETTE_ACTIONS, terms).slice(0, 2));
      const works = paletteFilter(PALETTE_WORKS, terms).slice(0, 12);
      pushGroup('视频与图文' + (works.length ? ' · 前 ' + works.length + ' 条' : ''), works);
      pushGroup('更多结果', [{
        type: 'link', icon: '⌕', kind: '搜索',
        title: '在全站搜索里找「' + q.trim() + '」',
        sub: '打开搜索页：查看全部匹配、按分类筛选并高亮关键词',
        href: 'search.html?q=' + encodeURIComponent(q.trim())
      }]);
    }
    cmdkState.items = items;
    cmdkList.innerHTML = html;
    palettePaint(0, false);
  }

  function openPalette() {
    if (!cmdk || !cmdk.hidden) return;
    if (!$('#qrModal').hidden || !$('#toolModal').hidden || !$('#deskModal').hidden || ($('#archiveModal') && !$('#archiveModal').hidden)) return;
    const active = document.activeElement;
    cmdkReturnFocus = active && active !== document.body ? active : ($('#heroSearch') || $('#headerSearch'));
    cmdk.hidden = false;
    document.body.classList.add('no-scroll');
    cmdkInput.value = '';
    renderPalette('');
    setTimeout(function () { try { cmdkInput.focus(); } catch (e) {} }, 20);
  }

  function closePalette() {
    if (!cmdk || cmdk.hidden) return;
    cmdk.hidden = true;
    const target = cmdkReturnFocus;
    cmdkReturnFocus = null;
    if (!anyModalOpen()) document.body.classList.remove('no-scroll');
    if (target && document.contains(target) && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) {} }
    }
  }

  function runPaletteItem(it) {
    if (!it) return;
    if (it.type === 'query') {
      cmdkInput.value = it.q;
      renderPalette(it.q);
      try { cmdkInput.focus(); } catch (e) {}
      return;
    }
    if (it.type === 'clear-hist') {
      try { localStorage.removeItem(HIST_KEY); } catch (e) {}
      toast('已清空最近搜索');
      renderPalette('');
      try { cmdkInput.focus(); } catch (e) {}
      return;
    }
    pushHist(cmdkInput.value);
    closePalette();
    if (it.type === 'action') { if (it.id === 'archive') openArchive(); return; }
    if (it.type === 'tool') { openTool(it.toolId); return; }
    if (it.type === 'section') {
      const el = document.getElementById(it.id);
      if (!el) return;
      try { if (history.replaceState) history.replaceState(null, '', '#' + it.id); } catch (e) {}
      revealNow(el);
      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    if (it.type === 'link') { location.href = it.href; return; }
    if (it.type === 'work' && it.url) {
      const a = document.createElement('a');
      a.href = it.url; a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    }
  }

  if (cmdk) {
    cmdkInput.addEventListener('input', function () { renderPalette(cmdkInput.value); });
    cmdkInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); palettePaint(cmdkState.active + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palettePaint(cmdkState.active - 1, true); }
      else if (e.key === 'Enter') { e.preventDefault(); runPaletteItem(cmdkState.items[cmdkState.active]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
    });
    cmdkList.addEventListener('click', function (e) {
      const b = e.target.closest('.cmdk-item');
      if (!b) return;
      runPaletteItem(cmdkState.items[Number(b.dataset.idx)]);
    });
    cmdkList.addEventListener('mousemove', function (e) {
      const b = e.target.closest('.cmdk-item');
      if (!b) return;
      const idx = Number(b.dataset.idx);
      if (idx !== cmdkState.active) palettePaint(idx, false);
    });
    cmdk.addEventListener('click', function (e) { if (e.target === cmdk) closePalette(); });
  }
  const heroSearchBtn = $('#heroSearch');
  if (heroSearchBtn) heroSearchBtn.addEventListener('click', openPalette);
  const headerSearchBtn = $('#headerSearch');
  if (headerSearchBtn) headerSearchBtn.addEventListener('click', openPalette);

  (function initShortcutLabels() {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    const label = isMac ? '⌘ K' : 'Ctrl K';
    const navKbd = $('#navSearchKbd');
    if (navKbd) navKbd.textContent = label;
    const heroKbd = document.querySelector('#heroSearch .kbd');
    if (heroKbd) heroKbd.textContent = label;
  })();

  document.addEventListener('keydown', function (e) {
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'k') {
      e.preventDefault();
      if (cmdk && cmdk.hidden) openPalette(); else closePalette();
      return;
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (typing || anyModalOpen()) return;
      if (searchInput) { e.preventDefault(); searchInput.focus(); searchInput.select(); }
    }
  });

  // ---------- 滚动：进度条 / 导航高亮 / 返回顶部 / 手机快捷栏 ----------
  const headerEl = $('#siteHeader');
  const toTop = $('#toTop');
  const navEl = document.querySelector('.nav');
  const navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  const dockLinks = Array.prototype.slice.call(document.querySelectorAll('.mobile-dock a[href^="#"]'));
  let lastNav = null;

  function onScroll() {
    const y = window.scrollY || window.pageYOffset || 0;
    const max = root.scrollHeight - window.innerHeight;
    if (headerEl) {
      headerEl.style.setProperty('--sp', max > 0 ? Math.min(1, Math.max(0, y / max)).toFixed(4) : '0');
      headerEl.classList.toggle('scrolled', y > 8);
    }
    let current = '';
    navLinks.forEach(function (a) {
      const el = document.getElementById(a.getAttribute('href').slice(1));
      if (el && el.getBoundingClientRect().top <= 160) current = el.id;
    });
    if (current !== lastNav) {
      lastNav = current;
      navLinks.forEach(function (a) {
        const on = a.getAttribute('href') === '#' + current;
        a.classList.toggle('on', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      const act = navEl && navEl.querySelector('a.on');
      if (act && navEl.scrollWidth > navEl.clientWidth + 4) {
        const navRect = navEl.getBoundingClientRect();
        const actRect = act.getBoundingClientRect();
        navEl.scrollTo({ left: navEl.scrollLeft + (actRect.left - navRect.left) - (navEl.clientWidth - actRect.width) / 2, behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    }
    dockLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + current); });
    if (toTop) toTop.classList.toggle('show', y > 700);
  }
  let scrollTick = false;
  function requestScroll() {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () { scrollTick = false; onScroll(); });
  }
  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll);
  window.addEventListener('load', requestScroll);
  if (toTop) toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  // ---------- 滚动渐显 ----------
  /* 锚点跳转 / 指定滚动前先把目标从「渐显位移」状态里放出来，避免落点被 22px 位移带偏 */
  function revealNow(el) {
    if (!el || !el.classList || !el.classList.contains('reveal')) return;
    el.style.transition = 'none';
    el.classList.add('in');
  }
  document.addEventListener('click', function (e) {
    const a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (id) revealNow(document.getElementById(id));
  }, true);
  window.addEventListener('hashchange', function () {
    try { revealNow(document.getElementById(location.hash.slice(1))); } catch (e) {}
  });
  (function initReveal() {
    if (prefersReduced || !('IntersectionObserver' in window)) return;
    const targets = Array.prototype.slice.call(document.querySelectorAll('main > .section')).filter(function (el) {
      return el.getBoundingClientRect().top > window.innerHeight * 0.92;
    });
    if (!targets.length) return;
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    targets.forEach(function (el) { el.classList.add('reveal'); io.observe(el); });
    root.classList.add('reveal-ready');
  })();

  // ---------- 软键盘 / 动态视口：弹层高度跟随可视区域 ----------
  (function initViewport() {
    const vv = window.visualViewport;
    if (!vv) return;
    function sync() {
      root.style.setProperty('--vvh', Math.round(vv.height) + 'px');
      document.body.classList.toggle('kb-open', window.innerHeight - vv.height > 120);
    }
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    sync();
  })();

  // ---------- 初始化 ----------
  renderFilters();
  syncViewButtons();
  renderVideos();
  onScroll();
  (function openToolFromQuery() {
    try {
      const id = new URLSearchParams(location.search).get('tool');
      if (id && TOOLS.some(function (t) { return t.id === id; })) openTool(id);
    } catch (e) {}
  })();
})();
