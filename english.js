(function () {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const data = window.ENGLISH_DATA || { categories: [], words: [] };
  const words = Array.isArray(data.words) ? data.words : [];
  const cats = Array.isArray(data.categories) ? data.categories : [];
  const mq = window.matchMedia('(max-width: 760px)');
  const pageSize = () => mq.matches ? 40 : 80;
  const state = { cat: 'all', q: '', shown: pageSize() };

  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SPEAK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';

  function initCategories() {
    const count = {};
    words.forEach((w) => { count[w.cat] = (count[w.cat] || 0) + 1; });
    $('wordCat').innerHTML = '<option value="all">全部分类（' + fmt(words.length) + '）</option>' +
      cats.map((c) => '<option value="' + esc(c) + '">' + esc(c) + '（' + fmt(count[c] || 0) + '）</option>').join('');
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return words.filter((w) => {
      if (state.cat !== 'all' && w.cat !== state.cat) return false;
      if (!q) return true;
      return w.en.toLowerCase().includes(q) || w.zh.toLowerCase().includes(q) || w.cat.toLowerCase().includes(q);
    });
  }

  function render() {
    const list = filtered();
    const visible = list.slice(0, state.shown);
    $('wordList').innerHTML = visible.map((w) => (
      '<div class="word-row" data-word="' + esc(w.en) + '">' +
        '<button class="word-main" type="button" data-speak="' + esc(w.en) + '" title="点击发音：' + esc(w.en) + '" aria-label="播放发音：' + esc(w.en) + '">' +
          '<span class="word-en">' + SPEAK_ICON + esc(w.en) + '</span><span class="word-zh">' + esc(w.zh) + '</span>' +
        '</button>' +
        '<span class="word-cat">' + esc(w.cat) + '</span>' +
        '<button class="word-copy" type="button" data-copy-word="' + esc(w.en) + '">复制</button>' +
      '</div>'
    )).join('');
    $('wordMeta').textContent = '找到 ' + fmt(list.length) + ' 个词条 · 已显示 ' + fmt(visible.length) + ' 个';
    $('wordEmpty').hidden = list.length !== 0;
    $('loadMoreWords').hidden = list.length <= state.shown;
    $('loadMoreWords').textContent = '加载更多（还有 ' + fmt(list.length - state.shown) + ' 个）';
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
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
    } catch (e) {
      return false;
    }
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------- 发音：浏览器 Web Speech API ----------
  const speechSupported = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const voiceState = { accent: 'en-US', rate: 0.95 };
  try {
    const saved = JSON.parse(localStorage.getItem('zhu-english-voice') || '{}');
    if (saved.accent === 'en-US' || saved.accent === 'en-GB') voiceState.accent = saved.accent;
    if (Number(saved.rate) > 0) voiceState.rate = Number(saved.rate);
  } catch (e) {}
  if ($('voiceAccent')) $('voiceAccent').value = voiceState.accent;
  if ($('voiceRate')) $('voiceRate').value = String(voiceState.rate);

  // 缩写尽量按字母读；不是所有大写词都拼读（例如 REAL / FLOAT 仍按单词读）
  const SPEAK_MAP = {
    PLC: 'P L C', PID: 'P I D', HMI: 'H M I', OPC: 'O P C', NC: 'N C', CNC: 'C N C', DNC: 'D N C',
    'I/O': 'I O', 'A/D': 'A D', 'D/A': 'D A', AI: 'A I', AO: 'A O', DI: 'D I', DO: 'D O',
    AC: 'A C', DC: 'D C', VFD: 'V F D', MES: 'M E S', ERP: 'E R P', BOM: 'B O M',
    CT: 'C T', PT: 'P T', SP: 'S P', PV: 'P V', MV: 'M V', CV: 'C V', DB: 'D B',
    FC: 'F C', FB: 'F B', SFC: 'S F C', STL: 'S T L', LAD: 'L A D', FBD: 'F B D',
    TIA: 'T I A', IP: 'I P', RTU: 'R T U', UA: 'U A',
  };
  function speakable(text) {
    let s = String(text).replace(/\s*\/\s*/g, ', ');
    s = s.replace(/\b[A-Z]{2,}(?:\/[A-Z]+)?\b/g, (m) => SPEAK_MAP[m] || m);
    // 连起来的缩写，例如 A/D、I/O 以外的 AC-DC-AC 已按单词边界逐个替换
    return s;
  }
  let voices = [];
  function loadVoices() {
    if (!speechSupported) return;
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
  }
  if (speechSupported) {
    loadVoices();
    if ('onvoiceschanged' in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    if (!$('voiceAccent') || !$('voiceRate')) {
      // 页面缺设置控件时仍可发音
    }
  } else {
    if ($('voiceAccent')) $('voiceAccent').disabled = true;
    if ($('voiceRate')) $('voiceRate').disabled = true;
    if ($('ttsNote')) $('ttsNote').textContent = '当前浏览器不支持语音播放';
  }

  function chooseVoice(lang) {
    if (!voices.length) loadVoices();
    const exact = voices.find((v) => String(v.lang || '').toLowerCase() === lang.toLowerCase());
    if (exact) return exact;
    const prefix = lang.slice(0, 2).toLowerCase();
    return voices.find((v) => String(v.lang || '').toLowerCase().startsWith(prefix)) ||
      voices.find((v) => /^en/i.test(String(v.lang || ''))) || null;
  }

  let activeSpeakRow = null;
  function speakWord(word, row) {
    if (!word) return;
    if (!speechSupported) {
      toast('当前浏览器不支持语音播放');
      return;
    }
    if (!voices.length) loadVoices();
    try { window.speechSynthesis.cancel(); } catch (e) {}
    if (activeSpeakRow) activeSpeakRow.classList.remove('speaking');
    activeSpeakRow = row || null;
    if (activeSpeakRow) activeSpeakRow.classList.add('speaking');
    const u = new SpeechSynthesisUtterance(speakable(word));
    u.lang = voiceState.accent;
    u.rate = voiceState.rate;
    const v = chooseVoice(voiceState.accent);
    if (v) u.voice = v;
    const cleanup = () => {
      if (activeSpeakRow) activeSpeakRow.classList.remove('speaking');
      activeSpeakRow = null;
    };
    u.onend = cleanup;
    u.onerror = () => {
      cleanup();
      toast('播放失败，请检查手机/电脑是否安装英文语音');
    };
    try {
      window.speechSynthesis.speak(u);
    } catch (e) {
      cleanup();
      toast('播放失败：' + (e && e.message ? e.message : '浏览器不支持'));
    }
  }

  if ($('voiceAccent')) {
    $('voiceAccent').addEventListener('change', (e) => {
      voiceState.accent = e.target.value === 'en-GB' ? 'en-GB' : 'en-US';
      saveVoice();
    });
  }
  if ($('voiceRate')) {
    $('voiceRate').addEventListener('change', (e) => {
      const r = Number(e.target.value);
      voiceState.rate = Number.isFinite(r) && r > 0 ? r : 0.95;
      saveVoice();
    });
  }
  function saveVoice() {
    try { localStorage.setItem('zhu-english-voice', JSON.stringify(voiceState)); } catch (e) {}
  }

  // ---------- 导出：桌面 Chrome/Edge 优先弹出「另存为」，其他浏览器回退到默认下载 ----------
  function csvCell(v) {
    const s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",\r\n]/.test(s) ? '"' + s + '"' : s;
  }
  function safeFileName(name) {
    return String(name).replace(/[\\/:*?"<>|]/g, '_');
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function downloadUrl(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  async function saveBlobWithPicker(blob, filename, types) {
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: filename, types });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        toast('已保存：' + handle.name);
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') {
          toast('已取消保存');
          return false;
        }
        // 旧版浏览器 / 安全策略不允许时，退回默认下载
      }
    }
    downloadBlob(blob, filename);
    toast('当前浏览器不支持选择保存位置，已存到默认下载目录');
    return true;
  }
  if ($('exportCsv')) {
    $('exportCsv').addEventListener('click', async () => {
      const list = filtered();
      const lines = ['分类,英文,中文'];
      list.forEach((w) => lines.push([w.cat, w.en, w.zh].map(csvCell).join(',')));
      const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const filename = safeFileName('工控电气英语词汇_' + list.length + '条.csv');
      await saveBlobWithPicker(blob, filename, [{ description: 'CSV 表格', accept: { 'text/csv': ['.csv'] } }]);
    });
  }
  if ($('exportWord')) {
    $('exportWord').addEventListener('click', async () => {
      const filename = '工控电气英语词汇.docx';
      const url = 'assets/english-words.docx?v=20261220b';
      // 先弹系统另存为，再读取本地文件，避免下载直接落到默认目录
      if (typeof window.showSaveFilePicker === 'function') {
        let handle = null;
        try {
          handle = await window.showSaveFilePicker({
            suggestedName: filename,
            types: [{ description: 'Word 文档', accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] } }],
          });
        } catch (err) {
          if (err && err.name === 'AbortError') {
            toast('已取消保存');
            return;
          }
        }
        if (handle) {
          try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const blob = await res.blob();
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            toast('已保存：' + handle.name);
            return;
          } catch (err) {
            downloadUrl(url, filename);
            toast('无法写入所选位置，已改为保存到默认下载目录');
            return;
          }
        }
      }
      downloadUrl(url, filename);
      toast('当前浏览器不支持选择保存位置，已存到默认下载目录');
    });
  }

  $('wordSearch').addEventListener('input', (e) => {
    state.q = e.target.value || '';
    state.shown = pageSize();
    render();
  });
  $('wordCat').addEventListener('change', (e) => {
    state.cat = e.target.value || 'all';
    state.shown = pageSize();
    render();
  });
  $('wordReset').addEventListener('click', () => {
    state.cat = 'all';
    state.q = '';
    state.shown = pageSize();
    $('wordSearch').value = '';
    $('wordCat').value = 'all';
    render();
  });
  $('loadMoreWords').addEventListener('click', () => {
    state.shown += pageSize();
    render();
  });
  $('wordList').addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('.word-copy');
    if (copyBtn) {
      const row = copyBtn.closest('.word-row');
      const word = copyBtn.dataset.copyWord || '';
      if (!word) return;
      const ok = await copyText(word);
      if (ok) {
        toast('已复制：' + word);
        if (row) {
          row.classList.add('copied');
          setTimeout(() => row.classList.remove('copied'), 900);
        }
      } else {
        toast('复制失败，请长按选择英文单词');
      }
      return;
    }
    const speakBtn = e.target.closest('.word-main');
    if (speakBtn) {
      speakWord(speakBtn.dataset.speak || '', speakBtn.closest('.word-row'));
    }
  });

  $('themeBtn').addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('zhu-theme', next); } catch (e) {}
  });

  const toTop = $('toTop');
  window.addEventListener('scroll', () => {
    toTop.classList.toggle('show', window.scrollY > 500);
  }, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  if (mq.addEventListener) {
    mq.addEventListener('change', () => { state.shown = pageSize(); render(); });
  } else if (mq.addListener) {
    mq.addListener(() => { state.shown = pageSize(); render(); });
  }

  $('wordTotal').textContent = fmt(words.length);
  $('catTotal').textContent = String(cats.length);
  initCategories();
  render();
})();
