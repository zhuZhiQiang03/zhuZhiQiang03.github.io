(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s); };
  var fmt = Z.fmt || function (n) { return String(n == null ? '' : n); };
  var D = window.SITE_DATA || {};

  var LIFE_RE = /(黄霄雲|演唱会|唱歌|桌搭|林俊杰|书籍推荐|克里希那穆提|与神对话|哲学|听音乐|我的桌面|电竞房|自习室|宇宙无敌号)/;
  var PLAT = {
    bilibili: { label: 'B站', cls: 'b-bili' },
    douyin: { label: '抖音', cls: 'b-dy' },
    xhs: { label: '小红书', cls: 'b-xhs' },
    wechat: { label: '公众号', cls: 'b-wx' }
  };

  var videos = (D.videos || []).map(function (v) {
    return { title: v.title || '', url: v.url || '', date: v.date || '', views: v.views || 0, platform: v.platform || 'douyin', isArticle: false };
  });
  var articles = (D.wechatArticles || []).map(function (a) {
    return { title: a.title || '', url: a.url || '', date: a.date || '', views: 0, platform: 'wechat', isArticle: true };
  });

  var GROUPS = [
    {
      id: 'sim', no: '01', name: '电工 / 电气仿真',
      desc: '电脑上练接线、练电路、跑 PLC。没有实物或者不想接线的时候，先用仿真软件把动作和逻辑跑通。',
      re: /仿真软件|凌一仿真|电工仿真|虚拟机|FXTRN|无实物|模拟仿真/,
      exclude: /数控/,
      vn: 4, an: 3,
      how: '对应视频：无偿分享各类电工电气仿真学习软件；公众号原文里写了获取方式与虚拟机文件说明。'
    },
    {
      id: 'plc', no: '02', name: 'PLC 编程软件与博途',
      desc: '西门子 200SMART、1200 的编程软件，博途 / STEP7，以及装软件的虚拟机镜像。',
      re: /博途|TIA|200smart.{0,8}(软件|下载)|最新款软件|STEP7|编程软件|软件分享|常用软件|工控软件/,
      exclude: /数控/,
      vn: 4, an: 3,
      how: '对应公众号原文：西门子博途百度网盘资源分享、200smart 最新款软件下载方式、虚拟机博途 V18 分享。'
    },
    {
      id: 'cnc', no: '03', name: '数控仿真（SinuTrain / 828D）',
      desc: '没机床也能把数控的操作、换刀、报警菜单练熟；也适合准备西门子数控相关岗位面试的同学。',
      re: /数控仿真|SinuTrain|数控模拟|西门子数控.{0,6}模拟|828d.{0,6}仿真|840d.{0,6}仿真|3款数控/,
      exclude: null,
      vn: 4, an: 2,
      how: '对应图文：3 款数控仿真软件简单介绍；SinuTrain 模拟器的操作演示散在视频里。'
    },
    {
      id: 'design', no: '04', name: 'EPLAN / CAD 与图纸',
      desc: '画电气原理图、出 PDF 图纸、批量打印，这些是装配电工和助理工程师绕不开的活。',
      re: /EPLAN|Eplan|CAD|SW2022/,
      exclude: null,
      vn: 4, an: 2,
      how: '对应视频：Eplan 简单入门介绍、Eplan 极速入门绘制简单电路；虚拟机里带 EPLAN2022。'
    },
    {
      id: 'buy', no: '05', name: '选型与入门设备',
      desc: '预算有限怎么买、买什么够练手：200SMART 选型、练习板、二手小设备，都是从零起步的真实花费。',
      re: /购买设备|选型|调试板|分拣|二手/,
      exclude: /电脑重启/,
      vn: 4, an: 2,
      how: '对应视频：自学 PLC 不知道怎么购买设备（第 1–3 集）；设备都是二手或小件，够用就行。'
    },
    {
      id: 'get', no: '06', name: '资料领取与交流群',
      desc: '网盘资料、仿真软件合集的原文说明，以及加群方式。群聊超过 200 人后，微信需要群主手动邀请。',
      re: /群|资料|软件|网盘|分享|资源|虚拟机/,
      onlyArticles: true,
      an: 8,
      how: '按公众号原文里的说明操作即可；资料免费，不用通过任何付费渠道购买。'
    }
  ];

  function itemHTML(w) {
    var title = String(w.title || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim() || w.title;
    var p = PLAT[w.platform] || PLAT.douyin;
    var meta = w.isArticle
      ? ('公众号图文' + (w.date ? ' · ' + w.date : ''))
      : (fmt(w.views) + ' 播放' + (w.date ? ' · ' + w.date : ''));
    return '<a class="rs-item" href="' + esc(w.url) + '" target="_blank" rel="noopener">' +
      '<span class="u-badge ' + p.cls + '">' + p.label + '</span>' +
      '<span class="rs-item-main"><span class="rs-item-t">' + esc(title) + '</span>' +
      '<span class="rs-item-m">' + esc(meta) + '</span></span>' +
      '<span class="rs-go" aria-hidden="true">↗</span></a>';
  }

  function pick(g) {
    var out = [];
    if (!g.onlyArticles) {
      out = videos.filter(function (w) {
        if (LIFE_RE.test(w.title)) return false;
        if (g.exclude && g.exclude.test(w.title)) return false;
        return g.re.test(w.title);
      }).sort(function (a, b) { return (b.views - a.views) || (a.date < b.date ? 1 : -1); }).slice(0, g.vn || 4);
    }
    var arts = articles.filter(function (a) {
      return g.re.test(a.title);
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, g.an == null ? 3 : g.an);
    var seen = {};
    return out.concat(arts).filter(function (w) {
      var k = String(w.title || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim();
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    });
  }

  var host = document.getElementById('rsList');
  if (host) {
    host.innerHTML = GROUPS.map(function (g) {
      var list = pick(g);
      var items = list.length
        ? list.map(itemHTML).join('')
        : '<p class="lp-empty">这一类的条目还在整理，可以先到 <a href="index.html#start">主页</a> 看对应方向的视频。</p>';
      return '<article class="rs-group" id="res-' + g.id + '">' +
        '<span class="lp-path-no">' + g.no + ' / ' + g.id.toUpperCase() + '</span>' +
        '<h3>' + esc(g.name) + '</h3>' +
        '<p class="rs-desc">' + esc(g.desc) + '</p>' +
        '<div class="rs-list">' + items + '</div>' +
        '<p class="rs-how">' + esc(g.how) + '</p>' +
      '</article>';
    }).join('');
    var total = GROUPS.reduce(function (n, g) { return n + pick(g).length; }, 0);
    var countEl = document.getElementById('rsCount');
    if (countEl) countEl.textContent = GROUPS.length + ' 类 · ' + total + ' 条入口';
  }
})();
