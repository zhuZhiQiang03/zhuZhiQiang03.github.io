/* 全站共用增强：离线缓存注册、站内链接预取、子页面「回到顶部」、更新提示
 * 各页面在 </body> 前引入；不需要页面本身做任何配合。 */
(function () {
  'use strict';

  var script = document.currentScript;
  var base;
  try { base = script && script.src ? new URL('.', script.src) : new URL('./', location.href); }
  catch (e) { base = null; }

  /* ---------- 1. 回到顶部（页面自己没有 #toTop、也没有底部快捷栏时自动注入） ---------- */
  function initToTop() {
    if (document.getElementById('toTop') || document.querySelector('.mobile-dock')) return;
    /* 只用带了站点样式表的页面（例如独立的 404 页不需要） */
    if (!document.querySelector('link[href*="styles.css"]')) return;
    var btn = document.createElement('button');
    btn.className = 'to-top solo';
    btn.id = 'toTop';
    btn.type = 'button';
    btn.setAttribute('aria-label', '回到顶部');
    btn.title = '回到顶部';
    btn.textContent = '↑';
    document.body.appendChild(btn);
    var ticking = false;
    function sync() {
      ticking = false;
      btn.classList.toggle('show', (window.scrollY || window.pageYOffset || 0) > 600);
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(sync);
    }, { passive: true });
    btn.addEventListener('click', function () {
      var reduce = false;
      try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }
      catch (e) { window.scrollTo(0, 0); }
    });
    sync();
  }

  /* ---------- 2. 站内链接预取：鼠标悬停或手指按下时提前拉取目标页 ---------- */
  function initPrefetch() {
    if (location.protocol === 'file:') return;
    try {
      var c = navigator.connection;
      if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    } catch (e) {}
    var seen = {};
    function prefetch(a) {
      if (!a || !a.href) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (e) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return;
      var isPage = /\.html?$/i.test(url.pathname) || url.pathname.charAt(url.pathname.length - 1) === '/';
      if (!isPage) return;
      var key = url.pathname + url.search;
      if (seen[key] || Object.keys(seen).length > 12) return;
      seen[key] = 1;
      var l = document.createElement('link');
      l.rel = 'prefetch';
      l.href = key;
      document.head.appendChild(l);
    }
    function find(e) { return e.target && e.target.closest ? e.target.closest('a[href]') : null; }
    document.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      prefetch(find(e));
    }, { passive: true });
    document.addEventListener('touchstart', function (e) {
      prefetch(find(e));
    }, { passive: true });
  }

  /* ---------- 3. 离线缓存 + 新版本提示 ---------- */
  function showUpdateBar(worker) {
    if (document.getElementById('swUpdate')) return;
    var bar = document.createElement('div');
    bar.id = 'swUpdate';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:300;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:7px 8px 7px 14px;border-radius:999px;background:#0f1c2e;color:#eaf2fc;font:13px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.35);border:1px solid rgba(148,175,210,.28)';
    bar.innerHTML =
      '<span style="white-space:nowrap">站点有新版本</span>' +
      '<button type="button" data-sw="go" style="min-height:34px;padding:0 14px;border-radius:999px;border:0;background:#ffb454;color:#1a1204;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap">立即刷新</button>' +
      '<button type="button" data-sw="x" aria-label="关闭更新提示" style="width:34px;height:34px;border-radius:50%;border:0;background:transparent;color:#93a7bf;font-size:17px;line-height:1;cursor:pointer">×</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sw]') : null;
      if (!b) return;
      if (b.dataset.sw === 'x') { bar.remove(); return; }
      try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (err) {}
      /* 如果页面不是被 SW 接管（极少见），直接刷新 */
      if (!navigator.serviceWorker.controller) location.reload();
    });
  }

  function initSW() {
    if (!('serviceWorker' in navigator) || !base) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    var swUrl = new URL('sw.js', base).href;
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register(swUrl).then(function (reg) {
      function notify(worker) {
        if (!worker || !navigator.serviceWorker.controller) return;
        showUpdateBar(worker);
      }
      if (reg.waiting) notify(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed') notify(w);
        });
      });
      /* 手机端从后台切回前台时检查一次更新 */
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
      });
    }).catch(function () {});
  }

  /* ---------- 4. 未手动选过主题时，跟随系统深浅色实时切换 ---------- */
  function initSystemTheme() {
    var mq;
    try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) { return; }
    function onChange() {
      var stored = null;
      try { stored = localStorage.getItem('zhu-theme'); } catch (e) {}
      if (stored === 'light' || stored === 'dark') return;
      var t = mq.matches ? 'dark' : 'light';
      if (document.documentElement.dataset.theme === t) return;
      document.documentElement.dataset.theme = t;
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) { var c = m.getAttribute('data-' + t); if (c) m.setAttribute('content', c); }
      var btn = document.getElementById('themeBtn');
      if (btn) btn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      try { document.dispatchEvent(new CustomEvent('zhu:themechange', { detail: { theme: t } })); } catch (e) {}
    }
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  /* ---------- 5. 背景音乐：原创轻钢琴，多曲可切换（播放状态存本机） ---------- */
  function initMusic() {
    if (!document.querySelector('link[href*="styles.css"]')) return;
    if (document.getElementById('bgmPlayer')) return;
    var TRACKS = [
      { file: 'assets/music/morning.mp3', title: '晨光', sub: '温暖明亮 · 轻钢琴' },
      { file: 'assets/music/night.mp3', title: '静夜', sub: '安静舒缓 · 轻钢琴' },
      { file: 'assets/music/stream.mp3', title: '流水', sub: '流动轻柔 · 轻钢琴' }
    ];
    var KEY = 'zhu-bgm';
    var saved = { on: false, idx: 0, vol: 0.35 };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        saved.on = !!raw.on;
        saved.idx = (typeof raw.idx === 'number' && raw.idx >= 0 && raw.idx < TRACKS.length) ? raw.idx : 0;
        saved.vol = (typeof raw.vol === 'number' && raw.vol >= 0 && raw.vol <= 1) ? raw.vol : 0.35;
      }
    } catch (e) {}
    function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }
    function trackUrl(i) {
      return new URL(TRACKS[i].file, base || new URL('./', location.href)).href;
    }
    var audio = new Audio();
    audio.preload = 'none';
    audio.volume = saved.vol;
    var state = { idx: saved.idx, open: false, hasSrc: false, playing: false };
    var resumePending = false;

    var wrap = document.createElement('div');
    wrap.className = 'bgm-player';
    wrap.id = 'bgmPlayer';
    var listHtml = TRACKS.map(function (t, i) {
      return '<button class="bgm-item" type="button" role="listitem" data-bgm-track="' + i + '">' +
        '<span class="bgm-item-no">0' + (i + 1) + '</span>' +
        '<span class="bgm-item-txt"><b>' + t.title + '</b><span>' + t.sub + '</span></span>' +
        '<span class="bgm-item-eq" aria-hidden="true"><i></i><i></i><i></i></span></button>';
    }).join('');
    wrap.innerHTML =
      '<button class="bgm-toggle" id="bgmToggle" type="button" aria-label="打开背景音乐播放器" aria-expanded="false" aria-controls="bgmPanel" title="背景音乐 · 轻钢琴">' +
        '<span class="bgm-note" aria-hidden="true">♪</span>' +
        '<span class="bgm-eq" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '</button>' +
      '<div class="bgm-panel" id="bgmPanel" role="region" aria-label="背景音乐播放器" hidden>' +
        '<div class="bgm-head"><span class="bgm-kicker">BGM · 原创轻钢琴</span><button class="bgm-hide" id="bgmHide" type="button" aria-label="收起播放器">×</button></div>' +
        '<div class="bgm-now"><div class="bgm-cover" aria-hidden="true">♪</div><div class="bgm-now-txt"><b id="bgmTitle"></b><span id="bgmSub"></span></div></div>' +
        '<div class="bgm-progress"><span id="bgmTime">0:00</span><div class="bgm-bar" id="bgmBar"><i id="bgmFill"></i></div><span id="bgmDur">0:00</span></div>' +
        '<div class="bgm-ctrl">' +
          '<button class="bgm-skip" id="bgmPrev" type="button" aria-label="上一首" title="上一首">⏮</button>' +
          '<button class="bgm-play" id="bgmPlay" type="button" aria-label="播放" title="播放 / 暂停">▶</button>' +
          '<button class="bgm-skip" id="bgmNext" type="button" aria-label="下一首" title="下一首">⏭</button>' +
        '</div>' +
        '<label class="bgm-vol"><span>音量</span><input id="bgmVol" type="range" min="0" max="100" step="5" value="' + Math.round(saved.vol * 100) + '" aria-label="背景音乐音量"></label>' +
        '<div class="bgm-list" id="bgmList" role="list" aria-label="切换曲目">' + listHtml + '</div>' +
        '<p class="bgm-foot">本站原创钢琴纯音乐 · 无第三方版权，可商用</p>' +
      '</div>';
    document.body.appendChild(wrap);

    var toggle = document.getElementById('bgmToggle');
    var panel = document.getElementById('bgmPanel');
    var titleEl = document.getElementById('bgmTitle');
    var subEl = document.getElementById('bgmSub');
    var playBtn = document.getElementById('bgmPlay');
    var timeEl = document.getElementById('bgmTime');
    var durEl = document.getElementById('bgmDur');
    var fillEl = document.getElementById('bgmFill');
    var barEl = document.getElementById('bgmBar');
    var volEl = document.getElementById('bgmVol');
    var listEl = document.getElementById('bgmList');

    function fmt(sec) {
      if (!isFinite(sec) || sec < 0) sec = 0;
      var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
    function sync() {
      var t = TRACKS[state.idx];
      titleEl.textContent = t.title;
      subEl.textContent = t.sub;
      wrap.classList.toggle('is-playing', state.playing);
      toggle.setAttribute('aria-label', state.playing ? '背景音乐播放中，点击打开播放器' : '打开背景音乐播放器');
      playBtn.textContent = state.playing ? '❚❚' : '▶';
      playBtn.setAttribute('aria-label', state.playing ? '暂停背景音乐' : '播放背景音乐');
      playBtn.title = state.playing ? '暂停' : '播放';
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-bgm-track]'), function (b) {
        var on = Number(b.getAttribute('data-bgm-track')) === state.idx;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      fillEl.style.width = '0%';
      timeEl.textContent = '0:00';
      durEl.textContent = '0:00';
    }
    function loadTrack(i, autoplay) {
      state.idx = i;
      saved.idx = i;
      save();
      state.hasSrc = true;
      audio.preload = 'metadata';
      audio.src = trackUrl(i);
      sync();
      if (autoplay) play();
    }
    function play() {
      if (!state.hasSrc) {
        loadTrack(state.idx, false);
      }
      var p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          state.playing = false;
          resumePending = saved.on;
          sync();
        });
      }
    }
    function pause() {
      audio.pause();
    }
    function setOpen(open) {
      state.open = !!open;
      panel.hidden = !state.open;
      toggle.setAttribute('aria-expanded', state.open ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () {
      var willOpen = !state.open;
      setOpen(willOpen);
      if (willOpen && !state.playing) play();
    });
    document.getElementById('bgmHide').addEventListener('click', function () { setOpen(false); });
    playBtn.addEventListener('click', function () {
      if (audio.paused) play(); else pause();
    });
    document.getElementById('bgmPrev').addEventListener('click', function () {
      var playing = state.playing || !audio.paused;
      var next = (state.idx - 1 + TRACKS.length) % TRACKS.length;
      loadTrack(next, playing);
    });
    document.getElementById('bgmNext').addEventListener('click', function () {
      var playing = state.playing || !audio.paused;
      var next = (state.idx + 1) % TRACKS.length;
      loadTrack(next, playing);
    });
    listEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-bgm-track]') : null;
      if (!b) return;
      var i = Number(b.getAttribute('data-bgm-track'));
      if (i === state.idx && !audio.paused) { pause(); return; }
      loadTrack(i, true);
    });
    volEl.addEventListener('input', function () {
      var v = Math.max(0, Math.min(1, Number(volEl.value) / 100));
      audio.volume = v;
      saved.vol = v;
      save();
    });
    audio.addEventListener('playing', function () {
      state.playing = true;
      saved.on = true;
      save();
      sync();
    });
    audio.addEventListener('pause', function () {
      if (!state.playing) return;
      state.playing = false;
      saved.on = false;
      save();
      sync();
    });
    audio.addEventListener('ended', function () {
      loadTrack((state.idx + 1) % TRACKS.length, true);
    });
    function syncDuration() {
      if (isFinite(audio.duration) && audio.duration > 0) durEl.textContent = fmt(audio.duration);
    }
    audio.addEventListener('loadedmetadata', syncDuration);
    audio.addEventListener('durationchange', syncDuration);
    audio.addEventListener('timeupdate', function () {
      syncDuration();
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      var pct = Math.max(0, Math.min(100, audio.currentTime / audio.duration * 100));
      fillEl.style.width = pct + '%';
      timeEl.textContent = fmt(audio.currentTime);
    });
    barEl.addEventListener('click', function (e) {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      var r = barEl.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      try { audio.currentTime = p * audio.duration; } catch (err) {}
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.open) setOpen(false);
    });
    // 跨页续播时如果被浏览器自动播放策略拦截，等用户下一次点击页面再恢复
    document.addEventListener('pointerdown', function () {
      if (resumePending && saved.on && audio.paused) {
        resumePending = false;
        audio.play().catch(function () {});
      }
    }, { passive: true });
    sync();
    if (saved.on) {
      loadTrack(state.idx, true);
    }
  }

  /* ---------- 6. 动态背景：极光缓动 + 鼠标视差 + 轻量光点（canvas，随主题取色） ---------- */
  function initBgFx() {
    if (document.getElementById('bgFx')) return;
    if (!document.querySelector('link[href*="styles.css"]')) return;
    var bg = document.querySelector('.bg-grid');
    if (!bg) return;
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (reduce) return;
    var root = document.documentElement;
    var fine = false;
    try { fine = window.matchMedia('(pointer: fine)').matches; } catch (e) {}
    var ptr = { x: 0.5, y: 0.5 };

    /* 6.1 鼠标视差：极光层轻微位移（仅精确指针设备） */
    if (fine) {
      var ax = 0, ay = 0, tx = 0, ty = 0, rafA = 0;
      var stepA = function () {
        rafA = 0;
        ax += (tx - ax) * 0.09;
        ay += (ty - ay) * 0.09;
        root.style.setProperty('--bg-px', ax.toFixed(2) + 'px');
        root.style.setProperty('--bg-py', ay.toFixed(2) + 'px');
        if (Math.abs(tx - ax) > 0.05 || Math.abs(ty - ay) > 0.05) rafA = requestAnimationFrame(stepA);
      };
      var onMove = function (e) {
        if (e.pointerType === 'touch') return;
        tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -20;
        ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -14;
        if (!rafA) rafA = requestAnimationFrame(stepA);
      };
      document.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('mouseleave', function () { tx = 0; ty = 0; if (!rafA) rafA = requestAnimationFrame(stepA); });
    }

    /* 6.2 悬浮光点 canvas */
    var cv = document.createElement('canvas');
    cv.id = 'bgFx';
    cv.className = 'bg-fx';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d');
    if (!ctx) { if (cv.parentNode) cv.parentNode.removeChild(cv); return; }

    var W = 0, H = 0, DPR = 1, raf = 0, last = 0, running = false;
    var parts = [], sprites = [], palette = [];
    var colorCache = {};
    function toRgba(color, a) {
      var key = color + '|' + a;
      if (colorCache[key]) return colorCache[key];
      try {
        var c = document.createElement('canvas'); c.width = 1; c.height = 1;
        var x = c.getContext('2d');
        x.fillStyle = '#000'; x.fillStyle = color; x.fillRect(0, 0, 1, 1);
        var d = x.getImageData(0, 0, 1, 1).data;
        var out = 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + a + ')';
        colorCache[key] = out;
        return out;
      } catch (e) { return color; }
    }
    function readColors() {
      var cs = getComputedStyle(root);
      return [
        (cs.getPropertyValue('--accent') || '').trim() || '#ffb454',
        (cs.getPropertyValue('--accent2') || '').trim() || '#5aa9ff',
        (cs.getPropertyValue('--good') || '').trim() || '#35d0aa'
      ];
    }
    function buildSprites() {
      var colors = readColors();
      palette = colors.map(function (c) { return toRgba(c, 1); });
      sprites = colors.map(function (color) {
        var sp = document.createElement('canvas'); sp.width = sp.height = 64;
        var c = sp.getContext('2d');
        var g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, toRgba(color, 0.95));
        g.addColorStop(0.18, toRgba(color, 0.6));
        g.addColorStop(0.48, toRgba(color, 0.18));
        g.addColorStop(1, toRgba(color, 0));
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
        return sp;
      });
    }
    function makeParticle(anywhere) {
      var depth = Math.random();
      return {
        x: Math.random(), y: anywhere ? Math.random() : 1.05,
        r: 0.9 + Math.random() * 1.5 + depth * 0.7,
        vy: 0.000012 + Math.random() * 0.000022,
        sway: 0.008 + Math.random() * 0.026,
        w: 0.00022 + Math.random() * 0.00038,
        ph: Math.random() * Math.PI * 2,
        tw: 0.0014 + Math.random() * 0.002,
        alpha: 0.26 + Math.random() * 0.4,
        depth: depth,
        ci: Math.random() < 0.52 ? 0 : (Math.random() < 0.7 ? 1 : 2)
      };
    }
    function resize() {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var target = W < 760 ? 13 : (W < 1080 ? 19 : 26);
      while (parts.length < target) parts.push(makeParticle(true));
      if (parts.length > target) parts.length = target;
    }
    function frame(now) {
      if (!running) return;
      var dt = Math.min(50, Math.max(8, now - last));
      last = now;
      ctx.clearRect(0, 0, W, H);
      var ox = ptr.x - 0.5, oy = ptr.y - 0.5;
      var pos = [];
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y -= p.vy * dt;
        if (p.y < -0.06) { p.y = 1.06; p.x = Math.random(); }
        var nx = p.x + Math.sin(now * p.w + p.ph) * p.sway;
        var px = (nx + ox * 0.024 * (0.4 + p.depth)) * W;
        var py = (p.y + oy * 0.02 * (0.4 + p.depth)) * H;
        pos.push(px, py);
        var tws = 0.6 + 0.4 * Math.sin(now * p.tw + p.ph * 1.7);
        var sp = sprites[p.ci];
        if (!sp) continue;
        var size = p.r * 13;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * tws));
        ctx.drawImage(sp, px - size / 2, py - size / 2, size, size);
      }
      if (W >= 900 && parts.length) {
        ctx.lineWidth = 1;
        for (var a = 0; a < parts.length; a++) {
          for (var b = a + 1; b < parts.length; b++) {
            var dx = pos[a * 2] - pos[b * 2], dy = pos[a * 2 + 1] - pos[b * 2 + 1];
            var d2 = dx * dx + dy * dy;
            if (d2 < 12100) {
              var al = (1 - Math.sqrt(d2) / 110) * 0.16;
              if (al < 0.025) continue;
              ctx.globalAlpha = al;
              ctx.strokeStyle = palette[parts[a].ci];
              ctx.beginPath(); ctx.moveTo(pos[a * 2], pos[a * 2 + 1]); ctx.lineTo(pos[b * 2], pos[b * 2 + 1]); ctx.stroke();
            }
          }
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (running) return;
      running = true; last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    document.addEventListener('pointermove', function (e) {
      ptr.x = e.clientX / W; ptr.y = e.clientY / H;
    }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener('resize', function () {
      clearTimeout(resize._t);
      resize._t = setTimeout(resize, 180);
    }, { passive: true });

    buildSprites();
    resize();
    start();
    try {
      new MutationObserver(buildSprites).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
  }

  function go() { initToTop(); initPrefetch(); initSW(); initSystemTheme(); initMusic(); initBgFx(); }
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
})();
