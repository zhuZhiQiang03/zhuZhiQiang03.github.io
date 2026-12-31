(function () {
  'use strict';

  var Z = window.ZHU || {};
  var esc = Z.esc || function (s) { return String(s == null ? '' : s); };
  var fmt = Z.fmt || function (n) { return String(n == null ? '' : n); };
  var D = window.SITE_DATA || {};
  var P = D.profile || {};
  var videos = D.videos || [];
  var arts = D.wechatArticles || [];
  var accounts = D.accounts || [];

  function comma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  var bio = document.getElementById('abBio');
  if (bio && P.bio) bio.textContent = P.bio;

  var dates = videos.concat(arts).map(function (x) { return x.date || ''; }).filter(Boolean).sort();
  var earliest = dates[0] || '';
  var latest = dates[dates.length - 1] || '';
  var totalWorks = videos.length + arts.length;
  var followers = accounts.reduce(function (n, a) { return n + (a.followers || 0); }, 0);
  var views = videos.reduce(function (n, v) { return n + (v.views || 0); }, 0);

  var stats = {
    works: String(totalWorks),
    platforms: String(accounts.length),
    followers: comma(followers),
    views: fmt(views),
    since: earliest ? earliest.slice(0, 7).replace('-', '.') : '—'
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-stat]'), function (el) {
    var k = el.getAttribute('data-stat');
    if (stats[k] != null) el.textContent = stats[k];
  });

  var syncedEl = document.getElementById('abSynced');
  if (syncedEl && D.updatedAt) syncedEl.textContent = D.updatedAt;

  /* 联系入口：能私信的平台 + 复制公众号名 */
  var contacts = document.getElementById('abContacts');
  if (contacts) {
    var names = { bilibili: 'B站私信', douyin: '抖音私信', xhs: '小红书私信' };
    var html = '';
    accounts.forEach(function (a) {
      if (a.url && names[a.id]) {
        html += '<a class="btn" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + names[a.id] + ' ↗</a>';
      }
    });
    html += '<button class="btn primary" type="button" data-copy="朱同学的工控笔记">复制公众号名称</button>';
    contacts.innerHTML = html;
  }

  /* 读者反馈墙：只渲染 feedback.js 里的真实条目，没有就显示空状态 */
  var fbHost = document.getElementById('fbList');
  if (fbHost) {
    var F = window.SITE_FEEDBACK || {};
    var items = Array.isArray(F.items) ? F.items : [];
    var FROM = { bilibili: 'B站', douyin: '抖音', xhs: '小红书', wechat: '公众号', group: '交流群', other: '' };
    if (!items.length) {
      fbHost.innerHTML = '<div class="fb-empty">' +
        '<b>这里暂时是空的。</b>' +
        '<p>只放真实的读者反馈，不写编的话。如果你照着站里的方法解决了一个问题，欢迎在公众号后台留言或到群里说一声——征得你同意后，我会脱敏贴到这里。</p>' +
        '<button class="btn" type="button" data-copy="朱同学的工控笔记">复制公众号名称去留言</button>' +
      '</div>';
    } else {
      fbHost.innerHTML = items.map(function (it) {
        var src = it.href
          ? '<a href="' + esc(it.href) + '" target="_blank" rel="noopener">' + (it.from === 'bilibili' ? '原视频' : '原帖') + ' ↗</a>'
          : '';
        var by = [it.by || '一位读者', FROM[it.from] || ''].filter(Boolean).join(' · ');
        return '<figure class="fb-card"><blockquote>' + esc(it.text || '') + '</blockquote>' +
          '<figcaption><cite>' + esc(by) + '</cite>' + src + '</figcaption></figure>';
      }).join('');
    }
  }

  /* 时间线里的“数据来自 D.updatedAt”，以及最后一条“最近更新” */
  var latestEl = document.getElementById('abLatest');
  if (latestEl && latest) latestEl.textContent = latest.replace(/-/g, '.');
})();
