(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const CNC = window.CNC_DATA || { signals: [], links: [] };
  const signals = Array.isArray(CNC.signals) ? CNC.signals : [];
  const links = Array.isArray(CNC.links) ? CNC.links : [];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mod = (a, b) => ((a % b) + b) % b;
  const int = (x) => Math.floor(x);

  // ---------- 通用 ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cnc-copy]');
    if (!btn) return;
    const ok = await copyText(btn.dataset.cncCopy || '');
    toast(ok ? '已复制：' + btn.dataset.cncCopy : '复制失败，请手动选择复制');
  });

  function row(label, value, opts) {
    opts = opts || {};
    const err = opts.error;
    const v = value == null || value === '' ? '—' : String(value);
    const canCopy = !err && v !== '—' && !/^(不在|属于|报警号不在范围|超过)/.test(v);
    return '<div class="cnc-res-row' + (err ? ' error' : '') + '"><span class="k">' + esc(label) + '</span><span class="v' + (opts.wrap ? ' wrap' : '') + '">' + esc(v) + '</span>' +
      (canCopy ? '<button class="cnc-copy-btn" type="button" data-cnc-copy="' + esc(v) + '">复制</button>' : '') + '</div>';
  }
  function renderRows(id, rows) {
    const box = $(id);
    if (!box) return;
    box.innerHTML = rows && rows.length ? rows.join('') : row('提示', '请输入参数后计算。', { error: true, wrap: true });
  }
  function errorRow(id, msg) { renderRows(id, [row('提示', msg, { error: true, wrap: true })]); }
  function integerValue(id, label) {
    const el = $(id);
    if (!el) throw new Error(label + ' 输入框不存在');
    const raw = String(el.value || '').trim();
    if (!/^-?\d+$/.test(raw)) throw new Error(label + ' 必须是整数');
    const n = parseInt(raw, 10);
    if (!Number.isSafeInteger(n)) throw new Error(label + ' 超出范围');
    return n;
  }
  function numberValue(id, label) {
    const raw = String($(id).value || '').trim();
    if (!raw || !/^-?\d+(?:\.\d+)?$/.test(raw)) throw new Error(label + ' 必须是数字');
    const n = Number(raw);
    if (!Number.isFinite(n)) throw new Error(label + ' 超出范围');
    return n;
  }
  function parseByteBit(text, label) {
    const s = String(text || '').trim();
    const m = s.match(/(\d+)\s*\.\s*(\d+)\s*$/) || s.match(/^(\d+)$/);
    if (!m) throw new Error((label || '地址') + ' 请按“字节.位”输入，例如 144.0');
    const byte = parseInt(m[1], 10);
    const bit = m[2] == null ? 0 : parseInt(m[2], 10);
    if (!Number.isInteger(byte) || byte < 0) throw new Error((label || '地址') + ' 的字节必须是非负整数');
    if (!Number.isInteger(bit) || bit < 0 || bit > 7) throw new Error((label || '地址') + ' 的位必须在 0–7 之间');
    return { byte, bit };
  }

  // ---------- 报警号 / 地址 ----------
  const n840 = (x) => {
    // returns {byte, bit} for 840/ONE 不扩展 (DB2.DBX)
    if (x < 510000 || x > 703163 || mod(x - 700000, 100) > 63) return null;
    if (x >= 700000) {
      const t = mod(x - 700000, 100);
      return { byte: int((x - 700000) / 100) * 8 + 180 + int(t / 8), bit: mod(t, 8) };
    }
    if (x >= 600100) {
      const t = mod(x - 700000, 100);
      return { byte: 144 + 2 * int((x - 600000) / 100 - 1) + int(mod(x, 100) / 8), bit: mod(t, 8) };
    }
    if (x >= 600000) return null;
    const j9 = int(mod(mod(x, 100000), 10000) / 100);
    const j2 = int(mod(int(mod(mod(x, 100000), 1000) / 100), 10));
    const j3 = 18 * (int(mod(x, 100000) / 10000) - 1);
    const j4 = 12 * int(mod(mod(x, 100000), 10000) / 1000);
    const j5 = int(mod(mod(x, 100000), 1000) / 100);
    const j6 = int(mod(x, 100) / 8);
    const j8 = mod(mod(x, 100), 8);
    let byte;
    if (j9 > 10) byte = j3 + j4 + 2 * (j5 - 1) + j6;
    else if (j2 <= 1) byte = j3 + j4 + 2 * j5 + j6;
    else if (j2 <= 3) byte = j3 + j4 + 4 * j5 + j6 - 2;
    else return null;
    if (!Number.isFinite(byte) || byte < 0) return null;
    return { byte, bit: j8 };
  };
  const n840e = (x) => {
    // returns {byte, bit} for 840/ONE 扩展 (DB2.DBX)
    if (x < 500000 || x > 706363 || mod(x - 700000, 100) > 63) return null;
    if (x >= 700000) {
      const t = mod(x - 700000, 100);
      return { byte: int((x - 700000) / 100) * 8 + 554 + int(t / 8), bit: mod(t, 8) };
    }
    if (x >= 600100) {
      const t = mod(x - 700000, 100);
      return { byte: 490 + 2 * int((x - 600000) / 100 - 1) + int(mod(x, 100) / 8), bit: mod(t, 8) };
    }
    if (x >= 600000) return null;
    const j9 = int(mod(mod(x, 100000), 10000) / 100);
    const j2 = int(mod(int(mod(mod(x, 100000), 1000) / 100), 10));
    const j3 = 18 * (int(mod(x, 100000) / 10000) - 1);
    const j4 = 12 * int(mod(mod(x, 100000), 10000) / 1000);
    const j5 = int(mod(mod(x, 100000), 1000) / 100);
    const j6 = int(mod(x, 100) / 8);
    const j8 = mod(mod(x, 100), 8);
    let byte;
    if (x >= 510000) {
      if (j9 > 10) byte = j3 + j4 + 2 * (j5 - 1) + j6 + 310;
      else if (j2 <= 1) byte = j3 + j4 + 2 * j5 + j6 + 310;
      else if (j2 <= 3) byte = j3 + j4 + 4 * j5 + j6 - 2 + 310;
      else return null;
    } else {
      // 500000–509999: extended branch uses +490 base
      if (j9 > 10) byte = j3 + j4 + 2 * (j5 - 1) + j6 + 490;
      else if (j2 <= 1) byte = j3 + j4 + 2 * j5 + j6 + 490;
      else if (j2 <= 3) byte = j3 + j4 + 4 * j5 + j6 - 2 + 490;
      else return null;
    }
    if (!Number.isFinite(byte) || byte < 0) return null;
    return { byte, bit: j8 };
  };
  const n828 = (x) => {
    if (x < 700000 || x > 700247) return null;
    return { byte: int((x - 700000) / 8), bit: mod(x - 700000, 8) };
  };
  const n828e = (x) => {
    if (x < 701000 || x > 701999) return null;
    return { byte: int((x - 701000) / 8) + 4000, bit: mod(x - 701000, 8) };
  };
  const addr840 = (a) => a ? 'DB2.DBX' + a.byte + '.' + a.bit : '';
  const addr828 = (a) => a ? 'DB1600.DBX' + a.byte + '.' + a.bit : '';

  function type840(x) {
    if (!Number.isInteger(x) || x < 500000 || x > 706363 || mod(x, 100) > 63) return '报警号不在范围!';
    const tail = mod(x, 100);
    if (x >= 700000) return tail > 7 ? 'BM-信息提示窗口的黑色报警' : 'FM-报警窗口的红色报警';
    if (x >= 600100) {
      return '进给轴/主轴' + int((x - 600000) / 100) + ',进给停止/主轴停止' + (tail > 7 ? 'BM-黑色报警' : 'FM-红色报警');
    }
    if (x >= 600000) return '报警号不在范围!';
    const j9 = int(mod(mod(x, 100000), 10000) / 100);
    const j5 = int(mod(mod(x, 100000), 1000) / 100);
    if (j9 > 10) return (tail > 7 ? 'BM-黑色信息报警进给停止几何轴' : 'FM-红色报警进给停止几何轴') + j5;
    if (j9 === 0) return tail > 7 ? 'BM-黑色信息报警禁止进给' : 'FM-红色报警禁止进给';
    if (j9 === 1) return tail > 15 ? 'BM-黑色信息报警进给和读入禁止' : 'FM-红色报警进给和读入禁止';
    if (j9 === 3) return tail > 7 ? 'BM-黑色信息报警NC启动禁止' : 'FM-红色报警NC启动禁止';
    if (j9 === 2) return tail > 15 ? 'BM-黑色信息报警读入禁止' : 'FM-红色报警读入禁止';
    return '报警号不在范围!';
  }

  function findAlarm(fn, lo, hi, byte, bit) {
    let start = lo + mod(bit - lo, 8);
    for (let x = start; x <= hi; x += 8) {
      const a = fn(x);
      if (a && a.byte === byte && a.bit === bit) return x;
    }
    return null;
  }
  function alarmFrom840(byte, bit) {
    // 不扩展
    let ne = null;
    if (byte > 179 && byte <= 435) ne = 700000 + bit + mod((byte - 180) * 8, 64) + 100 * int((byte - 180) * 8 / 64);
    else if (byte > 143 && byte <= 179) ne = 600000 + bit + mod((byte - 144) * 8, 16) + 100 * int((byte - 144) * 8 / 16) + 100;
    else if (byte < 144) ne = findAlarm(n840, 510000, 599999, byte, bit);
    // 扩展 / ONE
    let ex = null;
    if (byte > 553 && byte <= 1065) ex = 700000 + bit + mod((byte - 554) * 8, 64) + 100 * int((byte - 554) * 8 / 64);
    else if (byte > 489 && byte <= 553) ex = 600100 + bit + mod((byte - 490) * 8, 16) + 100 * int((byte - 490) * 8 / 16);
    else if (byte < 490) ex = findAlarm(n840e, 500000, 599999, byte, bit);
    return { ne, ex };
  }

  $('alarmBtn').addEventListener('click', () => {
    try {
      const x = integerValue('alarmInput', '报警号');
      if (x < 0) throw new Error('报警号必须是非负整数');
      const a = n840(x), ae = n840e(x), b = n828(x), be = n828e(x);
      const rows = [
        row('840 不扩展报警地址', a ? addr840(a) : '不在范围 / 不支持'),
        row('840 扩展 / ONE 报警地址', ae ? addr840(ae) : '不在范围 / 不支持'),
        row('840 报警类型', type840(x), { wrap: true }),
        row('828 不扩展报警地址', b ? addr828(b) : '不在 828 不扩展范围'),
        row('828 扩展报警地址', be ? addr828(be) : '不在 828 扩展范围'),
      ];
      renderRows('alarmResult', rows);
    } catch (e) { errorRow('alarmResult', e.message); }
  });
  $('addr840Btn').addEventListener('click', () => {
    try {
      const p = parseByteBit($('addr840Input').value, 'DB2.DBX 地址');
      const r = alarmFrom840(p.byte, p.bit);
      const rows = [
        row('840 不扩展报警号', r.ne == null ? '不在可反查范围' : r.ne),
        row('840 扩展 / ONE 报警号', r.ex == null ? '不在可反查范围' : r.ex),
      ];
      const types = [];
      if (r.ne != null) types.push('不扩展：' + type840(r.ne));
      if (r.ex != null) types.push('扩展：' + type840(r.ex));
      rows.push(row('840 报警类型', types.length ? types.join('；') : '—', { wrap: true }));
      renderRows('addr840Result', rows);
    } catch (e) { errorRow('addr840Result', e.message); }
  });
  $('addr828Btn').addEventListener('click', () => {
    try {
      const p = parseByteBit($('addr828Input').value, 'DB1600.DBX 地址');
      let ne = null, ex = null;
      if (p.byte >= 0 && p.byte <= 30) ne = 700000 + p.bit + p.byte * 8;
      if (p.byte >= 4000 && p.byte <= 4124) ex = 701000 + p.bit + (p.byte - 4000) * 8;
      renderRows('addr828Result', [
        row('828 不扩展报警号', ne == null ? '不在可反查范围' : ne),
        row('828 扩展报警号', ex == null ? '不在可反查范围' : ex),
      ]);
    } catch (e) { errorRow('addr828Result', e.message); }
  });

  // ---------- M 代码 ----------
  $('mForwardBtn').addEventListener('click', () => {
    try {
      const sys = $('mForwardSystem').value === '828' ? '828' : '840';
      const ch = integerValue('mForwardChannel', '通道号');
      const m = integerValue('mForwardCode', 'M 代码');
      if (m < 0 || m > 99) throw new Error('M 代码范围按原表为 0–99');
      let addr;
      if (sys === '840') {
        if (ch < 1 || ch > 10) throw new Error('840D / ONE 通道号必须在 1–10 之间');
        addr = 'DB' + (ch + 20) + '.DBX' + (194 + int(m / 8)) + '.' + mod(m, 8);
      } else {
        if (ch < 1 || ch > 2) throw new Error('828D 通道号必须在 1–2 之间');
        addr = 'DB' + (ch + 2499) + '.DBX' + (1000 + int(m / 8)) + '.' + mod(m, 8);
      }
      renderRows('mForwardResult', [row(sys === '840' ? '840D / ONE 地址' : '828D 地址', addr)]);
    } catch (e) { errorRow('mForwardResult', e.message); }
  });
  $('mReverseBtn').addEventListener('click', () => {
    try {
      const s = String($('mReverseInput').value || '').trim();
      const big = s.match(/DB\s*(\d+)\s*\.\s*DBX\s*(\d+)\s*\.\s*(\d+)/i);
      const small = !big && s.match(/^\s*(\d+)\s*\.\s*(\d+)\s*$/);
      let db, byte, bit;
      if (big) { db = parseInt(big[1], 10); byte = parseInt(big[2], 10); bit = parseInt(big[3], 10); }
      else if (small) { db = null; byte = parseInt(small[1], 10); bit = parseInt(small[2], 10); }
      else throw new Error('请按 DB21.DBX197.7 或 197.7 的格式输入');
      if (!Number.isInteger(byte) || !Number.isInteger(bit) || bit < 0 || bit > 7) throw new Error('位必须在 0–7 之间');
      let rows;
      if (db != null && db >= 2500 && db <= 2501) {
        if (byte < 1000 || byte > 1012) throw new Error('828D 地址的字节应在 1000–1012 之间');
        const channel = db - 2499;
        const m = (byte - 1000) * 8 + bit;
        if (m < 0 || m > 99) throw new Error('反推结果超出原表 M 代码 0–99 范围');
        rows = [row('系统', '828D'), row('通道', channel), row('M 代码', 'M' + m)];
      } else if (db != null && db >= 21 && db <= 30) {
        if (byte < 194 || byte > 206) throw new Error('840D / ONE 地址的字节应在 194–206 之间');
        const channel = db - 20;
        const m = (byte - 194) * 8 + bit;
        if (m < 0 || m > 99) throw new Error('反推结果超出原表 M 代码 0–99 范围');
        rows = [row('系统', '840D / ONE'), row('通道', channel), row('M 代码', 'M' + m)];
      } else {
        throw new Error('请确认 DB 号：840D / ONE 为 21–30，828D 为 2500–2501');
      }
      renderRows('mReverseResult', rows);
    } catch (e) { errorRow('mReverseResult', e.message); }
  });

  // ---------- 1451X 参数 ----------
  function paramDefs() {
    const a = integerValue('pA', '14504 设定值');
    const b = integerValue('pB', '14506 设定值');
    if (a < 0 || b < 0) throw new Error('14504 / 14506 设定值不能为负数');
    return { a, b };
  }
  $('pForwardBtn').addEventListener('click', () => {
    try {
      const { a, b } = paramDefs();
      const type = $('pType').value;
      const idx = integerValue('pIndex', '序号');
      if (idx < 0) throw new Error('序号不能为负数');
      let label, offset, addr;
      if (type === '14510') { label = '14510（DBW）'; offset = idx * 2; addr = 'DB20.DBW' + offset; }
      else if (type === '14512') { label = '14512（DBB）'; offset = a * 2 + idx; addr = 'DB20.DBB' + offset; }
      else { label = '14514（DBD）'; offset = a * 2 + b + 4 * idx; addr = 'DB20.DBD' + offset; }
      renderRows('pForwardResult', [row('参数', label), row('序号', idx), row('DB20 偏移', offset), row('完整地址', addr)]);
    } catch (e) { errorRow('pForwardResult', e.message); }
  });
  $('pRevBtn').addEventListener('click', () => {
    try {
      const { a, b } = paramDefs();
      const type = $('pRevType').value;
      const offset = integerValue('pRevOffset', 'DB20 偏移');
      if (offset < 0) throw new Error('偏移不能为负数');
      let idx, note = '';
      if (type === '14510') {
        if (offset % 2 !== 0) throw new Error('14510 是 DBW，偏移必须是偶数');
        idx = offset / 2;
      } else if (type === '14512') {
        idx = offset - a * 2;
        if (idx < 0) throw new Error('该偏移小于 14512 起始位置');
      } else {
        const rem = offset - a * 2 - b;
        if (rem < 0 || rem % 4 !== 0) throw new Error('14514 是 DBD，偏移必须从 14512 结束后按 4 字节对齐');
        idx = rem / 4;
      }
      renderRows('pRevResult', [row('参数', type), row('序号', idx), row('完整地址', 'DB20.' + (type === '14510' ? 'DBW' : type === '14512' ? 'DBB' : 'DBD') + offset)]);
    } catch (e) { errorRow('pRevResult', e.message); }
  });

  // ---------- 安全信号 ----------
  const SAFE = {
    INSEP: { nck: '$A_INSE', max: 192, split: 64, b1: 38, b2: 264 },
    OUTSEP: { nck: '$A_OUTSE', max: 192, split: 64, b1: 46, b2: 280 },
    INSIP: { nck: '$A_INSI', max: 192, split: 64, b1: 54, b2: 296 },
    OUTSIP: { nck: '$A_OUTSI', max: 192, split: 64, b1: 62, b2: 312 },
    MARKERSIP: { nck: '$A_MARKERSI', max: 192, split: 64, b1: 70, b2: 328 },
    PLCSIOUT: { nck: '$A_PLCSIOUT', max: 96, split: 32, b1: 128, b2: 428 },
    PLCSIIN: { nck: '$A_PLCSIIN', max: 96, split: 32, b1: 132, b2: 436 },
  };
  $('safeBtn').addEventListener('click', () => {
    try {
      const cat = SAFE[$('safeCat').value] || SAFE.INSEP;
      const i = integerValue('safeIndex', '信号序号');
      if (i < 1 || i > cat.max) throw new Error('序号范围应为 1–' + cat.max);
      const base = i <= cat.split ? cat.b1 : cat.b2;
      const byte = base + int((i - 1) / 8);
      const bit = mod(i - 1, 8);
      renderRows('safeResult', [
        row('信号类别', $('safeCat').value),
        row('NCK 安全变量', cat.nck + '[' + i + ']'),
        row('DB18.DBX 地址', 'DB18.DBX' + byte + '.' + bit),
      ]);
    } catch (e) { errorRow('safeResult', e.message); }
  });
  $('safeRevBtn').addEventListener('click', () => {
    try {
      const catId = $('safeCat').value;
      const cat = SAFE[catId] || SAFE.INSEP;
      const p = parseByteBit($('safeAddr').value, 'DB18.DBX 地址');
      let idx = null;
      // try both address bands using the same inversion formula
      const k = (p.byte - cat.b1) * 8 + p.bit + 1;
      if (k >= 1 && k <= cat.split) idx = k;
      else {
        const k2 = (p.byte - cat.b2) * 8 + p.bit + 1;
        if (k2 > cat.split && k2 <= cat.max) idx = k2;
      }
      if (idx == null) throw new Error('该地址不在 ' + catId + ' 的范围内');
      renderRows('safeRevResult', [
        row('信号类别', catId),
        row('信号序号', idx),
        row('NCK 安全变量', cat.nck + '[' + idx + ']'),
      ]);
    } catch (e) { errorRow('safeRevResult', e.message); }
  });

  // ---------- NC 输入输出 ----------
  const NC_TYPES = {
    '840': [
      ['A_IN', '数字量输入 $A_IN', 40],
      ['A_OUT', '数字量输出 $A_OUT', 40],
      ['A_INA', '模拟量输入 $A_INA', 8],
      ['A_OUTA', '模拟量输出 $A_OUTA', 8],
    ],
    '828': [
      ['A_IN', '数字量输入 $A_IN', 16],
      ['A_OUT', '数字量输出 $A_OUT', 16],
    ],
  };
  function rebuildNcTypes() {
    const sys = $('ncSystem').value === '828' ? '828' : '840';
    const types = NC_TYPES[sys];
    const sel = $('ncType');
    const old = sel.value;
    sel.innerHTML = types.map((t) => '<option value="' + t[0] + '">' + esc(t[1]) + '</option>').join('');
    if (types.some((t) => t[0] === old)) sel.value = old;
  }
  if ($('ncSystem')) {
    $('ncSystem').addEventListener('change', rebuildNcTypes);
    rebuildNcTypes();
  }
  function ncAddr840(type, i) {
    const bit = mod(i - 1, 8);
    const grp = int((i - 1) / 8);
    const out = [];
    const small = i <= 8;
    if (type === 'A_IN') {
      out.push(['PLC 设置值地址', 'DB10.DBX' + (small ? 1 + grp : 121 + 2 * grp) + '.' + bit]);
      out.push(['实际值地址', 'DB10.DBX' + (small ? 60 + grp : 185 + grp) + '.' + bit]);
      out.push(['禁止地址', 'DB10.DBX' + (small ? grp : 120 + 2 * grp) + '.' + bit]);
    } else if (type === 'A_OUT') {
      out.push(['PLC 设置值地址', 'DB10.DBX' + (small ? 6 + grp : 128 + 4 * grp) + '.' + bit]);
      out.push(['覆盖地址', 'DB10.DBX' + (small ? 5 + grp : 127 + 4 * grp) + '.' + bit]);
      out.push(['设定值地址', 'DB10.DBX' + (small ? 64 + grp : 189 + grp) + '.' + bit]);
      out.push(['设定地址', 'DB10.DBX' + (small ? 7 + grp : 129 + 4 * grp) + '.' + bit]);
      out.push(['禁止地址', 'DB10.DBX' + (small ? 4 + grp : 126 + 4 * grp) + '.' + bit]);
    } else if (type === 'A_INA') {
      out.push(['PLC 设置值地址', 'DB10.DBW' + (148 + 2 * (i - 1))]);
      out.push(['实际值地址', 'DB10.DBW' + (194 + 2 * (i - 1))]);
      out.push(['设定地址', 'DB10.DBX' + (147 + grp) + '.' + bit]);
      out.push(['禁止地址', 'DB10.DBX' + (146 + grp) + '.' + bit]);
    } else if (type === 'A_OUTA') {
      out.push(['PLC 设置值地址', 'DB10.DBW' + (170 + 2 * (i - 1))]);
      out.push(['覆盖地址', 'DB10.DBX' + (166 + grp) + '.' + bit]);
      out.push(['设定值地址', 'DB10.DBW' + (210 + 2 * (i - 1))]);
      out.push(['设定地址', 'DB10.DBX' + (167 + grp) + '.' + bit]);
      out.push(['禁止地址', 'DB10.DBX' + (168 + grp) + '.' + bit]);
    }
    return out;
  }
  function ncAddr828(type, i) {
    const bit = mod(i - 1, 8);
    const grp = int((i - 1) / 8);
    const small = i <= 8;
    const out = [];
    if (type === 'A_IN') {
      out.push(['PLC 设置值地址', 'DB2800.DBX' + (small ? 1 + grp : 1001) + '.' + bit]);
      out.push(['实际值地址', 'DB2900.DBX' + (small ? grp : 1000) + '.' + bit]);
      out.push(['禁止地址', 'DB2800.DBX' + (small ? grp : 1000) + '.' + bit]);
    } else if (type === 'A_OUT') {
      out.push(['PLC 设置值地址', 'DB2800.DBX' + (small ? 6 + grp : 1010) + '.' + bit]);
      out.push(['覆盖地址', 'DB2800.DBX' + (small ? 5 + grp : 1009) + '.' + bit]);
      out.push(['设定值地址', 'DB2900.DBX' + (small ? 4 + grp : 1004) + '.' + bit]);
      out.push(['设定地址', 'DB2800.DBX' + (small ? 7 + grp : 1011) + '.' + bit]);
      out.push(['禁止地址', 'DB2800.DBX' + (small ? 4 + grp : 1008) + '.' + bit]);
    }
    return out;
  }
  $('ncBtn').addEventListener('click', () => {
    try {
      const sys = $('ncSystem').value === '828' ? '828' : '840';
      const type = $('ncType').value;
      const i = integerValue('ncIndex', '序号');
      const def = NC_TYPES[sys].find((t) => t[0] === type) || NC_TYPES[sys][0];
      if (i < 1 || i > def[2]) throw new Error('序号范围应为 1–' + def[2]);
      const pairs = (sys === '840' ? ncAddr840 : ncAddr828)(type, i);
      if (!pairs.length) throw new Error('该信号类型在 828D 原表中未提供');
      renderRows('ncResult', [row('系统', sys === '840' ? '840D / ONE' : '828D'), row('信号', def[1]), row('序号', i)].concat(pairs.map((p) => row(p[0], p[1]))));
    } catch (e) { errorRow('ncResult', e.message); }
  });

  // ---------- 进制 / 指针 ----------
  $('numBtn').addEventListener('click', () => {
    try {
      const type = $('numType').value;
      const raw = String($('numInput').value || '').trim();
      let dec;
      if (!raw) throw new Error('请输入要换算的数值');
      if (type === 'dec') {
        if (!/^\d+$/.test(raw)) throw new Error('十进制请输入非负整数');
        dec = parseInt(raw, 10);
      } else if (type === 'hex') {
        const h = raw.replace(/^0x/i, '').replace(/\s+/g, '');
        if (!/^[0-9a-f]+$/i.test(h)) throw new Error('十六进制只能包含 0–9、A–F');
        dec = parseInt(h, 16);
      } else if (type === 'bin') {
        const b = raw.replace(/\s+/g, '');
        if (!/^[01]+$/.test(b)) throw new Error('二进制只能包含 0 和 1');
        if (b.length > 27) throw new Error('二进制最多支持 27 位（原表限制）');
        dec = parseInt(b, 2);
      } else {
        const m = raw.match(/^(?:P#)?\s*(\d+)(?:\.(\d+))?$/i);
        if (!m) throw new Error('指针格式应为 P#字节.位，例如 P#31.7');
        const byte = parseInt(m[1], 10), bit = m[2] == null ? 0 : parseInt(m[2], 10);
        if (!Number.isInteger(byte) || byte < 0 || !Number.isInteger(bit) || bit < 0 || bit > 7) throw new Error('指针的字节需为非负整数，位需在 0–7');
        dec = byte * 8 + bit;
      }
      if (!Number.isFinite(dec) || dec < 0 || dec > 134217727) throw new Error('数值超出原表范围（0–134217727）');
      const rows = [
        row('十进制', dec),
        row('十六进制', '0x' + dec.toString(16).toUpperCase()),
        row('二进制', dec.toString(2)),
      ];
      if (dec <= 262143) rows.push(row('P# 指针', 'P#' + int(dec / 8) + '.' + mod(dec, 8)));
      else rows.push(row('P# 指针', '超过 18 位，无需指针转换'));
      renderRows('numResult', rows);
    } catch (e) { errorRow('numResult', e.message); }
  });

  // ---------- 常用信号查询 ----------
  const signalState = { q: '', shown: 60 };
  const sigSearch = $('signalSearch');
  function renderSignals() {
    const q = signalState.q.trim().toLowerCase();
    const list = signals.filter((s) => !q || (String(s.signal || '') + ' ' + String(s.zh || '') + ' ' + String(s.address || '')).toLowerCase().includes(q));
    const visible = list.slice(0, signalState.shown);
    $('signalList').innerHTML = visible.map((s) => (
      '<div class="cnc-signal-row">' +
        '<span class="cnc-sig-addr">' + esc(s.address || '—') + '</span>' +
        '<div class="cnc-sig-main">' + (s.signal ? '<span class="cnc-sig-en">' + esc(s.signal) + '</span>' : '') + (s.zh ? '<span class="cnc-sig-zh">' + esc(s.zh) + '</span>' : '') + '</div>' +
        '<button class="cnc-copy-btn" type="button" data-cnc-copy="' + esc(s.address || '') + '">复制</button>' +
      '</div>'
    )).join('');
    $('signalMeta').textContent = '找到 ' + list.length + ' 条' + (visible.length < list.length ? ' · 已显示 ' + visible.length + ' 条' : '');
    $('signalEmpty').hidden = list.length !== 0;
    $('signalMore').hidden = visible.length >= list.length;
  }
  if (sigSearch) {
    sigSearch.addEventListener('input', (e) => { signalState.q = e.target.value || ''; signalState.shown = 60; renderSignals(); });
  }
  if ($('signalReset')) {
    $('signalReset').addEventListener('click', () => { signalState.q = ''; signalState.shown = 60; if (sigSearch) sigSearch.value = ''; renderSignals(); });
  }
  if ($('signalMore')) {
    $('signalMore').addEventListener('click', () => { signalState.shown += 60; renderSignals(); });
  }
  if ($('cncSignalCount')) $('cncSignalCount').textContent = signals.length;

  // ---------- 资料入口 ----------
  if ($('cncLinks')) {
    $('cncLinks').innerHTML = links.map((l) => (
      '<a class="cnc-link" href="' + esc(l.url) + '" target="_blank" rel="noopener"><b>' + esc(l.title) + '</b><span>' + esc(l.url.replace(/^https?:\/\//, '')) + '</span></a>'
    )).join('');
  }
  if ($('cncLinkCount')) $('cncLinkCount').textContent = links.length;

  // ---------- 标签切换 ----------
  const tabs = Array.prototype.slice.call(document.querySelectorAll('.cnc-tab'));
  const panels = Array.prototype.slice.call(document.querySelectorAll('.cnc-panel'));
  function activateTab(id, focusTab) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === id;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.setAttribute('tabindex', on ? '0' : '-1');
      if (on && focusTab) {
        t.focus();
        const bar = t.parentElement;
        if (bar && bar.scrollWidth > bar.clientWidth + 4) {
          try { bar.scrollTo({ left: Math.max(0, t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2), behavior: 'smooth' }); } catch (e) {}
        }
      }
    });
    panels.forEach((p) => { p.hidden = p.id !== 'panel-' + id; });
  }
  tabs.forEach((t) => t.addEventListener('click', () => activateTab(t.dataset.tab)));
  const tabBar = $('cncTabs');
  if (tabBar) {
    tabBar.addEventListener('keydown', (e) => {
      const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
      if (!keys.includes(e.key)) return;
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      let next = i;
      if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else next = tabs.length - 1;
      activateTab(tabs[next].dataset.tab, true);
    });
  }
  const hashTab = (location.hash.match(/tab=([a-z]+)/) || [])[1];
  if (hashTab && tabs.some((t) => t.dataset.tab === hashTab)) activateTab(hashTab);

  // ---------- 主题 / 回到顶部 ----------
  const themeBtn = $('themeBtn');
  if (themeBtn) {
    const syncTheme = () => themeBtn.setAttribute('aria-pressed', root.dataset.theme === 'dark' ? 'true' : 'false');
    syncTheme();
    document.addEventListener('zhu:themechange', syncTheme);
    themeBtn.addEventListener('click', () => {
      const next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = next;
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', next === 'dark' ? '#07111f' : '#f3f6fa');
      syncTheme();
      try { localStorage.setItem('zhu-theme', next); } catch (e) {}
    });
  }
  const toTop = $('toTop');
  window.addEventListener('scroll', () => { toTop.classList.toggle('show', window.scrollY > 600); }, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  renderSignals();
})();
