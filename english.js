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
      '<button class="word-row" type="button" data-word="' + esc(w.en) + '" title="点击复制：' + esc(w.en) + '">' +
        '<span class="word-main"><span class="word-en">' + esc(w.en) + '</span><span class="word-zh">' + esc(w.zh) + '</span></span>' +
        '<span class="word-cat">' + esc(w.cat) + '</span>' +
        '<span class="word-copy">复制</span>' +
      '</button>'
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
    const row = e.target.closest('.word-row');
    if (!row) return;
    const word = row.dataset.word || '';
    if (!word) return;
    const ok = await copyText(word);
    if (ok) {
      toast('已复制：' + word);
      row.classList.add('copied');
      setTimeout(() => row.classList.remove('copied'), 900);
    } else {
      toast('复制失败，请长按选择英文单词');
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
