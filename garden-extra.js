/* 园地补充：书影音（从视频标签里挑）与生活实验（读本机人生工作台状态） */
(function () {
  'use strict';

  var D = window.SITE_DATA || {};
  var videos = D.videos || [];

  function fmt(n) {
    if (n == null || !isFinite(Number(n))) return '';
    n = Number(n);
    return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(Math.round(n));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shortTitle(t) {
    return String(t || '').replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim() || String(t || '');
  }
  function pick(re, n) {
    return videos.filter(function (v) { return re.test(v.title || ''); })
      .sort(function (a, b) { return (b.views || 0) - (a.views || 0); })
      .slice(0, n || 3);
  }
  function fill(id, list, emptyText) {
    var host = document.getElementById(id);
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<p class="gm-tip">' + esc(emptyText) + '</p>';
      return;
    }
    host.innerHTML = list.map(function (v) {
      return '<a class="gm-item" href="' + esc(v.url) + '" target="_blank" rel="noopener">' +
        '<span>' + esc(shortTitle(v.title)) + '</span>' +
        '<b>' + fmt(v.views) + ' 播放</b></a>';
    }).join('');
  }

  fill('gmMusic', pick(/黄霄雲|林俊杰|唱歌|演唱会|听音乐/, 3), '还没有带音乐标签的视频。');
  fill('gmDesk', pick(/桌搭|我的桌面|键盘|电竞房|自习室/, 3), '还没有带桌搭标签的视频。');

  /* 生活实验：读取 life 工作台的本地记录（hpg_workbench_v2） */
  var copyEl = document.getElementById('prCopy');
  var statsEl = document.getElementById('prStats');
  if (copyEl && statsEl) {
    var state = null;
    try { state = JSON.parse(localStorage.getItem('hpg_workbench_v2') || 'null'); } catch (e) {}
    var items = state && state.items && typeof state.items === 'object' ? state.items : {};
    var doing = 0, done = 0, todo = 0;
    Object.keys(items).forEach(function (k) {
      var s = items[k] && items[k].status;
      if (s === 'doing') doing++;
      else if (s === 'done') done++;
      else if (s === 'todo') todo++;
    });
    var total = doing + done + todo;
    if (!total) {
      copyEl.innerHTML = '这台设备上还没有记录。去<b>人生工作台</b>挑几条真正想试的——最好是不花钱、今天就能开始的——标成「进行中」，这里就会显示你自己的实验清单和进度。';
      statsEl.innerHTML = '';
    } else {
      copyEl.innerHTML = '你在这台设备的人生工作台里记了 <b>' + total + '</b> 条：进行中 <b>' + doing + '</b> 条，已完成 <b>' + done + '</b> 条' + (todo ? '，待办 <b>' + todo + '</b> 条' : '') + '。记录只存在这个浏览器里，换设备不会同步。';
      statsEl.innerHTML =
        '<div class="pr-stat"><b>' + doing + '</b><span>进行中</span></div>' +
        '<div class="pr-stat"><b>' + done + '</b><span>已完成</span></div>' +
        '<div class="pr-stat"><b>' + todo + '</b><span>待办</span></div>';
    }
  }
})();
