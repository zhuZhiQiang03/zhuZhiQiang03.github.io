(function () {
  'use strict';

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
  try {
    const saved = localStorage.getItem('zhu-theme');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch (e) {}
  $('#themeBtn').addEventListener('click', function () {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', next === 'dark' ? '#07111f' : '#f3f6fa');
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

  $('#heroStats').innerHTML =
    '<div class="stat"><b>' + fmt(totalFollowers) + '</b><span>全平台粉丝</span></div>' +
    '<div class="stat"><b>' + fmt(videos.length) + '</b><span>视频与笔记</span></div>' +
    '<div class="stat"><b>' + accounts.length + '</b><span>账号 / 平台</span></div>';
  $('#aboutBio').textContent = profile.bio || '';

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
    const followers = a.followers == null ? '' : '<span class="acct-followers"><b>' + kfmt(a.followers) + '</b> ' + esc(a.label || '粉丝') + '</span>';
    const sub = !a.url ? ((a.id === 'wechat' || a.id === 'channels') ? '微信扫码关注' : (a.handle || '')) : '';
    const head = '<div class="account-top"><div class="account-mark">' + (icon ? '<img src="' + icon + '" alt="">' : '') + '</div>' +
      '<div class="account-titles"><div class="account-name">' + esc(a.name) + '</div>' +
      (sub ? '<div class="account-handle">' + esc(sub) + '</div>' : '') + '</div></div>';
    const qrBlock = qr
      ? '<div class="account-qrbox"><img src="' + qr + '" alt="' + esc(a.name) + '二维码" width="180" height="180" decoding="async"></div>'
      : '<div class="account-qrbox account-qrbox-empty"><img src="' + (icon || '') + '" alt=""><span>微信搜一搜</span><small>复制名称去微信搜索</small></div>';
    const foot = '<div class="account-foot">' + followers +
      (a.url ? '<span class="account-go">点击直达 ↗</span>' :
        qr ? '<span class="account-go">扫码 / 点开大图</span>' :
          '<button class="account-mini" type="button" data-copy="' + esc(a.copy || '朱同学的工控笔记') + '">复制名称</button>') + '</div>';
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

  // ---------- 视频合集 ----------
  const PF = {
    bilibili: { label: 'B站', color: '#00a1d6', icon: PLATFORM_ICONS.bilibili },
    douyin: { label: '抖音', color: '#fe2c55', icon: PLATFORM_ICONS.douyin },
    xhs: { label: '小红书', color: '#ff2442', icon: PLATFORM_ICONS.xhs },
  };
  const allVideos = videos.map(function (v) {
    const p = PF[v.platform] || { label: v.platform, color: '#ffb02e', icon: '' };
    return Object.assign({}, v, { pLabel: p.label, pColor: p.color, pIcon: p.icon, ts: Date.parse(v.date || '') || 0 });
  });
  const vState = { platform: 'all', q: '', sort: 'views', shown: pageLimit('auto'), perPage: 'auto', view: 'grid' };
  $('#videoCount').textContent = fmt(allVideos.length);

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
      (featured.cover ? '<img src="' + esc(featured.cover) + '" alt="" loading="lazy" decoding="async">' : '<span class="v-thumb-fallback">' + esc(featured.pLabel) + '</span>') +
      '<span class="v-platform">' + (featured.pIcon ? '<img src="' + featured.pIcon + '" alt="">' : '') + esc(featured.pLabel) + ' · ' + (byNew ? '最新发布' : '播放最多') + '</span></div>' +
      '<div class="featured-info"><span class="sec-no">FEATURED / ' + kind + '</span><h3>' + esc(featured.title) + '</h3>' +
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

  // 学习路径：点一下直接筛出对应内容
  const PATHS = [
    { icon: '⚡', title: 'PLC 入门与选型', tag: '刚入门', desc: '不知道从哪学、买什么设备？从 PLC 选型、接线到入门项目。', q: 'PLC' },
    { icon: '🔧', title: '维修电工与现场排故', tag: '现场维修', desc: '工具使用、配电与电气故障排查，把现场经验讲清楚。', q: '电工' },
    { icon: '🖥️', title: '数控机床与发那科', tag: '设备调试', desc: '数控参数、中文菜单、软限位、原点设置等实操。', q: '数控' },
    { icon: '📈', title: '变频器与伺服', tag: '驱动控制', desc: '变频器参数、频率给定、伺服调试与常见问题。', q: '变频' },
    { icon: '📐', title: 'EPLAN 与电气制图', tag: '电气设计', desc: 'EPLAN 入门、图纸打印、CAD 等电气设计技巧。', q: 'EPLAN' },
    { icon: '🧰', title: '免费资料与软件', tag: '资料工具', desc: '仿真软件推荐、免费资料领取方式与现场工具。', q: '软件' },
  ];
  function pathCount(q) {
    const key = String(q || '').toLowerCase();
    return allVideos.filter(function (v) { return String(v.title || '').toLowerCase().includes(key); }).length;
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
    renderFilters();
    renderVideos();
    const target = document.getElementById('videos');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function renderFilters() {
    const counts = {};
    allVideos.forEach(function (v) { counts[v.platform] = (counts[v.platform] || 0) + 1; });
    const items = [['all', '全部']].concat(Object.keys(PF).filter(function (k) { return counts[k]; }).map(function (k) { return [k, PF[k].label, PF[k].icon]; }));
    $('#videoFilters').innerHTML = items.map(function (it) {
      const key = it[0], label = it[1], icon = it[2], on = vState.platform === key;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-platform="' + key + '" role="tab" aria-selected="' + on + '">' +
        (icon ? '<img class="chip-icon" src="' + icon + '" alt="">' : '') + label +
        ' <span style="opacity:.65">' + (key === 'all' ? allVideos.length : counts[key]) + '</span></button>';
    }).join('');
  }

  function listVideos() {
    const q = vState.q.trim().toLowerCase();
    const out = allVideos.filter(function (v) {
      return (vState.platform === 'all' || v.platform === vState.platform) &&
        (!q || String(v.title || '').toLowerCase().includes(q));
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
      grid.innerHTML = '<div class="empty-state">' + (allVideos.length ? '没有匹配的视频，换个关键词试试。' : '暂无视频数据，运行 update-data.mjs 可重新同步。') + '</div>';
    } else {
      grid.innerHTML = visible.map(function (v) {
        return '<a class="video-card" href="' + esc(v.url) + '" target="_blank" rel="noopener" style="--ac:' + v.pColor + '">' +
          '<div class="v-thumb">' +
          (v.cover ? '<img src="' + esc(v.cover) + '" alt="" loading="lazy" decoding="async">' : '<span class="v-thumb-fallback">' + esc(v.pLabel) + '</span>') +
          '<span class="v-platform">' + (v.pIcon ? '<img src="' + v.pIcon + '" alt="">' : '') + esc(v.pLabel) + '</span><span class="v-views">▶ ' + esc(kfmt(v.views)) + '</span></div>' +
          '<div class="v-body"><div class="v-title">' + esc(v.title) + '</div>' +
          '<div class="v-foot"><span>' + (v.date ? esc(v.date) : '发布信息见平台') + '</span><span>赞 ' + esc(fmt(v.likes)) + ' ↗</span></div></div></a>';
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
  $('#videoSearch').addEventListener('input', function (e) {
    vState.q = e.target.value || '';
    vState.shown = pageLimit(vState.perPage);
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

  // ---------- 电气工具库 ----------
  const COPPER_OPEN = [[1.5, 18], [2.5, 26], [4, 36], [6, 47], [10, 65], [16, 88], [25, 115], [35, 145], [50, 175], [70, 225], [95, 280]];

  const TOOLS = [
    {
      id: 'motor-current', icon: '⚡', name: '三相电机额定电流', desc: '输入功率、电压、功率因数、效率，估算额定电流与视在功率。',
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
      id: 'cable', icon: '🧵', name: '导线载流量估算', desc: '按电流、材质与敷设方式，从常用载流量表估算建议铜/铝线截面。',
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
      id: 'voltage-drop', icon: '📉', name: '线路压降估算', desc: '按电流、线长、截面积、材质与单/三相，估算末端压降与电压。',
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
      id: 'pf-comp', icon: '🎯', name: '无功补偿容量', desc: '按当前功率因数和目标功率因数，估算需要补偿的电容容量。',
      note: '公式：Qc = P × (tanφ1 − tanφ2)。适用于中低压并联电容补偿的初步估算；分组投切、谐波与串联电抗需另行设计。',
      fields: [
        { key: 'p', label: '有功功率 P', unit: 'kW', value: 100, step: 1, min: 0 },
        { key: 'cos1', label: '当前功率因数', unit: '', value: 0.8, step: 0.01, min: 0, max: 1 },
        { key: 'cos2', label: '目标功率因数', unit: '', value: 0.95, step: 0.01, min: 0, max: 1 },
      ],
      calc: function (v) {
        if (!(v.p > 0 && v.cos1 > 0 && v.cos1 <= 1 && v.cos2 > 0 && v.cos2 <= 1)) return null;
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
      id: 'motor-speed', icon: '🔄', name: '电机转速 / 极数', desc: '按频率和极数计算同步转速，并按滑差估算实际转速。',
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
      id: 'analog', icon: '📊', name: '4–20mA 模拟量换算', desc: '把 4–20mA 信号换算成 PLC 原始值和工程量，支持常见分辨率。',
      note: 'raw 按 20mA 对应量程上限、4mA 对应 20% 起点估算：S7-200 SMART / S7-1200 常见 0–27648（4mA ≈ 5530）。工程量按 4–20mA 线性换算。',
      fields: [
        { key: 'ma', label: '电流信号', unit: 'mA', value: 12, step: 0.1, min: 0 },
        { key: 'rawMax', label: '原始值上限', type: 'select', value: '27648', options: [{ value: '27648', label: '27648（S7 常见）' }, { value: '32767', label: '32767（16 位）' }, { value: '4095', label: '4095（12 位）' }] },
        { key: 'low', label: '工程量下限', unit: '', value: 0, step: 1 },
        { key: 'high', label: '工程量上限', unit: '', value: 100, step: 1 },
        { key: 'unit', label: '工程量单位', type: 'text', value: '', placeholder: '如 ℃ / bar' },
      ],
      calc: function (v) {
        if (!Number.isFinite(v.ma)) return null;
        const rawMax = Number(v.rawMax);
        const rawMin = Math.round(rawMax * 0.2);
        const raw = rawMin + (v.ma - 4) / 16 * (rawMax - rawMin);
        const low = Number(v.low), high = Number(v.high);
        const eng = low + (v.ma - 4) / 16 * (high - low);
        const unit = v.unit ? String(v.unit) : '';
        const out = { rows: [
          { label: 'PLC 原始值', value: String(Math.round(raw)), unit: '' },
          { label: '对应工程量', value: Number.isFinite(eng) ? eng.toFixed(2) : '—', unit: unit },
          { label: '量程占比', value: (((v.ma - 4) / 16) * 100).toFixed(1), unit: '%' },
        ] };
        if (v.ma < 4 || v.ma > 20) out.warning = '输入超出 4–20mA 范围；实际模块会进入断线 / 溢出诊断区。';
        return out;
      },
    },
    {
      id: 'pulse', icon: '📐', name: '脉冲当量 / 定位', desc: '按丝杆导程、每转脉冲数和减速比，计算脉冲当量及目标距离脉冲数。',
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
      id: 'ohm', icon: '🔌', name: '欧姆定律 / 功率', desc: '已知电压与电阻，计算电流与功率。',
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
      id: 'transformer', icon: '🔋', name: '变压器负载率', desc: '按变压器容量、实际有功负载和功率因数，估算负载率。',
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
      id: 'motor-torque', icon: '🛠️', name: '电机转矩估算', desc: '按功率与转速，估算电机额定转矩（T = 9550 × P / n）。',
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
      id: 'electricity', icon: '💡', name: '电费估算', desc: '按设备功率、每天运行时间和电价，估算用电量与电费。',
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
  ];

  $('#toolGrid').innerHTML = TOOLS.map(function (t) {
    return '<button class="tool-card" type="button" data-tool="' + t.id + '">' +
      '<span class="tool-icon">' + t.icon + '</span><b>' + esc(t.name) + '</b>' +
      '<span>' + esc(t.desc) + '</span><em>打开工具 →</em></button>';
  }).join('');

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
    return '<div class="field"><label for="' + id + '">' + esc(f.label) + unitLabel + '</label>' +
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

  function openTool(id) {
    const t = TOOLS.find(function (x) { return x.id === id; });
    if (!t) return;
    currentTool = t;
    $('#toolIcon').textContent = t.icon;
    $('#toolTitle').textContent = t.name;
    $('#toolDesc').textContent = t.desc;
    $('#toolNote').textContent = t.note || '';
    $('#toolFields').innerHTML = t.fields.map(fieldHTML).join('');
    updateTool();
    const modal = $('#toolModal');
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    $('#toolClose').focus();
  }
  function closeTool() {
    $('#toolModal').hidden = true;
    document.body.classList.remove('no-scroll');
    currentTool = null;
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
    modal.hidden = false;
    document.body.classList.add('no-scroll');
    $('#deskClose').focus();
  }
  function closeDeskModal() {
    const modal = $('#deskModal');
    if (!modal) return;
    modal.hidden = true;
    if ($('#toolModal').hidden && $('#qrModal').hidden) document.body.classList.remove('no-scroll');
  }
  const dockDesks = $('#dockDesks');
  if (dockDesks) dockDesks.addEventListener('click', openDeskModal);
  if ($('#deskClose')) $('#deskClose').addEventListener('click', closeDeskModal);
  if ($('#deskModal')) $('#deskModal').addEventListener('click', function (e) { if (e.target === $('#deskModal')) closeDeskModal(); });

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
    $('#qrModal').hidden = false;
    document.body.classList.add('no-scroll');
    $('#qrClose').focus();
  }
  function closeQrModal() {
    $('#qrModal').hidden = true;
    if ($('#toolModal').hidden) document.body.classList.remove('no-scroll');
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
    if (!$('#qrModal').hidden) closeQrModal();
    if (!$('#toolModal').hidden) closeTool();
    if (!$('#deskModal').hidden) closeDeskModal();
  });

  // ---------- 公众号 ----------
  const wechat = accounts.find(function (a) { return a.id === 'wechat'; }) || { name: '微信公众号', copy: '朱同学的工控笔记' };
  $('#wechatCard').innerHTML =
    '<div class="wechat-mark"><img src="' + PLATFORM_ICONS.wechat + '" alt=""></div>' +
    '<div class="wechat-copy"><h3>微信公众号 · ' + esc(profile.name || '朱同学的工控笔记') + '</h3>' +
    '<p>微信扫一扫二维码，或在微信里搜索「' + esc(wechat.copy || '朱同学的工控笔记') + '」关注公众号。视频里讲过的内容，会整理成能反复查阅的图文；扫码后可在公众号查看历史文章。</p>' +
    '<div class="wechat-actions"><button class="btn" type="button" data-copy="' + esc(wechat.copy || '朱同学的工控笔记') + '">复制公众号名称</button>' +
    '<span class="muted">微信扫一扫 / 搜索同名公众号</span></div></div>' +
    '<button type="button" class="wechat-qr" data-qr="assets/wechat-qr.jpg" data-qr-name="微信公众号" data-qr-copy="朱同学的工控笔记" aria-label="查看公众号二维码大图"><img src="assets/wechat-qr.jpg" alt="朱同学的工控笔记微信公众号二维码" width="258" height="258" decoding="async"><span>微信扫一扫关注</span></button>';

  // ---------- 公众号文章：封面卡片（与视频卡片同款布局） ----------
  const articles = Array.isArray(DATA.wechatArticles) ? DATA.wechatArticles : [];
  const articleState = { shown: mobileMq.matches ? 6 : 12 };
  function articlePageSize() { return mobileMq.matches ? 6 : 12; }
  function articleCard(a) {
    return '<a class="article-card" href="' + esc(a.url || '') + '" target="_blank" rel="noopener">' +
      '<div class="article-cover">' +
      (a.cover ? '<img src="' + esc(a.cover) + '" alt="" width="480" height="270" loading="lazy" decoding="async">' : '<span class="v-thumb-fallback">公众号</span>') +
      '<span class="v-platform">公众号</span></div>' +
      '<div class="article-body"><div class="article-title">' + esc(a.title || '公众号文章') + '</div>' +
      '<div class="article-foot"><span>' + esc(a.date || '') + '</span><span>阅读原文 ↗</span></div></div></a>';
  }
  function renderArticles() {
    const artBox = $('#wechatArticles');
    if (!artBox) return;
    if (!articles.length) {
      artBox.innerHTML = '<p class="wechat-articles-empty">公众号文章列表整理中；扫码关注后可在公众号查看历史文章，后续会把精选文章链接同步到这里。</p>';
      return;
    }
    const visible = articles.slice(0, articleState.shown);
    artBox.innerHTML =
      '<div class="article-head"><span class="sec-no">公众号文章</span><span class="article-count">共 ' + fmt(articles.length) + ' 篇 · 点击封面阅读原文</span></div>' +
      '<div class="article-grid">' + visible.map(articleCard).join('') + '</div>' +
      (articles.length > visible.length
        ? '<div class="article-more"><button class="btn" id="loadMoreArticles" type="button">加载更多文章（还有 ' + fmt(articles.length - visible.length) + ' 篇）</button></div>'
        : '');
  }
  const artBox = $('#wechatArticles');
  if (artBox) {
    artBox.addEventListener('click', function (e) {
      if (!e.target.closest('#loadMoreArticles')) return;
      articleState.shown += articlePageSize();
      renderArticles();
    });
  }
  function onArticleBreakpoint() {
    articleState.shown = articlePageSize();
    renderArticles();
  }
  if (mobileMq.addEventListener) mobileMq.addEventListener('change', onArticleBreakpoint);
  else if (mobileMq.addListener) mobileMq.addListener(onArticleBreakpoint);
  renderArticles();

  // ---------- 手机底部快捷栏高亮 ----------
  const dockLinks = Array.prototype.slice.call(document.querySelectorAll('.mobile-dock a[href^="#"]'));
  window.addEventListener('scroll', function () {
    let current = '';
    ['accounts', 'videos', 'tools'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 140) current = id;
    });
    dockLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + current); });
  }, { passive: true });

  // ---------- 回到顶部 ----------
  const toTop = $('#toTop');
  window.addEventListener('scroll', function () {
    toTop.classList.toggle('show', window.scrollY > 700);
  }, { passive: true });
  toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // ---------- 初始化 ----------
  renderFilters();
  syncViewButtons();
  renderVideos();
})();
