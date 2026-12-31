(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s); };
  var fmt = Z.fmt || function (n) { return String(n == null ? '' : n); };
  var D = window.SITE_DATA || {};

  var videos = D.videos || [];
  var arts = D.wechatArticles || [];
  var accounts = D.accounts || [];

  var LIFE_RE = /(黄霄雲|演唱会|唱歌|桌搭|林俊杰|书籍推荐|克里希那穆提|与神对话|哲学|听音乐|我的桌面|电竞房|自习室|宇宙无敌号)/;
  var PLAT = {
    douyin: { label: '抖音', cls: 'b-dy' },
    bilibili: { label: 'B站', cls: 'b-bili' },
    xhs: { label: '小红书', cls: 'b-xhs' },
    wechat: { label: '公众号', cls: 'b-wx' },
    channels: { label: '视频号', cls: 'b-wx' }
  };
  var ORDER = ['douyin', 'bilibili', 'xhs', 'wechat', 'channels'];

  function comma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function setText(id, val) { var el = document.getElementById(id); if (el) el.textContent = val; }

  /* ---------- 汇总 ---------- */
  var views = 0, likes = 0;
  var pv = {};
  videos.forEach(function (v) {
    views += v.views || 0; likes += v.likes || 0;
    var p = v.platform || 'douyin';
    pv[p] = pv[p] || { n: 0, views: 0, likes: 0 };
    pv[p].n++; pv[p].views += v.views || 0; pv[p].likes += v.likes || 0;
  });
  var followers = accounts.reduce(function (n, a) { return n + (a.followers || 0); }, 0);
  var totalWorks = videos.length + arts.length;
  var vn = videos.length || 1;

  setText('stWorks', comma(totalWorks));
  setText('stViews', fmt(views));
  setText('stLikes', fmt(likes));
  setText('stFollowers', comma(followers));
  setText('stAvgViews', comma(Math.round(views / vn)));
  setText('stAvgLikes', comma(Math.round(likes / vn)));
  setText('stUpdated', D.updatedAt || '—');
  setText('stSub', '共 ' + totalWorks + ' 条作品 · 视频 ' + videos.length + ' 条 · 公众号图文 ' + arts.length + ' 篇 · 数据同步于 ' + (D.updatedAt || '—'));

  /* ---------- 平台对比 ---------- */
  var byId = {};
  accounts.forEach(function (a) { byId[a.id] = a; });
  var table = document.getElementById('stTable');
  if (table) {
    var tbody = ORDER.map(function (id) {
      var p = PLAT[id];
      var isWx = id === 'wechat';
      var isCh = id === 'channels';
      var n = isWx ? arts.length : (pv[id] ? pv[id].n : 0);
      var acct = byId[id] || {};
      var fol = acct.followers != null ? comma(acct.followers) : '—';
      var avgV = (!isWx && pv[id] && pv[id].n) ? comma(Math.round(pv[id].views / pv[id].n)) : '—';
      var avgL = (!isWx && pv[id] && pv[id].n) ? comma(Math.round(pv[id].likes / pv[id].n)) : '—';
      var per = (acct.followers != null && n) ? comma(Math.round(acct.followers / n)) : '—';
      return '<tr>' +
        '<td><span class="u-badge ' + p.cls + '">' + p.label + '</span></td>' +
        '<td class="num">' + (n || '—') + '</td>' +
        '<td class="num">' + fol + '</td>' +
        '<td class="num">' + avgV + '</td>' +
        '<td class="num">' + avgL + '</td>' +
        '<td class="num">' + per + '</td>' +
      '</tr>';
    }).join('');
    var tfoot = '<tr class="st-sum">' +
      '<td>合计</td>' +
      '<td class="num">' + totalWorks + '</td>' +
      '<td class="num">' + comma(followers) + '</td>' +
      '<td class="num">' + comma(Math.round(views / vn)) + '</td>' +
      '<td class="num">' + comma(Math.round(likes / vn)) + '</td>' +
      '<td class="num">—</td>' +
    '</tr>';
    table.innerHTML = '<table class="st-table"><caption class="sr-only">各平台作品数、粉丝、均播放、均点赞与条均涨粉</caption>' +
      '<thead><tr><th>平台</th><th>作品数</th><th>粉丝</th><th>均播放</th><th>均点赞</th><th>粉丝 / 条</th></tr></thead>' +
      '<tbody>' + tbody + '</tbody><tfoot>' + tfoot + '</tfoot></table>';
  }

  /* ---------- 近 24 个月发布节奏 ---------- */
  var now = new Date();
  var months = [];
  for (var i = 23; i >= 0; i--) {
    var dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var y = dt.getFullYear(), m = dt.getMonth() + 1;
    months.push({ y: y, m: m, key: y + '-' + (m < 10 ? '0' + m : m), n: 0 });
  }
  var monthIdx = {};
  months.forEach(function (x, idx) { monthIdx[x.key] = idx; });
  var outside = 0;
  videos.forEach(function (v) {
    var k = (v.date || '').slice(0, 7);
    if (monthIdx[k] != null) months[monthIdx[k]].n++;
    else outside++;
  });
  var max = 1, maxIdx = 0;
  months.forEach(function (x, idx) { if (x.n > max) { max = x.n; maxIdx = idx; } });
  var chart = document.getElementById('stChart');
  if (chart) {
    chart.innerHTML = '<div class="st-bars">' + months.map(function (x, idx) {
      var pct = x.n ? Math.max(4, Math.round(x.n / max * 100)) : 0;
      var showNum = x.n && (x.n === max || x.n >= 30);
      var label = x.m === 1 ? ('\'' + String(x.y).slice(2) + '年') : ((x.m === 4 || x.m === 7 || x.m === 10) ? x.m + '月' : '');
      return '<div class="st-col' + (x.n ? '' : ' zero') + '" title="' + x.key + ' · ' + x.n + ' 条" aria-label="' + x.key + ' ' + x.n + ' 条">' +
        '<b>' + (showNum ? x.n : '') + '</b>' +
        '<div class="st-bar-area"><i style="height:' + pct + '%"></i></div>' +
        '<span>' + label + '</span>' +
      '</div>';
    }).join('') + '</div>';
  }
  var chartMeta = document.getElementById('stChartMeta');
  if (chartMeta) {
    var sum24 = months.reduce(function (n, x) { return n + x.n; }, 0);
    var peak = months[maxIdx];
    chartMeta.textContent = '视频发布：近 24 个月共 ' + sum24 + ' 条' + (peak && peak.n ? ' · 最高 ' + peak.y + ' 年 ' + peak.m + ' 月（' + peak.n + ' 条）' : '') + (outside ? ' · 另有 ' + outside + ' 条在窗口之外' : '') + '（公众号图文不计入）';
  }

  /* ---------- 自动读法 ---------- */
  var insight = document.getElementById('stInsight');
  if (insight) {
    var lines = [];
    var best = null;
    ORDER.forEach(function (id) {
      if (pv[id] && pv[id].n >= 5) {
        var avg = pv[id].views / pv[id].n;
        if (!best || avg > best.avg) best = { id: id, avg: avg, n: pv[id].n };
      }
    });
    if (best) {
      var dAvg = pv.douyin && pv.douyin.n ? pv.douyin.views / pv.douyin.n : 0;
      var ratio = dAvg ? '，是抖音的 ' + (best.avg / dAvg).toFixed(1) + ' 倍' : '';
      lines.push('均播放最高的是 <b>' + PLAT[best.id].label + '</b>：' + comma(Math.round(best.avg)) + ' / 条（' + best.n + ' 条作品）' + ratio + '，但它的条数只占全部的 ' + Math.round(best.n / vn * 100) + '%。');
    }
    var recent6 = months.slice(-6).reduce(function (n, x) { return n + x.n; }, 0);
    var prev6 = months.slice(-12, -6).reduce(function (n, x) { return n + x.n; }, 0);
    lines.push('最近 6 个月发布 <b>' + recent6 + '</b> 条，再往前 6 个月是 <b>' + prev6 + '</b> 条' + (prev6 > 0 ? '（' + Math.round(recent6 / prev6 * 100) + '%）' : '') + '。');
    if (peak && peak.n) lines.push('单月最高是 <b>' + peak.y + ' 年 ' + peak.m + ' 月</b>：' + peak.n + ' 条。');
    insight.innerHTML = lines.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  /* ---------- 播放 Top 10 ---------- */
  var top = document.getElementById('stTop');
  if (top) {
    var top10 = videos.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); }).slice(0, 10);
    top.innerHTML = top10.map(function (v, idx) {
      var p = PLAT[v.platform] || PLAT.douyin;
      return '<a class="st-top-row" href="' + esc(v.url) + '" target="_blank" rel="noopener">' +
        '<span class="st-rank">' + (idx + 1) + '</span>' +
        '<span class="u-badge ' + p.cls + '">' + p.label + '</span>' +
        '<span class="st-top-t">' + esc(v.title) + '</span>' +
        '<span class="st-top-v">' + fmt(v.views) + ' 播放</span>' +
      '</a>';
    }).join('');
  }

  /* ---------- 内容结构 ---------- */
  var split = document.getElementById('stSplit');
  if (split) {
    var life = videos.filter(function (v) { return LIFE_RE.test(v.title || ''); }).length;
    var work = videos.length - life;
    var rows = [
      { label: '工控 · 电气', n: work, cls: '' },
      { label: '生活 · 兴趣', n: life, cls: ' alt' }
    ];
    split.innerHTML = rows.map(function (r) {
      var pct = videos.length ? Math.round(r.n / videos.length * 100) : 0;
      return '<div class="st-split-row">' +
        '<span class="st-split-l">' + r.label + '</span>' +
        '<div class="st-split-bar"><i class="' + r.cls + '" style="width:' + pct + '%"></i></div>' +
        '<span class="st-split-n">' + r.n + ' 条 · ' + pct + '%</span>' +
      '</div>';
    }).join('') + '<p class="st-note">按标题里的标签粗分：带「黄霄雲 / 唱歌 / 桌搭 / 林俊杰 / 书籍推荐 / 克里希那穆提 / 哲学 / 自习室」等标签的算生活兴趣，其余算工控电气。只作结构参考，不是严格分类。</p>';
  }

  var tagsEl = document.getElementById('stTags');
  if (tagsEl) {
    var tc = {};
    videos.forEach(function (v) {
      var m = String(v.title || '').match(/#[^\s#]+/g) || [];
      m.forEach(function (t) { tc[t] = (tc[t] || 0) + 1; });
    });
    var tags = Object.keys(tc).map(function (k) { return { t: k, n: tc[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 18);
    tagsEl.innerHTML = tags.map(function (x) { return '<span class="st-tag"><b>' + esc(x.t) + '</b>' + x.n + '</span>'; }).join('');
  }
})();
