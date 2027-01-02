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
      { file: 'assets/music/sunset.mp3', title: '落日弥漫', sub: '落日余晖 · 纯钢琴', mood: 0 },
      { file: 'assets/music/galaxy.mp3', title: '星河', sub: '梦幻星河 · 钢琴与星铃', mood: 1 },
      { file: 'assets/music/firefly.mp3', title: '萤火', sub: '夜色微光 · 纯钢琴与轻氛围', mood: 2 },
      { file: 'assets/music/memory.mp3', title: '旧日回响', sub: '回忆流淌 · 纯钢琴与轻氛围', mood: 3 },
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

  /* ---------- 6. 动态背景：极光光带 + 星云光晕 + 星尘 + 指针/触摸追光（canvas，随主题取色，跟随背景音乐律动） ---------- */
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
    var IDLE_MS = 2600;              /* 超过这个时间没有操作，追光自动漫游（手机端未触摸时也是漫游态） */
    var ptr = { x: 0.5, y: 0.38, lx: 0.5, ly: 0.38, last: -1e9 };
    var touchUsed = false;

    /* 6.1 指针 / 触摸视差：CSS 极光层轻微位移（鼠标幅度大，触摸幅度小，始终有阻尼过渡） */
    var cssX = 0, cssY = 0, cssTX = 0, cssTY = 0, cssRaf = 0;
    function stepCss() {
      cssRaf = 0;
      cssX += (cssTX - cssX) * 0.12;
      cssY += (cssTY - cssY) * 0.12;
      root.style.setProperty('--bg-px', cssX.toFixed(2) + 'px');
      root.style.setProperty('--bg-py', cssY.toFixed(2) + 'px');
      if (Math.abs(cssTX - cssX) > 0.05 || Math.abs(cssTY - cssY) > 0.05) cssRaf = requestAnimationFrame(stepCss);
    }
    function setCssTarget(nx, ny, amp) {
      cssTX = (nx - 0.5) * -26 * amp;
      cssTY = (ny - 0.5) * -18 * amp;
      if (!cssRaf) cssRaf = requestAnimationFrame(stepCss);
    }
    document.addEventListener('mouseleave', function () { cssTX = 0; cssTY = 0; if (!cssRaf) cssRaf = requestAnimationFrame(stepCss); });

    /* 6.2 画布：低分辨率极光层放大铺满 + 全分辨率星尘与追光 */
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
    var W = 0, H = 0, DPR = 1, AW = 0, AH = 0, raf = 0, last = 0, running = false, mobile = false;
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
        ? { rgb: ['180,92,42', '42,112,104', '186,140,66'], mix: 'source-over', m: 0.30, glow: '196,128,66', glowA: 0.05, starCols: ['150,92,36', '44,96,92', '132,104,52'], core: '120,108,92' }
        : { rgb: ['228,162,92', '104,158,148', '168,104,82'], mix: 'lighter', m: 0.9, glow: '240,184,118', glowA: 0.085, starCols: ['236,178,104', '118,168,158', '196,136,106'], core: '255,248,236' };
    }

    /* 星尘与追光精灵：预渲染，按主题换色 */
    var sprites = [], spCore = null, glowSprite = null, parts = [];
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
    function makeGlow(rgb) {
      var sp = document.createElement('canvas');
      sp.width = sp.height = 128;
      var c = sp.getContext('2d');
      if (!c) return sp;
      var g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(' + rgb + ',0.58)');
      g.addColorStop(0.32, 'rgba(' + rgb + ',0.24)');
      g.addColorStop(0.68, 'rgba(' + rgb + ',0.07)');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      return sp;
    }
    function buildSprites() {
      TH = themePack();
      sprites = TH.starCols.map(function (c) { return makeSprite(c, false); });
      spCore = makeSprite(TH.core, !light);
      glowSprite = makeGlow(TH.glow);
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
      mobile = W < 760;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      AW = Math.max(48, Math.round(W * AUR)); AH = Math.max(48, Math.round(H * AUR));
      aur.width = AW; aur.height = AH;
      var target = mobile ? 22 : 46;
      while (parts.length < target) parts.push(makeParticle(true));
      if (parts.length > target) parts.length = target;
    }

    /* 6.3 跟随输入：鼠标移动 / 触摸拖动都会更新追光位置，并在轨迹上留下光点与涟漪 */
    var pulseT = 0, pulseCur = 0, moodT = null, moodCur = [1, 1, 1];
    var gx = 0.5, gy = 0.38, idleMix = 1, hotCur = 0;
    var sparks = [], ripples = [];

    function spawnSpark(nx, ny, count) {
      var max = mobile ? 10 : 24, i;
      for (i = 0; i < count; i++) {
        if (sparks.length >= max) sparks.shift();
        var life = 0.65 + Math.random() * 0.75;
        sparks.push({
          x: nx + (Math.random() - 0.5) * 0.014,
          y: ny + (Math.random() - 0.5) * 0.014,
          vx: (Math.random() - 0.5) * 0.000055,
          vy: -0.000025 - Math.random() * 0.00005,
          life: life, max: life,
          r: (mobile ? 6 : 8) + Math.random() * 10,
          ci: Math.random() < 0.45 ? -1 : (Math.random() < 0.6 ? 0 : (Math.random() < 0.5 ? 1 : 2))
        });
      }
    }
    function addRipple(nx, ny) {
      var now = performance.now(), i, r;
      for (i = 0; i < ripples.length; i++) {
        r = ripples[i];
        if (now - r.t0 < 120 && Math.abs(r.x - nx) < 0.03 && Math.abs(r.y - ny) < 0.03) return;
      }
      if (ripples.length >= 3) ripples.shift();
      ripples.push({ x: nx, y: ny, t0: now, dur: 1500 });
    }
    function markInput(x, y, isTouch) {
      if (!W || !H) return;
      var nx = Math.max(0, Math.min(1, x / W));
      var ny = Math.max(0, Math.min(1, y / H));
      var dx = (nx - ptr.lx) * W, dy = (ny - ptr.ly) * H;
      var moved = Math.sqrt(dx * dx + dy * dy);
      ptr.x = nx; ptr.y = ny; ptr.last = performance.now();
      if (isTouch) touchUsed = true;
      setCssTarget(nx, ny, isTouch ? 0.55 : 1);
      if (moved > (isTouch ? 26 : 15)) {
        ptr.lx = nx; ptr.ly = ny;
        spawnSpark(nx, ny, isTouch ? 1 : 2);
      }
    }

    /* 6.4 逐帧绘制：极光层（光晕 + 光带 + 追光 + 涟漪）→ 铺满 → 星尘（近光吸附）→ 光点与连线 */
    function drawAurora(now) {
      var pal = TH, M = pal.m * (1 + pulseCur * 0.22), maxA = Math.max(AW, AH), i, b, mb;
      actx.globalAlpha = 1;
      actx.globalCompositeOperation = 'source-over';
      actx.clearRect(0, 0, AW, AH);
      actx.globalCompositeOperation = pal.mix;
      for (i = 0; i < BLOBS.length; i++) {
        b = BLOBS[i]; mb = moodCur[b.ci];
        var x = (b.x + Math.sin(now * b.sp + b.ph) * b.ax) * AW;
        var y = (b.y + Math.cos(now * b.sp * 1.27 + b.ph) * b.ay) * AH;
        var r = b.r * maxA * (0.9 + 0.12 * Math.sin(now * b.sp * 1.6 + b.ph));
        var a = b.a * M * mb;
        if (a <= 0.002) continue;
        var g = actx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + pal.rgb[b.ci] + ',' + a.toFixed(3) + ')');
        g.addColorStop(0.36, 'rgba(' + pal.rgb[b.ci] + ',' + (a * 0.5).toFixed(3) + ')');
        g.addColorStop(0.7, 'rgba(' + pal.rgb[b.ci] + ',' + (a * 0.14).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + pal.rgb[b.ci] + ',0)');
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
        bg2.addColorStop(0, 'rgba(' + pal.rgb[b.ci] + ',' + ba.toFixed(3) + ')');
        bg2.addColorStop(0.45, 'rgba(' + pal.rgb[b.ci] + ',' + (ba * 0.42).toFixed(3) + ')');
        bg2.addColorStop(0.8, 'rgba(' + pal.rgb[b.ci] + ',' + (ba * 0.10).toFixed(3) + ')');
        bg2.addColorStop(1, 'rgba(' + pal.rgb[b.ci] + ',0)');
        actx.fillStyle = bg2;
        actx.fillRect(-rx, -rx, rx * 2, rx * 2);
        actx.restore();
      }
      /* 追光（指针柔光）：跟随鼠标 / 触摸（空闲时自动漫游）的暖色柔光，内层更亮、外层更大，移动时更明显 */
      var qx = gx * AW, qy = gy * AH;
      var gr = 0.46 * maxA * (1 + pulseCur * 0.10);
      var ga = pal.glowA * (0.85 + hotCur * 0.75) * (1 + pulseCur * 0.9) * (1 + 0.06 * Math.sin(now * 0.0021));
      var pg = actx.createRadialGradient(qx, qy, 0, qx, qy, gr);
      pg.addColorStop(0, 'rgba(' + pal.glow + ',' + ga.toFixed(3) + ')');
      pg.addColorStop(0.5, 'rgba(' + pal.glow + ',' + (ga * 0.38).toFixed(3) + ')');
      pg.addColorStop(1, 'rgba(' + pal.glow + ',0)');
      actx.fillStyle = pg;
      actx.fillRect(qx - gr, qy - gr, gr * 2, gr * 2);
      var cr = 0.17 * maxA * (1 + pulseCur * 0.2 + hotCur * 0.15);
      var pg2 = actx.createRadialGradient(qx, qy, 0, qx, qy, cr);
      pg2.addColorStop(0, 'rgba(' + pal.glow + ',' + (ga * 0.8).toFixed(3) + ')');
      pg2.addColorStop(0.55, 'rgba(' + pal.glow + ',' + (ga * 0.26).toFixed(3) + ')');
      pg2.addColorStop(1, 'rgba(' + pal.glow + ',0)');
      actx.fillStyle = pg2;
      actx.fillRect(qx - cr, qy - cr, cr * 2, cr * 2);
      /* 涟漪：点击 / 触摸时扩散的柔光环 */
      for (i = 0; i < ripples.length; i++) {
        var rp = ripples[i];
        var rpAge = (now - rp.t0) / rp.dur;
        if (rpAge < 0 || rpAge >= 1) continue;
        var rr = (0.05 + 0.40 * rpAge) * maxA;
        var ra = Math.pow(1 - rpAge, 1.7) * 0.30 * (hotCur * 0.5 + 0.5);
        actx.save();
        actx.globalCompositeOperation = pal.mix;
        actx.strokeStyle = 'rgba(' + pal.glow + ',' + ra.toFixed(3) + ')';
        actx.lineWidth = Math.max(1, 4.2 * (1 - rpAge));
        actx.beginPath();
        actx.arc(rp.x * AW, rp.y * AH, rr, 0, Math.PI * 2);
        actx.stroke();
        actx.restore();
      }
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
      /* 空闲漫游：Lissajous 轨迹在画面上缓慢游走；输入到来时快速跟手，松开后慢慢回到漫游 */
      var idleOn = (now - ptr.last) > IDLE_MS;
      idleMix += ((idleOn ? 1 : 0) - idleMix) * (idleOn ? 0.02 : 0.12);
      var autoX = 0.5 + 0.24 * Math.sin(now * 0.00011) + 0.10 * Math.sin(now * 0.00027 + 1.1);
      var autoY = 0.42 + 0.19 * Math.sin(now * 0.00014 + 1.3) + 0.07 * Math.cos(now * 0.00033);
      var tx = idleMix * autoX + (1 - idleMix) * ptr.x;
      var ty = idleMix * autoY + (1 - idleMix) * ptr.y;
      var ease = 1 - Math.pow(0.90, dt / 16.67);
      gx += (tx - gx) * ease;
      gy += (ty - gy) * ease;
      hotCur += (((now - ptr.last) < 1000 ? 1 : 0) - hotCur) * 0.06;

      drawAurora(now);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(aur, 0, 0, W, H);

      var fx = gx * W, fy = gy * H;
      /* 追光光晕（全分辨率画布上再叠一层，跟随更清晰） */
      if (glowSprite) {
        var hs = (mobile ? 150 : 230) * (1 + pulseCur * 0.12);
        ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
        ctx.globalAlpha = Math.min(1, (light ? 0.20 : 0.28) + hotCur * 0.10 + pulseCur * 0.10);
        ctx.drawImage(glowSprite, fx - hs / 2, fy - hs / 2, hs, hs);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      /* 追光星环：几颗小光点绕着追光缓慢旋转，移动 / 触摸时更亮，让跟随感更明确 */
      var orbA = (0.20 + hotCur * 0.58 + pulseCur * 0.28) * (light ? 0.50 : 0.92);
      if (orbA > 0.02) {
        for (var oi = 0; oi < 6; oi++) {
          var oa = now * (0.00026 + oi * 0.000045) * (oi % 2 ? -1 : 1) + oi * 1.07;
          var or = (mobile ? 24 : 36) + oi * (mobile ? 7 : 11) + Math.sin(now * 0.0011 + oi) * 5;
          var oxp = fx + Math.cos(oa) * or, oyp = fy + Math.sin(oa) * or * 0.82;
          var osz = (mobile ? 7 : 9) + (oi % 3) * 3;
          var osp = sprites[oi % 3];
          if (!osp) continue;
          ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
          ctx.globalAlpha = Math.max(0, Math.min(1, orbA * (0.5 + 0.5 * Math.sin(now * 0.0017 + oi * 1.9))));
          ctx.drawImage(osp, oxp - osz / 2, oyp - osz / 2, osz, osz);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      var ox = gx - 0.5, oy = gy - 0.5, twBoost = 1 + pulseCur * 0.35;
      var bx = [], by = [], bi = [];
      var reach = mobile ? 130 : 190;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y -= p.vy * dt;
        if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
        var depth = p.r / 2.4;
        var nx = p.x + Math.sin(now * p.w + p.ph) * p.sway;
        var px = (nx + ox * 0.024 * (0.4 + depth)) * W;
        var py = (p.y + oy * 0.02 * (0.4 + depth)) * H;
        /* 靠近追光的星点会被轻轻吸过去并变亮，形成跟随感 */
        var dx = px - fx, dy = py - fy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var pull = 0;
        if (dist < reach) {
          pull = 1 - dist / reach;
          if (dist > 0.01) {
            var pk = pull * (mobile ? 9 : 15);
            px -= dx / dist * pk;
            py -= dy / dist * pk;
          }
        }
        var tw = 0.55 + 0.45 * Math.sin(now * p.tw + p.ph * 1.7);
        var size = p.r * (p.big ? 22 : 15);
        var sp = p.big ? sprites[p.ci] : spCore;
        if (!sp) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * tw * (p.big ? 1 : twBoost) * (1 + pull * 0.95)));
        ctx.drawImage(sp, px - size / 2, py - size / 2, size, size);
        if (p.big && !light) { bx.push(px); by.push(py); bi.push(p.ci); }
      }

      /* 光点拖尾：沿着移动轨迹淡出的细小光斑 */
      if (sparks.length) {
        for (var si = sparks.length - 1; si >= 0; si--) {
          var sk = sparks[si];
          sk.life -= dt / 1000;
          if (sk.life <= 0) { sparks.splice(si, 1); continue; }
          sk.x += sk.vx * dt; sk.y += sk.vy * dt;
          var k2 = sk.life / sk.max;
          var ss = sk.r * (0.6 + 0.7 * k2) * (mobile ? 2.1 : 2.5);
          var ssp = sk.ci < 0 ? glowSprite : sprites[sk.ci];
          if (!ssp) continue;
          ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
          ctx.globalAlpha = Math.max(0, Math.min(1, k2 * (light ? 0.55 : 0.82)));
          ctx.drawImage(ssp, sk.x * W - ss / 2, sk.y * H - ss / 2, ss, ss);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      /* 大星点之间的极淡连线（星座感，仅深色桌面）+ 靠近追光的星点与追光连线 */
      if (W >= 900 && !light && bx.length > 1) {
        ctx.lineWidth = 1;
        for (var a2 = 0; a2 < bx.length; a2++) {
          for (var b2 = a2 + 1; b2 < bx.length; b2++) {
            var ddx = bx[a2] - bx[b2], ddy = by[a2] - by[b2];
            var d2 = ddx * ddx + ddy * ddy;
            if (d2 > 21000) continue;
            var al = (1 - Math.sqrt(d2) / 145) * 0.12;
            if (al < 0.02) continue;
            ctx.globalAlpha = al;
            ctx.strokeStyle = 'rgba(' + TH.rgb[bi[a2]] + ',1)';
            ctx.beginPath(); ctx.moveTo(bx[a2], by[a2]); ctx.lineTo(bx[b2], by[b2]); ctx.stroke();
          }
        }
      }
      if (bx.length) {
        var lr = mobile ? 130 : 175;
        for (var li = 0; li < bx.length; li++) {
          var ldx = fx - bx[li], ldy = fy - by[li];
          var ld = Math.sqrt(ldx * ldx + ldy * ldy);
          if (ld > lr || ld < 1) continue;
          var la = (1 - ld / lr) * (light ? 0.16 : 0.24);
          if (la < 0.02) continue;
          ctx.globalAlpha = la;
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(' + TH.rgb[bi[li]] + ',1)';
          ctx.beginPath(); ctx.moveTo(bx[li], by[li]); ctx.lineTo(fx, fy); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      /* 清理过期的点击涟漪 */
      for (var ri = ripples.length - 1; ri >= 0; ri--) {
        if (now - ripples[ri].t0 >= ripples[ri].dur) ripples.splice(ri, 1);
      }
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true; last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

    /* 鼠标移动 / 触摸滑动 / 点击与轻触都会驱动追光；全部 passive，不拦截滚动与点击 */
    document.addEventListener('pointermove', function (e) {
      markInput(e.clientX, e.clientY, e.pointerType === 'touch' || e.pointerType === 'pen');
    }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      markInput(e.clientX, e.clientY, e.pointerType === 'touch' || e.pointerType === 'pen');
      if (W && H) addRipple(e.clientX / W, e.clientY / H);
    }, { passive: true });
    function onTouchMove(e) {
      var t = e.touches && e.touches[0];
      if (t) markInput(t.clientX, t.clientY, true);
    }
    document.addEventListener('touchstart', function (e) {
      onTouchMove(e);
      var t = e.touches && e.touches[0];
      if (t && W && H) addRipple(t.clientX / W, t.clientY / H);
    }, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });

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
      var now = performance.now();
      return {
        pulse: +pulseCur.toFixed(3),
        mood: [+moodCur[0].toFixed(2), +moodCur[1].toFixed(2), +moodCur[2].toFixed(2)],
        light: light, count: parts.length, bands: BANDS.length,
        gx: +gx.toFixed(3), gy: +gy.toFixed(3),
        idle: (now - ptr.last) > IDLE_MS, auto: +idleMix.toFixed(2),
        hot: +hotCur.toFixed(2), sparks: sparks.length, ripples: ripples.length,
        touch: touchUsed, mobile: mobile
      };
    };
  }

  function go() { initToTop(); initPrefetch(); initSW(); initSystemTheme(); initMusic(); initBgFx(); }
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
})();
