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

  /* ---------- 5. 背景音乐：原创抒情钢琴（治愈系 / 抒情钢琴听感），进入站点自动播放 ---------- */
  function initMusic() {
    if (!document.querySelector('link[href*="styles.css"]')) return;
    if (document.getElementById('bgmPlayer')) return;
    var TRACKS = [
      { file: 'assets/music/sunset.mp3', title: '落日弥漫', sub: '落日余晖 · 抒情钢琴', mood: 0 },
      { file: 'assets/music/galaxy.mp3', title: '星河', sub: '梦幻星河 · 钢琴与星铃', mood: 1 },
      { file: 'assets/music/firefly.mp3', title: '萤火', sub: '夜色微光 · 钢琴与弦乐', mood: 2 },
      { file: 'assets/music/memory.mp3', title: '旧日回响', sub: '回忆流淌 · 钢琴与弦乐', mood: 3 },
      { file: 'assets/music/morning.mp3', title: '晨光', sub: '温暖明亮 · 轻钢琴', mood: 0 },
      { file: 'assets/music/night.mp3', title: '静夜', sub: '安静舒缓 · 轻钢琴', mood: 1 },
      { file: 'assets/music/stream.mp3', title: '流水', sub: '流动轻柔 · 轻钢琴', mood: 2 }
    ];
    var KEY = 'zhu-bgm';
    var saved = { on: true, idx: 0, vol: 0.35, time: 0, tIdx: 0 };
    var resumePos = 0;
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        saved.on = (typeof raw.on === 'boolean') ? raw.on : true;
        saved.idx = (typeof raw.idx === 'number' && raw.idx >= 0 && raw.idx < TRACKS.length) ? raw.idx : 0;
        saved.vol = (typeof raw.vol === 'number' && raw.vol >= 0 && raw.vol <= 1) ? raw.vol : 0.35;
        if (typeof raw.time === 'number' && raw.time > 0 && raw.time < 3600 && raw.tIdx === saved.idx) { resumePos = raw.time; saved.time = resumePos; }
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
    var resumePending = false, lastPosSave = 0, playSeq = 0;
    /* 音量淡入淡出（切歌 / 暂停不再生硬截断）+ 音乐律动分析（背景随音乐轻轻呼吸） */
    var gain = 1, fadeRaf = 0, pausing = false, hadGesture = false;
    var audioCtx = null, analyser = null, freqData = null, anaRaf = 0, levelCur = 0, ctxFailed = false;
    function applyVol() {
      audio.volume = Math.max(0, Math.min(1, saved.vol * gain));
    }
    function fadeTo(to, ms, done) {
      if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = 0; }
      if (ms <= 0) { gain = to; applyVol(); if (done) done(); return; }
      var from = gain, t0 = 0;
      var step = function (now) {
        if (!t0) t0 = now;
        var k = Math.min(1, (now - t0) / ms);
        var e = to > from ? 1 - Math.pow(1 - k, 2) : k * k;
        gain = from + (to - from) * e;
        applyVol();
        if (k < 1) fadeRaf = requestAnimationFrame(step);
        else { fadeRaf = 0; if (done) done(); }
      };
      fadeRaf = requestAnimationFrame(step);
    }
    function initAnalyser() {
      if (analyser || ctxFailed || !hadGesture) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { ctxFailed = true; return; }
        audioCtx = new AC();
        var src = audioCtx.createMediaElementSource(audio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.82;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      } catch (e) { analyser = null; ctxFailed = true; }
    }
    function startAnalyser() {
      if (!analyser) initAnalyser();
      if (!analyser || anaRaf) return;
      try { if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
      var tick = function () {
        anaRaf = 0;
        if (!analyser) { if (bgFx) bgFx.pulse(0); return; }
        anaRaf = requestAnimationFrame(tick);
        if (!state.playing || audio.paused) { levelCur = 0; if (bgFx) bgFx.pulse(0); return; }
        try { analyser.getByteFrequencyData(freqData); } catch (e) { return; }
        var n = Math.min(18, freqData.length), sum = 0, i;
        for (i = 1; i < n; i++) sum += freqData[i];
        var raw = sum / ((n - 1) * 255);
        var v = Math.min(1, raw / Math.max(0.18, saved.vol) * 0.36);
        levelCur += (v - levelCur) * 0.22;
        if (bgFx) bgFx.pulse(levelCur);
      };
      anaRaf = requestAnimationFrame(tick);
    }
    function stopAnalyser() {
      if (anaRaf) { cancelAnimationFrame(anaRaf); anaRaf = 0; }
      levelCur = 0;
      if (bgFx) bgFx.pulse(0);
    }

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
      '<button class="bgm-tip" id="bgmTip" type="button" hidden>点一下页面，音乐自动响起</button>' +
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
    var tipEl = document.getElementById('bgmTip');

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
      var waiting = !state.playing && resumePending && saved.on;
      wrap.classList.toggle('is-waiting', waiting);
      if (tipEl) tipEl.hidden = !waiting;
      if (bgFx) bgFx.mood(state.playing ? t.mood : null);
      toggle.setAttribute('aria-label', state.playing ? '背景音乐播放中，点击打开播放器' : (waiting ? '点一下页面即可播放背景音乐，点击可打开播放器' : '打开背景音乐播放器'));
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
    function loadTrack(i, autoplay, startAt) {
      state.idx = i;
      saved.idx = i;
      saved.tIdx = i;
      var at = (startAt && startAt > 1) ? Math.round(startAt * 10) / 10 : 0;
      saved.time = at;
      save();
      state.hasSrc = true;
      audio.preload = 'metadata';
      /* 续播位置用媒体片段 #t= 交给浏览器处理：元数据就绪即定位，自动播放被拦截后首次手势起播也能从该位置开始 */
      audio.src = trackUrl(i) + (at ? '#t=' + at : '');
      resumePos = 0;
      sync();
      if (autoplay) play();
    }
    function play() {
      if (!state.hasSrc) loadTrack(state.idx, false, resumePos);
      pausing = false;
      saved.on = true;
      save();
      if (!state.playing) { gain = 0; applyVol(); }
      var seq = ++playSeq;
      var p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          if (seq !== playSeq) return;
          if (!audio.paused) return;
          state.playing = false;
          resumePending = true;            /* 被浏览器自动播放策略拦截：等第一次点击 / 按键后续播 */
          sync();
        });
      }
      fadeTo(1, 750);
      if (hadGesture) startAnalyser();
    }
    function pause() {
      if (pausing) return;
      pausing = true;
      stopAnalyser();
      fadeTo(0, 150, function () {
        if (pausing) { pausing = false; audio.pause(); }
      });
    }
    function switchTrack(i) {
      var playing = state.playing || (!audio.paused && !audio.ended);
      if (!playing) { loadTrack(i, false); return; }
      stopAnalyser();
      pausing = false;
      fadeTo(0, 130, function () { loadTrack(i, true); });
    }
    function setOpen(open) {
      state.open = !!open;
      panel.hidden = !state.open;
      toggle.setAttribute('aria-expanded', state.open ? 'true' : 'false');
      if (state.open) {
        var act = listEl.querySelector('.bgm-item.is-active');
        if (act && act.scrollIntoView) { try { act.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
      }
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
      switchTrack((state.idx - 1 + TRACKS.length) % TRACKS.length);
    });
    document.getElementById('bgmNext').addEventListener('click', function () {
      switchTrack((state.idx + 1) % TRACKS.length);
    });
    listEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-bgm-track]') : null;
      if (!b) return;
      var i = Number(b.getAttribute('data-bgm-track'));
      if (i === state.idx) {
        if (state.playing || pausing) pause(); else play();
        return;
      }
      switchTrack(i);
    });
    volEl.addEventListener('input', function () {
      var v = Math.max(0, Math.min(1, Number(volEl.value) / 100));
      saved.vol = v;
      applyVol();
      save();
    });
    audio.addEventListener('playing', function () {
      state.playing = true;
      saved.on = true;
      resumePending = false;
      save();
      sync();
    });
    audio.addEventListener('pause', function () {
      if (!state.playing) return;
      state.playing = false;
      saved.on = false;
      saved.time = audio.currentTime || 0;
      saved.tIdx = state.idx;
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
      var now = Date.now();
      if (state.playing && audio.currentTime > 1 && now - lastPosSave > 1200) {
        lastPosSave = now;
        saved.time = Math.round(audio.currentTime * 10) / 10;
        saved.tIdx = state.idx;
        save();
      }
    });
    barEl.addEventListener('click', function (e) {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      var r = barEl.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      try { audio.currentTime = p * audio.duration; } catch (err) {}
      saved.time = Math.round(audio.currentTime * 10) / 10;
      saved.tIdx = state.idx;
      save();
    });
    if (tipEl) tipEl.addEventListener('click', function (e) { e.stopPropagation(); play(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.open) setOpen(false);
    });
    // 跨页续播时如果被浏览器自动播放策略拦截，等用户下一次点击页面再恢复
    /* 首次用户手势后再接入音频分析，避免 AudioContext 被挂起导致无声 */
    document.addEventListener('pointerdown', function () {
      hadGesture = true;
      if (resumePending && saved.on && audio.paused) {
        resumePending = false;
        play();
      } else if (state.playing) {
        startAnalyser();
      }
    }, { capture: true, passive: true });
    document.addEventListener('keydown', function (e) {
      hadGesture = true;
      if (e.key === 'Tab' || e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
      if (resumePending && saved.on && audio.paused) {
        resumePending = false;
        play();
      }
    }, { capture: true, passive: true });
    sync();
    if (saved.on) {
      loadTrack(state.idx, true, resumePos);
    }
  }

  /* ---------- 6. 动态背景：极光光带 + 星云光晕 + 星尘 + 指针柔光（canvas，随主题取色，跟随背景音乐律动） ---------- */
  var bgFx = null;                 /* 背景音乐联动接口：bgFx.pulse(0..1) / bgFx.mood(0|1|2|3|null) */
  var BG_MOODS = [[1.34, 0.76, 0.70], [0.60, 1.32, 0.86], [0.72, 0.92, 1.36], [1.14, 1.10, 0.84]];  /* 暖（落日/晨光）/ 蓝（星河/静夜）/ 青（萤火/流水）/ 暖蓝交融（旧日回响） */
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
    var ptr = { x: 0.5, y: 0.34 };

    /* 6.1 鼠标视差：CSS 极光层轻微位移（仅精确指针设备） */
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

    /* 6.2 画布：低分辨率极光层放大铺满 + 全分辨率星尘 */
    var cv = document.createElement('canvas');
    cv.id = 'bgFx';
    cv.className = 'bg-fx';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d');
    if (!ctx) { if (cv.parentNode) cv.parentNode.removeChild(cv); return; }

    var grain = document.createElement('div');
    grain.className = 'bg-noise';
    grain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(grain);

    var aur = document.createElement('canvas');
    var actx = aur.getContext('2d');
    if (!actx) return;

    var AUR = 0.2;                     /* 极光层离屏比例：越小越柔，也更省电 */
    var W = 0, H = 0, DPR = 1, AW = 0, AH = 0, raf = 0, last = 0, running = false;
    var light = root.getAttribute('data-theme') === 'light';
    var TH = null;                     /* 当前主题色板 */

    /* 光带：斜向缓慢摆动的椭圆柔光，构成极光主体 */
    var BANDS = [
      { x: 0.74, y: 0.10, rx: 0.78, ry: 0.15, rot: -0.42, sw: 0.05, ci: 1, a: 0.44, sp: 0.000070, ph: 0.2, ax: 0.05, ay: 0.03, rs: 0.000045 },
      { x: 0.20, y: 0.04, rx: 0.60, ry: 0.11, rot: 0.30, sw: 0.05, ci: 0, a: 0.36, sp: 0.000090, ph: 2.4, ax: 0.04, ay: 0.03, rs: -0.000050 },
      { x: 0.62, y: 0.96, rx: 0.72, ry: 0.14, rot: -0.10, sw: 0.04, ci: 2, a: 0.24, sp: 0.000080, ph: 4.0, ax: 0.06, ay: 0.02, rs: 0.000038 }
    ];
    /* 环境光晕：大面积柔光，负责整体氛围 */
    var BLOBS = [
      { x: 0.65, y: -0.04, r: 0.62, ci: 1, a: 0.26, ax: 0.05, ay: 0.04, sp: 0.000072, ph: 1.7 },
      { x: 0.95, y: 0.30, r: 0.50, ci: 1, a: 0.30, ax: 0.05, ay: 0.05, sp: 0.000086, ph: 3.1 },
      { x: 0.88, y: 0.86, r: 0.48, ci: 2, a: 0.20, ax: 0.06, ay: 0.04, sp: 0.000095, ph: 4.4 },
      { x: 0.36, y: 0.55, r: 0.62, ci: 1, a: 0.10, ax: 0.07, ay: 0.05, sp: 0.000058, ph: 5.2 },
      { x: 0.02, y: 0.90, r: 0.42, ci: 0, a: 0.12, ax: 0.05, ay: 0.03, sp: 0.000066, ph: 2.6 }
    ];

    function themePack() {
      return light
        ? { rgb: ['226,132,44', '88,132,236', '36,168,148'], mix: 'source-over', m: 0.44, glow: '255,150,60', glowA: 0.05, starCols: ['176,104,24', '40,92,190', '16,132,116'], core: '96,118,150' }
        : { rgb: ['255,170,70', '96,150,255', '46,204,180'], mix: 'lighter', m: 1, glow: '255,186,90', glowA: 0.075, starCols: ['255,176,46', '90,169,255', '53,208,170'], core: '255,255,255' };
    }

    /* 星尘：预渲染精灵，按主题换色 */
    var sprites = [], spCore = null, parts = [];
    function makeSprite(rgb, isCore) {
      var sp = document.createElement('canvas');
      sp.width = sp.height = 64;
      var c = sp.getContext('2d');
      if (!c) return sp;
      var g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(' + (isCore ? '255,255,255' : rgb) + ',1)');
      g.addColorStop(0.16, 'rgba(' + rgb + ',0.72)');
      g.addColorStop(0.42, 'rgba(' + rgb + ',0.22)');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      return sp;
    }
    function buildSprites() {
      TH = themePack();
      sprites = TH.starCols.map(function (c) { return makeSprite(c, false); });
      spCore = makeSprite(TH.core, !light);
    }
    function makeParticle(anywhere) {
      var big = Math.random() < (light ? 0.05 : 0.12);
      return {
        x: Math.random(), y: anywhere ? Math.random() : 1.05,
        r: big ? 1.7 + Math.random() * 1.0 : 0.45 + Math.random() * 0.75,
        big: big,
        vy: 0.000010 + Math.random() * 0.000018,
        sway: 0.006 + Math.random() * 0.02,
        w: 0.00018 + Math.random() * 0.0003,
        ph: Math.random() * Math.PI * 2,
        tw: 0.0012 + Math.random() * 0.0018,
        alpha: big ? 0.18 + Math.random() * 0.16 : (light ? 0.30 + Math.random() * 0.26 : 0.38 + Math.random() * 0.42),
        ci: Math.random() < 0.46 ? 0 : (Math.random() < 0.74 ? 1 : 2)
      };
    }
    function resize() {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      AW = Math.max(48, Math.round(W * AUR)); AH = Math.max(48, Math.round(H * AUR));
      aur.width = AW; aur.height = AH;
      var target = W < 760 ? 22 : 46;
      while (parts.length < target) parts.push(makeParticle(true));
      if (parts.length > target) parts.length = target;
    }

    /* 6.3 逐帧绘制：极光层（光晕 + 光带 + 指针柔光）→ 铺满 → 星尘 → 大星点连线 */
    var pulseT = 0, pulseCur = 0, moodT = null, moodCur = [1, 1, 1];
    var gx = 0.5, gy = 0.34;
    function drawAurora(now) {
      var p = TH, M = p.m * (1 + pulseCur * 0.22), maxA = Math.max(AW, AH), i, b, mb;
      actx.globalAlpha = 1;
      actx.clearRect(0, 0, AW, AH);
      actx.globalCompositeOperation = p.mix;
      for (i = 0; i < BLOBS.length; i++) {
        b = BLOBS[i]; mb = moodCur[b.ci];
        var x = (b.x + Math.sin(now * b.sp + b.ph) * b.ax) * AW;
        var y = (b.y + Math.cos(now * b.sp * 1.27 + b.ph) * b.ay) * AH;
        var r = b.r * maxA * (0.9 + 0.12 * Math.sin(now * b.sp * 1.6 + b.ph));
        var a = b.a * M * mb;
        if (a <= 0.002) continue;
        var g = actx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + p.rgb[b.ci] + ',' + a.toFixed(3) + ')');
        g.addColorStop(0.36, 'rgba(' + p.rgb[b.ci] + ',' + (a * 0.5).toFixed(3) + ')');
        g.addColorStop(0.7, 'rgba(' + p.rgb[b.ci] + ',' + (a * 0.14).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + p.rgb[b.ci] + ',0)');
        actx.fillStyle = g;
        actx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (i = 0; i < BANDS.length; i++) {
        b = BANDS[i]; mb = moodCur[b.ci];
        var cx = (b.x + Math.sin(now * b.sp + b.ph) * b.ax) * AW;
        var cy = (b.y + Math.cos(now * b.sp * 1.3 + b.ph) * b.ay) * AH;
        var rx = b.rx * maxA * (0.94 + 0.08 * Math.sin(now * b.sp * 1.7 + b.ph));
        var ry = b.ry * maxA;
        var ba = b.a * M * mb * (0.86 + 0.14 * Math.sin(now * b.sp * 2.1 + b.ph));
        if (ba <= 0.002) continue;
        var rot = b.rot + Math.sin(now * b.rs + b.ph) * b.sw;
        actx.save();
        actx.translate(cx, cy);
        actx.rotate(rot);
        actx.scale(1, ry / rx);
        var bg2 = actx.createRadialGradient(0, 0, 0, 0, 0, rx);
        bg2.addColorStop(0, 'rgba(' + p.rgb[b.ci] + ',' + ba.toFixed(3) + ')');
        bg2.addColorStop(0.45, 'rgba(' + p.rgb[b.ci] + ',' + (ba * 0.42).toFixed(3) + ')');
        bg2.addColorStop(0.8, 'rgba(' + p.rgb[b.ci] + ',' + (ba * 0.10).toFixed(3) + ')');
        bg2.addColorStop(1, 'rgba(' + p.rgb[b.ci] + ',0)');
        actx.fillStyle = bg2;
        actx.fillRect(-rx, -rx, rx * 2, rx * 2);
        actx.restore();
      }
      /* 指针柔光：跟随鼠标慢慢游走，音乐响起时略微增强 */
      var gr = 0.40 * maxA * (1 + pulseCur * 0.08);
      var qx = gx * AW, qy = gy * AH;
      var ga = p.glowA * (1 + pulseCur * 0.9);
      var pg = actx.createRadialGradient(qx, qy, 0, qx, qy, gr);
      pg.addColorStop(0, 'rgba(' + p.glow + ',' + ga.toFixed(3) + ')');
      pg.addColorStop(0.5, 'rgba(' + p.glow + ',' + (ga * 0.38).toFixed(3) + ')');
      pg.addColorStop(1, 'rgba(' + p.glow + ',0)');
      actx.fillStyle = pg;
      actx.fillRect(qx - gr, qy - gr, gr * 2, gr * 2);
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(50, Math.max(8, now - last));
      last = now;
      pulseCur += (pulseT - pulseCur) * 0.07;
      if (pulseCur < 0.001) pulseCur = 0;
      for (var m = 0; m < 3; m++) {
        var mt = moodT ? moodT[m] : 1;
        moodCur[m] += (mt - moodCur[m]) * 0.025;
      }
      gx += (ptr.x - gx) * 0.045;
      gy += (ptr.y - gy) * 0.045;

      drawAurora(now);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(aur, 0, 0, W, H);

      var ox = gx - 0.5, oy = gy - 0.5, twBoost = 1 + pulseCur * 0.35;
      var bx = [], by = [], bi = [];
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y -= p.vy * dt;
        if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
        var depth = p.r / 2.4;
        var nx = p.x + Math.sin(now * p.w + p.ph) * p.sway;
        var px = (nx + ox * 0.024 * (0.4 + depth)) * W;
        var py = (p.y + oy * 0.02 * (0.4 + depth)) * H;
        var tw = 0.55 + 0.45 * Math.sin(now * p.tw + p.ph * 1.7);
        var size = p.r * (p.big ? 22 : 15);
        var sp = p.big ? sprites[p.ci] : spCore;
        if (!sp) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * tw * (p.big ? 1 : twBoost)));
        ctx.drawImage(sp, px - size / 2, py - size / 2, size, size);
        if (p.big && !light) { bx.push(px); by.push(py); bi.push(p.ci); }
      }
      /* 大星点之间的极淡连线（星座感，仅深色桌面） */
      if (W >= 900 && bx.length > 1) {
        ctx.lineWidth = 1;
        for (var a2 = 0; a2 < bx.length; a2++) {
          for (var b2 = a2 + 1; b2 < bx.length; b2++) {
            var dx = bx[a2] - bx[b2], dy = by[a2] - by[b2];
            var d2 = dx * dx + dy * dy;
            if (d2 > 21000) continue;
            var al = (1 - Math.sqrt(d2) / 145) * 0.12;
            if (al < 0.02) continue;
            ctx.globalAlpha = al;
            ctx.strokeStyle = 'rgba(' + TH.rgb[bi[a2]] + ',1)';
            ctx.beginPath(); ctx.moveTo(bx[a2], by[a2]); ctx.lineTo(bx[b2], by[b2]); ctx.stroke();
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
      if (e.pointerType === 'touch') return;
      ptr.x = e.clientX / W; ptr.y = e.clientY / H;
    }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener('resize', function () {
      clearTimeout(resize._t);
      resize._t = setTimeout(resize, 180);
    }, { passive: true });

    function refreshTheme() {
      var next = root.getAttribute('data-theme') === 'light';
      if (next === light && TH) return;
      light = next;
      buildSprites();
    }
    buildSprites();
    resize();
    start();
    try {
      new MutationObserver(refreshTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}

    bgFx = {
      pulse: function (v) { pulseT = Math.max(0, Math.min(1, Number(v) || 0)); },
      mood: function (i) { moodT = (typeof i === 'number' && BG_MOODS[i]) ? BG_MOODS[i] : null; }
    };
    window.__bgFx = function () {
      return { pulse: +pulseCur.toFixed(3), mood: [+moodCur[0].toFixed(2), +moodCur[1].toFixed(2), +moodCur[2].toFixed(2)], light: light, count: parts.length, bands: BANDS.length };
    };
  }

  function go() { initToTop(); initPrefetch(); initSW(); initSystemTheme(); initMusic(); initBgFx(); }
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
})();
